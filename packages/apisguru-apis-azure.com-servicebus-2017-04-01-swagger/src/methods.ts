/**
 * Typed convenience methods of the Service Bus SDK.
 *
 * Every method only forwards to the table-driven dispatcher of
 * {@link file://./client.ts}; the implementations are generated from the
 * route table so there is exactly one place per operation.
 */
import type { OrchidClient } from "./client";
import type {
  AccessKeys,
  AliasAuthorizationRuleParams,
  AliasParams,
  ApiVersionParams,
  CheckNameAvailabilityParams,
  EntitySubscriptionListParams,
  EntitySubscriptionParams,
  JsonObject,
  ListResult,
  MigrationConfigProperties,
  MigrationConfigParams,
  NameAvailabilityResult,
  NamespaceAuthorizationRuleParams,
  NamespaceListParams,
  NamespaceParams,
  QueueAuthorizationRuleParams,
  QueueParams,
  RegionsListBySkuParams,
  RequestOptions,
  ResourceGroupParams,
  RuleParams,
  SBNamespace,
  SubscriptionParams,
  TopicAuthorizationRuleParams,
  TopicListParams,
  TopicParams,
} from "./types";

/** Options carrying a namespace or alias name to check for availability. */
export interface NamespaceNameParams extends NamespaceParams {
  name: string;
}

