import type { Request, RequestHandler } from 'express'

/** The header a test request uses to say which Clerk user it is signed in as. */
export const SIGNED_IN_AS = 'x-test-clerk-user-id'

/*
 * Stands in for `@clerk/express` in tests, so the suite never calls Clerk:
 *   vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))
 * A request counts as signed in when it carries the SIGNED_IN_AS header.
 */

export function clerkMiddleware(): RequestHandler {
  return (_req, _res, next) => next()
}

export function getAuth(req: Request) {
  const userId = req.header(SIGNED_IN_AS)
  return userId ? { isAuthenticated: true, userId } : { isAuthenticated: false, userId: null }
}
