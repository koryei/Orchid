/**
 * Abort plumbing shared by the SDK surface and its chaos tests.
 *
 * `RequestOptions` is defined in `client.ts` next to the request pipeline;
 * this module re-exports it so callers can import the option type (and the
 * abort classifier) without depending on the whole client module.
 */
export type { RequestOptions } from "./client";

/**
 * Is the given value the abort error raised when an `AbortSignal` fires?
 *
 * Web-standard runtimes disagree on the exact message, so both the DOM name
 * and the Node/Bun wording are recognised.
 */
export function isAbortError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return error.name === "AbortError" || error.message === "The operation was aborted.";
}
