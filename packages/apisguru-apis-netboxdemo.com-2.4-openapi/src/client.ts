/**
 * Zero-dependency TypeScript SDK for the NetBox API
 * (`apisguru-apis-netboxdemo.com-2.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted input (base URL, path parameters, query values, headers,
 * JSON bodies, tokens) passes through the pure guards in `./guard`.
 */
import { isAborted } from "./signal";
import { assertHeader, assertHeaders, assertQueryValue, assertSafePayload, assertSameOrigin, encodePathValue, hasControlChars, redact } from "./guard";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON payload accepted as a request body. */
export type JsonBody = Record<string, unknown> | readonly unknown[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent in the `Authorization` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Longest single backoff wait in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters accepted by a generated operation method. */
export interface OperationParams {
  /** Values substituted into `{name}` path segments. */
  path?: Record<string, string | number>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: JsonBody;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a single attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

const DEFAULT_BASE_URL = "http://netboxdemo.com/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_DETAIL_CHARS = 200;

/**
 * Operation table generated from the OpenAPI document: `METHOD path operationId`
 * encoded as `METHOD|path|operationId` triples in one string.
 */
const OPERATIONS = [
  "GET|/circuits/_choices/|circuits__choices_list",
  "GET|/circuits/_choices/{id}/|circuits__choices_read",
  "GET|/circuits/circuit-terminations/|circuits_circuit-terminations_list",
  "POST|/circuits/circuit-terminations/|circuits_circuit-terminations_create",
  "DELETE|/circuits/circuit-terminations/{id}/|circuits_circuit-terminations_delete",
  "GET|/circuits/circuit-terminations/{id}/|circuits_circuit-terminations_read",
  "PATCH|/circuits/circuit-terminations/{id}/|circuits_circuit-terminations_partial_update",
  "PUT|/circuits/circuit-terminations/{id}/|circuits_circuit-terminations_update",
  "GET|/circuits/circuit-types/|circuits_circuit-types_list",
  "POST|/circuits/circuit-types/|circuits_circuit-types_create",
  "DELETE|/circuits/circuit-types/{id}/|circuits_circuit-types_delete",
  "GET|/circuits/circuit-types/{id}/|circuits_circuit-types_read",
  "PATCH|/circuits/circuit-types/{id}/|circuits_circuit-types_partial_update",
  "PUT|/circuits/circuit-types/{id}/|circuits_circuit-types_update",
  "GET|/circuits/circuits/|circuits_circuits_list",
  "POST|/circuits/circuits/|circuits_circuits_create",
  "DELETE|/circuits/circuits/{id}/|circuits_circuits_delete",
  "GET|/circuits/circuits/{id}/|circuits_circuits_read",
  "PATCH|/circuits/circuits/{id}/|circuits_circuits_partial_update",
  "PUT|/circuits/circuits/{id}/|circuits_circuits_update",
  "GET|/circuits/providers/|circuits_providers_list",
  "POST|/circuits/providers/|circuits_providers_create",
  "DELETE|/circuits/providers/{id}/|circuits_providers_delete",
  "GET|/circuits/providers/{id}/|circuits_providers_read",
  "PATCH|/circuits/providers/{id}/|circuits_providers_partial_update",
  "PUT|/circuits/providers/{id}/|circuits_providers_update",
  "GET|/circuits/providers/{id}/graphs/|circuits_providers_graphs",
  "GET|/dcim/_choices/|dcim__choices_list",
  "GET|/dcim/_choices/{id}/|dcim__choices_read",
  "GET|/dcim/connected-device/|dcim_connected-device_list",
  "GET|/dcim/console-connections/|dcim_console-connections_list",
  "GET|/dcim/console-port-templates/|dcim_console-port-templates_list",
  "POST|/dcim/console-port-templates/|dcim_console-port-templates_create",
  "DELETE|/dcim/console-port-templates/{id}/|dcim_console-port-templates_delete",
  "GET|/dcim/console-port-templates/{id}/|dcim_console-port-templates_read",
  "PATCH|/dcim/console-port-templates/{id}/|dcim_console-port-templates_partial_update",
  "PUT|/dcim/console-port-templates/{id}/|dcim_console-port-templates_update",
  "GET|/dcim/console-ports/|dcim_console-ports_list",
  "POST|/dcim/console-ports/|dcim_console-ports_create",
  "DELETE|/dcim/console-ports/{id}/|dcim_console-ports_delete",
  "GET|/dcim/console-ports/{id}/|dcim_console-ports_read",
  "PATCH|/dcim/console-ports/{id}/|dcim_console-ports_partial_update",
  "PUT|/dcim/console-ports/{id}/|dcim_console-ports_update",
  "GET|/dcim/console-server-port-templates/|dcim_console-server-port-templates_list",
  "POST|/dcim/console-server-port-templates/|dcim_console-server-port-templates_create",
  "DELETE|/dcim/console-server-port-templates/{id}/|dcim_console-server-port-templates_delete",
  "GET|/dcim/console-server-port-templates/{id}/|dcim_console-server-port-templates_read",
  "PATCH|/dcim/console-server-port-templates/{id}/|dcim_console-server-port-templates_partial_update",
  "PUT|/dcim/console-server-port-templates/{id}/|dcim_console-server-port-templates_update",
  "GET|/dcim/console-server-ports/|dcim_console-server-ports_list",
  "POST|/dcim/console-server-ports/|dcim_console-server-ports_create",
  "DELETE|/dcim/console-server-ports/{id}/|dcim_console-server-ports_delete",
  "GET|/dcim/console-server-ports/{id}/|dcim_console-server-ports_read",
  "PATCH|/dcim/console-server-ports/{id}/|dcim_console-server-ports_partial_update",
  "PUT|/dcim/console-server-ports/{id}/|dcim_console-server-ports_update",
  "GET|/dcim/device-bay-templates/|dcim_device-bay-templates_list",
  "POST|/dcim/device-bay-templates/|dcim_device-bay-templates_create",
  "DELETE|/dcim/device-bay-templates/{id}/|dcim_device-bay-templates_delete",
  "GET|/dcim/device-bay-templates/{id}/|dcim_device-bay-templates_read",
  "PATCH|/dcim/device-bay-templates/{id}/|dcim_device-bay-templates_partial_update",
  "PUT|/dcim/device-bay-templates/{id}/|dcim_device-bay-templates_update",
  "GET|/dcim/device-bays/|dcim_device-bays_list",
  "POST|/dcim/device-bays/|dcim_device-bays_create",
  "DELETE|/dcim/device-bays/{id}/|dcim_device-bays_delete",
  "GET|/dcim/device-bays/{id}/|dcim_device-bays_read",
  "PATCH|/dcim/device-bays/{id}/|dcim_device-bays_partial_update",
  "PUT|/dcim/device-bays/{id}/|dcim_device-bays_update",
  "GET|/dcim/device-roles/|dcim_device-roles_list",
  "POST|/dcim/device-roles/|dcim_device-roles_create",
  "DELETE|/dcim/device-roles/{id}/|dcim_device-roles_delete",
  "GET|/dcim/device-roles/{id}/|dcim_device-roles_read",
  "PATCH|/dcim/device-roles/{id}/|dcim_device-roles_partial_update",
  "PUT|/dcim/device-roles/{id}/|dcim_device-roles_update",
  "GET|/dcim/device-types/|dcim_device-types_list",
  "POST|/dcim/device-types/|dcim_device-types_create",
  "DELETE|/dcim/device-types/{id}/|dcim_device-types_delete",
  "GET|/dcim/device-types/{id}/|dcim_device-types_read",
  "PATCH|/dcim/device-types/{id}/|dcim_device-types_partial_update",
  "PUT|/dcim/device-types/{id}/|dcim_device-types_update",
  "GET|/dcim/devices/|dcim_devices_list",
  "POST|/dcim/devices/|dcim_devices_create",
  "DELETE|/dcim/devices/{id}/|dcim_devices_delete",
  "GET|/dcim/devices/{id}/|dcim_devices_read",
  "PATCH|/dcim/devices/{id}/|dcim_devices_partial_update",
  "PUT|/dcim/devices/{id}/|dcim_devices_update",
  "GET|/dcim/devices/{id}/napalm/|dcim_devices_napalm",
  "GET|/dcim/interface-connections/|dcim_interface-connections_list",
  "POST|/dcim/interface-connections/|dcim_interface-connections_create",
  "DELETE|/dcim/interface-connections/{id}/|dcim_interface-connections_delete",
  "GET|/dcim/interface-connections/{id}/|dcim_interface-connections_read",
  "PATCH|/dcim/interface-connections/{id}/|dcim_interface-connections_partial_update",
  "PUT|/dcim/interface-connections/{id}/|dcim_interface-connections_update",
  "GET|/dcim/interface-templates/|dcim_interface-templates_list",
  "POST|/dcim/interface-templates/|dcim_interface-templates_create",
  "DELETE|/dcim/interface-templates/{id}/|dcim_interface-templates_delete",
  "GET|/dcim/interface-templates/{id}/|dcim_interface-templates_read",
  "PATCH|/dcim/interface-templates/{id}/|dcim_interface-templates_partial_update",
  "PUT|/dcim/interface-templates/{id}/|dcim_interface-templates_update",
  "GET|/dcim/interfaces/|dcim_interfaces_list",
  "POST|/dcim/interfaces/|dcim_interfaces_create",
  "DELETE|/dcim/interfaces/{id}/|dcim_interfaces_delete",
  "GET|/dcim/interfaces/{id}/|dcim_interfaces_read",
  "PATCH|/dcim/interfaces/{id}/|dcim_interfaces_partial_update",
  "PUT|/dcim/interfaces/{id}/|dcim_interfaces_update",
  "GET|/dcim/interfaces/{id}/graphs/|dcim_interfaces_graphs",
  "GET|/dcim/inventory-items/|dcim_inventory-items_list",
  "POST|/dcim/inventory-items/|dcim_inventory-items_create",
  "DELETE|/dcim/inventory-items/{id}/|dcim_inventory-items_delete",
  "GET|/dcim/inventory-items/{id}/|dcim_inventory-items_read",
  "PATCH|/dcim/inventory-items/{id}/|dcim_inventory-items_partial_update",
  "PUT|/dcim/inventory-items/{id}/|dcim_inventory-items_update",
  "GET|/dcim/manufacturers/|dcim_manufacturers_list",
  "POST|/dcim/manufacturers/|dcim_manufacturers_create",
  "DELETE|/dcim/manufacturers/{id}/|dcim_manufacturers_delete",
  "GET|/dcim/manufacturers/{id}/|dcim_manufacturers_read",
  "PATCH|/dcim/manufacturers/{id}/|dcim_manufacturers_partial_update",
  "PUT|/dcim/manufacturers/{id}/|dcim_manufacturers_update",
  "GET|/dcim/platforms/|dcim_platforms_list",
  "POST|/dcim/platforms/|dcim_platforms_create",
  "DELETE|/dcim/platforms/{id}/|dcim_platforms_delete",
  "GET|/dcim/platforms/{id}/|dcim_platforms_read",
  "PATCH|/dcim/platforms/{id}/|dcim_platforms_partial_update",
  "PUT|/dcim/platforms/{id}/|dcim_platforms_update",
  "GET|/dcim/power-connections/|dcim_power-connections_list",
  "GET|/dcim/power-outlet-templates/|dcim_power-outlet-templates_list",
  "POST|/dcim/power-outlet-templates/|dcim_power-outlet-templates_create",
  "DELETE|/dcim/power-outlet-templates/{id}/|dcim_power-outlet-templates_delete",
  "GET|/dcim/power-outlet-templates/{id}/|dcim_power-outlet-templates_read",
  "PATCH|/dcim/power-outlet-templates/{id}/|dcim_power-outlet-templates_partial_update",
  "PUT|/dcim/power-outlet-templates/{id}/|dcim_power-outlet-templates_update",
  "GET|/dcim/power-outlets/|dcim_power-outlets_list",
  "POST|/dcim/power-outlets/|dcim_power-outlets_create",
  "DELETE|/dcim/power-outlets/{id}/|dcim_power-outlets_delete",
  "GET|/dcim/power-outlets/{id}/|dcim_power-outlets_read",
  "PATCH|/dcim/power-outlets/{id}/|dcim_power-outlets_partial_update",
  "PUT|/dcim/power-outlets/{id}/|dcim_power-outlets_update",
  "GET|/dcim/power-port-templates/|dcim_power-port-templates_list",
  "POST|/dcim/power-port-templates/|dcim_power-port-templates_create",
  "DELETE|/dcim/power-port-templates/{id}/|dcim_power-port-templates_delete",
  "GET|/dcim/power-port-templates/{id}/|dcim_power-port-templates_read",
  "PATCH|/dcim/power-port-templates/{id}/|dcim_power-port-templates_partial_update",
  "PUT|/dcim/power-port-templates/{id}/|dcim_power-port-templates_update",
  "GET|/dcim/power-ports/|dcim_power-ports_list",
  "POST|/dcim/power-ports/|dcim_power-ports_create",
  "DELETE|/dcim/power-ports/{id}/|dcim_power-ports_delete",
  "GET|/dcim/power-ports/{id}/|dcim_power-ports_read",
  "PATCH|/dcim/power-ports/{id}/|dcim_power-ports_partial_update",
  "PUT|/dcim/power-ports/{id}/|dcim_power-ports_update",
  "GET|/dcim/rack-groups/|dcim_rack-groups_list",
  "POST|/dcim/rack-groups/|dcim_rack-groups_create",
  "DELETE|/dcim/rack-groups/{id}/|dcim_rack-groups_delete",
  "GET|/dcim/rack-groups/{id}/|dcim_rack-groups_read",
  "PATCH|/dcim/rack-groups/{id}/|dcim_rack-groups_partial_update",
  "PUT|/dcim/rack-groups/{id}/|dcim_rack-groups_update",
  "GET|/dcim/rack-reservations/|dcim_rack-reservations_list",
  "POST|/dcim/rack-reservations/|dcim_rack-reservations_create",
  "DELETE|/dcim/rack-reservations/{id}/|dcim_rack-reservations_delete",
  "GET|/dcim/rack-reservations/{id}/|dcim_rack-reservations_read",
  "PATCH|/dcim/rack-reservations/{id}/|dcim_rack-reservations_partial_update",
  "PUT|/dcim/rack-reservations/{id}/|dcim_rack-reservations_update",
  "GET|/dcim/rack-roles/|dcim_rack-roles_list",
  "POST|/dcim/rack-roles/|dcim_rack-roles_create",
  "DELETE|/dcim/rack-roles/{id}/|dcim_rack-roles_delete",
  "GET|/dcim/rack-roles/{id}/|dcim_rack-roles_read",
  "PATCH|/dcim/rack-roles/{id}/|dcim_rack-roles_partial_update",
  "PUT|/dcim/rack-roles/{id}/|dcim_rack-roles_update",
  "GET|/dcim/racks/|dcim_racks_list",
  "POST|/dcim/racks/|dcim_racks_create",
  "DELETE|/dcim/racks/{id}/|dcim_racks_delete",
  "GET|/dcim/racks/{id}/|dcim_racks_read",
  "PATCH|/dcim/racks/{id}/|dcim_racks_partial_update",
  "PUT|/dcim/racks/{id}/|dcim_racks_update",
  "GET|/dcim/racks/{id}/units/|dcim_racks_units",
  "GET|/dcim/regions/|dcim_regions_list",
  "POST|/dcim/regions/|dcim_regions_create",
  "DELETE|/dcim/regions/{id}/|dcim_regions_delete",
  "GET|/dcim/regions/{id}/|dcim_regions_read",
  "PATCH|/dcim/regions/{id}/|dcim_regions_partial_update",
  "PUT|/dcim/regions/{id}/|dcim_regions_update",
  "GET|/dcim/sites/|dcim_sites_list",
  "POST|/dcim/sites/|dcim_sites_create",
  "DELETE|/dcim/sites/{id}/|dcim_sites_delete",
  "GET|/dcim/sites/{id}/|dcim_sites_read",
  "PATCH|/dcim/sites/{id}/|dcim_sites_partial_update",
  "PUT|/dcim/sites/{id}/|dcim_sites_update",
  "GET|/dcim/sites/{id}/graphs/|dcim_sites_graphs",
  "GET|/dcim/virtual-chassis/|dcim_virtual-chassis_list",
  "POST|/dcim/virtual-chassis/|dcim_virtual-chassis_create",
  "DELETE|/dcim/virtual-chassis/{id}/|dcim_virtual-chassis_delete",
  "GET|/dcim/virtual-chassis/{id}/|dcim_virtual-chassis_read",
  "PATCH|/dcim/virtual-chassis/{id}/|dcim_virtual-chassis_partial_update",
  "PUT|/dcim/virtual-chassis/{id}/|dcim_virtual-chassis_update",
  "GET|/extras/_choices/|extras__choices_list",
  "GET|/extras/_choices/{id}/|extras__choices_read",
  "GET|/extras/config-contexts/|extras_config-contexts_list",
  "POST|/extras/config-contexts/|extras_config-contexts_create",
  "DELETE|/extras/config-contexts/{id}/|extras_config-contexts_delete",
  "GET|/extras/config-contexts/{id}/|extras_config-contexts_read",
  "PATCH|/extras/config-contexts/{id}/|extras_config-contexts_partial_update",
  "PUT|/extras/config-contexts/{id}/|extras_config-contexts_update",
  "GET|/extras/export-templates/|extras_export-templates_list",
  "POST|/extras/export-templates/|extras_export-templates_create",
  "DELETE|/extras/export-templates/{id}/|extras_export-templates_delete",
  "GET|/extras/export-templates/{id}/|extras_export-templates_read",
  "PATCH|/extras/export-templates/{id}/|extras_export-templates_partial_update",
  "PUT|/extras/export-templates/{id}/|extras_export-templates_update",
  "GET|/extras/graphs/|extras_graphs_list",
  "POST|/extras/graphs/|extras_graphs_create",
  "DELETE|/extras/graphs/{id}/|extras_graphs_delete",
  "GET|/extras/graphs/{id}/|extras_graphs_read",
  "PATCH|/extras/graphs/{id}/|extras_graphs_partial_update",
  "PUT|/extras/graphs/{id}/|extras_graphs_update",
  "GET|/extras/image-attachments/|extras_image-attachments_list",
  "POST|/extras/image-attachments/|extras_image-attachments_create",
  "DELETE|/extras/image-attachments/{id}/|extras_image-attachments_delete",
  "GET|/extras/image-attachments/{id}/|extras_image-attachments_read",
  "PATCH|/extras/image-attachments/{id}/|extras_image-attachments_partial_update",
  "PUT|/extras/image-attachments/{id}/|extras_image-attachments_update",
  "GET|/extras/object-changes/|extras_object-changes_list",
  "GET|/extras/object-changes/{id}/|extras_object-changes_read",
  "GET|/extras/recent-activity/|extras_recent-activity_list",
  "GET|/extras/recent-activity/{id}/|extras_recent-activity_read",
  "GET|/extras/tags/|extras_tags_list",
  "POST|/extras/tags/|extras_tags_create",
  "DELETE|/extras/tags/{id}/|extras_tags_delete",
  "GET|/extras/tags/{id}/|extras_tags_read",
  "PATCH|/extras/tags/{id}/|extras_tags_partial_update",
  "PUT|/extras/tags/{id}/|extras_tags_update",
  "GET|/extras/topology-maps/|extras_topology-maps_list",
  "POST|/extras/topology-maps/|extras_topology-maps_create",
  "DELETE|/extras/topology-maps/{id}/|extras_topology-maps_delete",
  "GET|/extras/topology-maps/{id}/|extras_topology-maps_read",
  "PATCH|/extras/topology-maps/{id}/|extras_topology-maps_partial_update",
  "PUT|/extras/topology-maps/{id}/|extras_topology-maps_update",
  "GET|/extras/topology-maps/{id}/render/|extras_topology-maps_render",
  "GET|/ipam/_choices/|ipam__choices_list",
  "GET|/ipam/_choices/{id}/|ipam__choices_read",
  "GET|/ipam/aggregates/|ipam_aggregates_list",
  "POST|/ipam/aggregates/|ipam_aggregates_create",
  "DELETE|/ipam/aggregates/{id}/|ipam_aggregates_delete",
  "GET|/ipam/aggregates/{id}/|ipam_aggregates_read",
  "PATCH|/ipam/aggregates/{id}/|ipam_aggregates_partial_update",
  "PUT|/ipam/aggregates/{id}/|ipam_aggregates_update",
  "GET|/ipam/ip-addresses/|ipam_ip-addresses_list",
  "POST|/ipam/ip-addresses/|ipam_ip-addresses_create",
  "DELETE|/ipam/ip-addresses/{id}/|ipam_ip-addresses_delete",
  "GET|/ipam/ip-addresses/{id}/|ipam_ip-addresses_read",
  "PATCH|/ipam/ip-addresses/{id}/|ipam_ip-addresses_partial_update",
  "PUT|/ipam/ip-addresses/{id}/|ipam_ip-addresses_update",
  "GET|/ipam/prefixes/|ipam_prefixes_list",
  "POST|/ipam/prefixes/|ipam_prefixes_create",
  "DELETE|/ipam/prefixes/{id}/|ipam_prefixes_delete",
  "GET|/ipam/prefixes/{id}/|ipam_prefixes_read",
  "PATCH|/ipam/prefixes/{id}/|ipam_prefixes_partial_update",
  "PUT|/ipam/prefixes/{id}/|ipam_prefixes_update",
  "GET|/ipam/prefixes/{id}/available-ips/|ipam_prefixes_available-ips_read",
  "POST|/ipam/prefixes/{id}/available-ips/|ipam_prefixes_available-ips_create",
  "GET|/ipam/prefixes/{id}/available-prefixes/|ipam_prefixes_available-prefixes_read",
  "POST|/ipam/prefixes/{id}/available-prefixes/|ipam_prefixes_available-prefixes_create",
  "GET|/ipam/rirs/|ipam_rirs_list",
  "POST|/ipam/rirs/|ipam_rirs_create",
  "DELETE|/ipam/rirs/{id}/|ipam_rirs_delete",
  "GET|/ipam/rirs/{id}/|ipam_rirs_read",
  "PATCH|/ipam/rirs/{id}/|ipam_rirs_partial_update",
  "PUT|/ipam/rirs/{id}/|ipam_rirs_update",
  "GET|/ipam/roles/|ipam_roles_list",
  "POST|/ipam/roles/|ipam_roles_create",
  "DELETE|/ipam/roles/{id}/|ipam_roles_delete",
  "GET|/ipam/roles/{id}/|ipam_roles_read",
  "PATCH|/ipam/roles/{id}/|ipam_roles_partial_update",
  "PUT|/ipam/roles/{id}/|ipam_roles_update",
  "GET|/ipam/services/|ipam_services_list",
  "POST|/ipam/services/|ipam_services_create",
  "DELETE|/ipam/services/{id}/|ipam_services_delete",
  "GET|/ipam/services/{id}/|ipam_services_read",
  "PATCH|/ipam/services/{id}/|ipam_services_partial_update",
  "PUT|/ipam/services/{id}/|ipam_services_update",
  "GET|/ipam/vlan-groups/|ipam_vlan-groups_list",
  "POST|/ipam/vlan-groups/|ipam_vlan-groups_create",
  "DELETE|/ipam/vlan-groups/{id}/|ipam_vlan-groups_delete",
  "GET|/ipam/vlan-groups/{id}/|ipam_vlan-groups_read",
  "PATCH|/ipam/vlan-groups/{id}/|ipam_vlan-groups_partial_update",
  "PUT|/ipam/vlan-groups/{id}/|ipam_vlan-groups_update",
  "GET|/ipam/vlans/|ipam_vlans_list",
  "POST|/ipam/vlans/|ipam_vlans_create",
  "DELETE|/ipam/vlans/{id}/|ipam_vlans_delete",
  "GET|/ipam/vlans/{id}/|ipam_vlans_read",
  "PATCH|/ipam/vlans/{id}/|ipam_vlans_partial_update",
  "PUT|/ipam/vlans/{id}/|ipam_vlans_update",
  "GET|/ipam/vrfs/|ipam_vrfs_list",
  "POST|/ipam/vrfs/|ipam_vrfs_create",
  "DELETE|/ipam/vrfs/{id}/|ipam_vrfs_delete",
  "GET|/ipam/vrfs/{id}/|ipam_vrfs_read",
  "PATCH|/ipam/vrfs/{id}/|ipam_vrfs_partial_update",
  "PUT|/ipam/vrfs/{id}/|ipam_vrfs_update",
  "GET|/secrets/_choices/|secrets__choices_list",
  "GET|/secrets/_choices/{id}/|secrets__choices_read",
  "GET|/secrets/generate-rsa-key-pair/|secrets_generate-rsa-key-pair_list",
  "POST|/secrets/get-session-key/|secrets_get-session-key_create",
  "GET|/secrets/secret-roles/|secrets_secret-roles_list",
  "POST|/secrets/secret-roles/|secrets_secret-roles_create",
  "DELETE|/secrets/secret-roles/{id}/|secrets_secret-roles_delete",
  "GET|/secrets/secret-roles/{id}/|secrets_secret-roles_read",
  "PATCH|/secrets/secret-roles/{id}/|secrets_secret-roles_partial_update",
  "PUT|/secrets/secret-roles/{id}/|secrets_secret-roles_update",
  "GET|/secrets/secrets/|secrets_secrets_list",
  "POST|/secrets/secrets/|secrets_secrets_create",
  "DELETE|/secrets/secrets/{id}/|secrets_secrets_delete",
  "GET|/secrets/secrets/{id}/|secrets_secrets_read",
  "PATCH|/secrets/secrets/{id}/|secrets_secrets_partial_update",
  "PUT|/secrets/secrets/{id}/|secrets_secrets_update",
  "GET|/tenancy/_choices/|tenancy__choices_list",
  "GET|/tenancy/_choices/{id}/|tenancy__choices_read",
  "GET|/tenancy/tenant-groups/|tenancy_tenant-groups_list",
  "POST|/tenancy/tenant-groups/|tenancy_tenant-groups_create",
  "DELETE|/tenancy/tenant-groups/{id}/|tenancy_tenant-groups_delete",
  "GET|/tenancy/tenant-groups/{id}/|tenancy_tenant-groups_read",
  "PATCH|/tenancy/tenant-groups/{id}/|tenancy_tenant-groups_partial_update",
  "PUT|/tenancy/tenant-groups/{id}/|tenancy_tenant-groups_update",
  "GET|/tenancy/tenants/|tenancy_tenants_list",
  "POST|/tenancy/tenants/|tenancy_tenants_create",
  "DELETE|/tenancy/tenants/{id}/|tenancy_tenants_delete",
  "GET|/tenancy/tenants/{id}/|tenancy_tenants_read",
  "PATCH|/tenancy/tenants/{id}/|tenancy_tenants_partial_update",
  "PUT|/tenancy/tenants/{id}/|tenancy_tenants_update",
  "GET|/virtualization/_choices/|virtualization__choices_list",
  "GET|/virtualization/_choices/{id}/|virtualization__choices_read",
  "GET|/virtualization/cluster-groups/|virtualization_cluster-groups_list",
  "POST|/virtualization/cluster-groups/|virtualization_cluster-groups_create",
  "DELETE|/virtualization/cluster-groups/{id}/|virtualization_cluster-groups_delete",
  "GET|/virtualization/cluster-groups/{id}/|virtualization_cluster-groups_read",
  "PATCH|/virtualization/cluster-groups/{id}/|virtualization_cluster-groups_partial_update",
  "PUT|/virtualization/cluster-groups/{id}/|virtualization_cluster-groups_update",
  "GET|/virtualization/cluster-types/|virtualization_cluster-types_list",
  "POST|/virtualization/cluster-types/|virtualization_cluster-types_create",
  "DELETE|/virtualization/cluster-types/{id}/|virtualization_cluster-types_delete",
  "GET|/virtualization/cluster-types/{id}/|virtualization_cluster-types_read",
  "PATCH|/virtualization/cluster-types/{id}/|virtualization_cluster-types_partial_update",
  "PUT|/virtualization/cluster-types/{id}/|virtualization_cluster-types_update",
  "GET|/virtualization/clusters/|virtualization_clusters_list",
  "POST|/virtualization/clusters/|virtualization_clusters_create",
  "DELETE|/virtualization/clusters/{id}/|virtualization_clusters_delete",
  "GET|/virtualization/clusters/{id}/|virtualization_clusters_read",
  "PATCH|/virtualization/clusters/{id}/|virtualization_clusters_partial_update",
  "PUT|/virtualization/clusters/{id}/|virtualization_clusters_update",
  "GET|/virtualization/interfaces/|virtualization_interfaces_list",
  "POST|/virtualization/interfaces/|virtualization_interfaces_create",
  "DELETE|/virtualization/interfaces/{id}/|virtualization_interfaces_delete",
  "GET|/virtualization/interfaces/{id}/|virtualization_interfaces_read",
  "PATCH|/virtualization/interfaces/{id}/|virtualization_interfaces_partial_update",
  "PUT|/virtualization/interfaces/{id}/|virtualization_interfaces_update",
  "GET|/virtualization/virtual-machines/|virtualization_virtual-machines_list",
  "POST|/virtualization/virtual-machines/|virtualization_virtual-machines_create",
  "DELETE|/virtualization/virtual-machines/{id}/|virtualization_virtual-machines_delete",
  "GET|/virtualization/virtual-machines/{id}/|virtualization_virtual-machines_read",
  "PATCH|/virtualization/virtual-machines/{id}/|virtualization_virtual-machines_partial_update",
  "PUT|/virtualization/virtual-machines/{id}/|virtualization_virtual-machines_update",
] as const;

function decodeOperations(table: readonly string[]): EndpointSpec[] {
  return table.map((entry) => {
    const [method = "", path = "", operationId = ""] = entry.split("|");
    return { method, path, operationId };
  });
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = decodeOperations(OPERATIONS);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function normalizeBaseUrl(value: string): URL {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Unsupported protocol");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("URL credentials are not allowed");
  }
  return url;
}

/** Short, sanitised, credential-free description of an upstream error body. */
function describeBody(body: unknown, secrets: readonly string[]): string {
  let text: string;
  if (typeof body === "string") {
    text = body;
  } else if (body === undefined) {
    text = "";
  } else {
    text = JSON.stringify(body) ?? "";
  }
  const flat = text.replace(/[\r\n\t]+/g, " ").trim();
  return redact(flat.slice(0, MAX_DETAIL_CHARS), secrets);
}

/**
 * Typed client for the NetBox API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.NETBOX_TOKEN });
 * const sites = await client.request("GET", "/dcim/sites/", { query: { limit: 10 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = base.origin;
    if (options.token !== undefined && hasControlChars(options.token)) {
      throw new Error("Invalid token");
    }
    this.token = options.token;
    this.headers = assertHeaders(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/\s/.test(path) || path.includes("\\")) {
      throw new Error("Illegal characters in request path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = assertSameOrigin(new URL(`${base}${relative}`), this.origin);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(assertQueryValue(key, key), assertQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Expand `{name}` path placeholders with encoded parameter values. */
  expandPath(path: string, params: Record<string, string | number> = {}): string {
    return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(value);
    });
  }

  /** Execute any operation in {@link SDK_ENDPOINTS}. */
  async request<T = unknown>(
    method: string,
    path: string,
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    if (!/^[A-Za-z]+$/.test(method)) {
      throw new Error("Invalid HTTP method");
    }
    if (params.body !== undefined) {
      assertSafePayload(params.body);
    }
    const target = this.expandPath(path, params.path);
    const url = this.buildUrl(target, params.query);
    const upperMethod = method.toUpperCase();
    const callerSignal = options.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(callerSignal)) {
        throw new DOMException("Aborted", "AbortError");
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeader(key, value), value);
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${assertHeader("Authorization", this.token)}`);
        }
        let payload: string | undefined;
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const detail = describeBody(parsed, this.secretList());
        const suffix = detail.length > 0 ? `: ${detail}` : "";
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${target}${suffix}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(callerSignal)) {
          throw error;
        }
        if (timedOut) {
          if (attempt < this.maxRetries) {
            await sleep(this.backoff(attempt));
            continue;
          }
          throw new TimeoutError(this.timeoutMs);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.backoff(attempt));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${upperMethod} ${target}`);
  }

  /** Invoke one endpoint from {@link SDK_ENDPOINTS} by its operation id. */
  async callOperation<T = unknown>(
    operationId: string,
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, params, options);
  }

  private secretList(): readonly string[] {
    const secrets: string[] = [];
    if (this.token !== undefined) {
      secrets.push(this.token);
    }
    for (const value of Object.values(this.headers)) {
      if (value.length >= 4) {
        secrets.push(value);
      }
    }
    return secrets;
  }

  private backoff(attempt: number): number {
    const exponential = this.baseDelayMs * 2 ** attempt;
    const jitter = Math.floor(Math.random() * Math.max(1, this.baseDelayMs));
    return Math.min(exponential + jitter, this.maxDelayMs);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxDelayMs);
    }
    return this.backoff(attempt);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
