<script setup lang="ts">
import {
  ARMCHAIR,
  BACK_WALL_Z,
  FRONT_WALL_Z,
  LEFT_WALL_X,
  RIGHT_WALL_X,
  ROOM,
  RUG,
  SHELF,
  SHELF_CENTRE_Z,
  SIDE_TABLE,
  WINDOWS,
  type Vec3,
} from '@/lib/greenhouse3d/layout'
import type { SceneAssets } from './sceneAssets'

/**
 * The greenhouse's sunroom, built in code from simple shapes: a wooden floor, warm walls and
 * ceiling, a wall of big windows on the right with a bright backdrop beyond, the wooden shelf
 * against the back wall, and the only decor: a rug, an armchair and a side table. Soft shadow
 * patches stand in for real-time shadows. Nothing here responds to the pointer, so clicking it
 * clears the selection like empty space.
 */
defineProps<{ assets: SceneAssets }>()

interface Part {
  position: Vec3
  scale: Vec3
  /** Turn around the upright axis, in radians. */
  turn?: number
}

const { width, depth, ceilingHeight } = ROOM
const QUARTER = Math.PI / 2

// ---------------------------------------------------------------------------------------------
// Walls, floor and ceiling. Upright panes face the room: turned a quarter to face the sides.
// ---------------------------------------------------------------------------------------------

const windowHeight = WINDOWS.headHeight - WINDOWS.sillHeight
const windowLength = WINDOWS.toZ - WINDOWS.fromZ
const aboveWindows = ceilingHeight - WINDOWS.headHeight

const walls: Part[] = [
  { position: [0, ceilingHeight / 2, BACK_WALL_Z], scale: [width, ceilingHeight, 1] },
  {
    position: [0, ceilingHeight / 2, FRONT_WALL_Z],
    scale: [width, ceilingHeight, 1],
    turn: Math.PI,
  },
  {
    position: [LEFT_WALL_X, ceilingHeight / 2, 0],
    scale: [depth, ceilingHeight, 1],
    turn: QUARTER,
  },
  // The window wall: below the sill, above the windows, and either side of them
  {
    position: [RIGHT_WALL_X, WINDOWS.sillHeight / 2, 0],
    scale: [depth, WINDOWS.sillHeight, 1],
    turn: -QUARTER,
  },
  {
    position: [RIGHT_WALL_X, WINDOWS.headHeight + aboveWindows / 2, 0],
    scale: [depth, aboveWindows, 1],
    turn: -QUARTER,
  },
  ...[
    [BACK_WALL_Z, WINDOWS.fromZ],
    [WINDOWS.toZ, FRONT_WALL_Z],
  ].map(([from = 0, to = 0]): Part => ({
    position: [RIGHT_WALL_X, WINDOWS.sillHeight + windowHeight / 2, (from + to) / 2],
    scale: [to - from, windowHeight, 1],
    turn: -QUARTER,
  })),
]

/** Skirting boards along the foot of the walls, in the forest-green accent. */
const skirting: Part[] = [
  { position: [0, 0.05, BACK_WALL_Z + 0.01], scale: [width, 0.1, 0.02] },
  { position: [LEFT_WALL_X + 0.01, 0.05, 0], scale: [0.02, 0.1, depth] },
  { position: [RIGHT_WALL_X - 0.01, 0.05, 0], scale: [0.02, 0.1, depth] },
]

// ---------------------------------------------------------------------------------------------
// The windows: glass panes between upright frames, a sill, and the world outside
// ---------------------------------------------------------------------------------------------

const paneLength = windowLength / WINDOWS.paneCount
const windowMiddleY = WINDOWS.sillHeight + windowHeight / 2
const FRAME = 0.07

const panes: Part[] = Array.from({ length: WINDOWS.paneCount }, (_, index) => ({
  position: [RIGHT_WALL_X - 0.02, windowMiddleY, WINDOWS.fromZ + paneLength * (index + 0.5)],
  scale: [paneLength, windowHeight, 1],
  turn: -QUARTER,
}))

