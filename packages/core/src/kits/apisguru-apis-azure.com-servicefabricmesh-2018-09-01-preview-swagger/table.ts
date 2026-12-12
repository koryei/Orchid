/**
 * The OpenAPI operation table shared by the SDK client and the MCP server.
 *
 * Every row is `[name, verb, path, extra?]` where `extra` marks an optional
 * payload: `b` = JSON request body, `q` = `tail` query parameter. The endpoint
 * manifest, the runtime method table and the MCP tool catalogue are all
 * derived from these rows, so no per-operation boilerplate is duplicated.
 */
import type { EndpointSpec } from "./types";

export type { EndpointSpec };

/** Compact operation row. */
export type Operation = readonly [name: string, verb: string, path: string, extra?: string];

const MESH = "/providers/Microsoft.ServiceFabricMesh";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const SUB_MESH = `${SUB}${MESH}`;
const RG_MESH = `${RG}${MESH}`;

const APPLICATIONS = `${RG_MESH}/applications`;
const APPLICATION = `${APPLICATIONS}/{applicationResourceName}`;
const SERVICES = `${APPLICATION}/services`;
const SERVICE = `${SERVICES}/{serviceResourceName}`;
const REPLICAS = `${SERVICE}/replicas`;
const REPLICA = `${REPLICAS}/{replicaName}`;
const GATEWAYS = `${RG_MESH}/gateways`;
const NETWORKS = `${RG_MESH}/networks`;
const SECRETS = `${RG_MESH}/secrets`;
const SECRET = `${SECRETS}/{secretResourceName}`;
const SECRET_VALUES = `${SECRET}/values`;
const SECRET_VALUE = `${SECRET_VALUES}/{secretValueResourceName}`;
const VOLUMES = `${RG_MESH}/volumes`;

/** 100% of the operations defined in the Service Fabric Mesh OpenAPI document. */
export const OPERATIONS: readonly Operation[] = [
  ["operationsList", "GET", `${MESH}/operations`],
  ["applicationListBySubscription", "GET", `${SUB_MESH}/applications`],
  ["gatewayListBySubscription", "GET", `${SUB_MESH}/gateways`],
  ["networkListBySubscription", "GET", `${SUB_MESH}/networks`],
  ["secretListBySubscription", "GET", `${SUB_MESH}/secrets`],
  ["volumeListBySubscription", "GET", `${SUB_MESH}/volumes`],
  ["applicationListByResourceGroup", "GET", APPLICATIONS],
  ["applicationDelete", "DELETE", APPLICATION],
  ["applicationGet", "GET", APPLICATION],
  ["applicationCreate", "PUT", APPLICATION, "b"],
  ["serviceList", "GET", SERVICES],
  ["serviceGet", "GET", SERVICE],
  ["serviceReplicaList", "GET", REPLICAS],
  ["serviceReplicaGet", "GET", REPLICA],
  ["codePackageGetContainerLogs", "GET", `${REPLICA}/codePackages/{codePackageName}/logs`, "q"],
  ["gatewayListByResourceGroup", "GET", GATEWAYS],
  ["gatewayDelete", "DELETE", `${GATEWAYS}/{gatewayResourceName}`],
  ["gatewayGet", "GET", `${GATEWAYS}/{gatewayResourceName}`],
  ["gatewayCreate", "PUT", `${GATEWAYS}/{gatewayResourceName}`, "b"],
  ["networkListByResourceGroup", "GET", NETWORKS],
  ["networkDelete", "DELETE", `${NETWORKS}/{networkResourceName}`],
  ["networkGet", "GET", `${NETWORKS}/{networkResourceName}`],
  ["networkCreate", "PUT", `${NETWORKS}/{networkResourceName}`, "b"],
  ["secretListByResourceGroup", "GET", SECRETS],
  ["secretDelete", "DELETE", SECRET],
  ["secretGet", "GET", SECRET],
  ["secretCreate", "PUT", SECRET, "b"],
  ["secretValueList", "GET", SECRET_VALUES],
  ["secretValueDelete", "DELETE", SECRET_VALUE],
  ["secretValueGet", "GET", SECRET_VALUE],
  ["secretValueCreate", "PUT", SECRET_VALUE, "b"],
  ["secretValueListValue", "POST", `${SECRET_VALUE}/list_value`],
  ["volumeListByResourceGroup", "GET", VOLUMES],
  ["volumeDelete", "DELETE", `${VOLUMES}/{volumeResourceName}`],
  ["volumeGet", "GET", `${VOLUMES}/{volumeResourceName}`],
  ["volumeCreate", "PUT", `${VOLUMES}/{volumeResourceName}`, "b"],
];

/** Every operation, expanded into method, path and operationId. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** Lookup of one operation by its SDK method name. */
export const BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((entry) => [entry.operationId, entry])
);

/** A snake_case MCP tool name derived from a camelCase operationId. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}
