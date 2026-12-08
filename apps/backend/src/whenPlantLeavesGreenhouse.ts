import type { Database } from './db/client.ts'
import type { PlantRow } from './db/schema.ts'

/**
 * What a "when a plant leaves the greenhouse" step is given: the transaction saving the layout,
 * and the plant leaving it. A step does its work through `tx`, so it's saved together with the
 * layout, or not at all.
 */
export interface PlantLeavingGreenhouse {
  tx: Database
  plant: PlantRow
}

/**
 * One step to run when a saved layout takes a plant off its shelf. Throwing refuses the whole
 * save: the transaction rolls back and the layout stays as it was.
 */
export type WhenPlantLeavesGreenhouseStep = (leaving: PlantLeavingGreenhouse) => Promise<void>

/**
 * The steps that run, in this order, for every plant that was in the saved layout and isn't in
 * the newly saved one, inside the same all-or-nothing transaction as the save. They don't run for
 * plants that left the collection some other way (deleted, or sold to someone else).
 *
 * Empty for now. Live Plant Telemetry adds its steps here (unfeaturing the plant and disconnecting
 * its sensor) without changing the greenhouse code.
 */
export const WHEN_PLANT_LEAVES_GREENHOUSE: readonly WhenPlantLeavesGreenhouseStep[] = []
