/**
 * Route table for the ConfigCat Public Management API v1.
 *
 * Each row is `[method index, path template, operationId, feature flags]`.
 * The client methods and the endpoint manifest are both generated from this
 * table, so every path template is written exactly once.
 */

/** Methods by index, so a row stores one character instead of a string. */
export const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

/** Fourth-column flags of a row. */
export const QUERY = 1;
export const SDKKEY = 2;
export const BODY = 4;
export const MAYBE_BODY = 8;

/** Matches one `{name}` path placeholder. */
export const PARAM = /\{([^}]+)\}/g;

/** `[method index, path, operationId, QUERY | SDKKEY | BODY | MAYBE_BODY]`. */
export const ROUTES: readonly (readonly [number, string, string, number])[] = [
  [1, "/v1/code-references", "uploadCodeReferences", BODY],
  [1, "/v1/code-references/delete-reports", "deleteCodeReferenceReports", BODY],
  [4, "/v1/configs/{configId}", "deleteConfig", 0],
  [0, "/v1/configs/{configId}", "getConfig", 0],
  [2, "/v1/configs/{configId}", "updateConfig", BODY],
  [0, "/v1/configs/{configId}/deleted-settings", "getDeletedSettings", 0],
  [0, "/v1/configs/{configId}/environments/{environmentId}", "getSdkKeys", 0],
  [0, "/v1/configs/{configId}/environments/{environmentId}/values", "getSettingValues", 0],
  [1, "/v1/configs/{configId}/environments/{environmentId}/values", "postSettingValues", BODY | QUERY],
  [0, "/v1/configs/{configId}/settings", "getSettings", 0],
  [1, "/v1/configs/{configId}/settings", "createSetting", BODY],
  [4, "/v1/environments/{environmentId}", "deleteEnvironment", 0],
  [0, "/v1/environments/{environmentId}", "getEnvironment", 0],
  [2, "/v1/environments/{environmentId}", "updateEnvironment", BODY],
  [
    4,
    "/v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}",
    "deleteIntegrationLink",
    0,
  ],
  [
    1,
    "/v1/environments/{environmentId}/settings/{settingId}/integrationLinks/{integrationLinkType}/{key}",
    "addOrUpdateIntegrationLink",
    MAYBE_BODY,
  ],
  [0, "/v1/environments/{environmentId}/settings/{settingId}/value", "getSettingValue", 0],
  [3, "/v1/environments/{environmentId}/settings/{settingId}/value", "updateSettingValue", BODY | QUERY],
  [2, "/v1/environments/{environmentId}/settings/{settingId}/value", "replaceSettingValue", BODY | QUERY],
  [0, "/v1/integrationLink/{integrationLinkType}/{key}/details", "getIntegrationLinkDetails", 0],
  [1, "/v1/jira/Connect", "connectJira", MAYBE_BODY],
  [
    1,
    "/v1/jira/environments/{environmentId}/settings/{settingId}/integrationLinks/{key}",
    "jiraAddOrUpdateIntegrationLink",
    MAYBE_BODY,
  ],
  [0, "/v1/me", "getMe", 0],
  [0, "/v1/organizations", "getOrganizations", 0],
  [0, "/v1/organizations/{organizationId}/auditlogs", "getOrganizationAuditLogs", QUERY],
  [0, "/v1/organizations/{organizationId}/members", "getOrganizationMembers", 0],
  [4, "/v1/organizations/{organizationId}/members/{userId}", "deleteOrganizationMember", 0],
  [1, "/v1/organizations/{organizationId}/members/{userId}", "addMemberToGroup", BODY],
  [1, "/v1/organizations/{organizationId}/products", "createProduct", BODY],
  [4, "/v1/permissions/{permissionGroupId}", "deletePermissionGroup", 0],
  [0, "/v1/permissions/{permissionGroupId}", "getPermissionGroup", 0],
  [2, "/v1/permissions/{permissionGroupId}", "updatePermissionGroup", BODY],
  [0, "/v1/products", "getProducts", 0],
  [4, "/v1/products/{productId}", "deleteProduct", 0],
  [0, "/v1/products/{productId}", "getProduct", 0],
  [2, "/v1/products/{productId}", "updateProduct", BODY],
  [0, "/v1/products/{productId}/auditlogs", "getAuditLogs", QUERY],
  [0, "/v1/products/{productId}/configs", "getConfigs", 0],
  [1, "/v1/products/{productId}/configs", "createConfig", BODY],
  [0, "/v1/products/{productId}/environments", "getEnvironments", 0],
  [1, "/v1/products/{productId}/environments", "createEnvironment", BODY],
  [0, "/v1/products/{productId}/members", "getProductMembers", 0],
  [1, "/v1/products/{productId}/members/invite", "inviteMember", BODY],
  [4, "/v1/products/{productId}/members/{userId}", "deleteProductMember", 0],
  [0, "/v1/products/{productId}/permissions", "getPermissionGroups", 0],
  [1, "/v1/products/{productId}/permissions", "createPermissionGroup", BODY],
  [0, "/v1/products/{productId}/segments", "getSegments", 0],
  [1, "/v1/products/{productId}/segments", "createSegment", BODY],
  [0, "/v1/products/{productId}/tags", "getTags", 0],
  [1, "/v1/products/{productId}/tags", "createTag", BODY],
  [4, "/v1/segments/{segmentId}", "deleteSegment", 0],
  [0, "/v1/segments/{segmentId}", "getSegment", 0],
  [2, "/v1/segments/{segmentId}", "updateSegment", BODY],
  [4, "/v1/settings/{settingId}", "deleteSetting", 0],
  [0, "/v1/settings/{settingId}", "getSetting", 0],
  [3, "/v1/settings/{settingId}", "updateSetting", BODY],
  [0, "/v1/settings/{settingKeyOrId}/value", "getSettingValueBySdkKey", SDKKEY],
  [3, "/v1/settings/{settingKeyOrId}/value", "updateSettingValueBySdkKey", BODY | QUERY | SDKKEY],
  [2, "/v1/settings/{settingKeyOrId}/value", "replaceSettingValueBySdkKey", BODY | QUERY | SDKKEY],
  [4, "/v1/tags/{tagId}", "deleteTag", 0],
  [0, "/v1/tags/{tagId}", "getTag", 0],
  [2, "/v1/tags/{tagId}", "updateTag", BODY],
  [0, "/v1/tags/{tagId}/settings", "getSettingsByTag", 0],
];
