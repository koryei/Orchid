/**
 * Size limits shared by the MCP schemas and the post-parse hostile scan.
 */

/** Longest identifier accepted in a path parameter. */
export const MAX_NAME = 512;

/** Longest free-text body string accepted from a tool caller. */
export const MAX_TEXT = 8192;

/** Most entries accepted in a caller-supplied list. */
export const MAX_LIST = 1000;

/** Deepest nesting accepted from a tool caller. */
export const MAX_DEPTH = 32;

/** Most values accepted from a tool caller. */
export const MAX_NODES = 100_000;

/** Every parameter name interpolated into a request path. */
export const PATH_KEYS: ReadonlySet<string> = new Set([
  "subscriptionId",
  "resourceGroupName",
  "storageSyncServiceName",
  "syncGroupName",
  "cloudEndpointName",
  "serverEndpointName",
  "serverId",
  "workflowId",
  "locationName",
  "operationId",
]);
