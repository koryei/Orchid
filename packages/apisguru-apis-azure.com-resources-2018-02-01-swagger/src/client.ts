/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API (2018-02-01).
 * Uses only Web Standards: fetch, URL and AbortController.
 *
 * Every operation is one row in the route table. The request pipeline, the
 * hardening guards, the retry policy and the token cache live in
 * `@factory/core`; this file only names the API defaults and installs one
 * method per table row.
 */
import {
  ArmClient,
  type KitClientOptions,
  type RequestInput,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/client";
import type {
  ResourceManagementApi,
  SdkEndpoint,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/types";
import { ROWS } from "./rows.js";

export {
  ApiError,
  assertSafeHeader,
  assertSafePayload,
  buildPath,
  parseRetryAfter,
  redactSecrets,
  sanitizePathParam,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/guards";

export type {
  ClientOptions,
  OAuthToken,
  RequestInput,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/types";

export type { ResourceManagementApi } from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/types";

export { ROWS, type RouteRow } from "./rows.js";

/** Manifest of every supported (method, path) pair. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROWS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.name,
}));

/** API root and version of the OpenAPI document. */
const DEFAULTS = { baseUrl: "https://management.azure.com", apiVersion: "2018-02-01" } as const;

/** Azure Resource Management client with one typed method per route row. */
export class ResourceManagementClient extends ArmClient {
  constructor(options: KitClientOptions = {}) {
    super(options, DEFAULTS);
  }
}

/** Typed surface of every operation, derived from the route table. */
export interface ResourceManagementClient extends ResourceManagementApi {}

const proto = ResourceManagementClient.prototype as unknown as Record<
  string,
  (input?: RequestInput) => Promise<unknown>
>;
for (const row of ROWS) {
  proto[row.name] = function (this: ArmClient, input?: RequestInput): Promise<unknown> {
    return this.request(row.method, row.path, input);
  };
}

/** Convenience factory mirroring `new ResourceManagementClient(options)`. */
export function createClient(options: KitClientOptions = {}): ResourceManagementClient {
  return new ResourceManagementClient(options);
}
