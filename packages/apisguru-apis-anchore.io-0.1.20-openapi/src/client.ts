/**
 * Zero-dependency TypeScript SDK for the Anchore Engine API
 * (`apisguru-apis-anchore.io-0.1.20-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The whole API surface lives in one compact {@link ROUTES} table of
 * `"METHOD /path"` rows. The typed method surface is a TypeScript interface that
 * is erased at build time, and the runtime methods are generated from the table
 * by `install`, so each path string appears in the bundle exactly once.
 *
 * Transport, retry, hardening and route dispatch live in `@factory/core`, so
 * this package only declares its endpoint table and its typed surface.
 */
import type { OrchidApi } from "./sdk";
import { ROUTES } from "./endpoints";
import { parseRoute } from "./routes";
import { AnchoreTransport } from "@factory/core/kits/apisguru-apis-anchore.io-0.1.20-openapi/transport";
import { install } from "@factory/core/kits/apisguru-apis-anchore.io-0.1.20-openapi/sdk";

export * from "./types";
export { parseRetryAfter } from "@factory/core/kits/apisguru-apis-anchore.io-0.1.20-openapi/transport";
export type { EndpointSpec } from "./types";

/**
 * Typed client for the Anchore Engine API.
 *
 * The class body only declares the operation surface; transport, hardening and
 * retry are inherited from the shared Anchore transport in `@factory/core`.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.ANCHORE_TOKEN });
 * const status = await client.getStatus();
 */
export class OrchidClient extends AnchoreTransport {}

/**
 * The generated operation methods are declared in type space by
 * {@link OrchidApi} and installed on the prototype from the route table.
 */
export interface OrchidClient extends OrchidApi {}

install(OrchidClient.prototype, ROUTES);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly import("./types").EndpointSpec[] = ROUTES.map(parseRoute);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: import("./types").ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
