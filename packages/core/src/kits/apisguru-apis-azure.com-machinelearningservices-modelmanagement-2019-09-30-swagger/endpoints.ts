/**
 * The operation table of the Model Management API: one compact row per
 * OpenAPI operation, expanded through the workspace scope prefix.
 */
import type { EndpointSpec } from "./types";

const SUB = "/modelmanagement/v1.0/subscriptions/{subscriptionId}";
const WS = `${SUB}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}`;

/**
 * Compact `METHOD suffix operationId` table. Every route is relative to the
 * workspace scope above, so no row repeats the 130-character prefix.
 */
const ROUTE_TABLE = `GET /assets Assets_ListQuery
POST /assets Assets_Create
DELETE /assets/{id} Assets_Delete
GET /assets/{id} Assets_QueryById
PATCH /assets/{id} Assets_Patch
GET /images/{imageId}/profiles Profiles_ListQuery
POST /images/{imageId}/profiles Profiles_Create
GET /images/{imageId}/profiles/{id} Profiles_QueryById
GET /models MLModels_ListQuery
POST /models MLModels_Register
DELETE /models/{id} MLModels_Delete
GET /models/{id} MLModels_QueryById
PATCH /models/{id} MLModels_Patch
GET /models/{id}/metrics MLModels_GetMetrics
GET /operations/{id} Operations_Get
GET /services Services_ListQuery
POST /services Services_Create
DELETE /services/{id} Services_Delete
GET /services/{id} Services_QueryById
PATCH /services/{id} Services_Patch
POST /services/{id}/listkeys Services_ListServiceKeys
POST /services/{id}/regenerateKeys Services_RegenerateServiceKeys
POST /services/{id}/token Services_GetServiceToken`;

/** Path prefix shared by every operation of this API. */
export const WORKSPACE_PREFIX: string = WS;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.split("\n").map((row) => {
  const [method = "", suffix = "", operationId = ""] = row.split(" ");
  return { method, path: `${WS}${suffix}`, operationId };
});
