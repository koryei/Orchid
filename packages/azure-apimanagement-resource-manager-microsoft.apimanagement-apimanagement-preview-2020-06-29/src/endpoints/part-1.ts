import { API_ROOT } from "./root";
import type { EndpointRow } from "../types";

const APIS = `${API_ROOT}/apis`;
const API = `${APIS}/{apiId}`;

/** Endpoint rows for the Api entity operations. */
export const PART_1: readonly EndpointRow[] = [
  { method: "GET", path: APIS, operationId: "Api_ListByService" },
  { method: "HEAD", path: API, operationId: "Api_GetEntityTag" },
  { method: "GET", path: API, operationId: "Api_Get" },
  { method: "PUT", path: API, operationId: "Api_CreateOrUpdate" },
  { method: "PATCH", path: API, operationId: "Api_Update" },
  { method: "DELETE", path: API, operationId: "Api_Delete" },
  { method: "GET", path: `${API}/revisions`, operationId: "ApiRevision_ListByService" },
  { method: "GET", path: `${API}/releases`, operationId: "ApiRelease_ListByService" },
  { method: "HEAD", path: `${API}/releases/{releaseId}`, operationId: "ApiRelease_GetEntityTag" },
  { method: "GET", path: `${API}/releases/{releaseId}`, operationId: "ApiRelease_Get" },
  { method: "PUT", path: `${API}/releases/{releaseId}`, operationId: "ApiRelease_CreateOrUpdate" },
  { method: "PATCH", path: `${API}/releases/{releaseId}`, operationId: "ApiRelease_Update" },
  { method: "DELETE", path: `${API}/releases/{releaseId}`, operationId: "ApiRelease_Delete" },
  { method: "GET", path: `${API}/operations`, operationId: "ApiOperation_ListByApi" },
  { method: "HEAD", path: `${API}/operations/{operationId}`, operationId: "ApiOperation_GetEntityTag" },
  { method: "GET", path: `${API}/operations/{operationId}`, operationId: "ApiOperation_Get" },
  { method: "PUT", path: `${API}/operations/{operationId}`, operationId: "ApiOperation_CreateOrUpdate" },
  { method: "PATCH", path: `${API}/operations/{operationId}`, operationId: "ApiOperation_Update" },
  { method: "DELETE", path: `${API}/operations/{operationId}`, operationId: "ApiOperation_Delete" },
  {
    method: "GET",
    path: `${API}/operations/{operationId}/policies`,
    operationId: "ApiOperationPolicy_ListByOperation",
  },
  {
    method: "HEAD",
    path: `${API}/operations/{operationId}/policies/{policyId}`,
    operationId: "ApiOperationPolicy_GetEntityTag",
  },
  {
    method: "GET",
    path: `${API}/operations/{operationId}/policies/{policyId}`,
    operationId: "ApiOperationPolicy_Get",
  },
  {
    method: "PUT",
    path: `${API}/operations/{operationId}/policies/{policyId}`,
    operationId: "ApiOperationPolicy_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${API}/operations/{operationId}/policies/{policyId}`,
    operationId: "ApiOperationPolicy_Delete",
  },
  { method: "GET", path: `${API}/operations/{operationId}/tags`, operationId: "Tag_ListByOperation" },
  {
    method: "HEAD",
    path: `${API}/operations/{operationId}/tags/{tagId}`,
    operationId: "Tag_GetEntityStateByOperation",
  },
  {
    method: "GET",
    path: `${API}/operations/{operationId}/tags/{tagId}`,
    operationId: "Tag_GetByOperation",
  },
  {
    method: "PUT",
    path: `${API}/operations/{operationId}/tags/{tagId}`,
    operationId: "Tag_AssignToOperation",
  },
  {
    method: "DELETE",
    path: `${API}/operations/{operationId}/tags/{tagId}`,
    operationId: "Tag_DetachFromOperation",
  },
  { method: "GET", path: `${API}/products`, operationId: "ApiProduct_ListByApis" },
  { method: "GET", path: `${API}/policies`, operationId: "ApiPolicy_ListByApi" },
  { method: "HEAD", path: `${API}/policies/{policyId}`, operationId: "ApiPolicy_GetEntityTag" },
  { method: "GET", path: `${API}/policies/{policyId}`, operationId: "ApiPolicy_Get" },
  { method: "PUT", path: `${API}/policies/{policyId}`, operationId: "ApiPolicy_CreateOrUpdate" },
  { method: "DELETE", path: `${API}/policies/{policyId}`, operationId: "ApiPolicy_Delete" },
  { method: "GET", path: `${API}/schemas`, operationId: "ApiSchema_ListByApi" },
  { method: "HEAD", path: `${API}/schemas/{schemaId}`, operationId: "ApiSchema_GetEntityTag" },
  { method: "GET", path: `${API}/schemas/{schemaId}`, operationId: "ApiSchema_Get" },
  { method: "PUT", path: `${API}/schemas/{schemaId}`, operationId: "ApiSchema_CreateOrUpdate" },
  { method: "DELETE", path: `${API}/schemas/{schemaId}`, operationId: "ApiSchema_Delete" },
];
