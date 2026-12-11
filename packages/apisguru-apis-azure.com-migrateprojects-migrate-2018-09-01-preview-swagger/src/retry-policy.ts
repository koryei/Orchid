import { computeBackoff, parseRetryAfter } from "./retry";

/** Delay before retrying a response: `Retry-After` when present, else backoff. */
export function retryDelayFor(
  response: Response,
  attempt: number,
  baseDelayMs = 50,
  now: number = Date.now()
): number {
  return computeBackoff(attempt, baseDelayMs, parseRetryAfter(response.headers.get("Retry-After"), now));
}
