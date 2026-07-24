import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Check,
  Crosshair,
  Eye,
  Footprints,
  RotateCcw,
  Shield,
  Swords,
  WifiOff,
} from 'lucide-react'
import {
  calculateCombatPreview,
  calculateDamage,
  CLASS_LABELS,
  createBattlefield,
  createInitialUnits,
  hexDistance,
  hexKey,
  isUnitVisible,
  otherTeam,
  reachableHexes,
  TEAM_META,
} from '../game/rules'
import type {
  BattleLogEntry,
  HexTile,
  TeamId,
  UnitState,
} from '../game/types'
import { isSupabaseConfigured } from '../lib/supabase'
import { Battlefield } from './Battlefield'

interface BattleViewProps {
  onBack: () => void
}

const INITIAL_LOG: BattleLogEntry[] = [
  {
    id: 1,
    tone: 'neutral',
    message: 'La bataille commence. Aldren prend l’initiative.',
  },
]

function aliveAndReady(units: UnitState[], team: TeamId): boolean {
  return units.some((unit) => unit.team === team && unit.hp > 0 && !unit.acted)
}

export function BattleView({ onBack }: BattleViewProps) {
  const tiles = useMemo(() => createBattlefield(4), [])
  const [units, setUnits] = useState<UnitState[]>(() => createInitialUnits())
  const [currentTeam, setCurrentTeam] = useState<TeamId>('ember')
  const [round, setRound] = useState(1)
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null)
  const [targetUnitId, setTargetUnitId] = useState<string | null>(null)
  const [hasMoved, setHasMoved] = useState(false)
  const [winner, setWinner] = useState<TeamId | null>(null)
  const [log, setLog] = useState<BattleLogEntry[]>(INITIAL_LOG)

  const selectedUnit = units.find((unit) => unit.id === selectedUnitId) ?? null
  const targetUnit = units.find((unit) => unit.id === targetUnitId) ?? null
  const visibleUnits = units.filter((unit) =>
    isUnitVisible(unit, units, currentTeam),
  )
  const reachable = useMemo(
    () =>
      selectedUnit && !hasMoved
        ? reachableHexes(selectedUnit, tiles, units)
        : new Set<string>(),
    [selectedUnit, hasMoved, tiles, units],
  )
  const combatPreview =
    selectedUnit &&
    targetUnit &&
    hexDistance(selectedUnit, targetUnit) <= selectedUnit.range
      ? calculateCombatPreview(selectedUnit, targetUnit, tiles)
      : null

  function addLog(message: string, tone: BattleLogEntry['tone'] = 'neutral') {
    setLog((entries) =>
      [{ id: Date.now() + Math.random(), message, tone }, ...entries].slice(0, 5),
    )
  }

  function clearActivation() {
    setSelectedUnitId(null)
    setTargetUnitId(null)
    setHasMoved(false)
  }

  function advanceAfterActivation(nextUnits: UnitState[], actingTeam: TeamId) {
    const actedUnits = nextUnits.map((unit) =>
      unit.id === selectedUnitId ? { ...unit, acted: true } : unit,
    )
    const opponent = otherTeam(actingTeam)

    if (aliveAndReady(actedUnits, opponent)) {
      setUnits(actedUnits)
      setCurrentTeam(opponent)
      clearActivation()
      return
    }

    if (aliveAndReady(actedUnits, actingTeam)) {
      setUnits(actedUnits)
      setCurrentTeam(actingTeam)
      clearActivation()
      return
    }

    const newRound = round + 1
    setUnits(
      actedUnits.map((unit) => (unit.hp > 0 ? { ...unit, acted: false } : unit)),
    )
    setRound(newRound)
    setCurrentTeam(newRound % 2 === 0 ? 'iron' : 'ember')
    addLog(`La manche ${newRound} commence.`)
    clearActivation()
  }

  function handleUnitClick(unit: UnitState) {
    if (winner) return

    if (unit.team === currentTeam) {
      if (unit.acted || (hasMoved && unit.id !== selectedUnitId)) return
      setSelectedUnitId(unit.id)
      setTargetUnitId(null)
      return
    }

    if (!selectedUnit || unit.hp <= 0) return
    if (hexDistance(selectedUnit, unit) > selectedUnit.range) {
      addLog(`${unit.name} est hors de portée.`)
      return
    }

    setTargetUnitId(unit.id)
  }

  function handleTileClick(tile: HexTile) {
    if (!selectedUnit || hasMoved || winner) return
    if (!reachable.has(hexKey(tile))) return

    setUnits((current) =>
      current.map((unit) =>
        unit.id === selectedUnit.id ? { ...unit, q: tile.q, r: tile.r } : unit,
      ),
    )
    setHasMoved(true)
    setTargetUnitId(null)
    addLog(`${selectedUnit.name} se déplace.`)
  }

  function attack() {
    if (!selectedUnit || !targetUnit || !combatPreview || winner) return

    const roll = Math.ceil(Math.random() * 100)
    const hit = roll <= combatPreview.chance
    const damage = hit ? calculateDamage(selectedUnit, targetUnit) : 0
    const nextTargetHp = Math.max(0, targetUnit.hp - damage)
    const nextUnits = units.map((unit) =>
      unit.id === targetUnit.id ? { ...unit, hp: nextTargetHp } : unit,
    )

    if (hit) {
      addLog(
        `${selectedUnit.name} touche ${targetUnit.name} (${roll}/${combatPreview.chance}) et inflige ${damage} dégâts.`,
        nextTargetHp === 0 ? 'danger' : 'success',
      )
    } else {
      addLog(
        `${selectedUnit.name} manque ${targetUnit.name} (${roll}/${combatPreview.chance}).`,
        'danger',
      )
    }

    if (targetUnit.unitClass === 'lord' && nextTargetHp === 0) {
      setUnits(nextUnits)
      setWinner(selectedUnit.team)
      clearActivation()
      return
    }

    advanceAfterActivation(nextUnits, selectedUnit.team)
  }

  function endActivation() {
    if (!selectedUnit || winner) return
    addLog(`${selectedUnit.name} termine son activation.`)
    advanceAfterActivation(units, selectedUnit.team)
  }

  function resetBattle() {
    setUnits(createInitialUnits())
    setCurrentTeam('ember')
    setRound(1)
    setWinner(null)
    setLog(INITIAL_LOG)
    clearActivation()
  }

  const currentMeta = TEAM_META[currentTeam]
  const currentRoster = units.filter((unit) => unit.team === currentTeam && unit.hp > 0)

  return (
    <main className="battle-layout">
      <aside className="battle-sidebar battle-sidebar--left">
        <button className="text-button" type="button" onClick={onBack}>
          <ArrowLeft size={17} /> Royaume
        </button>
        <div className="battle-heading">
          <span className="eyebrow">Manche {round}</span>
          <h1>Le Gué des Corbeaux</h1>
          <div className="connection-state">
            {isSupabaseConfigured ? (
              <>
                <span className="status-dot status-dot--online" /> Supabase prêt
              </>
            ) : (
              <>
                <WifiOff size={14} /> Démonstration locale
              </>
            )}
          </div>
        </div>

        <div className="turn-card" style={{ '--team-color': currentMeta.color } as React.CSSProperties}>
          <span>À vous de jouer</span>
          <strong>{currentMeta.name}</strong>
        </div>

        <div className="roster">
          <div className="section-title">
            <span>Unités disponibles</span>
            <span>{currentRoster.filter((unit) => !unit.acted).length}/{currentRoster.length}</span>
          </div>
          {currentRoster.map((unit) => (
            <button
              type="button"
              key={unit.id}
              className={`roster-unit ${unit.id === selectedUnitId ? 'is-selected' : ''}`}
              disabled={unit.acted}
              onClick={() => handleUnitClick(unit)}
            >
              <span className="roster-unit__crest" style={{ background: currentMeta.color }}>
                {unit.name.slice(0, 1)}
              </span>
              <span>
                <strong>{unit.name}</strong>
                <small>{CLASS_LABELS[unit.unitClass]} · {unit.hp}/{unit.maxHp} PV</small>
              </span>
              {unit.acted && <Check size={16} />}
            </button>
          ))}
        </div>

        <div className="battle-log">
          <div className="section-title">Journal de bataille</div>
          {log.map((entry) => (
            <p key={entry.id} className={`log-entry log-entry--${entry.tone}`}>
              {entry.message}
            </p>
          ))}
        </div>
      </aside>

      <section className="battle-stage">
        <div className="battle-stage__atmosphere" />
        <Battlefield
          tiles={tiles}
          units={visibleUnits}
          currentTeam={currentTeam}
          selectedUnitId={selectedUnitId}
          targetUnitId={targetUnitId}
          reachable={reachable}
          onTileClick={handleTileClick}
          onUnitClick={handleUnitClick}
        />
        <div className="battle-stage__hint">
          <Footprints size={15} />
          Choisissez une unité, puis une case marquée. Les ennemis visibles peuvent être ciblés directement.
        </div>

        {winner && (
          <div className="victory-overlay">
            <div className="victory-card">
              <span className="eyebrow">Bataille terminée</span>
              <Shield size={42} />
              <h2>{TEAM_META[winner].name} triomphe</h2>
              <p>Le seigneur ennemi est tombé. Sa maison devra panser ses blessures.</p>
              <button className="primary-button" type="button" onClick={resetBattle}>
                <RotateCcw size={18} /> Rejouer
              </button>
            </div>
          </div>
        )}
      </section>

      <aside className="battle-sidebar battle-sidebar--right">
        <div className="action-header">
          <span className="eyebrow">Activation</span>
          <Swords size={22} />
        </div>

        {selectedUnit ? (
          <>
            <div className="selected-card">
              <div
                className="selected-card__portrait"
                style={{ background: TEAM_META[selectedUnit.team].color }}
              >
                {selectedUnit.name.slice(0, 1)}
              </div>
              <div>
                <h2>{selectedUnit.name}</h2>
                <p>{CLASS_LABELS[selectedUnit.unitClass]} · Niveau {selectedUnit.level}</p>
              </div>
            </div>

            <div className="stat-grid">
              <div><Footprints size={15} /><span>Mouvement</span><strong>{selectedUnit.move}</strong></div>
              <div><Crosshair size={15} /><span>Précision</span><strong>{selectedUnit.accuracy}%</strong></div>
              <div><Swords size={15} /><span>Dégâts</span><strong>{selectedUnit.damage}</strong></div>
              <div><Eye size={15} /><span>Vision</span><strong>{selectedUnit.vision}</strong></div>
            </div>

            {targetUnit && combatPreview ? (
              <div className="combat-preview">
                <div className="combat-preview__top">
                  <span>Chance de toucher</span>
                  <strong>{combatPreview.chance}%</strong>
                </div>
                <div className="chance-bar">
                  <span style={{ width: `${combatPreview.chance}%` }} />
                </div>
                <ul>
                  <li>Distance <strong>{combatPreview.distance}</strong></li>
                  <li>Hauteur <strong>{combatPreview.elevationBonus >= 0 ? '+' : ''}{combatPreview.elevationBonus}%</strong></li>
                  <li>Couverture <strong>−{combatPreview.coverPenalty}%</strong></li>
                </ul>
                <button className="danger-button" type="button" onClick={attack}>
                  <Crosshair size={18} /> Attaquer {targetUnit.name}
                </button>
              </div>
            ) : (
              <div className="empty-action">
                <Crosshair size={28} />
                <p>
                  {hasMoved
                    ? 'Sélectionnez un ennemi à portée ou terminez l’activation.'
                    : 'Déplacez cette unité ou sélectionnez directement un ennemi à portée.'}
                </p>
              </div>
            )}

            <button className="secondary-button" type="button" onClick={endActivation}>
              <Check size={17} /> Terminer l’activation
            </button>
          </>
        ) : (
          <div className="empty-selection">
            <Shield size={38} />
            <h2>Choisissez une unité</h2>
            <p>Les unités marquées d’un halo clair peuvent encore agir pendant cette manche.</p>
          </div>
        )}

        <div className="rules-note">
          <strong>Objectif</strong>
          <p>Mettez le seigneur adverse à 0 PV. Les ennemis hors de votre champ de vision restent cachés.</p>
        </div>
      </aside>
    </main>
  )
}
