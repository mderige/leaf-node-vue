<script setup lang="ts">
import {
  GREENHOUSE_SHELVES,
  type GreenhouseSlot,
  type ShelfTier,
  type ShelvingUnit,
} from '@leaf-node/shared'
import GreenhouseSlotCard from './GreenhouseSlotCard.vue'

/**
 * The List view: the greenhouse's 12 slots as cards, laid out like the shelves (two shelving
 * units either side of the aisle, each with an upper and a lower tier of 3). It's also the way to
 * use the greenhouse by keyboard and screen reader.
 */
defineProps<{
  /** The occupied slots, by slot number. */
  slotsByNumber: ReadonlyMap<number, GreenhouseSlot>
  editing: boolean
  /** The slot whose plant the panel shows, if any. */
  selectedSlotNumber: number | null
}>()

const emit = defineEmits<{
  select: [slotNumber: number]
  add: [slotNumber: number]
  remove: [slotNumber: number]
}>()

const UNIT_NAMES: Record<ShelvingUnit, string> = {
  left: 'Left shelving unit',
  right: 'Right shelving unit',
}
const TIER_NAMES: Record<ShelfTier, string> = { upper: 'Upper tier', lower: 'Lower tier' }
</script>

<template>
  <div class="grid gap-6 md:grid-cols-2 md:gap-10">
    <section
      v-for="{ unit, tiers } in GREENHOUSE_SHELVES"
      :key="unit"
      :aria-labelledby="`shelving-${unit}`"
      class="rounded-2xl bg-forest-900/50 p-4 ring-1 ring-ivory/10 sm:p-5"
    >
      <h2 :id="`shelving-${unit}`" class="mb-4 text-sm font-medium text-ivory/80">
        {{ UNIT_NAMES[unit] }}
      </h2>
      <div class="space-y-5">
        <div v-for="{ tier, slotNumbers } in tiers" :key="tier">
          <h3 class="mb-2 text-xs tracking-wide text-ivory/70 uppercase">{{ TIER_NAMES[tier] }}</h3>
          <ul
            class="grid grid-cols-3 gap-2 sm:gap-3"
            :aria-label="`${UNIT_NAMES[unit]}, ${TIER_NAMES[tier]}`"
          >
            <li v-for="slotNumber in slotNumbers" :key="slotNumber">
              <GreenhouseSlotCard
                :slot-number="slotNumber"
                :placed="slotsByNumber.get(slotNumber)"
                :editing="editing"
                :selected="selectedSlotNumber === slotNumber"
                @select="emit('select', $event)"
                @add="emit('add', $event)"
                @remove="emit('remove', $event)"
              />
            </li>
          </ul>
          <!-- The shelf board the pots stand on -->
          <div
            class="mt-2 h-2 rounded-full bg-wood shadow-[0_3px_6px_rgb(0_0_0/0.35)]"
            aria-hidden="true"
          />
        </div>
      </div>
    </section>
  </div>
</template>
