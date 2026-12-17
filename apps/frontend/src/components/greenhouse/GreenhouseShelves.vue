<script setup lang="ts">
import type { GreenhouseSlot } from '@leaf-node/shared'
import { GREENHOUSE_SHELF, TIER_NAMES } from '@/lib/greenhouseShelf'
import GreenhouseSlotCard from './GreenhouseSlotCard.vue'

/**
 * The List view: the greenhouse's 12 slots as cards, laid out like the shelf (a top and a bottom
 * tier of 6, left to right). It's also the way to use the greenhouse by keyboard and screen
 * reader.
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
</script>

<template>
  <section
    aria-label="The shelf"
    class="space-y-6 rounded-2xl bg-forest-900/50 p-4 ring-1 ring-ivory/10 sm:p-5"
  >
    <div v-for="{ tier, slotNumbers } in GREENHOUSE_SHELF" :key="tier">
      <h2 :id="`shelf-${tier}`" class="mb-2 text-sm font-medium text-ivory/80">
        {{ TIER_NAMES[tier] }}
      </h2>
      <!-- Six across from medium screens; on phones each tier wraps into two rows of 3. -->
      <ul
        class="grid grid-cols-3 gap-2 sm:gap-3 md:grid-cols-6"
        :aria-labelledby="`shelf-${tier}`"
        :data-tier="tier"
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
  </section>
</template>
