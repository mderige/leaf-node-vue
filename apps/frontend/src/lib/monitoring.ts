/**
 * Reports a problem the collector didn't cause but we should know about, such as the 3D view
 * failing to start.
 *
 * Sentry isn't set up in the frontend yet, so for now this only logs to the console. When it is,
 * this becomes `Sentry.captureException(error ?? new Error(message), { tags })`, and every caller
 * is reported without changing.
 */
export function reportProblem(
  message: string,
  { error, tags }: { error?: unknown; tags: Record<string, string> },
) {
  console.warn(`[monitoring] ${message}`, tags, error ?? '')
}
