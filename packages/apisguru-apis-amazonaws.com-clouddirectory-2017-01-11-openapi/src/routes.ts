/**
 * Route table for Amazon Cloud Directory (2017-01-11).
 *
 * One short row per OpenAPI operation keeps the bundle tiny: the client
 * methods and the MCP tools are generated from this table instead of being
 * typed out one by one. The fourth column marks operations that require the
 * directory header, whose `#x-amz-data-partition` fragment is part of the
 * documented path but never sent on the wire.
 */
import type { EndpointSpec } from "./types";

/** Prefix shared by every Cloud Directory data-plane operation. */
export const API_PREFIX = "/amazonclouddirectory/2017-01-11";

/** Fragment that marks a path as directory-scoped. */
export const FRAGMENT = "x-amz-data-partition";

/** One row per operation: id, method, path suffix and directory scope flag. */
export const OPERATIONS = [
  ["AddFacetToObject", "PUT", "/object/facets", 1],
  ["ApplySchema", "PUT", "/schema/apply", 1],
  ["AttachObject", "PUT", "/object/attach", 1],
  ["AttachPolicy", "PUT", "/policy/attach", 1],
  ["AttachToIndex", "PUT", "/index/attach", 1],
  ["AttachTypedLink", "PUT", "/typedlink/attach", 1],
  ["BatchRead", "POST", "/batchread", 1],
  ["BatchWrite", "PUT", "/batchwrite", 1],
  ["CreateDirectory", "PUT", "/directory/create", 1],
  ["CreateFacet", "PUT", "/facet/create", 1],
  ["CreateIndex", "PUT", "/index", 1],
  ["CreateObject", "PUT", "/object", 1],
  ["CreateSchema", "PUT", "/schema/create", 0],
  ["CreateTypedLinkFacet", "PUT", "/typedlink/facet/create", 1],
  ["DeleteDirectory", "PUT", "/directory", 1],
  ["DeleteFacet", "PUT", "/facet/delete", 1],
  ["DeleteObject", "PUT", "/object/delete", 1],
  ["DeleteSchema", "PUT", "/schema", 1],
  ["DeleteTypedLinkFacet", "PUT", "/typedlink/facet/delete", 1],
  ["DetachFromIndex", "PUT", "/index/detach", 1],
  ["DetachObject", "PUT", "/object/detach", 1],
  ["DetachPolicy", "PUT", "/policy/detach", 1],
  ["DetachTypedLink", "PUT", "/typedlink/detach", 1],
  ["DisableDirectory", "PUT", "/directory/disable", 1],
  ["EnableDirectory", "PUT", "/directory/enable", 1],
  ["GetAppliedSchemaVersion", "POST", "/schema/getappliedschema", 0],
  ["GetDirectory", "POST", "/directory/get", 1],
  ["GetFacet", "POST", "/facet", 1],
  ["UpdateFacet", "PUT", "/facet", 1],
  ["GetLinkAttributes", "POST", "/typedlink/attributes/get", 1],
  ["GetObjectAttributes", "POST", "/object/attributes/get", 1],
  ["GetObjectInformation", "POST", "/object/information", 1],
  ["GetSchemaAsJson", "POST", "/schema/json", 1],
  ["PutSchemaFromJson", "PUT", "/schema/json", 1],
  ["GetTypedLinkFacetInformation", "POST", "/typedlink/facet/get", 1],
  ["ListAppliedSchemaArns", "POST", "/schema/applied", 0],
  ["ListAttachedIndices", "POST", "/object/indices", 1],
  ["ListDevelopmentSchemaArns", "POST", "/schema/development", 0],
  ["ListDirectories", "POST", "/directory/list", 0],
  ["ListFacetAttributes", "POST", "/facet/attributes", 1],
  ["ListFacetNames", "POST", "/facet/list", 1],
  ["ListIncomingTypedLinks", "POST", "/typedlink/incoming", 1],
  ["ListIndex", "POST", "/index/targets", 1],
  ["ListManagedSchemaArns", "POST", "/schema/managed", 0],
  ["ListObjectAttributes", "POST", "/object/attributes", 1],
  ["ListObjectChildren", "POST", "/object/children", 1],
  ["ListObjectParentPaths", "POST", "/object/parentpaths", 1],
  ["ListObjectParents", "POST", "/object/parent", 1],
  ["ListObjectPolicies", "POST", "/object/policy", 1],
  ["ListOutgoingTypedLinks", "POST", "/typedlink/outgoing", 1],
  ["ListPolicyAttachments", "POST", "/policy/attachment", 1],
  ["ListPublishedSchemaArns", "POST", "/schema/published", 0],
  ["ListTagsForResource", "POST", "/tags", 0],
  ["ListTypedLinkFacetAttributes", "POST", "/typedlink/facet/attributes", 1],
  ["ListTypedLinkFacetNames", "POST", "/typedlink/facet/list", 1],
  ["LookupPolicy", "POST", "/policy/lookup", 1],
  ["PublishSchema", "PUT", "/schema/publish", 1],
  ["RemoveFacetFromObject", "PUT", "/object/facets/delete", 1],
  ["TagResource", "PUT", "/tags/add", 0],
  ["UntagResource", "PUT", "/tags/remove", 0],
  ["UpdateLinkAttributes", "POST", "/typedlink/attributes/update", 1],
  ["UpdateObjectAttributes", "PUT", "/object/update", 1],
  ["UpdateSchema", "PUT", "/schema/update", 1],
  ["UpdateTypedLinkFacet", "PUT", "/typedlink/facet", 1],
  ["UpgradeAppliedSchema", "PUT", "/schema/upgradeapplied", 0],
  ["UpgradePublishedSchema", "PUT", "/schema/upgradepublished", 0],
] as const;

/** One route-table row. */
export type OperationRow = (typeof OPERATIONS)[number];

/** Identifier of an OpenAPI operation supported by this SDK. */
export type OperationId = OperationRow[0];

/** Full documented path of one operation row. */
export function operationPath(suffix: string, scoped: number): string {
  return `${API_PREFIX}${suffix}${scoped ? `#${FRAGMENT}` : ""}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(
  ([operationId, method, path, scoped]) => ({ method, path: operationPath(path, scoped), operationId })
);
