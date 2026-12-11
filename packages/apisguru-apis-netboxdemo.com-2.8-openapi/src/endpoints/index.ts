/**
 * Endpoint table index: expands the compact `[METHOD, path, operationId]` rows
 * into full {@link EndpointSpec} descriptors shared by the SDK and MCP server.
 */
import { CIRCUIT_ROWS } from "./part-4";
import { DCIM_ROWS } from "./part-1";
import { DCIM_EXTRAS_ROWS } from "./part-2";
import { IPAM_SECRETS_TENANCY_VIRT_ROWS } from "./part-3";
import type { EndpointRow, EndpointSpec } from "./types";

const ALL_ROWS: readonly EndpointRow[] = [
  ...CIRCUIT_ROWS,
  ...DCIM_ROWS,
  ...DCIM_EXTRAS_ROWS,
  ...IPAM_SECRETS_TENANCY_VIRT_ROWS,
];

/** Query parameters that are required or notable but not part of the generic list API. */
const EXTRA_QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  "dcim_connected-device_list": ["peer_device", "peer_interface"],
  dcim_devices_napalm: ["method"],
  dcim_racks_elevation: [
    "q",
    "face",
    "render",
    "unit_width",
    "unit_height",
    "legend_width",
    "exclude",
    "expand_devices",
    "include_images",
  ],
};

/** Query parameters accepted by every paginated list endpoint. */
const LIST_QUERY_PARAMS: readonly string[] = ["limit", "offset", "q"];

/** Methods that carry a JSON request body. */
const BODY_METHODS: ReadonlySet<string> = new Set(["POST", "PUT", "PATCH"]);

function pathParamsOf(path: string): readonly string[] {
  const out: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) out.push(name);
  }
  return out;
}

function toolNameOf(operationId: string): string {
  return operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function queryParamsOf(method: string, operationId: string): readonly string[] {
  const merged: string[] = [...(EXTRA_QUERY_PARAMS[operationId] ?? [])];
  if (method === "GET" && operationId.endsWith("_list")) {
    for (const name of LIST_QUERY_PARAMS) {
      if (!merged.includes(name)) merged.push(name);
    }
  }
  return merged;
}

function expand(row: EndpointRow): EndpointSpec {
  const [method, path, operationId] = row;
  return {
    method,
    path,
    operationId,
    name: toolNameOf(operationId),
    pathParams: pathParamsOf(path),
    queryParams: queryParamsOf(method, operationId),
    hasBody: BODY_METHODS.has(method),
    description: `${method} ${path} (${operationId})`,
  };
}

/** Every operation defined by the OpenAPI document, fully expanded. */
export const ENDPOINTS: readonly EndpointSpec[] = ALL_ROWS.map(expand);

/** Lookup of an endpoint by its OpenAPI operation id. */
export const ENDPOINTS_BY_OPERATION_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

export type { EndpointRow, EndpointSpec } from "./types";
