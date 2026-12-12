/**
 * The OpenAPI operation table of the Tag service, plus the path templates the
 * SDK methods and MCP tools share. Every row is `(method, path, operationId)`.
 */

const S =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const A = `${S}/apis/{apiId}`;
const O = `${A}/operations/{operationId}`;
const P = `${S}/products/{productId}`;
const ST = `${S}/tags`;
const T = `${ST}/{tagId}`;
const AT = `${A}/tags`;
const OT = `${O}/tags`;
const PT = `${P}/tags`;
const D = `${A}/tagDescriptions`;

/** Shared path templates of the Tag service routes. */
export const PATHS = {
  service: S,
  api: A,
  operation: O,
  product: P,
  serviceTags: ST,
  tag: T,
  apiTags: AT,
  operationTags: OT,
  productTags: PT,
  tagDescriptions: D,
  operationsByTags: `${A}/operationsByTags`,
} as const;

/** `(method, path, operationId)` for 100% of the operations in the OpenAPI document. */
export const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", OT, "Tag_ListByOperation"],
  ["DELETE", `${OT}/{tagId}`, "Tag_DetachFromOperation"],
  ["GET", `${OT}/{tagId}`, "Tag_GetByOperation"],
  ["HEAD", `${OT}/{tagId}`, "Tag_GetEntityStateByOperation"],
  ["PUT", `${OT}/{tagId}`, "Tag_AssignToOperation"],
  ["GET", PATHS.operationsByTags, "Operation_ListByTags"],
  ["GET", D, "TagDescription_ListByApi"],
  ["DELETE", `${D}/{tagId}`, "TagDescription_Delete"],
  ["GET", `${D}/{tagId}`, "TagDescription_Get"],
  ["HEAD", `${D}/{tagId}`, "TagDescription_GetEntityState"],
  ["PUT", `${D}/{tagId}`, "TagDescription_CreateOrUpdate"],
  ["GET", AT, "Tag_ListByApi"],
  ["DELETE", `${AT}/{tagId}`, "Tag_DetachFromApi"],
  ["GET", `${AT}/{tagId}`, "Tag_GetByApi"],
  ["HEAD", `${AT}/{tagId}`, "Tag_GetEntityStateByApi"],
  ["PUT", `${AT}/{tagId}`, "Tag_AssignToApi"],
  ["GET", PT, "Tag_ListByProduct"],
  ["DELETE", `${PT}/{tagId}`, "Tag_DetachFromProduct"],
  ["GET", `${PT}/{tagId}`, "Tag_GetByProduct"],
  ["HEAD", `${PT}/{tagId}`, "Tag_GetEntityStateByProduct"],
  ["PUT", `${PT}/{tagId}`, "Tag_AssignToProduct"],
  ["GET", ST, "Tag_ListByService"],
  ["DELETE", T, "Tag_Delete"],
  ["GET", T, "Tag_Get"],
  ["HEAD", T, "Tag_GetEntityState"],
  ["PATCH", T, "Tag_Update"],
  ["PUT", T, "Tag_CreateOrUpdate"],
];
