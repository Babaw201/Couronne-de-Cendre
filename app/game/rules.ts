import type {
  CombatPreview,
  Hex,
  HexTile,
  TeamId,
  TerrainType,
  UnitClass,
  UnitState,
} from './types'

export const TEAM_META: Record<
  TeamId,
  { name: string; shortName: string; color: string; glow: string }
> = {
  ember: {
    name: 'Maison de Cendre',
    shortName: 'Cendre',
    color: '#a8342f',
    glow: '#e7795d',
  },
  iron: {
    name: 'Maison du Fer',
    shortName: 'Fer',
    color: '#426a79',
    glow: '#8bc0c4',
  },
}

export const CLASS_LABELS: Record<UnitClass, string> = {
  lord: 'Seigneur',
  swordsman: 'Épéiste',
  spearman: 'Lancier',
  archer: 'Archer',
  crossbow: 'Arbalétrier',
  knight: 'Chevalier',
  scout: 'Éclaireur',
}

const UNIT_STATS: Record<
  UnitClass,
  Pick<UnitState, 'maxHp' | 'move' | 'range' | 'accuracy' | 'damage' | 'vision'>
> = {
  lord: { maxHp: 12, move: 3, range: 1, accuracy: 80, damage: 3, vision: 4 },
  swordsman: { maxHp: 9, move: 3, range: 1, accuracy: 82, damage: 3, vision: 3 },
  spearman: { maxHp: 8, move: 3, range: 1, accuracy: 77, damage: 3, vision: 3 },
  archer: { maxHp: 6, move: 3, range: 4, accuracy: 72, damage: 2, vision: 4 },
  crossbow: { maxHp: 6, move: 2, range: 3, accuracy: 76, damage: 4, vision: 3 },
  knight: { maxHp: 11, move: 5, range: 1, accuracy: 84, damage: 4, vision: 4 },
  scout: { maxHp: 6, move: 5, range: 1, accuracy: 84, damage: 2, vision: 5 },
}

const NEIGHBORS: Hex[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
]

export function hexKey(hex: Hex): string {
  return `${hex.q}:${hex.r}`
}

export function hexDistance(a: Hex, b: Hex): number {
  const aS = -a.q - a.r
  const bS = -b.q - b.r
  return Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(aS - bS))
}

export function axialToWorld(hex: Hex): [number, number] {
  return [Math.sqrt(3) * (hex.q + hex.r / 2), 1.5 * hex.r]
}

function terrainHash(q: number, r: number): number {
  const raw = Math.sin(q * 127.1 + r * 311.7 + 17.31) * 43758.5453
  return raw - Math.floor(raw)
}

function terrainFromHash(value: number): TerrainType {
  if (value < 0.14) return 'forest'
  if (value < 0.27) return 'mud'
  if (value > 0.89) return 'stone'
  return 'grass'
}

export function createBattlefield(radius = 4): HexTile[] {
  const tiles: HexTile[] = []

  for (let q = -radius; q <= radius; q += 1) {
    const rMin = Math.max(-radius, -q - radius)
    const rMax = Math.min(radius, -q + radius)

    for (let r = rMin; r <= rMax; r += 1) {
      const hash = terrainHash(q, r)
      const terrain = terrainFromHash(hash)
      const ridge = Math.abs(q + r) === radius && hash > 0.38
      const elevation = ridge ? 0.48 : hash > 0.76 ? 0.24 : 0

      tiles.push({
        q,
        r,
        terrain,
        elevation,
        cover: terrain === 'forest' ? 15 : terrain === 'stone' ? 8 : 0,
        moveCost: terrain === 'mud' || terrain === 'forest' ? 2 : 1,
      })
    }
  }

  return tiles
}

function makeUnit(
  id: string,
  name: string,
  team: TeamId,
  unitClass: UnitClass,
  q: number,
  r: number,
  level = 1,
): UnitState {
  const stats = UNIT_STATS[unitClass]
  return {
    id,
    name,
    team,
    unitClass,
    q,
    r,
    level,
    hp: stats.maxHp,
    ...stats,
    acted: false,
  }
}

