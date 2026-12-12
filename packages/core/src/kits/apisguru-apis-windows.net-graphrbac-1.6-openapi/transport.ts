/**
 * Transport helper: resolves the fetch implementation used by one client.
 */
import type { FetchLike } from "./models.js";

/** Resolve the fetch implementation to use (injected wins, else the global). */
export function resolveFetch(injected?: FetchLike): FetchLike {
  return injected ?? ((input, init) => fetch(input, init));
}
