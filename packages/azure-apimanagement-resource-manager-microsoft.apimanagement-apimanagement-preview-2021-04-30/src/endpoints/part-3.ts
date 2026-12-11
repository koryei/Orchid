import { SERVICE_ROOT as P, type EndpointRow } from "./base";

/** ApiTagDescription, ApiTag, ApiOperationsByTag and ApiExport operations. */
export const ENDPOINTS_PART_3: readonly EndpointRow[] = [
  ["GET", `${P}/apis/{apiId}/tagDescriptions`, "ApiTagDescription_ListByService"],
  ["HEAD", `${P}/apis/{apiId}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_Get"],
  ["PUT", `${P}/apis/{apiId}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_CreateOrUpdate"],
  ["DELETE", `${P}/apis/{apiId}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_Delete"],
  ["GET", `${P}/apis/{apiId}/tags`, "Tag_ListByApi"],
  ["HEAD", `${P}/apis/{apiId}/tags/{tagId}`, "Tag_GetEntityStateByApi"],
  ["GET", `${P}/apis/{apiId}/tags/{tagId}`, "Tag_GetByApi"],
  ["PUT", `${P}/apis/{apiId}/tags/{tagId}`, "Tag_AssignToApi"],
  ["DELETE", `${P}/apis/{apiId}/tags/{tagId}`, "Tag_DetachFromApi"],
  ["GET", `${P}/apis/{apiId}/operationsByTags`, "Operation_ListByTags"],
  ["GET", `${P}/apis/{apiId}?export=true`, "ApiExport_Get"],
];
