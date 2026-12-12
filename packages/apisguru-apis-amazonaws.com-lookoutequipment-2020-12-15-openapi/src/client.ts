/**
 * Zero-dependency TypeScript SDK for Amazon Lookout for Equipment (2020-12-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose URL path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi.json`.
 *
 * The transport, retry policy, origin lock and per-operation methods are the
 * shared table-driven helpers of `@factory/core`; this module only declares the
 * service identity and the endpoint manifest.
 */
import {
  TableJsonClient,
  attachManifestMethods,
  type ManifestMethods,
  type PagingKeys,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi/table-client";
import type { LookoutEquipmentClientConfig } from "@factory/core/kits/apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi/client-core";
import { ENDPOINT_ROWS, PAGING_OPERATIONS, SERVICE_TARGET_PREFIX } from "./endpoints";

export { LookoutEquipmentApiError } from "@factory/core/kits/apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi/client-core";

export { SERVICE_TARGET_PREFIX, operationPath } from "./endpoints";

export type {
  ApiResponse,
  EndpointSpec,
  JsonObject,
  JsonValue,
  LookoutEquipmentClientConfig,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi/client-core";

/** Region of the default endpoint. */
export const DEFAULT_REGION = "us-east-1";

/** Default regional endpoint of the service. */
export const DEFAULT_BASE_URL = `https://lookoutequipment.${DEFAULT_REGION}.amazonaws.com`;

/** Pagination fields forwarded into the query string of a list operation. */
const PAGING_KEYS: PagingKeys = ["MaxResults", "NextToken"];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = ENDPOINT_ROWS.map((row) => ({
  method: "POST",
  path: row.path,
  operationId: row.operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Operation methods of the manifest, one camelCased method per endpoint. */
export interface LookoutEquipmentClient extends ManifestMethods<typeof ENDPOINT_ROWS> {}

/**
 * Client for the Amazon Lookout for Equipment API.
 *
 * Transport concerns (origin locking, header validation, timeouts, abort
 * signals, retry with backoff) live in `@factory/core` so each endpoint method
 * stays a thin, typed wrapper over the manifest.
 */
export class LookoutEquipmentClient {
  private readonly core: TableJsonClient;

  constructor(config: LookoutEquipmentClientConfig = {}) {
    this.core = new TableJsonClient(
      {
        region: DEFAULT_REGION,
        endpointHost: (region) => `https://lookoutequipment.${region}.amazonaws.com`,
        targetPrefix: SERVICE_TARGET_PREFIX,
      },
      config
    );
    Object.assign(
      this,
      attachManifestMethods(this.core, ENDPOINT_ROWS, PAGING_KEYS, PAGING_OPERATIONS)
    );
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return this.core.buildUrl(path);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: LookoutEquipmentClientConfig = {}): LookoutEquipmentClient {
  return new LookoutEquipmentClient(config);
}
