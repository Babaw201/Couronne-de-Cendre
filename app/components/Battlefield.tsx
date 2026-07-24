import { Html, OrbitControls, OrthographicCamera } from '@react-three/drei'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import { memo, useMemo } from 'react'
import {
  axialToWorld,
  CLASS_LABELS,
  hexKey,
  TEAM_META,
} from '../game/rules'
import type { HexTile, TeamId, UnitState } from '../game/types'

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

const TERRAIN_COLORS = {
  grass: '#394434',
  mud: '#4a3b2d',
  forest: '#2d382c',
  stone: '#494842',
}

function Tree({ tile }: { tile: HexTile }) {
  const [x, z] = axialToWorld(tile)
  return (
    <group position={[x + 0.28, tile.elevation + 0.05, z - 0.18]}>
      <mesh castShadow position={[0, 0.48, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 0.95, 7]} />
        <meshStandardMaterial color="#3a291f" roughness={1} />
      </mesh>
      <mesh castShadow position={[0, 1.05, 0]}>
        <coneGeometry args={[0.48, 1.15, 8]} />
        <meshStandardMaterial color="#1f3427" roughness={0.96} />
      </mesh>
    </group>
  )
}

function Ruin({ tile }: { tile: HexTile }) {
  const [x, z] = axialToWorld(tile)
  return (
    <group position={[x + 0.25, tile.elevation + 0.08, z - 0.2]}>
      <mesh castShadow position={[0, 0.3, 0]}>
        <boxGeometry args={[0.55, 0.6, 0.22]} />
        <meshStandardMaterial color="#5b5a53" roughness={0.95} />
      </mesh>
      <mesh castShadow position={[-0.2, 0.2, 0.22]} rotation={[0, 0.5, 0.22]}>
        <boxGeometry args={[0.22, 0.4, 0.5]} />
        <meshStandardMaterial color="#464741" roughness={1} />
      </mesh>
    </group>
  )
}

interface HexMeshProps {
  tile: HexTile
  reachable: boolean
  occupied: boolean
  onClick: (tile: HexTile) => void
}

const HexMesh = memo(function HexMesh({
  tile,
  reachable,
  occupied,
  onClick,
}: HexMeshProps) {
  const [x, z] = axialToWorld(tile)
  const baseColor = TERRAIN_COLORS[tile.terrain]

  return (
    <group>
      <mesh
        receiveShadow
        position={[x, tile.elevation - 0.14, z]}
        rotation={[0, Math.PI / 6, 0]}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation()
          onClick(tile)
        }}
      >
        <cylinderGeometry args={[0.97, 0.97, 0.28 + tile.elevation, 6]} />
        <meshStandardMaterial
          color={reachable ? '#8f7c45' : baseColor}
          emissive={reachable ? '#50411f' : '#000000'}
          emissiveIntensity={reachable ? 0.55 : 0}
          roughness={0.92}
        />
      </mesh>
      {reachable && !occupied && (
        <mesh position={[x, tile.elevation + 0.028, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.54, 0.64, 6]} />
          <meshBasicMaterial color="#d4b766" transparent opacity={0.72} />
        </mesh>
      )}
      {tile.terrain === 'forest' && <Tree tile={tile} />}
      {tile.terrain === 'stone' && <Ruin tile={tile} />}
    </group>
  )
})

function Weapon({ unitClass }: { unitClass: UnitState['unitClass'] }) {
  if (unitClass === 'archer') {
    return (
      <mesh position={[0.36, 0.8, 0]} rotation={[0, Math.PI / 2, -0.25]}>
        <torusGeometry args={[0.32, 0.026, 6, 20, Math.PI * 1.45]} />
        <meshStandardMaterial color="#aa855b" roughness={0.8} />
      </mesh>
    )
  }

  if (unitClass === 'spearman') {
    return (
      <group position={[0.38, 0.85, 0]} rotation={[0, 0, -0.15]}>
        <mesh>
          <cylinderGeometry args={[0.022, 0.022, 1.85, 6]} />
          <meshStandardMaterial color="#6b4c30" />
        </mesh>
        <mesh position={[0, 1.02, 0]}>
          <coneGeometry args={[0.08, 0.28, 5]} />
          <meshStandardMaterial color="#b7b5ae" metalness={0.75} roughness={0.3} />
        </mesh>
      </group>
    )
  }

  if (unitClass === 'scout') {
    return (
      <mesh position={[0.38, 0.67, 0]} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[0.055, 0.78, 0.05]} />
        <meshStandardMaterial color="#aaa7a0" metalness={0.72} roughness={0.35} />
      </mesh>
    )
  }

  return (
    <mesh position={[0.4, 0.76, 0]} rotation={[0, 0, -0.18]}>
      <boxGeometry args={[0.065, 0.95, 0.06]} />
      <meshStandardMaterial color="#b7b8b4" metalness={0.82} roughness={0.27} />
    </mesh>
  )
}