export function createInitialUnits(): UnitState[] {
  return [
    makeUnit('ember-lord', 'Aldren', 'ember', 'lord', 0, 3, 3),
    makeUnit('ember-sword', 'Maël', 'ember', 'swordsman', -2, 3, 2),
    makeUnit('ember-spear', 'Hugues', 'ember', 'spearman', -1, 3),
    makeUnit('ember-archer', 'Renaud', 'ember', 'archer', 1, 3, 2),
    makeUnit('ember-scout', 'Ysarn', 'ember', 'scout', 2, 2),
    makeUnit('iron-lord', 'Osric', 'iron', 'lord', 0, -3, 3),
    makeUnit('iron-sword', 'Gaultier', 'iron', 'swordsman', 2, -3, 2),
    makeUnit('iron-spear', 'Perrin', 'iron', 'spearman', 1, -3),
    makeUnit('iron-archer', 'Baudoin', 'iron', 'archer', -1, -3, 2),
    makeUnit('iron-scout', 'Aubert', 'iron', 'scout', -2, -2),
  ]
}

export function reachableHexes(
  unit: UnitState,
  tiles: HexTile[],
  units: UnitState[],
): Set<string> {
  const tileByKey = new Map(tiles.map((tile) => [hexKey(tile), tile]))
  const blocked = new Set(
    units
      .filter((candidate) => candidate.hp > 0 && candidate.id !== unit.id)
      .map((candidate) => hexKey(candidate)),
  )
  const bestCost = new Map<string, number>([[hexKey(unit), 0]])
  const queue: Array<{ hex: Hex; cost: number }> = [{ hex: unit, cost: 0 }]

  while (queue.length > 0) {
    const current = queue.shift()!

    for (const direction of NEIGHBORS) {
      const next = {
        q: current.hex.q + direction.q,
        r: current.hex.r + direction.r,
      }
      const key = hexKey(next)
      const tile = tileByKey.get(key)
      if (!tile || blocked.has(key)) continue

      const nextCost = current.cost + tile.moveCost
      if (nextCost > unit.move || nextCost >= (bestCost.get(key) ?? Infinity)) continue

      bestCost.set(key, nextCost)
      queue.push({ hex: next, cost: nextCost })
    }
  }

  bestCost.delete(hexKey(unit))
  return new Set(bestCost.keys())
}

export function calculateCombatPreview(
  attacker: UnitState,
  defender: UnitState,
  tiles: HexTile[],
): CombatPreview {
  const tileByKey = new Map(tiles.map((tile) => [hexKey(tile), tile]))
  const attackerTile = tileByKey.get(hexKey(attacker))
  const defenderTile = tileByKey.get(hexKey(defender))
  const distance = hexDistance(attacker, defender)
  const heightDifference = (attackerTile?.elevation ?? 0) - (defenderTile?.elevation ?? 0)
  const elevationBonus = Math.round(heightDifference * 25)
  const coverPenalty = defenderTile?.cover ?? 0
  const rangePenalty = attacker.range > 1 ? Math.max(0, distance - 1) * 6 : 0
  const masteryBonus = Math.min(8, Math.max(0, attacker.level - 1) * 2)
  const chance = Math.min(
    95,
    Math.max(
      5,
      attacker.accuracy + masteryBonus + elevationBonus - coverPenalty - rangePenalty,
    ),
  )

  return { chance, distance, elevationBonus, coverPenalty }
}

export function calculateDamage(attacker: UnitState, defender: UnitState): number {
  let damage = attacker.damage

  if (attacker.unitClass === 'spearman' && defender.unitClass === 'knight') damage += 2
  if (attacker.unitClass === 'crossbow' && defender.unitClass === 'knight') damage += 1

  return damage
}

export function isUnitVisible(
  unit: UnitState,
  allUnits: UnitState[],
  viewer: TeamId,
): boolean {
  if (unit.team === viewer) return true

  return allUnits.some(
    (ally) =>
      ally.team === viewer &&
      ally.hp > 0 &&
      hexDistance(ally, unit) <= ally.vision,
  )
}

export function otherTeam(team: TeamId): TeamId {
  return team === 'ember' ? 'iron' : 'ember'
}