/** Public surface of the client beyond the transport primitives. */
export interface ClientMethods {
  operationsList(p?: ApiVersionParams, o?: RequestOptions): Promise<ListResult<JsonObject>>;
  namespacesCheckNameAvailability(
    p: CheckNameAvailabilityParams,
    o?: RequestOptions
  ): Promise<NameAvailabilityResult>;
  namespacesList(p: SubscriptionParams, o?: RequestOptions): Promise<ListResult<SBNamespace>>;
  premiumMessagingRegionsList(
    p: SubscriptionParams,
    o?: RequestOptions
  ): Promise<ListResult<JsonObject>>;
  regionsListBySku(p: RegionsListBySkuParams, o?: RequestOptions): Promise<ListResult<JsonObject>>;
  namespacesListByResourceGroup(
    p: ResourceGroupParams,
    o?: RequestOptions
  ): Promise<ListResult<SBNamespace>>;
  namespacesDelete(p: NamespaceParams, o?: RequestOptions): Promise<undefined>;
  namespacesGet(p: NamespaceParams, o?: RequestOptions): Promise<SBNamespace>;
  namespacesUpdate(p: NamespaceParams, body: JsonObject, o?: RequestOptions): Promise<SBNamespace>;
  namespacesCreateOrUpdate(
    p: NamespaceParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<SBNamespace>;
  namespacesListAuthorizationRules(
    p: NamespaceParams,
    o?: RequestOptions
  ): Promise<ListResult<JsonObject>>;
  namespacesDeleteAuthorizationRule(
    p: NamespaceAuthorizationRuleParams,
    o?: RequestOptions
  ): Promise<undefined>;
  namespacesGetAuthorizationRule(
    p: NamespaceAuthorizationRuleParams,
    o?: RequestOptions
  ): Promise<JsonObject>;
  namespacesCreateOrUpdateAuthorizationRule(
    p: NamespaceAuthorizationRuleParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<JsonObject>;
  namespacesListKeys(p: NamespaceAuthorizationRuleParams, o?: RequestOptions): Promise<AccessKeys>;
  namespacesRegenerateKeys(
    p: NamespaceAuthorizationRuleParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<AccessKeys>;
  disasterRecoveryConfigsList(
    p: NamespaceParams,
    o?: RequestOptions
  ): Promise<ListResult<JsonObject>>;
  disasterRecoveryConfigsCheckNameAvailability(
    p: NamespaceNameParams,
    o?: RequestOptions
  ): Promise<NameAvailabilityResult>;
  disasterRecoveryConfigsDelete(p: AliasParams, o?: RequestOptions): Promise<undefined>;
  disasterRecoveryConfigsGet(p: AliasParams, o?: RequestOptions): Promise<JsonObject>;
  disasterRecoveryConfigsCreateOrUpdate(
    p: AliasParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<JsonObject>;
  disasterRecoveryConfigsListAuthorizationRules(
    p: AliasParams,
    o?: RequestOptions
  ): Promise<ListResult<JsonObject>>;
  disasterRecoveryConfigsGetAuthorizationRule(
    p: AliasAuthorizationRuleParams,
    o?: RequestOptions
  ): Promise<JsonObject>;
  disasterRecoveryConfigsListKeys(
    p: AliasAuthorizationRuleParams,
    o?: RequestOptions
  ): Promise<AccessKeys>;
  disasterRecoveryConfigsBreakPairing(p: AliasParams, o?: RequestOptions): Promise<undefined>;
  disasterRecoveryConfigsFailOver(p: AliasParams, o?: RequestOptions): Promise<undefined>;
  eventHubsListByNamespace(p: NamespaceParams, o?: RequestOptions): Promise<ListResult<JsonObject>>;
  namespacesMigrate(p: NamespaceParams, body: JsonObject, o?: RequestOptions): Promise<undefined>;
  migrationConfigsList(
    p: NamespaceParams,
    o?: RequestOptions
  ): Promise<ListResult<MigrationConfigProperties>>;
  migrationConfigsDelete(p: MigrationConfigParams, o?: RequestOptions): Promise<undefined>;
  migrationConfigsGet(
    p: MigrationConfigParams,
    o?: RequestOptions
  ): Promise<MigrationConfigProperties>;
  migrationConfigsCreateAndStartMigration(
    p: MigrationConfigParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<MigrationConfigProperties>;
  migrationConfigsRevert(p: MigrationConfigParams, o?: RequestOptions): Promise<undefined>;
  migrationConfigsCompleteMigration(
    p: MigrationConfigParams,
    o?: RequestOptions
  ): Promise<undefined>;
  namespacesListNetworkRuleSets(
    p: NamespaceParams,
    o?: RequestOptions
  ): Promise<ListResult<JsonObject>>;
  namespacesGetNetworkRuleSet(p: NamespaceParams, o?: RequestOptions): Promise<JsonObject>;
  namespacesCreateOrUpdateNetworkRuleSet(
    p: NamespaceParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<JsonObject>;
  queuesListByNamespace(p: NamespaceListParams, o?: RequestOptions): Promise<ListResult<JsonObject>>;
  queuesDelete(p: QueueParams, o?: RequestOptions): Promise<undefined>;
  queuesGet(p: QueueParams, o?: RequestOptions): Promise<JsonObject>;
  queuesCreateOrUpdate(p: QueueParams, body: JsonObject, o?: RequestOptions): Promise<JsonObject>;
  queuesListAuthorizationRules(p: QueueParams, o?: RequestOptions): Promise<ListResult<JsonObject>>;
  queuesDeleteAuthorizationRule(
    p: QueueAuthorizationRuleParams,
    o?: RequestOptions
  ): Promise<undefined>;
  queuesGetAuthorizationRule(
    p: QueueAuthorizationRuleParams,
    o?: RequestOptions
  ): Promise<JsonObject>;
  queuesCreateOrUpdateAuthorizationRule(
    p: QueueAuthorizationRuleParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<JsonObject>;
  queuesListKeys(p: QueueAuthorizationRuleParams, o?: RequestOptions): Promise<AccessKeys>;
  queuesRegenerateKeys(
    p: QueueAuthorizationRuleParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<AccessKeys>;
  topicsListByNamespace(p: NamespaceListParams, o?: RequestOptions): Promise<ListResult<JsonObject>>;
  topicsDelete(p: TopicParams, o?: RequestOptions): Promise<undefined>;
  topicsGet(p: TopicParams, o?: RequestOptions): Promise<JsonObject>;
  topicsCreateOrUpdate(p: TopicParams, body: JsonObject, o?: RequestOptions): Promise<JsonObject>;
  topicsListAuthorizationRules(p: TopicParams, o?: RequestOptions): Promise<ListResult<JsonObject>>;
  topicsDeleteAuthorizationRule(
    p: TopicAuthorizationRuleParams,
    o?: RequestOptions
  ): Promise<undefined>;
  topicsGetAuthorizationRule(
    p: TopicAuthorizationRuleParams,
    o?: RequestOptions
  ): Promise<JsonObject>;
  topicsCreateOrUpdateAuthorizationRule(
    p: TopicAuthorizationRuleParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<JsonObject>;
  topicsListKeys(p: TopicAuthorizationRuleParams, o?: RequestOptions): Promise<AccessKeys>;
  topicsRegenerateKeys(
    p: TopicAuthorizationRuleParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<AccessKeys>;
  subscriptionsListByTopic(p: TopicListParams, o?: RequestOptions): Promise<ListResult<JsonObject>>;
  subscriptionsDelete(p: EntitySubscriptionParams, o?: RequestOptions): Promise<undefined>;
  subscriptionsGet(p: EntitySubscriptionParams, o?: RequestOptions): Promise<JsonObject>;
  subscriptionsCreateOrUpdate(
    p: EntitySubscriptionParams,
    body: JsonObject,
    o?: RequestOptions
  ): Promise<JsonObject>;
  rulesListBySubscriptions(
    p: EntitySubscriptionListParams,
    o?: RequestOptions
  ): Promise<ListResult<JsonObject>>;
  rulesDelete(p: RuleParams, o?: RequestOptions): Promise<undefined>;
  rulesGet(p: RuleParams, o?: RequestOptions): Promise<JsonObject>;
  rulesCreateOrUpdate(p: RuleParams, body: JsonObject, o?: RequestOptions): Promise<JsonObject>;
}
