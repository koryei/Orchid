/**
 * Public SDK entry of the MariaDB kit: the request engine merged with the
 * typed method surface of every OpenAPI operation.
 */
import { OrchidClient as Base } from "./client-impl";
import type { OrchidClient as Surface } from "./client-surface";
import type { ClientOptions } from "./api-params";

export { ApiError } from "./client-impl";
export { SDK_ENDPOINTS } from "./table";

/** Typed client: the runtime engine plus one method per OpenAPI operation. */
export type OrchidClient = Base & Surface;

/** Constructor of the typed client. */
export const OrchidClient: new (options?: ClientOptions) => OrchidClient =
  Base as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
