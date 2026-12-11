import { OrchidClient } from "./client";
import type { ClientOptions } from "./types";

/**
 * Convenience factory mirroring `new OrchidClient(options)`.
 *
 * Kept in its own module so callers that only need the class never pull the
 * factory into their bundle.
 */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
