import { z } from 'zod'

// The answers many routes share. Each has a name (`.meta({ id })`) in the API's OpenAPI document,
// so code generated from it gets a type and a check for each.

/**
 * The errors of a request that was refused as invalid, as `z.flattenError` gives them:
 * `fieldErrors` explains each field that's wrong, and `formErrors` anything else, such as a field
 * that can't be changed.
 */
export const validationErrorsSchema = z
  .object({
    formErrors: z.array(z.string()),
    fieldErrors: z.record(z.string(), z.array(z.string()).optional()),
  })
  .meta({ id: 'ValidationErrors' })

/** The request was refused as invalid, and nothing was saved (HTTP 400). */
export const invalidSchema = z
  .object({ status: z.literal('invalid'), errors: validationErrorsSchema })
  .meta({ id: 'Invalid' })

/**
 * No such thing of the collector's (HTTP 404). Another collector's plant answers this too, so the
 * API never reveals that it exists.
 */
export const notFoundSchema = z.object({ status: z.literal('not-found') }).meta({ id: 'NotFound' })

/** The request has no valid Clerk session (HTTP 401). */
export const signedOutSchema = z
  .object({ status: z.literal('signed-out') })
  .meta({ id: 'SignedOut' })

/** Signed in, but Clerk's sign-up webhook hasn't created the collector's profile yet. */
export const profilePendingSchema = z
  .object({ status: z.literal('profile-pending') })
  .meta({ id: 'ProfilePending' })

/** The collector hasn't chosen a username yet, which every page of the app needs (HTTP 409). */
export const usernameRequiredSchema = z
  .object({ status: z.literal('username-required') })
  .meta({ id: 'UsernameRequired' })

/**
 * A request refused with only a message, such as a body that doesn't have the request's shape at
 * all.
 */
export const errorMessageSchema = z.object({ error: z.string() }).meta({ id: 'ErrorMessage' })
