/**
 * Who may do what with a collector's content. These are pure rules about who is asking and what
 * they're asking for; routes load the records, then ask here.
 *
 * Accounts Step 4 builds the app's shared permission rules (owner, other collector, visitor,
 * admin), and these move into them then. Public plants (a later step) will add read-only access
 * for others, through a separate public view of the plant.
 */

/** Only the owner can view, change or delete a plant, its private details included. */
export function canManagePlant(collector: { id: string }, plant: { profileId: string }): boolean {
  return plant.profileId === collector.id
}
