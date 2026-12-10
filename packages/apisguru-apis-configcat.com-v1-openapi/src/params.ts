/**
 * Parameter metadata for every SDK endpoint, derived from the OpenAPI
 * `parameters` arrays so MCP tools can build strict Zod schemas without
 * hand-maintained duplication. Kept out of `client.ts` so the SDK bundle
 * stays lean.
 */

/** A parameter declared by an OpenAPI operation. */
export interface EndpointParam {
  readonly name: string;
  readonly in: "path" | "query" | "header";
  readonly required: boolean;
}

function pathParamsOf(...names: readonly string[]): readonly EndpointParam[] {
  return names.map((name) => ({ name, in: "path" as const, required: true }));
}

function queryParam(name: string): EndpointParam {
  return { name, in: "query", required: false };
}

function headerParam(name: string): EndpointParam {
  return { name, in: "header", required: false };
}

/** Parameter metadata for every endpoint, keyed by `"METHOD path"`. */
export const ENDPOINT_PARAMS: Readonly<Record<string, readonly EndpointParam[]>> = {
  "POST /v1/code-references": [],
  "POST /v1/code-references/delete-reports": [],
  "DELETE /v1/configs/{configId}": pathParamsOf("configId"),
  "GET /v1/configs/{configId}": pathParamsOf("configId"),
  "PUT /v1/configs/{configId}": pathParamsOf("configId"),
  "GET /v1/configs/{configId}/deleted-settings": pathParamsOf("configId"),
  "GET /v1/configs/{configId}/environments/{environmentId}": pathParamsOf("configId", "environmentId"),
  "GET /v1/configs/{configId}/environments/{environmentId}/values": pathParamsOf("configId", "environmentId"),
  "POST /v1/configs/{configId}/environments/{environmentId}/values": [
    ...pathParamsOf("configId", "environmentId"),
    queryParam("reason"),
  ],
  "GET /v1/configs/{configId}/settings": pathParamsOf("configId"),
  "POST /v1/configs/{configId}/settings": pathParamsOf("configId"),
  "DELETE /v1/environments/{environmentId}": pathParamsOf("environmentId"),
  "GET /v1/environments/{environmentId}": pathParamsOf("environmentId"),
  "PUT /v1/environments/{environmentId}": pathParamsOf("environmentId"),
  "DELETE /v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}":
    pathParamsOf("environmentId", "settingId", "integrationLinkType", "key"),
  "POST /v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}":
    pathParamsOf("environmentId", "settingId", "integrationLinkType", "key"),
  "GET /v1/environments/{environmentId}/settings/{settingId}/value": pathParamsOf("environmentId", "settingId"),
  "PATCH /v1/environments/{environmentId}/settings/{settingId}/value": [
    ...pathParamsOf("environmentId", "settingId"),
    queryParam("reason"),
  ],
  "PUT /v1/environments/{environmentId}/settings/{settingId}/value": [
    ...pathParamsOf("environmentId", "settingId"),
    queryParam("reason"),
  ],
  "GET /v1/integrationLink/{integrationLinkType}/{key}/details": pathParamsOf("integrationLinkType", "key"),
  "POST /v1/jira/Connect": [],
  "POST /v1/jira/environments/{environmentId}/settings/{settingId}/integrationLinks/{key}": pathParamsOf(
    "environmentId",
    "settingId",
    "key"
  ),
  "GET /v1/me": [],
  "GET /v1/organizations": [],
  "GET /v1/organizations/{organizationId}/auditlogs": [
    ...pathParamsOf("organizationId"),
    queryParam("productId"),
    queryParam("configId"),
    queryParam("environmentId"),
    queryParam("auditLogType"),
    queryParam("fromUtcDateTime"),
    queryParam("toUtcDateTime"),
  ],
  "GET /v1/organizations/{organizationId}/members": pathParamsOf("organizationId"),
  "DELETE /v1/organizations/{organizationId}/members/{userId}": pathParamsOf("organizationId", "userId"),
  "POST /v1/organizations/{organizationId}/members/{userId}": pathParamsOf("organizationId", "userId"),
  "POST /v1/organizations/{organizationId}/products": pathParamsOf("organizationId"),
  "DELETE /v1/permissions/{permissionGroupId}": pathParamsOf("permissionGroupId"),
  "GET /v1/permissions/{permissionGroupId}": pathParamsOf("permissionGroupId"),
  "PUT /v1/permissions/{permissionGroupId}": pathParamsOf("permissionGroupId"),
  "GET /v1/products": [],
  "DELETE /v1/products/{productId}": pathParamsOf("productId"),
  "GET /v1/products/{productId}": pathParamsOf("productId"),
  "PUT /v1/products/{productId}": pathParamsOf("productId"),
  "GET /v1/products/{productId}/auditlogs": [
    ...pathParamsOf("productId"),
    queryParam("configId"),
    queryParam("environmentId"),
    queryParam("auditLogType"),
    queryParam("fromUtcDateTime"),
    queryParam("toUtcDateTime"),
  ],
  "GET /v1/products/{productId}/configs": pathParamsOf("productId"),
  "POST /v1/products/{productId}/configs": pathParamsOf("productId"),
  "GET /v1/products/{productId}/environments": pathParamsOf("productId"),
  "POST /v1/products/{productId}/environments": pathParamsOf("productId"),
  "GET /v1/products/{productId}/members": pathParamsOf("productId"),
  "POST /v1/products/{productId}/members/invite": pathParamsOf("productId"),
  "DELETE /v1/products/{productId}/members/{userId}": pathParamsOf("productId", "userId"),
  "GET /v1/products/{productId}/permissions": pathParamsOf("productId"),
  "POST /v1/products/{productId}/permissions": pathParamsOf("productId"),
  "GET /v1/products/{productId}/segments": pathParamsOf("productId"),
  "POST /v1/products/{productId}/segments": pathParamsOf("productId"),
  "GET /v1/products/{productId}/tags": pathParamsOf("productId"),
  "POST /v1/products/{productId}/tags": pathParamsOf("productId"),
  "DELETE /v1/segments/{segmentId}": pathParamsOf("segmentId"),
  "GET /v1/segments/{segmentId}": pathParamsOf("segmentId"),
  "PUT /v1/segments/{segmentId}": pathParamsOf("segmentId"),
  "DELETE /v1/settings/{settingId}": pathParamsOf("settingId"),
  "GET /v1/settings/{settingId}": pathParamsOf("settingId"),
  "PATCH /v1/settings/{settingId}": pathParamsOf("settingId"),
  "GET /v1/settings/{settingKeyOrId}/value": [
    ...pathParamsOf("settingKeyOrId"),
    headerParam("X-CONFIGCAT-SDKKEY"),
  ],
  "PATCH /v1/settings/{settingKeyOrId}/value": [
    ...pathParamsOf("settingKeyOrId"),
    queryParam("reason"),
    headerParam("X-CONFIGCAT-SDKKEY"),
  ],
  "PUT /v1/settings/{settingKeyOrId}/value": [
    ...pathParamsOf("settingKeyOrId"),
    queryParam("reason"),
    headerParam("X-CONFIGCAT-SDKKEY"),
  ],
  "DELETE /v1/tags/{tagId}": pathParamsOf("tagId"),
  "GET /v1/tags/{tagId}": pathParamsOf("tagId"),
  "PUT /v1/tags/{tagId}": pathParamsOf("tagId"),
  "GET /v1/tags/{tagId}/settings": pathParamsOf("tagId"),
};