interface UnitPawnProps {
  unit: UnitState
  tile?: HexTile
  selected: boolean
  targeted: boolean
  current: boolean
  onClick: (unit: UnitState) => void
}

function UnitPawn({
  unit,
  tile,
  selected,
  targeted,
  current,
  onClick,
}: UnitPawnProps) {
  const [x, z] = axialToWorld(unit)
  const team = TEAM_META[unit.team]
  const bodyColor = unit.acted ? '#4c4a45' : team.color
  const facing = unit.team === 'ember' ? Math.PI : 0
  const hpPercent = Math.max(0, (unit.hp / unit.maxHp) * 100)

  return (
    <group
      position={[x, (tile?.elevation ?? 0) + 0.05, z]}
      rotation={[0, facing, 0]}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation()
        onClick(unit)
      }}
    >
      {(selected || targeted) && (
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.48, 0.62, 32]} />
          <meshBasicMaterial color={targeted ? '#e05d4f' : '#e6c76e'} transparent opacity={0.9} />
        </mesh>
      )}
      <mesh castShadow position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.24, 0.31, 0.82, 8]} />
        <meshStandardMaterial
          color={bodyColor}
          roughness={0.78}
          metalness={unit.unitClass === 'lord' ? 0.24 : 0.08}
        />
      </mesh>
      <mesh castShadow position={[0, 1.1, 0]}>
        <sphereGeometry args={[0.2, 16, 12]} />
        <meshStandardMaterial color="#b9a183" roughness={0.85} />
      </mesh>
      <mesh castShadow position={[0, 1.22, 0]}>
        <cylinderGeometry args={[0.22, 0.19, 0.25, 8]} />
        <meshStandardMaterial color="#585b58" metalness={0.65} roughness={0.38} />
      </mesh>
      {unit.unitClass === 'lord' && (
        <mesh position={[0, 1.42, 0]}>
          <cylinderGeometry args={[0.18, 0.22, 0.18, 6]} />
          <meshStandardMaterial color="#b7953e" metalness={0.78} roughness={0.3} />
        </mesh>
      )}
      <Weapon unitClass={unit.unitClass} />
      <Html
        position={[0, 1.78, 0]}
        center
        distanceFactor={10}
        style={{ pointerEvents: 'none' }}
      >
        <div className={`unit-tag ${current ? 'is-current' : ''}`}>
          <div className="unit-tag__line">
            <span>{unit.name}</span>
            <small>Niv. {unit.level}</small>
          </div>
          <div className="unit-tag__class">{CLASS_LABELS[unit.unitClass]}</div>
          <div className="unit-tag__health">
            <span style={{ width: `${hpPercent}%`, backgroundColor: team.glow }} />
          </div>
        </div>
      </Html>
    </group>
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
    <Canvas
      shadows
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      className="battlefield-canvas"
    >
      <color attach="background" args={['#151815']} />
      <fog attach="fog" args={['#151815', 12, 24]} />
      <OrthographicCamera makeDefault position={[9, 11, 10]} zoom={42} near={0.1} far={100} />
      <OrbitControls
        makeDefault
        target={[0, 0, 0]}
        enablePan
        enableRotate={false}
        minZoom={28}
        maxZoom={68}
        zoomSpeed={0.75}
      />
      <ambientLight intensity={0.85} color="#b9c1b0" />
      <hemisphereLight args={['#9ba89d', '#2c2118', 1.15]} />
      <directionalLight
        castShadow
        position={[-7, 12, 5]}
        intensity={2.4}
        color="#d9c9a9"
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
      />
      {tiles.map((tile) => (
        <HexMesh
          key={hexKey(tile)}
          tile={tile}
          reachable={reachable.has(hexKey(tile))}
          occupied={occupied.has(hexKey(tile))}
          onClick={onTileClick}
        />
      ))}
      {units
        .filter((unit) => unit.hp > 0)
        .map((unit) => (
          <UnitPawn
            key={unit.id}
            unit={unit}
            tile={tileByKey.get(hexKey(unit))}
            selected={unit.id === selectedUnitId}
            targeted={unit.id === targetUnitId}
            current={unit.team === currentTeam && !unit.acted}
            onClick={onUnitClick}
          />
        ))}
    </Canvas>
  )
}