const windowFrames: Part[] = [
  // Uprights at each end and between the panes
  ...Array.from({ length: WINDOWS.paneCount + 1 }, (_, index): Part => ({
    position: [RIGHT_WALL_X - 0.03, windowMiddleY, WINDOWS.fromZ + paneLength * index],
    scale: [FRAME, windowHeight, FRAME],
  })),
  // The head, a rail across the upper lights, and the deeper sill
  { position: [RIGHT_WALL_X - 0.03, WINDOWS.headHeight, 0], scale: [FRAME, FRAME, windowLength] },
  { position: [RIGHT_WALL_X - 0.03, 1.95, 0], scale: [0.05, 0.04, windowLength] },
  {
    position: [RIGHT_WALL_X - 0.08, WINDOWS.sillHeight, 0],
    scale: [0.16, 0.05, windowLength + 0.1],
  },
]

/** A big bright backdrop outside, seen only through the windows. */
const outdoor: Part = { position: [RIGHT_WALL_X + 2, 1.6, 0], scale: [14, 4, 1], turn: -QUARTER }

// ---------------------------------------------------------------------------------------------
// The shelf: two side panels, two boards, a back rail and a plinth
// ---------------------------------------------------------------------------------------------

const innerWidth = SHELF.width - 2 * SHELF.sideThickness
const shelfParts: Part[] = [
  ...[-1, 1].map((side): Part => ({
    position: [
      SHELF.centreX + side * (SHELF.width / 2 - SHELF.sideThickness / 2),
      SHELF.height / 2,
      SHELF_CENTRE_Z,
    ],
    scale: [SHELF.sideThickness, SHELF.height, SHELF.depth],
  })),
  ...Object.values(SHELF.tierHeights).map((height): Part => ({
    position: [SHELF.centreX, height - SHELF.boardThickness / 2, SHELF_CENTRE_Z],
    scale: [innerWidth, SHELF.boardThickness, SHELF.depth],
  })),
  {
    position: [SHELF.centreX, SHELF.height - 0.04, SHELF.backZ + 0.01],
    scale: [innerWidth, 0.08, 0.02],
  },
  {
    position: [SHELF.centreX, 0.05, SHELF.backZ + SHELF.depth - 0.03],
    scale: [innerWidth, 0.1, 0.02],
  },
]

// ---------------------------------------------------------------------------------------------
// The armchair and the side table, each built facing the room and then turned into place
// ---------------------------------------------------------------------------------------------

const armchairFabric: Part[] = [
  // Base, seat cushion, back and arms
  { position: [0, 0.24, 0], scale: [ARMCHAIR.width, 0.28, ARMCHAIR.depth] },
  { position: [0, 0.42, 0.06], scale: [ARMCHAIR.width - 0.26, 0.08, ARMCHAIR.depth - 0.2] },
  {
    position: [0, 0.62, -ARMCHAIR.depth / 2 + 0.08],
    scale: [ARMCHAIR.width, ARMCHAIR.height - 0.34, 0.16],
  },
  ...[-1, 1].map((side): Part => ({
    position: [side * (ARMCHAIR.width / 2 - 0.065), 0.51, 0.02],
    scale: [0.13, 0.26, ARMCHAIR.depth - 0.04],
  })),
]
const armchairLegs: Part[] = [-1, 1].flatMap((x) =>
  [-1, 1].map((z): Part => ({
    position: [x * (ARMCHAIR.width / 2 - 0.05), 0.05, z * (ARMCHAIR.depth / 2 - 0.05)],
    scale: [0.05, 0.1, 0.05],
  })),
)

const sideTable: Part[] = [
  // Top, central leg and foot
  {
    position: [0, SIDE_TABLE.height - 0.015, 0],
    scale: [SIDE_TABLE.width, 0.03, SIDE_TABLE.depth],
  },
  { position: [0, SIDE_TABLE.height / 2, 0], scale: [0.05, SIDE_TABLE.height, 0.05] },
  { position: [0, 0.01, 0], scale: [0.3, 0.02, 0.3] },
]

