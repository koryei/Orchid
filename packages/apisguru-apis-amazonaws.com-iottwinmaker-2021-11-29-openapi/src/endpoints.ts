/**
 * Endpoint table for the AWS IoT TwinMaker SDK.
 *
 * Each row is `[operationId, method, path, pathParamCount, bodyMode, queryKeys]`
 * where `bodyMode` is 0 (no body), 1 (body argument) or 2 (body defaulting to
 * `{}`), and `queryKeys` are the query-string names read from the query object.
 * The SDK client and the MCP server are both generated from this table.
 */
export type Op = readonly [
  id: string,
  method: string,
  path: string,
  pathParams: number,
  body: number,
  query: readonly string[],
];

export const OPS = [
  ["BatchPutPropertyValues", "POST", "/workspaces/{workspaceId}/entity-properties", 1, 1, []],
  ["CreateComponentType", "POST", "/workspaces/{workspaceId}/component-types/{componentTypeId}", 2, 1, []],
  ["DeleteComponentType", "DELETE", "/workspaces/{workspaceId}/component-types/{componentTypeId}", 2, 0, []],
  ["GetComponentType", "GET", "/workspaces/{workspaceId}/component-types/{componentTypeId}", 2, 0, []],
  ["UpdateComponentType", "PUT", "/workspaces/{workspaceId}/component-types/{componentTypeId}", 2, 1, []],
  ["CreateEntity", "POST", "/workspaces/{workspaceId}/entities", 1, 1, []],
  ["CreateScene", "POST", "/workspaces/{workspaceId}/scenes", 1, 1, []],
  ["CreateSyncJob", "POST", "/workspaces/{workspaceId}/sync-jobs/{syncSource}", 2, 1, []],
  ["DeleteSyncJob", "DELETE", "/workspaces/{workspaceId}/sync-jobs/{syncSource}", 2, 0, []],
  ["CreateWorkspace", "POST", "/workspaces/{workspaceId}", 1, 1, []],
  ["DeleteWorkspace", "DELETE", "/workspaces/{workspaceId}", 1, 0, []],
  ["GetWorkspace", "GET", "/workspaces/{workspaceId}", 1, 0, []],
  ["UpdateWorkspace", "PUT", "/workspaces/{workspaceId}", 1, 1, []],
  ["DeleteEntity", "DELETE", "/workspaces/{workspaceId}/entities/{entityId}", 2, 0, ["isRecursive"]],
  ["GetEntity", "GET", "/workspaces/{workspaceId}/entities/{entityId}", 2, 0, []],
  ["UpdateEntity", "PUT", "/workspaces/{workspaceId}/entities/{entityId}", 2, 1, []],
  ["DeleteScene", "DELETE", "/workspaces/{workspaceId}/scenes/{sceneId}", 2, 0, []],
  ["GetScene", "GET", "/workspaces/{workspaceId}/scenes/{sceneId}", 2, 0, []],
  ["UpdateScene", "PUT", "/workspaces/{workspaceId}/scenes/{sceneId}", 2, 1, []],
  ["ExecuteQuery", "POST", "/queries/execution", 0, 1, ["maxResults", "nextToken"]],
  ["GetPricingPlan", "GET", "/pricingplan", 0, 0, []],
  ["UpdatePricingPlan", "POST", "/pricingplan", 0, 1, []],
  ["GetPropertyValue", "POST", "/workspaces/{workspaceId}/entity-properties/value", 1, 1, ["maxResults", "nextToken"]],
  ["GetPropertyValueHistory", "POST", "/workspaces/{workspaceId}/entity-properties/history", 1, 1, ["maxResults", "nextToken"]],
  ["GetSyncJob", "GET", "/sync-jobs/{syncSource}", 1, 0, ["workspace"]],
  ["ListComponentTypes", "POST", "/workspaces/{workspaceId}/component-types-list", 1, 2, ["maxResults", "nextToken"]],
  ["ListEntities", "POST", "/workspaces/{workspaceId}/entities-list", 1, 2, ["maxResults", "nextToken"]],
  ["ListScenes", "POST", "/workspaces/{workspaceId}/scenes-list", 1, 2, ["maxResults", "nextToken"]],
  ["ListSyncJobs", "POST", "/workspaces/{workspaceId}/sync-jobs-list", 1, 2, ["maxResults", "nextToken"]],
  ["ListSyncResources", "POST", "/workspaces/{workspaceId}/sync-jobs/{syncSource}/resources-list", 2, 2, ["maxResults", "nextToken"]],
  ["ListTagsForResource", "POST", "/tags-list", 0, 1, []],
  ["ListWorkspaces", "POST", "/workspaces-list", 0, 2, ["maxResults", "nextToken"]],
  ["TagResource", "POST", "/tags", 0, 1, []],
  ["UntagResource", "DELETE", "/tags#resourceARN&tagKeys", 0, 0, ["resourceARN", "tagKeys"]],
] as const satisfies readonly Op[];
