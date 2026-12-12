/**
 * Canonical OpenAPI path templates for the Azure Database for MariaDB
 * management API plus the compact operation table shared by the SDK client
 * and the semantic MCP server, so both surfaces stay at 100% endpoint parity.
 */
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_PROVIDER = "/providers/Microsoft.DBforMariaDB";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB`;
const SERVER = `${RESOURCE_GROUP}/servers/{serverName}`;
const LOCATION = `${SUBSCRIPTION}${RESOURCE_PROVIDER}/locations/{locationName}`;

export const OPERATIONS_PATH = `${RESOURCE_PROVIDER}/operations`;
export const CHECK_NAME_AVAILABILITY_PATH = `${SUBSCRIPTION}${RESOURCE_PROVIDER}/checkNameAvailability`;
export const PERFORMANCE_TIERS_PATH = `${LOCATION}/performanceTiers`;
export const RECOMMENDED_ACTION_SESSION_STATUS_PATH = `${LOCATION}/recommendedActionSessionsAzureAsyncOperation/{operationId}`;
export const RECOMMENDED_ACTION_SESSION_RESULT_PATH = `${LOCATION}/recommendedActionSessionsOperationResults/{operationId}`;
export const SERVERS_SUBSCRIPTION_PATH = `${SUBSCRIPTION}${RESOURCE_PROVIDER}/servers`;
export const SERVERS_RESOURCE_GROUP_PATH = `${RESOURCE_GROUP}/servers`;
export const SERVER_PATH = SERVER;
export const ADVISORS_PATH = `${SERVER}/advisors`;
export const ADVISOR_PATH = `${SERVER}/advisors/{advisorName}`;
export const RECOMMENDED_ACTION_SESSION_PATH = `${SERVER}/advisors/{advisorName}/createRecommendedActionSession`;
export const RECOMMENDED_ACTIONS_PATH = `${SERVER}/advisors/{advisorName}/recommendedActions`;
export const RECOMMENDED_ACTION_PATH = `${SERVER}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`;
export const CONFIGURATIONS_PATH = `${SERVER}/configurations`;
export const CONFIGURATION_PATH = `${SERVER}/configurations/{configurationName}`;
export const DATABASES_PATH = `${SERVER}/databases`;
export const DATABASE_PATH = `${SERVER}/databases/{databaseName}`;
export const FIREWALL_RULES_PATH = `${SERVER}/firewallRules`;
export const FIREWALL_RULE_PATH = `${SERVER}/firewallRules/{firewallRuleName}`;
export const LOG_FILES_PATH = `${SERVER}/logFiles`;
export const QUERY_TEXTS_PATH = `${SERVER}/queryTexts`;
export const QUERY_TEXT_PATH = `${SERVER}/queryTexts/{queryId}`;
export const REPLICAS_PATH = `${SERVER}/replicas`;
export const RESTART_PATH = `${SERVER}/restart`;
export const SECURITY_ALERT_POLICY_PATH = `${SERVER}/securityAlertPolicies/{securityAlertPolicyName}`;
export const TOP_QUERY_STATISTICS_PATH = `${SERVER}/topQueryStatistics`;
export const TOP_QUERY_STATISTIC_PATH = `${SERVER}/topQueryStatistics/{queryStatisticId}`;
export const VIRTUAL_NETWORK_RULES_PATH = `${SERVER}/virtualNetworkRules`;
export const VIRTUAL_NETWORK_RULE_PATH = `${SERVER}/virtualNetworkRules/{virtualNetworkRuleName}`;
export const WAIT_STATISTICS_PATH = `${SERVER}/waitStatistics`;
export const WAIT_STATISTIC_PATH = `${SERVER}/waitStatistics/{waitStatisticsId}`;

/** One flattened operation row: `[method, path, operationId]`. */
export type OpRow = readonly [method: string, path: string, operationId: string];

/**
 * Compact operation table. Each entry is `[path, "METHOD operationId ..."]`
 * so a path shared by several operations is written once.
 */
const TABLE: readonly (readonly [string, string])[] = [
  [OPERATIONS_PATH, "GET operationsList"],
  [CHECK_NAME_AVAILABILITY_PATH, "POST checkNameAvailabilityExecute"],
  [PERFORMANCE_TIERS_PATH, "GET locationBasedPerformanceTierList"],
  [RECOMMENDED_ACTION_SESSION_STATUS_PATH, "GET locationBasedRecommendedActionSessionsOperationStatusGet"],
  [RECOMMENDED_ACTION_SESSION_RESULT_PATH, "GET locationBasedRecommendedActionSessionsResultList"],
  [SERVERS_SUBSCRIPTION_PATH, "GET serversList"],
  [SERVERS_RESOURCE_GROUP_PATH, "GET serversListByResourceGroup"],
  [SERVER_PATH, "DELETE serversDelete GET serversGet PATCH serversUpdate PUT serversCreate"],
  [ADVISORS_PATH, "GET advisorsListByServer"],
  [ADVISOR_PATH, "GET advisorsGet"],
  [RECOMMENDED_ACTION_SESSION_PATH, "POST createRecommendedActionSession"],
  [RECOMMENDED_ACTIONS_PATH, "GET recommendedActionsListByServer"],
  [RECOMMENDED_ACTION_PATH, "GET recommendedActionsGet"],
  [CONFIGURATIONS_PATH, "GET configurationsListByServer"],
  [CONFIGURATION_PATH, "GET configurationsGet PUT configurationsCreateOrUpdate"],
  [DATABASES_PATH, "GET databasesListByServer"],
  [DATABASE_PATH, "DELETE databasesDelete GET databasesGet PUT databasesCreateOrUpdate"],
  [FIREWALL_RULES_PATH, "GET firewallRulesListByServer"],
  [FIREWALL_RULE_PATH, "DELETE firewallRulesDelete GET firewallRulesGet PUT firewallRulesCreateOrUpdate"],
  [LOG_FILES_PATH, "GET logFilesListByServer"],
  [QUERY_TEXTS_PATH, "GET queryTextsListByServer"],
  [QUERY_TEXT_PATH, "GET queryTextsGet"],
  [REPLICAS_PATH, "GET replicasListByServer"],
  [RESTART_PATH, "POST serversRestart"],
  [SECURITY_ALERT_POLICY_PATH, "GET serverSecurityAlertPoliciesGet PUT serverSecurityAlertPoliciesCreateOrUpdate"],
  [TOP_QUERY_STATISTICS_PATH, "GET topQueryStatisticsListByServer"],
  [TOP_QUERY_STATISTIC_PATH, "GET topQueryStatisticsGet"],
  [VIRTUAL_NETWORK_RULES_PATH, "GET virtualNetworkRulesListByServer"],
  [VIRTUAL_NETWORK_RULE_PATH, "DELETE virtualNetworkRulesDelete GET virtualNetworkRulesGet PUT virtualNetworkRulesCreateOrUpdate"],
  [WAIT_STATISTICS_PATH, "GET waitStatisticsListByServer"],
  [WAIT_STATISTIC_PATH, "GET waitStatisticsGet"],
];

function rowsFor(path: string, spec: string): OpRow[] {
  const tokens = spec.split(" ");
  const rows: OpRow[] = [];
  for (let index = 0; index + 1 < tokens.length; index += 2) {
    rows.push([tokens[index] ?? "", path, tokens[index + 1] ?? ""]);
  }
  return rows;
}

/** Every operation of the OpenAPI document as `[method, path, operationId]`. */
export const OPS: readonly OpRow[] = TABLE.flatMap(([path, spec]) => rowsFor(path, spec));
