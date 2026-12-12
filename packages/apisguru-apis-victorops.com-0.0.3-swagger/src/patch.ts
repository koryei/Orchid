/**
 * Extra helpers layered on top of the generated client surface.
 */
import { OrchidClient, type ClientOptions } from "./http";

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
