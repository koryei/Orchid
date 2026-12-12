/**
 * Route table of the Azure MySQL management API.
 *
 * Every OpenAPI operation is one row `[method, path, operationId, sdkMethod,
 * tail]`; the SDK methods, the MCP tools and both endpoint manifests are
 * generated from this single table, so each path template and operation id is
 * written exactly once.
 */

/** One table row: `[method, path, operationId, sdkMethod, tail?]`. */
export type Row = readonly [method: string, path: string, operationId: string, name: string, tail?: string];

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const PV = "/providers/Microsoft.DBforMySQL";
const SVC = `${SUB}/resourceGroups/{resourceGroupName}${PV}/servers`;
const SV = `${SVC}/{serverName}`;

/**
 * `tail` describes the extra argument a row accepts after its path parameters:
 * `b` a JSON body, `q` a `sessionId` query map, `a` repeated `queryIds`, `d` a
 * `databaseName` query value.
 */
export const ROWS: readonly Row[] = [
  ["GET", `${PV}/operations`, "Operations_List", "listOperations"],
  ["POST", `${SUB}${PV}/checkNameAvailability`, "CheckNameAvailability_Execute", "checkNameAvailability", "b"],
  ["GET", `${SUB}${PV}/locations/{locationName}/performanceTiers`, "LocationBasedPerformanceTier_List", "listPerformanceTiers"],
  ["GET", `${SUB}${PV}/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}`, "LocationBasedRecommendedActionSessionsOperationStatus_Get", "getRecommendedActionSessionOperationStatus"],
  ["GET", `${SUB}${PV}/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}`, "LocationBasedRecommendedActionSessionsResult_List", "listRecommendedActionSessionResults"],
  ["GET", `${SUB}${PV}/servers`, "Servers_List", "listServers"],
  ["GET", SVC, "Servers_ListByResourceGroup", "listServersByResourceGroup"],
  ["DELETE", SV, "Servers_Delete", "deleteServer"],
  ["GET", SV, "Servers_Get", "getServer"],
  ["PATCH", SV, "Servers_Update", "updateServer", "b"],
  ["PUT", SV, "Servers_Create", "createServer", "b"],
  ["DELETE", `${SV}/Administrators/activeDirectory`, "ServerAdministrators_Delete", "deleteServerAdministrator"],
  ["GET", `${SV}/Administrators/activeDirectory`, "ServerAdministrators_Get", "getServerAdministrator"],
  ["PUT", `${SV}/Administrators/activeDirectory`, "ServerAdministrators_CreateOrUpdate", "createOrUpdateServerAdministrator", "b"],
  ["GET", `${SV}/administrators`, "ServerAdministrators_ListByServer", "listServerAdministrators"],
  ["GET", `${SV}/advisors`, "Advisors_ListByServer", "listAdvisors"],
  ["GET", `${SV}/advisors/{advisorName}`, "Advisors_Get", "getAdvisor"],
  ["POST", `${SV}/advisors/{advisorName}/createRecommendedActionSession`, "CreateRecommendedActionSession", "createRecommendedActionSession", "d"],
  ["GET", `${SV}/advisors/{advisorName}/recommendedActions`, "RecommendedActions_ListByServer", "listRecommendedActions", "q"],
  ["GET", `${SV}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`, "RecommendedActions_Get", "getRecommendedAction"],
  ["GET", `${SV}/configurations`, "Configurations_ListByServer", "listConfigurations"],
  ["GET", `${SV}/configurations/{configurationName}`, "Configurations_Get", "getConfiguration"],
  ["PUT", `${SV}/configurations/{configurationName}`, "Configurations_CreateOrUpdate", "createOrUpdateConfiguration", "b"],
  ["GET", `${SV}/databases`, "Databases_ListByServer", "listDatabases"],
  ["DELETE", `${SV}/databases/{databaseName}`, "Databases_Delete", "deleteDatabase"],
  ["GET", `${SV}/databases/{databaseName}`, "Databases_Get", "getDatabase"],
  ["PUT", `${SV}/databases/{databaseName}`, "Databases_CreateOrUpdate", "createOrUpdateDatabase", "b"],
  ["GET", `${SV}/firewallRules`, "FirewallRules_ListByServer", "listFirewallRules"],
  ["DELETE", `${SV}/firewallRules/{firewallRuleName}`, "FirewallRules_Delete", "deleteFirewallRule"],
  ["GET", `${SV}/firewallRules/{firewallRuleName}`, "FirewallRules_Get", "getFirewallRule"],
  ["PUT", `${SV}/firewallRules/{firewallRuleName}`, "FirewallRules_CreateOrUpdate", "createOrUpdateFirewallRule", "b"],
  ["GET", `${SV}/logFiles`, "LogFiles_ListByServer", "listLogFiles"],
  ["GET", `${SV}/queryTexts`, "QueryTexts_ListByServer", "listQueryTexts", "a"],
  ["GET", `${SV}/queryTexts/{queryId}`, "QueryTexts_Get", "getQueryText"],
  ["GET", `${SV}/replicas`, "Replicas_ListByServer", "listReplicas"],
  ["POST", `${SV}/restart`, "Servers_Restart", "restartServer"],
  ["GET", `${SV}/securityAlertPolicies/{securityAlertPolicyName}`, "ServerSecurityAlertPolicies_Get", "getSecurityAlertPolicy"],
  ["PUT", `${SV}/securityAlertPolicies/{securityAlertPolicyName}`, "ServerSecurityAlertPolicies_CreateOrUpdate", "createOrUpdateSecurityAlertPolicy", "b"],
  ["GET", `${SV}/topQueryStatistics`, "TopQueryStatistics_ListByServer", "listTopQueryStatistics", "b"],
  ["GET", `${SV}/topQueryStatistics/{queryStatisticId}`, "TopQueryStatistics_Get", "getTopQueryStatistic"],
  ["GET", `${SV}/virtualNetworkRules`, "VirtualNetworkRules_ListByServer", "listVirtualNetworkRules"],
  ["DELETE", `${SV}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_Delete", "deleteVirtualNetworkRule"],
  ["GET", `${SV}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_Get", "getVirtualNetworkRule"],
  ["PUT", `${SV}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_CreateOrUpdate", "createOrUpdateVirtualNetworkRule", "b"],
  ["GET", `${SV}/waitStatistics`, "WaitStatistics_ListByServer", "listWaitStatistics", "b"],
  ["GET", `${SV}/waitStatistics/{waitStatisticsId}`, "WaitStatistics_Get", "getWaitStatistic"],
];

/** Manifest of every operation, derived from {@link ROWS}. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** snake_case tool name of a row, derived from its SDK method name. */
export function toolNameOf(sdkMethod: string): string {
  return sdkMethod.replace(/([A-Z])/g, "_$1").toLowerCase();
}
