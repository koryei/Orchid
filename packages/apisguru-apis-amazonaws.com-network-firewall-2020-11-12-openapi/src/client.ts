/**
 * Zero-dependency TypeScript SDK for AWS Network Firewall (2020-11-12).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi.json`.
 *
 * The runtime is a compact operation table: one shared request pipeline from
 * `@factory/core` plus one generated method per operation, so the minified
 * gzipped bundle stays tiny while the public type surface stays documented.
 */
import {
  TableClient,
  expandRows,
  type ClientConfig,
  type EndpointSpec,
  type JsonObject,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/transport";
import { installOperations } from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/install";
import type { Operation } from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/types";
import { ROWS, type OperationId } from "./table";

export type {
  EndpointSpec,
  JsonObject,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/transport";
export type { Operation } from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/types";
export { NetworkFirewallApiError } from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/transport";

/** Typed method for every operation, keyed by its camelCase operation id. */
export type NetworkFirewallMethods = {
  [K in OperationId as Uncapitalize<K>]: (
    body?: JsonObject,
    options?: RequestOptions
  ) => Promise<JsonObject>;
};

/** Configuration for {@link NetworkFirewallClient}. */
export interface NetworkFirewallClientConfig extends ClientConfig {
  region?: string;
}

export const DEFAULT_REGION = "us-east-1";
export const TARGET_PREFIX = "NetworkFirewall_20201112";
export const DEFAULT_BASE_URL = `https://network-firewall.${DEFAULT_REGION}.amazonaws.com`;

const ENDPOINT_HOST = "network-firewall.";

/** Every operation of the table with its resolved path and description. */
const RESOLVED = expandRows(ROWS, TARGET_PREFIX);
const TABLE_ROWS = RESOLVED.map((row) => ({
  operationId: row.operationId,
  paginated: row.paginated,
}));

/** Every operation defined by the Network Firewall OpenAPI document. */
export const OPERATIONS: Operation[] = RESOLVED.map((row) => ({
  operationId: row.operationId,
  method: "POST",
  path: row.path,
  description: row.description,
}));

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = RESOLVED.map((row) => ({
  method: "POST",
  path: row.path,
  operationId: row.operationId,
}));

/** Looks up the operation metadata registered under `operationId`. */
export function getOperation(operationId: string): Operation | undefined {
  return OPERATIONS.find((operation) => operation.operationId === operationId);
}

/**
 * Client for the AWS Network Firewall API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in the
 * shared {@link TableClient} pipeline; every endpoint method is a thin typed
 * wrapper over the compact operation table. Hostile input is refused before
 * any network call: unsafe base URLs, header injection, prototype-polluting
 * payload keys and over-deep or oversized payloads.
 */
export class NetworkFirewallClient extends TableClient {
  constructor(config: NetworkFirewallClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    super(config, {
      baseUrl: config.baseUrl ?? `https://${ENDPOINT_HOST}${region}.amazonaws.com`,
      target: TARGET_PREFIX,
    });
  }
}

/** The generated operation methods merged onto {@link NetworkFirewallClient}. */
export interface NetworkFirewallClient extends NetworkFirewallMethods {}

installOperations(NetworkFirewallClient.prototype, TABLE_ROWS);

/** Creates a client with the given configuration. */
export function createClient(config: NetworkFirewallClientConfig = {}): NetworkFirewallClient {
  return new NetworkFirewallClient(config);
}
