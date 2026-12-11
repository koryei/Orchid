/**
 * Compact route table for the AlloyDB API (`v1beta`).
 *
 * Every OpenAPI operation is one short row: `"<METHOD> <path> <operationId>"`.
 * `SDK_ENDPOINTS`, the SDK method names and the MCP tool catalogue are all
 * derived from these rows, which keeps the shipped bundle tiny.
 */
import { encodePathValue } from "./safety";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document, one row each. */
const ROWS: readonly string[] = [
  "DELETE /v1beta/{name} alloydb.projects.locations.operations.delete",
  "GET /v1beta/{name} alloydb.projects.locations.operations.get",
  "PATCH /v1beta/{name} alloydb.projects.locations.clusters.users.patch",
  "GET /v1beta/{name}/locations alloydb.projects.locations.list",
  "GET /v1beta/{name}/operations alloydb.projects.locations.operations.list",
  "POST /v1beta/{name}:cancel alloydb.projects.locations.operations.cancel",
  "POST /v1beta/{name}:failover alloydb.projects.locations.clusters.instances.failover",
  "POST /v1beta/{name}:injectFault alloydb.projects.locations.clusters.instances.injectFault",
  "POST /v1beta/{name}:promote alloydb.projects.locations.clusters.promote",
  "POST /v1beta/{name}:restart alloydb.projects.locations.clusters.instances.restart",
  "GET /v1beta/{parent}/backups alloydb.projects.locations.backups.list",
  "POST /v1beta/{parent}/backups alloydb.projects.locations.backups.create",
  "GET /v1beta/{parent}/clusters alloydb.projects.locations.clusters.list",
  "POST /v1beta/{parent}/clusters alloydb.projects.locations.clusters.create",
  "POST /v1beta/{parent}/clusters:createsecondary alloydb.projects.locations.clusters.createsecondary",
  "POST /v1beta/{parent}/clusters:restore alloydb.projects.locations.clusters.restore",
  "GET /v1beta/{parent}/connectionInfo alloydb.projects.locations.clusters.instances.getConnectionInfo",
  "GET /v1beta/{parent}/instances alloydb.projects.locations.clusters.instances.list",
  "POST /v1beta/{parent}/instances alloydb.projects.locations.clusters.instances.create",
  "POST /v1beta/{parent}/instances:createsecondary alloydb.projects.locations.clusters.instances.createsecondary",
  "GET /v1beta/{parent}/supportedDatabaseFlags alloydb.projects.locations.supportedDatabaseFlags.list",
  "GET /v1beta/{parent}/users alloydb.projects.locations.clusters.users.list",
  "POST /v1beta/{parent}/users alloydb.projects.locations.clusters.users.create",
  "POST /v1beta/{parent}:generateClientCertificate alloydb.projects.locations.clusters.generateClientCertificate",
];

/** Split one route row into its method, path template and operation id. */
function parseRow(row: string): EndpointSpec {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(parseRow);

/** Camel-case the resource path of an operation id (`projects.locations.list` -> `projectsLocationsList`). */
export function methodName(operationId: string): string {
  const [first = "", ...rest] = operationId.split(".").slice(1);
  return rest.reduce((name, part) => name + part.charAt(0).toUpperCase() + part.slice(1), first);
}

/** Short tool name for an operation id (`...clusters.instances.list` -> `clusters_instances_list`). */
export function toolName(operationId: string): string {
  return methodName(operationId)
    .replace(/^projectsLocations/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

/** True when the operation sends a JSON request body. */
export function hasBody(method: string, path: string): boolean {
  return method === "PATCH" || (method === "POST" && !path.endsWith(":cancel"));
}

/** Query parameter names that differ between the typed API and the wire format. */
const WIRE: Readonly<Record<string, string>> = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
};

/** Wire name of a query parameter (identity for most of them). */
export function wireName(key: string): string {
  return WIRE[key] ?? key;
}

/**
 * Fill every `{param}` of a path template with the same encoded resource name.
 *
 * The value is percent-encoded and rejected when it contains control bytes,
 * backslashes or dot segments (plain, encoded or double-encoded).
 */
export function expandPath(template: string, value: string): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    if (value.length === 0) {
      throw new Error(`Missing required path parameter "${key}" for ${template}`);
    }
    return encodePathValue(value);
  });
}

/** Path parameter names of an endpoint, in template order. */
export function pathParams(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Path parameters of every endpoint, keyed by operation id (used by the MCP schemas). */
export const ENDPOINT_PARAMS: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, pathParams(endpoint.path)])
);
