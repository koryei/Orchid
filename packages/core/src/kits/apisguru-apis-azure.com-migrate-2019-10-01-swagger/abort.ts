/**
 * Abort helpers of the Azure Migrate V2 SDK. Kept in a leaf module so the
 * check re-reads the live signal state on every retry attempt instead of being
 * narrowed once by the type checker.
 */

/** Minimal shape of a request that can be cancelled by the caller. */
export interface Abortable {
  readonly signal?: AbortSignal;
}

/** True when the caller already aborted the request. */
export function isAborted(request: Abortable): boolean {
  return request.signal?.aborted === true;
}
