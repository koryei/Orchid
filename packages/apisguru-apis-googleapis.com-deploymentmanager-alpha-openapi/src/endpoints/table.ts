/**
 * Every operation of the Cloud Deployment Manager V2 (alpha) OpenAPI document,
 * as one short table row: `[method, path, operationId]`.
 *
 * The table is the single source of truth for `SDK_ENDPOINTS` (client) and
 * `MCP_TOOLS` (MCP server), which are both built from it with a loop.
 */

/** Row shape: `[METHOD, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Shared path prefix of every operation in the document. */
export const API_PREFIX = "/deploymentmanager/alpha/projects/{project}/global";

const COMPOSITE_TYPES = "/compositeTypes";
const COMPOSITE_TYPE = "/compositeTypes/{compositeType}";
const DEPLOYMENTS = "/deployments";
const DEPLOYMENT = "/deployments/{deployment}";
const DEPLOYMENT_RESOURCE = "/deployments/{resource}";

/** 100% of the OpenAPI operations (33 rows). */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", COMPOSITE_TYPES, "deploymentmanager.compositeTypes.list"],
  ["POST", COMPOSITE_TYPES, "deploymentmanager.compositeTypes.insert"],
  ["DELETE", COMPOSITE_TYPE, "deploymentmanager.compositeTypes.delete"],
  ["GET", COMPOSITE_TYPE, "deploymentmanager.compositeTypes.get"],
  ["PATCH", COMPOSITE_TYPE, "deploymentmanager.compositeTypes.patch"],
  ["PUT", COMPOSITE_TYPE, "deploymentmanager.compositeTypes.update"],

  ["GET", DEPLOYMENTS, "deploymentmanager.deployments.list"],
  ["POST", DEPLOYMENTS, "deploymentmanager.deployments.insert"],
  ["DELETE", DEPLOYMENT, "deploymentmanager.deployments.delete"],
  ["GET", DEPLOYMENT, "deploymentmanager.deployments.get"],
  ["PATCH", DEPLOYMENT, "deploymentmanager.deployments.patch"],
  ["PUT", DEPLOYMENT, "deploymentmanager.deployments.update"],
  ["POST", `${DEPLOYMENT}/cancelPreview`, "deploymentmanager.deployments.cancelPreview"],
  ["POST", `${DEPLOYMENT}/stop`, "deploymentmanager.deployments.stop"],
  ["GET", `${DEPLOYMENT_RESOURCE}/getIamPolicy`, "deploymentmanager.deployments.getIamPolicy"],
  ["POST", `${DEPLOYMENT_RESOURCE}/setIamPolicy`, "deploymentmanager.deployments.setIamPolicy"],
  ["POST", `${DEPLOYMENT_RESOURCE}/testIamPermissions`, "deploymentmanager.deployments.testIamPermissions"],

  ["GET", `${DEPLOYMENT}/manifests`, "deploymentmanager.manifests.list"],
  ["GET", `${DEPLOYMENT}/manifests/{manifest}`, "deploymentmanager.manifests.get"],
  ["GET", `${DEPLOYMENT}/resources`, "deploymentmanager.resources.list"],
  ["GET", `${DEPLOYMENT}/resources/{resource}`, "deploymentmanager.resources.get"],

  ["GET", "/operations", "deploymentmanager.operations.list"],
  ["GET", "/operations/{operation}", "deploymentmanager.operations.get"],

  ["GET", "/typeProviders", "deploymentmanager.typeProviders.list"],
  ["POST", "/typeProviders", "deploymentmanager.typeProviders.insert"],
  ["DELETE", "/typeProviders/{typeProvider}", "deploymentmanager.typeProviders.delete"],
  ["GET", "/typeProviders/{typeProvider}", "deploymentmanager.typeProviders.get"],
  ["PATCH", "/typeProviders/{typeProvider}", "deploymentmanager.typeProviders.patch"],
  ["PUT", "/typeProviders/{typeProvider}", "deploymentmanager.typeProviders.update"],
  ["GET", "/typeProviders/{typeProvider}/types", "deploymentmanager.typeProviders.listTypes"],
  ["GET", "/typeProviders/{typeProvider}/types/{type}", "deploymentmanager.typeProviders.getType"],

  ["GET", "/types", "deploymentmanager.types.list"],
  ["GET", "/types/{type}", "deploymentmanager.types.get"],
];