/** Soft patches on the floor under the shelf and the furniture. */
const shadows: Part[] = [
  {
    position: [SHELF.centreX, 0.006, SHELF_CENTRE_Z + 0.05],
    scale: [SHELF.width + 0.5, 1, SHELF.depth + 0.45],
  },
  {
    position: [ARMCHAIR.centre[0], 0.006, ARMCHAIR.centre[1]],
    scale: [ARMCHAIR.width + 0.45, 1, ARMCHAIR.depth + 0.45],
    turn: ARMCHAIR.turn,
  },
  {
    position: [SIDE_TABLE.centre[0], 0.006, SIDE_TABLE.centre[1]],
    scale: [SIDE_TABLE.width + 0.3, 1, SIDE_TABLE.depth + 0.3],
  },
]
</script>

<template>
  <TresGroup name="sunroom">
    <TresMesh
      :geometry="assets.geometries.unitFlat"
      :material="assets.materials.floor"
      :scale="[width, 1, depth]"
    />
    <TresMesh
      :geometry="assets.geometries.unitFlat"
      :material="assets.materials.ceiling"
      :position="[0, ceilingHeight, 0]"
      :rotation="[Math.PI, 0, 0]"
      :scale="[width, 1, depth]"
    />
    <TresMesh
      v-for="(part, index) in walls"
      :key="`wall-${index}`"
      :geometry="assets.geometries.unitPane"
      :material="assets.materials.wall"
      :position="part.position"
      :rotation="[0, part.turn ?? 0, 0]"
      :scale="part.scale"
    />
    <TresMesh
      v-for="(part, index) in [...skirting, ...windowFrames]"
      :key="`accent-${index}`"
      :geometry="assets.geometries.unitBox"
      :material="assets.materials.accent"
      :position="part.position"
      :scale="part.scale"
    />
    <TresMesh
      :geometry="assets.geometries.unitPane"
      :material="assets.materials.outdoor"
      :position="outdoor.position"
      :rotation="[0, outdoor.turn ?? 0, 0]"
      :scale="outdoor.scale"
    />

    <TresMesh
      v-for="(part, index) in shelfParts"
      :key="`shelf-${index}`"
      :geometry="assets.geometries.unitBox"
      :material="assets.materials.wood"
      :position="part.position"
      :scale="part.scale"
    />

    <TresMesh
      :geometry="assets.geometries.unitFlat"
      :material="assets.materials.rug"
      :position="[RUG.centre[0], 0.004, RUG.centre[1]]"
      :scale="[RUG.width, 1, RUG.depth]"
    />

    <TresGroup
      :position="[ARMCHAIR.centre[0], 0, ARMCHAIR.centre[1]]"
      :rotation="[0, ARMCHAIR.turn, 0]"
    >
      <TresMesh
        v-for="(part, index) in armchairFabric"
        :key="`armchair-${index}`"
        :geometry="assets.geometries.unitBox"
        :material="assets.materials.armchair"
        :position="part.position"
        :scale="part.scale"
      />
      <TresMesh
        v-for="(part, index) in armchairLegs"
        :key="`leg-${index}`"
        :geometry="assets.geometries.unitBox"
        :material="assets.materials.darkWood"
        :position="part.position"
        :scale="part.scale"
      />
    </TresGroup>

    <TresGroup :position="[SIDE_TABLE.centre[0], 0, SIDE_TABLE.centre[1]]">
      <TresMesh
        v-for="(part, index) in sideTable"
        :key="`table-${index}`"
        :geometry="assets.geometries.unitCylinder"
        :material="assets.materials.darkWood"
        :position="part.position"
        :scale="part.scale"
      />
    </TresGroup>

    <TresMesh
      v-for="(part, index) in shadows"
      :key="`shadow-${index}`"
      :geometry="assets.geometries.unitFlat"
      :material="assets.materials.shadow"
      :position="part.position"
      :rotation="[0, part.turn ?? 0, 0]"
      :scale="part.scale"
    />

    <!-- Drawn last, as see-through glass -->
    <TresMesh
      v-for="(part, index) in panes"
      :key="`pane-${index}`"
      :geometry="assets.geometries.unitPane"
      :material="assets.materials.glass"
      :position="part.position"
      :rotation="[0, part.turn ?? 0, 0]"
      :scale="part.scale"
    />
  </TresGroup>
</template>
