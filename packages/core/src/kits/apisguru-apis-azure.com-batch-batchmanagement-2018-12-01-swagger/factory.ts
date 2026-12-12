/** Convenience factory mirroring `new OrchidClient(options)`. */
import { OrchidClient } from "./client";
import type { ClientOptions } from "./types";

/**
 * Build a client with the given options.
 *
 * Kept in its own module so callers that only need the class never pull the
 * factory into their bundle.
 */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
