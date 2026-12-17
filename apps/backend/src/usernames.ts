/**
 * The availability rules for usernames that only the server applies. The format rule is shared
 * with the frontend (`usernameSchema`).
 */

/**
 * The form a username is compared in: uniqueness, reserved and retired names all ignore letter
 * case. The database applies the same rule with `lower()`, which agrees for the ASCII characters
 * a username may contain.
 */
export function usernameKey(username: string): string {
  return username.toLowerCase()
}

/**
 * Names nobody can choose, in lowercase: names that could pass for part of the site, for Leaf Node
 * itself or for its staff, and words that read like a missing or removed account. Profile links
 * sit under `/collectors/`, so a username never clashes with one of the app's own pages.
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  // Part of the site
  'api',
  'me',
  'www',
  // Leaf Node itself
  'help',
  'support',
  'about',
  'leafnode',
  'leaf-node',
  // Staff and system roles
  'admin',
  'administrator',
  'moderator',
  'staff',
  'root',
  'system',
  // Placeholder-looking names
  'deleted',
  'anonymous',
  'null',
  'undefined',
])

/** Whether a username is reserved, ignoring letter case. */
export function isReservedUsername(username: string): boolean {
  return RESERVED_USERNAMES.has(usernameKey(username))
}
