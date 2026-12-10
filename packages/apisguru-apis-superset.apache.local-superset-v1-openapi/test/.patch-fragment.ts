import type { FetchLike } from "../src/client";

/** Build a fetch stub that always resolves with the given `Response`. */
export function stubFetch(response: Response): FetchLike {
  return async () => response;
}
