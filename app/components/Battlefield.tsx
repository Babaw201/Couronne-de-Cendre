import {
  BowArrow,
  Castle,
  Crown,
  Eye,
  Footprints,
  Shield,
  Swords,
  Trees,
} from 'lucide-react'
import { memo, useMemo, type CSSProperties } from 'react'
import {
  CLASS_LABELS,
  hexKey,
  TEAM_META,
} from '../game/rules'
import type {
  Hex,
  HexTile,
  TeamId,
  TerrainType,
  UnitClass,
  UnitState,
} from '../game/types'

interface BattlefieldProps {
  tiles: HexTile[]
  units: UnitState[]
  currentTeam: TeamId
  selectedUnitId: string | null
  targetUnitId: string | null
  reachable: Set<string>
  onTileClick: (tile: HexTile) => void
  onUnitClick: (unit: UnitState) => void
}

type BoardStyle = CSSProperties & {
  '--board-left': string
  '--board-top': string
  '--board-depth': string
  '--unit-color'?: string
  '--unit-glow'?: string
}

const TERRAIN_LABELS: Record<TerrainType, string> = {
  grass: 'Prairie',
  mud: 'Boue',
  forest: 'Forêt',
  stone: 'Ruines',
}

const UNIT_ICONS: Record<UnitClass, typeof Swords> = {
  lord: Crown,
  swordsman: Swords,
  spearman: Shield,
  archer: BowArrow,
  crossbow: BowArrow,
  knight: Shield,
  scout: Eye,
}

function boardPosition(hex: Hex, elevation = 0): BoardStyle {
  const x = 50 + (hex.q + hex.r / 2) * 10.4
  const y = 50 + hex.r * 8.55 - elevation * 5

  return {
    '--board-left': `${x}%`,
    '--board-top': `${y}%`,
    '--board-depth': String(20 + (hex.r + 5) * 10 + hex.q),
  }
}

interface HexButtonProps {
  tile: HexTile
  reachable: boolean
  occupied: boolean
  onClick: (tile: HexTile) => void
}

const HexButton = memo(function HexButton({
  tile,
  reachable,
  occupied,
  onClick,
}: HexButtonProps) {
  const isForest = tile.terrain === 'forest'
  const isStone = tile.terrain === 'stone'

  return (
    <button
      aria-disabled={!reachable}
      aria-label={`${TERRAIN_LABELS[tile.terrain]}${reachable ? ', déplacement possible' : ''}`}
      className={[
        'hex-tile',
        `hex-tile--${tile.terrain}`,
        reachable ? 'is-reachable' : '',
        occupied ? 'is-occupied' : '',
        tile.elevation > 0 ? 'is-elevated' : '',
      ].filter(Boolean).join(' ')}
      data-hex={hexKey(tile)}
      onClick={() => onClick(tile)}
      style={boardPosition(tile, tile.elevation)}
      tabIndex={reachable ? 0 : -1}
      type="button"
    >
      <span className="hex-tile__depth" />
      <span className="hex-tile__face">
        {isForest && <Trees aria-hidden="true" size={17} />}
        {isStone && <Castle aria-hidden="true" size={16} />}
        {tile.terrain === 'grass' && <span className="grass-tufts" aria-hidden="true" />}
        {reachable && !occupied && (
          <span className="move-marker" aria-hidden="true">
            <Footprints size={15} />
          </span>
        )}
      </span>
    </button>
  )
})

interface UnitPieceProps {
  unit: UnitState
  tile?: HexTile
  selected: boolean
  targeted: boolean
  current: boolean
  onClick: (unit: UnitState) => void
}

function UnitPiece({
  unit,
  tile,
  selected,
  targeted,
  current,
  onClick,
}: UnitPieceProps) {
  const team = TEAM_META[unit.team]
  const UnitIcon = UNIT_ICONS[unit.unitClass]
  const hpPercent = Math.max(0, (unit.hp / unit.maxHp) * 100)
  const style = {
    ...boardPosition(unit, tile?.elevation ?? 0),
    '--unit-color': team.color,
    '--unit-glow': team.glow,
  } as BoardStyle

  return (
    <button
      aria-label={`${unit.name}, ${CLASS_LABELS[unit.unitClass]}, ${unit.hp} points de vie`}
      aria-pressed={selected}
      className={[
        'unit-piece',
        `unit-piece--${unit.team}`,
        selected ? 'is-selected' : '',
        targeted ? 'is-targeted' : '',
        current ? 'is-current' : '',
        unit.acted ? 'has-acted' : '',
      ].filter(Boolean).join(' ')}
      data-unit-id={unit.id}
      onClick={() => onClick(unit)}
      style={style}
      type="button"
    >
      <span className="unit-piece__name">
        <strong>{unit.name}</strong>
        <small>{CLASS_LABELS[unit.unitClass]}</small>
      </span>
      <span className="unit-piece__shadow" aria-hidden="true" />
      <span className="unit-piece__standard" aria-hidden="true" />
      <span className="unit-piece__body">
        <UnitIcon aria-hidden="true" size={21} strokeWidth={1.7} />
      </span>
      <span className="unit-piece__health" aria-hidden="true">
        <span style={{ width: `${hpPercent}%` }} />
      </span>
    </button>
  )
}

export function Battlefield({
  tiles,
  units,
  currentTeam,
  selectedUnitId,
  targetUnitId,
  reachable,
  onTileClick,
  onUnitClick,
}: BattlefieldProps) {
  const tileByKey = useMemo(
    () => new Map(tiles.map((tile) => [hexKey(tile), tile])),
    [tiles],
  )
  const occupied = useMemo(
    () => new Set(units.filter((unit) => unit.hp > 0).map(hexKey)),
    [units],
  )

  return (
    <div
      aria-label="Champ de bataille tactique du Gué des Corbeaux"
      className="battle-board"
      data-testid="battle-board"
      role="group"
    >
      <div className="battle-board__vignette" aria-hidden="true" />
      <div className="battle-board__river" aria-hidden="true" />
      <div className="battle-board__bridge" aria-hidden="true" />
      <div className="battle-board__fog battle-board__fog--one" aria-hidden="true" />
      <div className="battle-board__fog battle-board__fog--two" aria-hidden="true" />

      <div className="hex-layer">
        {tiles.map((tile) => (
          <HexButton
            key={hexKey(tile)}
            occupied={occupied.has(hexKey(tile))}
            onClick={onTileClick}
            reachable={reachable.has(hexKey(tile))}
            tile={tile}
          />
        ))}
      </div>

      <div className="unit-layer">
        {units
          .filter((unit) => unit.hp > 0)
          .map((unit) => (
            <UnitPiece
              current={unit.team === currentTeam && !unit.acted}
              key={unit.id}
              onClick={onUnitClick}
              selected={unit.id === selectedUnitId}
              targeted={unit.id === targetUnitId}
              tile={tileByKey.get(hexKey(unit))}
              unit={unit}
            />
          ))}
      </div>

      <div className="battle-board__legend" aria-hidden="true">
        <span><Shield size={13} /> Cendre</span>
        <span><Swords size={13} /> Fer</span>
      </div>
    </div>
  )
}
