/**
 * Compact operation table. Each entry is `[path, "METHOD operationId ..."]`
 * so a path shared by several operations is written once. `OPS` flattens the
 * table into rows consumed by the SDK manifest and the MCP tool catalogue.
 */
import * as P from "./paths";

export type OpRow = readonly [method: string, path: string, operationId: string];

const TABLE: readonly (readonly [string, string])[] = [
  [P.OPERATIONS_PATH, "GET operationsList"],
  [P.CHECK_NAME_AVAILABILITY_PATH, "POST checkNameAvailabilityExecute"],
  [P.PERFORMANCE_TIERS_PATH, "GET locationBasedPerformanceTierList"],
  [P.RECOMMENDED_ACTION_SESSION_STATUS_PATH, "GET locationBasedRecommendedActionSessionsOperationStatusGet"],
  [P.RECOMMENDED_ACTION_SESSION_RESULT_PATH, "GET locationBasedRecommendedActionSessionsResultList"],
  [P.SERVERS_SUBSCRIPTION_PATH, "GET serversList"],
  [P.SERVERS_RESOURCE_GROUP_PATH, "GET serversListByResourceGroup"],
  [P.SERVER_PATH, "DELETE serversDelete GET serversGet PATCH serversUpdate PUT serversCreate"],
  [P.ADVISORS_PATH, "GET advisorsListByServer"],
  [P.ADVISOR_PATH, "GET advisorsGet"],
  [P.RECOMMENDED_ACTION_SESSION_PATH, "POST createRecommendedActionSession"],
  [P.RECOMMENDED_ACTIONS_PATH, "GET recommendedActionsListByServer"],
  [P.RECOMMENDED_ACTION_PATH, "GET recommendedActionsGet"],
  [P.CONFIGURATIONS_PATH, "GET configurationsListByServer"],
  [P.CONFIGURATION_PATH, "GET configurationsGet PUT configurationsCreateOrUpdate"],
  [P.DATABASES_PATH, "GET databasesListByServer"],
  [P.DATABASE_PATH, "DELETE databasesDelete GET databasesGet PUT databasesCreateOrUpdate"],
  [P.FIREWALL_RULES_PATH, "GET firewallRulesListByServer"],
  [P.FIREWALL_RULE_PATH, "DELETE firewallRulesDelete GET firewallRulesGet PUT firewallRulesCreateOrUpdate"],
  [P.LOG_FILES_PATH, "GET logFilesListByServer"],
  [P.QUERY_TEXTS_PATH, "GET queryTextsListByServer"],
  [P.QUERY_TEXT_PATH, "GET queryTextsGet"],
  [P.REPLICAS_PATH, "GET replicasListByServer"],
  [P.RESTART_PATH, "POST serversRestart"],
  [P.SECURITY_ALERT_POLICY_PATH, "GET serverSecurityAlertPoliciesGet PUT serverSecurityAlertPoliciesCreateOrUpdate"],
  [P.TOP_QUERY_STATISTICS_PATH, "GET topQueryStatisticsListByServer"],
  [P.TOP_QUERY_STATISTIC_PATH, "GET topQueryStatisticsGet"],
  [P.VIRTUAL_NETWORK_RULES_PATH, "GET virtualNetworkRulesListByServer"],
  [P.VIRTUAL_NETWORK_RULE_PATH, "DELETE virtualNetworkRulesDelete GET virtualNetworkRulesGet PUT virtualNetworkRulesCreateOrUpdate"],
  [P.WAIT_STATISTICS_PATH, "GET waitStatisticsListByServer"],
  [P.WAIT_STATISTIC_PATH, "GET waitStatisticsGet"],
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
