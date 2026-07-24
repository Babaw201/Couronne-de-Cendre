import assert from 'node:assert/strict'
import test from 'node:test'
import {
  calculateCombatPreview,
  createBattlefield,
  createInitialUnits,
  hexDistance,
  hexKey,
  reachableHexes,
} from '../app/game/rules'

test('creates a complete radius-four battlefield without duplicate cells', () => {
  const tiles = createBattlefield(4)
  const keys = new Set(tiles.map(hexKey))

  assert.equal(tiles.length, 61)
  assert.equal(keys.size, tiles.length)
  assert.ok(tiles.every((tile) => tile.moveCost >= 1))
})

test('keeps every initial soldier on a unique battlefield cell', () => {
  const tiles = createBattlefield(4)
  const tileKeys = new Set(tiles.map(hexKey))
  const units = createInitialUnits()
  const unitKeys = units.map(hexKey)

  assert.equal(units.length, 10)
  assert.equal(new Set(unitKeys).size, units.length)
  assert.ok(unitKeys.every((key) => tileKeys.has(key)))
})

test('never offers an occupied cell as a movement destination', () => {
  const tiles = createBattlefield(4)
  const units = createInitialUnits()
  const unit = units[0]
  const occupied = new Set(units.slice(1).map(hexKey))
  const reachable = reachableHexes(unit, tiles, units)

  assert.ok(reachable.size > 0)
  assert.ok([...reachable].every((key) => !occupied.has(key)))
})

test('caps combat accuracy at 95 percent', () => {
  const tiles = createBattlefield(4)
  const [attacker, defender] = createInitialUnits()
  const boostedAttacker = {
    ...attacker,
    accuracy: 100,
    level: 20,
    q: defender.q,
    r: defender.r + 1,
  }
  const preview = calculateCombatPreview(boostedAttacker, defender, tiles)

  assert.equal(preview.chance, 95)
  assert.equal(hexDistance(boostedAttacker, defender), 1)
})
