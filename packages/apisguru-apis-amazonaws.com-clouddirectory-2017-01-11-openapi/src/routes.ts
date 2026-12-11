/**
 * Route table for Amazon Cloud Directory (2017-01-11).
 *
 * One row per OpenAPI operation keeps the bundle tiny: the client methods and
 * the MCP tools are both generated from this table instead of being typed out
 * one by one.
 */
import type { EndpointSpec } from "./types";

/** Prefix shared by every Cloud Directory data-plane operation. */
export const API_PREFIX = "/amazonclouddirectory/2017-01-11";

/**
 * One row per OpenAPI operation: operation id, HTTP method and path suffix
 * (relative to {@link API_PREFIX}). The `#x-amz-data-partition` fragment
 * documents the required directory header and is never sent on the wire.
 */
export const OPERATIONS = [
  ["AddFacetToObject", "PUT", "/object/facets#x-amz-data-partition"],
  ["ApplySchema", "PUT", "/schema/apply#x-amz-data-partition"],
  ["AttachObject", "PUT", "/object/attach#x-amz-data-partition"],
  ["AttachPolicy", "PUT", "/policy/attach#x-amz-data-partition"],
  ["AttachToIndex", "PUT", "/index/attach#x-amz-data-partition"],
  ["AttachTypedLink", "PUT", "/typedlink/attach#x-amz-data-partition"],
  ["BatchRead", "POST", "/batchread#x-amz-data-partition"],
  ["BatchWrite", "PUT", "/batchwrite#x-amz-data-partition"],
  ["CreateDirectory", "PUT", "/directory/create#x-amz-data-partition"],
  ["CreateFacet", "PUT", "/facet/create#x-amz-data-partition"],
  ["CreateIndex", "PUT", "/index#x-amz-data-partition"],
  ["CreateObject", "PUT", "/object#x-amz-data-partition"],
  ["CreateSchema", "PUT", "/schema/create"],
  ["CreateTypedLinkFacet", "PUT", "/typedlink/facet/create#x-amz-data-partition"],
  ["DeleteDirectory", "PUT", "/directory#x-amz-data-partition"],
  ["DeleteFacet", "PUT", "/facet/delete#x-amz-data-partition"],
  ["DeleteObject", "PUT", "/object/delete#x-amz-data-partition"],
  ["DeleteSchema", "PUT", "/schema#x-amz-data-partition"],
  ["DeleteTypedLinkFacet", "PUT", "/typedlink/facet/delete#x-amz-data-partition"],
  ["DetachFromIndex", "PUT", "/index/detach#x-amz-data-partition"],
  ["DetachObject", "PUT", "/object/detach#x-amz-data-partition"],
  ["DetachPolicy", "PUT", "/policy/detach#x-amz-data-partition"],
  ["DetachTypedLink", "PUT", "/typedlink/detach#x-amz-data-partition"],
  ["DisableDirectory", "PUT", "/directory/disable#x-amz-data-partition"],
  ["EnableDirectory", "PUT", "/directory/enable#x-amz-data-partition"],
  ["GetAppliedSchemaVersion", "POST", "/schema/getappliedschema"],
  ["GetDirectory", "POST", "/directory/get#x-amz-data-partition"],
  ["GetFacet", "POST", "/facet#x-amz-data-partition"],
  ["UpdateFacet", "PUT", "/facet#x-amz-data-partition"],
  ["GetLinkAttributes", "POST", "/typedlink/attributes/get#x-amz-data-partition"],
  ["GetObjectAttributes", "POST", "/object/attributes/get#x-amz-data-partition"],
  ["GetObjectInformation", "POST", "/object/information#x-amz-data-partition"],
  ["GetSchemaAsJson", "POST", "/schema/json#x-amz-data-partition"],
  ["PutSchemaFromJson", "PUT", "/schema/json#x-amz-data-partition"],
  ["GetTypedLinkFacetInformation", "POST", "/typedlink/facet/get#x-amz-data-partition"],
  ["ListAppliedSchemaArns", "POST", "/schema/applied"],
  ["ListAttachedIndices", "POST", "/object/indices#x-amz-data-partition"],
  ["ListDevelopmentSchemaArns", "POST", "/schema/development"],
  ["ListDirectories", "POST", "/directory/list"],
  ["ListFacetAttributes", "POST", "/facet/attributes#x-amz-data-partition"],
  ["ListFacetNames", "POST", "/facet/list#x-amz-data-partition"],
  ["ListIncomingTypedLinks", "POST", "/typedlink/incoming#x-amz-data-partition"],
  ["ListIndex", "POST", "/index/targets#x-amz-data-partition"],
  ["ListManagedSchemaArns", "POST", "/schema/managed"],
  ["ListObjectAttributes", "POST", "/object/attributes#x-amz-data-partition"],
  ["ListObjectChildren", "POST", "/object/children#x-amz-data-partition"],
  ["ListObjectParentPaths", "POST", "/object/parentpaths#x-amz-data-partition"],
  ["ListObjectParents", "POST", "/object/parent#x-amz-data-partition"],
  ["ListObjectPolicies", "POST", "/object/policy#x-amz-data-partition"],
  ["ListOutgoingTypedLinks", "POST", "/typedlink/outgoing#x-amz-data-partition"],
  ["ListPolicyAttachments", "POST", "/policy/attachment#x-amz-data-partition"],
  ["ListPublishedSchemaArns", "POST", "/schema/published"],
  ["ListTagsForResource", "POST", "/tags"],
  ["ListTypedLinkFacetAttributes", "POST", "/typedlink/facet/attributes#x-amz-data-partition"],
  ["ListTypedLinkFacetNames", "POST", "/typedlink/facet/list#x-amz-data-partition"],
  ["LookupPolicy", "POST", "/policy/lookup#x-amz-data-partition"],
  ["PublishSchema", "PUT", "/schema/publish#x-amz-data-partition"],
  ["RemoveFacetFromObject", "PUT", "/object/facets/delete#x-amz-data-partition"],
  ["TagResource", "PUT", "/tags/add"],
  ["UntagResource", "PUT", "/tags/remove"],
  ["UpdateLinkAttributes", "POST", "/typedlink/attributes/update#x-amz-data-partition"],
  ["UpdateObjectAttributes", "PUT", "/object/update#x-amz-data-partition"],
  ["UpdateSchema", "PUT", "/schema/update#x-amz-data-partition"],
  ["UpdateTypedLinkFacet", "PUT", "/typedlink/facet#x-amz-data-partition"],
  ["UpgradeAppliedSchema", "PUT", "/schema/upgradeapplied"],
  ["UpgradePublishedSchema", "PUT", "/schema/upgradepublished"],
] as const;

/** Identifier of an OpenAPI operation supported by this SDK. */
export type OperationId = (typeof OPERATIONS)[number][0];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(
  ([operationId, method, path]) => ({ method, path: `${API_PREFIX}${path}`, operationId })
);

/** Operation id to (method, path suffix) lookup used by the transport. */
export const ROUTES: ReadonlyMap<string, readonly [string, string]> = new Map(
  OPERATIONS.map(([operationId, method, path]) => [operationId, [method, path] as const])
);
