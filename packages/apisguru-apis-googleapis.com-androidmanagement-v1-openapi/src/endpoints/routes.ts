/**
 * Compact route table for the Android Management API.
 *
 * Every row is `[method name, HTTP verb, path template, operationId, takes body]`.
 * `src/client.ts` derives both its typed methods and its `SDK_ENDPOINTS`
 * manifest from this table, so the OpenAPI surface lives in exactly one place.
 */

/** One OpenAPI operation: SDK method name, verb, path template, operationId, body flag. */
export type Route = readonly [name: string, method: string, path: string, operationId: string, body: 0 | 1];

/** 100% of the operations defined in the OpenAPI document, in document order. */
export const ROUTES: readonly Route[] = [
  ["enterprisesList", "GET", "/v1/enterprises", "androidmanagement.enterprises.list", 0],
  ["enterprisesCreate", "POST", "/v1/enterprises", "androidmanagement.enterprises.create", 1],
  ["signupUrlsCreate", "POST", "/v1/signupUrls", "androidmanagement.signupUrls.create", 0],
  ["webAppsDelete", "DELETE", "/v1/{name}", "androidmanagement.enterprises.webApps.delete", 0],
  ["provisioningInfoGet", "GET", "/v1/{name}", "androidmanagement.provisioningInfo.get", 0],
  ["webAppsPatch", "PATCH", "/v1/{name}", "androidmanagement.enterprises.webApps.patch", 1],
  ["operationsCancel", "POST", "/v1/{name}:cancel", "androidmanagement.enterprises.devices.operations.cancel", 0],
  ["devicesIssueCommand", "POST", "/v1/{name}:issueCommand", "androidmanagement.enterprises.devices.issueCommand", 1],
  ["devicesList", "GET", "/v1/{parent}/devices", "androidmanagement.enterprises.devices.list", 0],
  ["enrollmentTokensList", "GET", "/v1/{parent}/enrollmentTokens", "androidmanagement.enterprises.enrollmentTokens.list", 0],
  ["enrollmentTokensCreate", "POST", "/v1/{parent}/enrollmentTokens", "androidmanagement.enterprises.enrollmentTokens.create", 1],
  ["migrationTokensList", "GET", "/v1/{parent}/migrationTokens", "androidmanagement.enterprises.migrationTokens.list", 0],
  ["migrationTokensCreate", "POST", "/v1/{parent}/migrationTokens", "androidmanagement.enterprises.migrationTokens.create", 1],
  ["policiesList", "GET", "/v1/{parent}/policies", "androidmanagement.enterprises.policies.list", 0],
  ["webAppsList", "GET", "/v1/{parent}/webApps", "androidmanagement.enterprises.webApps.list", 0],
  ["webAppsCreate", "POST", "/v1/{parent}/webApps", "androidmanagement.enterprises.webApps.create", 1],
  ["webTokensCreate", "POST", "/v1/{parent}/webTokens", "androidmanagement.enterprises.webTokens.create", 1],
];
