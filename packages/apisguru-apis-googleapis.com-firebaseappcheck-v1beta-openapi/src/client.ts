/**
 * Zero-dependency TypeScript SDK for the Firebase App Check API (`v1beta`).
 *
 * The transport, the endpoint table and the generated method surface live in
 * the shared `@factory/core` App Check kit, so this package only assembles
 * them into the public client.
 */
import { Transport } from "@factory/core/kits/apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi/transport";
import {
  ROUTES,
  installMethods,
  type OrchidClientMethods,
} from "@factory/core/kits/apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi/methods";
import type {
  ClientOptions,
  EndpointSpec,
} from "@factory/core/kits/apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi/types";

declare module "@factory/core/kits/apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi/transport" {
  interface Transport extends OrchidClientMethods {}
}

installMethods(Transport.prototype);

export {
  AbortError,
  ApiError,
  MAX_BODY_BYTES,
  MAX_BODY_DEPTH,
  MAX_RETRY_DELAY_MS,
  MAX_VALUE_LENGTH,
  assertSafeJson,
  assertSafeKey,
  isAbortError,
  parseRetryAfter,
  redactSecrets,
  serializeBody,
} from "@factory/core/kits/apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi/transport";

export type * from "@factory/core/kits/apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi/types";

/** 100% of the operations defined in the Firebase App Check OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => ({
  method: row.method,
  path: row.template,
  operationId: `firebaseappcheck.${row.name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/_/g, ".")}`,
}));

/**
 * Typed client for the Firebase App Check API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const token = await client.exchangeDebugToken(app, { debugToken: secret });
 */
export class OrchidClient extends Transport {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
