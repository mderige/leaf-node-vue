import { and, desc, eq } from 'drizzle-orm'
import type { CareLogEntry, CareLogEntryValues } from '@leaf-node/shared'
import type { Database } from './db/client.ts'
import { careLogEntries, type CareLogEntryRow } from './db/schema.ts'

/**
 * Each plant's care log. Callers must have checked that the collector owns the plant
 * (`requireOwnedPlant`). Every change returns the plant's whole log, so its order is decided here
 * only: newest date first, and within a day the entry added last first.
 */

function toCareLogEntry(row: CareLogEntryRow): CareLogEntry {
  return { id: row.id, type: row.type, occurredOn: row.occurredOn, note: row.note }
}

export async function listCareLog(db: Database, plantId: string): Promise<CareLogEntry[]> {
  const rows = await db
    .select()
    .from(careLogEntries)
    .where(eq(careLogEntries.plantId, plantId))
    .orderBy(desc(careLogEntries.occurredOn), desc(careLogEntries.createdAt))
  return rows.map(toCareLogEntry)
}

/** Adds an entry to the plant's care log and returns the log. */
export async function addCareLogEntry(
  db: Database,
  plantId: string,
  values: CareLogEntryValues,
): Promise<CareLogEntry[]> {
  await db.insert(careLogEntries).values({ ...values, plantId })
  return listCareLog(db, plantId)
}

/**
 * Replaces an entry's type, date and note, and returns the log; null if the entry isn't one of
 * the plant's.
 */
export async function updateCareLogEntry(
  db: Database,
  plantId: string,
  entryId: string,
  values: CareLogEntryValues,
): Promise<CareLogEntry[] | null> {
  const updated = await db
    .update(careLogEntries)
    .set(values)
    .where(and(eq(careLogEntries.id, entryId), eq(careLogEntries.plantId, plantId)))
    .returning({ id: careLogEntries.id })
  return updated.length > 0 ? listCareLog(db, plantId) : null
}

/** Deletes an entry and returns the log left; null if the entry isn't one of the plant's. */
export async function deleteCareLogEntry(
  db: Database,
  plantId: string,
  entryId: string,
): Promise<CareLogEntry[] | null> {
  const deleted = await db
    .delete(careLogEntries)
    .where(and(eq(careLogEntries.id, entryId), eq(careLogEntries.plantId, plantId)))
    .returning({ id: careLogEntries.id })
  return deleted.length > 0 ? listCareLog(db, plantId) : null
}
