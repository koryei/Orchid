/**
 * Typed surface of the MySQL client: one method per route-table row.
 *
 * Only declarations live here (they are erased at build time); the
 * implementations are installed from the route table at construction time.
 */
import type {
  Advisor,
  AdvisorsResultList,
  Configuration,
  ConfigurationListResult,
  Database,
  DatabaseListResult,
  FirewallRule,
  FirewallRuleListResult,
  LogFileListResult,
  NameAvailability,
  NameAvailabilityRequest,
  OperationListResult,
  PerformanceTierListResult,
  QueryStatistic,
  QueryText,
  QueryTextsResultList,
  RecommendationAction,
  RecommendationActionsResultList,
  RecommendedActionSessionsOperationStatus,
  RequestOptions,
  Server,
  ServerAdministratorResource,
  ServerAdministratorResourceListResult,
  ServerForCreate,
  ServerListResult,
  ServerSecurityAlertPolicy,
  ServerUpdateParameters,
  TopQueryStatisticsInput,
  TopQueryStatisticsResultList,
  VirtualNetworkRule,
  VirtualNetworkRuleListResult,
  WaitStatistic,
  WaitStatisticsInput,
  WaitStatisticsResultList,
} from "./models";

/** Options accepted by every generated SDK method. */
export interface Operations {
  listOperations(options?: RequestOptions): Promise<OperationListResult>;
  checkNameAvailability(
    subscriptionId: string,
    body: NameAvailabilityRequest,
    options?: RequestOptions
  ): Promise<NameAvailability>;
  listPerformanceTiers(
    subscriptionId: string,
    locationName: string,
    options?: RequestOptions
  ): Promise<PerformanceTierListResult>;
  getRecommendedActionSessionOperationStatus(
    subscriptionId: string,
    locationName: string,
    operationId: string,
    options?: RequestOptions
  ): Promise<RecommendedActionSessionsOperationStatus>;
  listRecommendedActionSessionResults(
    subscriptionId: string,
    locationName: string,
    operationId: string,
    options?: RequestOptions
  ): Promise<RecommendationActionsResultList>;
  listServers(subscriptionId: string, options?: RequestOptions): Promise<ServerListResult>;
  listServersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ServerListResult>;
  deleteServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<void>;
  getServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<Server>;
  updateServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerUpdateParameters,
    options?: RequestOptions
  ): Promise<Server>;
  createServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerForCreate,
    options?: RequestOptions
  ): Promise<Server>;
  deleteServerAdministrator(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<void>;
  getServerAdministrator(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<ServerAdministratorResource>;
  createOrUpdateServerAdministrator(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerAdministratorResource,
    options?: RequestOptions
  ): Promise<ServerAdministratorResource>;
  listServerAdministrators(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<ServerAdministratorResourceListResult>;
  listAdvisors(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<AdvisorsResultList>;
  getAdvisor(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    options?: RequestOptions
  ): Promise<Advisor>;
  createRecommendedActionSession(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    databaseName: string,
    options?: RequestOptions
  ): Promise<void>;
  listRecommendedActions(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    params?: { sessionId?: string },
    options?: RequestOptions
  ): Promise<RecommendationActionsResultList>;
  getRecommendedAction(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    recommendedActionName: string,
    options?: RequestOptions
  ): Promise<RecommendationAction>;
  listConfigurations(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<ConfigurationListResult>;
  getConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    configurationName: string,
    options?: RequestOptions
  ): Promise<Configuration>;
  createOrUpdateConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    configurationName: string,
    body: Configuration,
    options?: RequestOptions
  ): Promise<Configuration>;
  listDatabases(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<DatabaseListResult>;
  deleteDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options?: RequestOptions
  ): Promise<void>;
  getDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options?: RequestOptions
  ): Promise<Database>;
  createOrUpdateDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    body: Database,
    options?: RequestOptions
  ): Promise<Database>;
  listFirewallRules(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<FirewallRuleListResult>;
  deleteFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    options?: RequestOptions
  ): Promise<void>;
  getFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    options?: RequestOptions
  ): Promise<FirewallRule>;
  createOrUpdateFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    body: FirewallRule,
    options?: RequestOptions
  ): Promise<FirewallRule>;
  listLogFiles(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<LogFileListResult>;
  listQueryTexts(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    queryIds: readonly string[],
    options?: RequestOptions
  ): Promise<QueryTextsResultList>;
  getQueryText(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    queryId: string,
    options?: RequestOptions
  ): Promise<QueryText>;
  listReplicas(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<ServerListResult>;
  restartServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<void>;
  getSecurityAlertPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    securityAlertPolicyName: string,
    options?: RequestOptions
  ): Promise<ServerSecurityAlertPolicy>;
  createOrUpdateSecurityAlertPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    securityAlertPolicyName: string,
    body: ServerSecurityAlertPolicy,
    options?: RequestOptions
  ): Promise<ServerSecurityAlertPolicy>;
  listTopQueryStatistics(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: TopQueryStatisticsInput,
    options?: RequestOptions
  ): Promise<TopQueryStatisticsResultList>;
  getTopQueryStatistic(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    queryStatisticId: string,
    options?: RequestOptions
  ): Promise<QueryStatistic>;
  listVirtualNetworkRules(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options?: RequestOptions
  ): Promise<VirtualNetworkRuleListResult>;
  deleteVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    options?: RequestOptions
  ): Promise<void>;
  getVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    options?: RequestOptions
  ): Promise<VirtualNetworkRule>;
  createOrUpdateVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    body: VirtualNetworkRule,
    options?: RequestOptions
  ): Promise<VirtualNetworkRule>;
  listWaitStatistics(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: WaitStatisticsInput,
    options?: RequestOptions
  ): Promise<WaitStatisticsResultList>;
  getWaitStatistic(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    waitStatisticsId: string,
    options?: RequestOptions
  ): Promise<WaitStatistic>;
}
