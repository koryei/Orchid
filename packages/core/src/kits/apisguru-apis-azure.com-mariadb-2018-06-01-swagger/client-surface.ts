/**
 * Typed method surface of the client: one method per OpenAPI operation id,
 * merged with the runtime class so callers get full TypeScript types.
 */
import type * as T from "./models";
import type { Params, RequestOptions } from "./api-params";

type Call<R> = (params?: Params, options?: RequestOptions) => Promise<R>;

/** Every operation of the MariaDB management API as a typed method. */
export interface OrchidClient {
  operationsList: Call<T.OperationListResult>;
  checkNameAvailabilityExecute: Call<T.NameAvailability>;
  locationBasedPerformanceTierList: Call<T.PerformanceTierListResult>;
  locationBasedRecommendedActionSessionsOperationStatusGet: Call<T.RecommendedActionSessionsOperationStatus>;
  locationBasedRecommendedActionSessionsResultList: Call<T.RecommendationActionsResultList>;
  serversList: Call<T.ServerListResult>;
  serversListByResourceGroup: Call<T.ServerListResult>;
  serversDelete: Call<void>;
  serversGet: Call<T.Server>;
  serversUpdate: Call<T.Server>;
  serversCreate: Call<T.Server>;
  advisorsListByServer: Call<T.AdvisorsResultList>;
  advisorsGet: Call<T.Advisor>;
  createRecommendedActionSession: Call<void>;
  recommendedActionsListByServer: Call<T.RecommendationActionsResultList>;
  recommendedActionsGet: Call<T.RecommendationAction>;
  configurationsListByServer: Call<T.ConfigurationListResult>;
  configurationsGet: Call<T.Configuration>;
  configurationsCreateOrUpdate: Call<T.Configuration>;
  databasesListByServer: Call<T.DatabaseListResult>;
  databasesDelete: Call<void>;
  databasesGet: Call<T.Database>;
  databasesCreateOrUpdate: Call<T.Database>;
  firewallRulesListByServer: Call<T.FirewallRuleListResult>;
  firewallRulesDelete: Call<void>;
  firewallRulesGet: Call<T.FirewallRule>;
  firewallRulesCreateOrUpdate: Call<T.FirewallRule>;
  logFilesListByServer: Call<T.LogFileListResult>;
  queryTextsListByServer: Call<T.QueryTextsResultList>;
  queryTextsGet: Call<T.QueryText>;
  replicasListByServer: Call<T.ServerListResult>;
  serversRestart: Call<void>;
  serverSecurityAlertPoliciesGet: Call<T.ServerSecurityAlertPolicy>;
  serverSecurityAlertPoliciesCreateOrUpdate: Call<T.ServerSecurityAlertPolicy>;
  topQueryStatisticsListByServer: Call<T.TopQueryStatisticsResultList>;
  topQueryStatisticsGet: Call<T.QueryStatistic>;
  virtualNetworkRulesListByServer: Call<T.VirtualNetworkRuleListResult>;
  virtualNetworkRulesDelete: Call<void>;
  virtualNetworkRulesGet: Call<T.VirtualNetworkRule>;
  virtualNetworkRulesCreateOrUpdate: Call<T.VirtualNetworkRule>;
  waitStatisticsListByServer: Call<T.WaitStatisticsResultList>;
  waitStatisticsGet: Call<T.WaitStatistic>;
}
