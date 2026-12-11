import type { EndpointRow } from "./types";

const API_ID = "/apis/{apiId}";

/** Remaining operations grouped under `.../apis` plus the x-ms-paths export. */
export const API_ROWS_TAIL: readonly EndpointRow[] = [
  ["GET", `${API_ID}/tagDescriptions`, "ApiTagDescription_ListByService"],
  ["HEAD", `${API_ID}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_GetEntityTag"],
  ["GET", `${API_ID}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_Get"],
  ["PUT", `${API_ID}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_CreateOrUpdate"],
  ["DELETE", `${API_ID}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_Delete"],
  ["GET", `${API_ID}/tags`, "Tag_ListByApi"],
  ["HEAD", `${API_ID}/tags/{tagId}`, "Tag_GetEntityStateByApi"],
  ["GET", `${API_ID}/tags/{tagId}`, "Tag_GetByApi"],
  ["PUT", `${API_ID}/tags/{tagId}`, "Tag_AssignToApi"],
  ["DELETE", `${API_ID}/tags/{tagId}`, "Tag_DetachFromApi"],
  ["GET", `${API_ID}/operationsByTags`, "Operation_ListByTags"],
  ["HEAD", `${API_ID}/wikis/default`, "ApiWiki_GetEntityTag"],
  ["GET", `${API_ID}/wikis/default`, "ApiWiki_Get"],
  ["PUT", `${API_ID}/wikis/default`, "ApiWiki_CreateOrUpdate"],
  ["PATCH", `${API_ID}/wikis/default`, "ApiWiki_Update"],
  ["DELETE", `${API_ID}/wikis/default`, "ApiWiki_Delete"],
  ["GET", `${API_ID}/wikis`, "ApiWikis_List"],
  ["GET", `${API_ID}?export=true`, "ApiExport_Get"],
];
