import { API_ROOT } from "./root";
import type { EndpointRow } from "../types";

const API = `${API_ROOT}/apis/{apiId}`;

/** Endpoint rows for tag descriptions, tags, tag-scoped operations and API export. */
export const PART_3: readonly EndpointRow[] = [
  { method: "GET", path: `${API}/tagDescriptions`, operationId: "ApiTagDescription_ListByService" },
  {
    method: "HEAD",
    path: `${API}/tagDescriptions/{tagDescriptionId}`,
    operationId: "ApiTagDescription_GetEntityTag",
  },
  { method: "GET", path: `${API}/tagDescriptions/{tagDescriptionId}`, operationId: "ApiTagDescription_Get" },
  {
    method: "PUT",
    path: `${API}/tagDescriptions/{tagDescriptionId}`,
    operationId: "ApiTagDescription_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${API}/tagDescriptions/{tagDescriptionId}`,
    operationId: "ApiTagDescription_Delete",
  },
  { method: "GET", path: `${API}/tags`, operationId: "Tag_ListByApi" },
  { method: "HEAD", path: `${API}/tags/{tagId}`, operationId: "Tag_GetEntityStateByApi" },
  { method: "GET", path: `${API}/tags/{tagId}`, operationId: "Tag_GetByApi" },
  { method: "PUT", path: `${API}/tags/{tagId}`, operationId: "Tag_AssignToApi" },
  { method: "DELETE", path: `${API}/tags/{tagId}`, operationId: "Tag_DetachFromApi" },
  { method: "GET", path: `${API}/operationsByTags`, operationId: "Operation_ListByTags" },
  { method: "GET", path: `${API}?export=true`, operationId: "ApiExport_Get" },
];
