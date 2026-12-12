/**
 * Zero-dependency TypeScript SDK for the Azure Event Hubs management API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every caller-supplied value (base URL, path parameters, query values,
 * headers, payloads, tokens) is validated before it is used.
 *
 * The request engine, the route table and the input hardening live in the
 * shared `@factory/core` kit, so this package only declares its typed surface.
 */
import { EventHubCore, installRoutes } from "@factory/core/kits/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/client-impl";
import type {
  ClientOptions,
  ListOptions,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/types";
import type {
  AccessKeys,
  ArmDisasterRecovery,
  ArmDisasterRecoveryListResult,
  AuthorizationRule,
  AuthorizationRuleListResult,
  CheckNameAvailabilityParameter,
  CheckNameAvailabilityResult,
  ConsumerGroup,
  ConsumerGroupListResult,
  EHNamespace,
  EHNamespaceListResult,
  EventHubListResult,
  Eventhub,
  MessagingPlan,
  MessagingRegionsListResult,
  NetworkRuleSet,
  NetworkRuleSetListResult,
  OperationListResult,
  RegenerateAccessKeyParameters,
} from "@factory/core/kits/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/types";

export { ApiError, TimeoutError } from "@factory/core/kits/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/client-impl";
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/routes";
export type * from "@factory/core/kits/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/types";

/** Typed client: the shared request engine plus one method per OpenAPI operation. */
export class EventHubClient extends EventHubCore {
  static {
    installRoutes(EventHubClient.prototype);
  }
}

/**
 * Typed surface of {@link EventHubClient}. Every method is generated at class
 * initialisation from the route table; this declaration only states its types.
 */
export interface EventHubClient {
  /** `GET /providers/Microsoft.EventHub/operations` - list every Event Hub REST operation. */
  listOperations(options?: RequestOptions): Promise<OperationListResult>;
  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability`. */
  checkNameAvailability(
    subscriptionId: string,
    body: CheckNameAvailabilityParameter,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces`. */
  listNamespaces(subscriptionId: string, options?: RequestOptions): Promise<EHNamespaceListResult>;
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/sku/{sku}/regions`. */
  listRegionsBySku(
    subscriptionId: string,
    sku: string,
    options?: RequestOptions
  ): Promise<MessagingRegionsListResult>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces`. */
  listNamespacesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<EHNamespaceListResult>;
  /** `DELETE .../namespaces/{namespaceName}` - deletes a namespace and every child resource. */
  deleteNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../namespaces/{namespaceName}`. */
  getNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<EHNamespace>;
  /** `PATCH .../namespaces/{namespaceName}` - updates namespace tags and SKU. */
  updateNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options?: RequestOptions
  ): Promise<EHNamespace>;
  /** `PUT .../namespaces/{namespaceName}` - creates or updates a namespace. */
  createOrUpdateNamespace(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: EHNamespace,
    options?: RequestOptions
  ): Promise<EHNamespace>;
  /** `GET .../namespaces/{namespaceName}/AuthorizationRules`. */
  listNamespaceAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<AuthorizationRuleListResult>;
  /** `DELETE .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  deleteNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  getNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AuthorizationRule>;
  /** `PUT .../namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`. */
  createOrUpdateNamespaceAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    body: AuthorizationRule,
    options?: RequestOptions
  ): Promise<AuthorizationRule>;
  /** `POST .../AuthorizationRules/{authorizationRuleName}/listKeys`. */
  listNamespaceKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AccessKeys>;
  /** `POST .../AuthorizationRules/{authorizationRuleName}/regenerateKeys`. */
  regenerateNamespaceKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    authorizationRuleName: string,
    body: RegenerateAccessKeyParameters,
    options?: RequestOptions
  ): Promise<AccessKeys>;
  /** `GET .../namespaces/{namespaceName}/disasterRecoveryConfigs`. */
  listDisasterRecoveryConfigs(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<ArmDisasterRecoveryListResult>;
  /** `POST .../disasterRecoveryConfigs/CheckNameAvailability`. */
  checkDisasterRecoveryNameAvailability(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: CheckNameAvailabilityParameter,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  /** `DELETE .../disasterRecoveryConfigs/{alias}`. */
  deleteDisasterRecoveryConfig(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../disasterRecoveryConfigs/{alias}`. */
  getDisasterRecoveryConfig(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options?: RequestOptions
  ): Promise<ArmDisasterRecovery>;
  /** `PUT .../disasterRecoveryConfigs/{alias}`. */
  createOrUpdateDisasterRecoveryConfig(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    body: ArmDisasterRecovery,
    options?: RequestOptions
  ): Promise<ArmDisasterRecovery>;
  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules`. */
  listDisasterRecoveryAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options?: RequestOptions
  ): Promise<AuthorizationRuleListResult>;
  /** `GET .../disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}`. */
  getDisasterRecoveryAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AuthorizationRule>;
  /** `POST .../disasterRecoveryConfigs/{alias}/AuthorizationRules/{authorizationRuleName}/listKeys`. */
  listDisasterRecoveryKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AccessKeys>;
  /** `POST .../disasterRecoveryConfigs/{alias}/breakPairing`. */
  breakPairing(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `POST .../disasterRecoveryConfigs/{alias}/failover`. */
  failOverDisasterRecovery(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    alias: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../namespaces/{namespaceName}/eventhubs`. */
  listEventHubs(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<EventHubListResult>;
  /** `DELETE .../eventhubs/{eventHubName}`. */
  deleteEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../eventhubs/{eventHubName}`. */
  getEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options?: RequestOptions
  ): Promise<Eventhub>;
  /** `PUT .../eventhubs/{eventHubName}`. */
  createOrUpdateEventHub(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    body: Eventhub,
    options?: RequestOptions
  ): Promise<Eventhub>;
  /** `GET .../eventhubs/{eventHubName}/authorizationRules`. */
  listEventHubAuthorizationRules(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    options?: RequestOptions
  ): Promise<AuthorizationRuleListResult>;
  /** `DELETE .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  deleteEventHubAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  getEventHubAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AuthorizationRule>;
  /** `PUT .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  createOrUpdateEventHubAuthorizationRule(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    body: AuthorizationRule,
    options?: RequestOptions
  ): Promise<AuthorizationRule>;
  /** `POST .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}/ListKeys`. */
  listEventHubKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    options?: RequestOptions
  ): Promise<AccessKeys>;
  /** `POST .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}/regenerateKeys`. */
  regenerateEventHubKeys(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    authorizationRuleName: string,
    body: RegenerateAccessKeyParameters,
    options?: RequestOptions
  ): Promise<AccessKeys>;
  /** `GET .../eventhubs/{eventHubName}/consumergroups`. */
  listConsumerGroups(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<ConsumerGroupListResult>;
  /** `DELETE .../consumergroups/{consumerGroupName}`. */
  deleteConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    consumerGroupName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../consumergroups/{consumerGroupName}`. */
  getConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    consumerGroupName: string,
    options?: RequestOptions
  ): Promise<ConsumerGroup>;
  /** `PUT .../consumergroups/{consumerGroupName}`. */
  createOrUpdateConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    eventHubName: string,
    consumerGroupName: string,
    body: ConsumerGroup,
    options?: RequestOptions
  ): Promise<ConsumerGroup>;
  /** `GET .../namespaces/{namespaceName}/messagingplan`. */
  getMessagingPlan(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<MessagingPlan>;
  /** `GET .../namespaces/{namespaceName}/networkRuleSets`. */
  listNetworkRuleSets(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<NetworkRuleSetListResult>;
  /** `GET .../namespaces/{namespaceName}/networkRuleSets/default`. */
  getNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    options?: RequestOptions
  ): Promise<NetworkRuleSet>;
  /** `PUT .../namespaces/{namespaceName}/networkRuleSets/default`. */
  createOrUpdateNetworkRuleSet(
    subscriptionId: string,
    resourceGroupName: string,
    namespaceName: string,
    body: NetworkRuleSet,
    options?: RequestOptions
  ): Promise<NetworkRuleSet>;
}

/** Convenience factory mirroring `new EventHubClient(options)`. */
export function createClient(options: ClientOptions = {}): EventHubClient {
  return new EventHubClient(options);
}
