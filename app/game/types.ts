export type TeamId = 'ember' | 'iron'

export type UnitClass =
  | 'lord'
  | 'swordsman'
  | 'spearman'
  | 'archer'
  | 'crossbow'
  | 'knight'
  | 'scout'

export type TerrainType = 'grass' | 'mud' | 'forest' | 'stone'

export interface Hex {
  q: number
  r: number
}

export interface HexTile extends Hex {
  terrain: TerrainType
  elevation: number
  cover: number
  moveCost: number
}

export interface UnitState extends Hex {
  id: string
  name: string
  team: TeamId
  unitClass: UnitClass
  level: number
  hp: number
  maxHp: number
  move: number
  range: number
  accuracy: number
  damage: number
  vision: number
  acted: boolean
}

export interface CombatPreview {
  chance: number
  distance: number
  elevationBonus: number
  coverPenalty: number
}

export interface BattleLogEntry {
  id: number
  tone: 'neutral' | 'success' | 'danger'
  message: string
}
