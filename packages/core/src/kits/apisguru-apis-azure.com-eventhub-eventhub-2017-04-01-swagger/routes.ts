/**
 * Single source of truth for the Event Hubs API surface: one row per OpenAPI
 * operation. Every row becomes one SDK prototype method, one `SDK_ENDPOINTS`
 * entry and one MCP tool, so the whole package is table-driven.
 */
import type { EndpointSpec } from "./types";

const P = "/providers/Microsoft.EventHub";
const S = "/subscriptions/{subscriptionId}";
const N = `${S}/resourceGroups/{resourceGroupName}${P}/namespaces/{namespaceName}`;
const H = `${N}/eventhubs`;
const HUB = `${H}/{eventHubName}`;
const RULE = `${N}/AuthorizationRules/{authorizationRuleName}`;
const D = `${N}/disasterRecoveryConfigs`;
const ALIAS = `${D}/{alias}`;
const ALIAS_RULE = `${ALIAS}/AuthorizationRules/{authorizationRuleName}`;
const HUB_RULE = `${HUB}/authorizationRules/{authorizationRuleName}`;
const GROUP = `${HUB}/consumergroups/{consumerGroupName}`;
const NETWORK = `${N}/networkRuleSets`;

/** Argument shape of a route: `plain` (path only), `body` (JSON body) or `paged` (`$skip`/`$top`). */
export const PLAIN = "plain";
export const BODY = "body";
export const PAGED = "paged";

/** One route row: `[methodName, httpMethod, pathTemplate, shape, operationId]`. */
export type RouteShape = typeof PLAIN | typeof BODY | typeof PAGED;

/** Tuple layout of a route row. */
export type Route = readonly [string, string, string, RouteShape, string];

/** Every operation of the Event Hubs OpenAPI document. */
export const ROUTES: readonly Route[] = [
  ["listOperations", "GET", `${P}/operations`, PLAIN, "Operations_List"],
  ["checkNameAvailability", "POST", `${S}${P}/CheckNameAvailability`, BODY, "Namespaces_CheckNameAvailability"],
  ["listNamespaces", "GET", `${S}${P}/namespaces`, PLAIN, "Namespaces_List"],
  ["listRegionsBySku", "GET", `${S}${P}/sku/{sku}/regions`, PLAIN, "Regions_ListBySku"],
  [
    "listNamespacesByResourceGroup",
    "GET",
    `${S}/resourceGroups/{resourceGroupName}${P}/namespaces`,
    PLAIN,
    "Namespaces_ListByResourceGroup",
  ],
  ["deleteNamespace", "DELETE", N, PLAIN, "Namespaces_Delete"],
  ["getNamespace", "GET", N, PLAIN, "Namespaces_Get"],
  ["updateNamespace", "PATCH", N, BODY, "Namespaces_Update"],
  ["createOrUpdateNamespace", "PUT", N, BODY, "Namespaces_CreateOrUpdate"],
  ["listNamespaceAuthorizationRules", "GET", `${N}/AuthorizationRules`, PLAIN, "Namespaces_ListAuthorizationRules"],
  ["deleteNamespaceAuthorizationRule", "DELETE", RULE, PLAIN, "Namespaces_DeleteAuthorizationRule"],
  ["getNamespaceAuthorizationRule", "GET", RULE, PLAIN, "Namespaces_GetAuthorizationRule"],
  ["createOrUpdateNamespaceAuthorizationRule", "PUT", RULE, BODY, "Namespaces_CreateOrUpdateAuthorizationRule"],
  ["listNamespaceKeys", "POST", `${RULE}/listKeys`, PLAIN, "Namespaces_ListKeys"],
  ["regenerateNamespaceKeys", "POST", `${RULE}/regenerateKeys`, BODY, "Namespaces_RegenerateKeys"],
  ["listDisasterRecoveryConfigs", "GET", D, PLAIN, "DisasterRecoveryConfigs_List"],
  [
    "checkDisasterRecoveryNameAvailability",
    "POST",
    `${D}/CheckNameAvailability`,
    BODY,
    "DisasterRecoveryConfigs_CheckNameAvailability",
  ],
  ["deleteDisasterRecoveryConfig", "DELETE", ALIAS, PLAIN, "DisasterRecoveryConfigs_Delete"],
  ["getDisasterRecoveryConfig", "GET", ALIAS, PLAIN, "DisasterRecoveryConfigs_Get"],
  ["createOrUpdateDisasterRecoveryConfig", "PUT", ALIAS, BODY, "DisasterRecoveryConfigs_CreateOrUpdate"],
  [
    "listDisasterRecoveryAuthorizationRules",
    "GET",
    `${ALIAS}/AuthorizationRules`,
    PLAIN,
    "DisasterRecoveryConfigs_ListAuthorizationRules",
  ],
  [
    "getDisasterRecoveryAuthorizationRule",
    "GET",
    ALIAS_RULE,
    PLAIN,
    "DisasterRecoveryConfigs_GetAuthorizationRule",
  ],
  ["listDisasterRecoveryKeys", "POST", `${ALIAS_RULE}/listKeys`, PLAIN, "DisasterRecoveryConfigs_ListKeys"],
  ["breakPairing", "POST", `${ALIAS}/breakPairing`, PLAIN, "DisasterRecoveryConfigs_BreakPairing"],
  ["failOverDisasterRecovery", "POST", `${ALIAS}/failover`, PLAIN, "DisasterRecoveryConfigs_FailOver"],
  ["listEventHubs", "GET", H, PAGED, "EventHubs_ListByNamespace"],
  ["deleteEventHub", "DELETE", HUB, PLAIN, "EventHubs_Delete"],
  ["getEventHub", "GET", HUB, PLAIN, "EventHubs_Get"],
  ["createOrUpdateEventHub", "PUT", HUB, BODY, "EventHubs_CreateOrUpdate"],
  ["listEventHubAuthorizationRules", "GET", `${HUB}/authorizationRules`, PLAIN, "EventHubs_ListAuthorizationRules"],
  ["deleteEventHubAuthorizationRule", "DELETE", HUB_RULE, PLAIN, "EventHubs_DeleteAuthorizationRule"],
  ["getEventHubAuthorizationRule", "GET", HUB_RULE, PLAIN, "EventHubs_GetAuthorizationRule"],
  ["createOrUpdateEventHubAuthorizationRule", "PUT", HUB_RULE, BODY, "EventHubs_CreateOrUpdateAuthorizationRule"],
  ["listEventHubKeys", "POST", `${HUB_RULE}/ListKeys`, PLAIN, "EventHubs_ListKeys"],
  ["regenerateEventHubKeys", "POST", `${HUB_RULE}/regenerateKeys`, BODY, "EventHubs_RegenerateKeys"],
  ["listConsumerGroups", "GET", `${HUB}/consumergroups`, PAGED, "ConsumerGroups_ListByEventHub"],
  ["deleteConsumerGroup", "DELETE", GROUP, PLAIN, "ConsumerGroups_Delete"],
  ["getConsumerGroup", "GET", GROUP, PLAIN, "ConsumerGroups_Get"],
  ["createOrUpdateConsumerGroup", "PUT", GROUP, BODY, "ConsumerGroups_CreateOrUpdate"],
  ["getMessagingPlan", "GET", `${N}/messagingplan`, PLAIN, "Namespaces_GetMessagingPlan"],
  ["listNetworkRuleSets", "GET", NETWORK, PLAIN, "Namespaces_ListNetworkRuleSets"],
  ["getNetworkRuleSet", "GET", `${NETWORK}/default`, PLAIN, "Namespaces_GetNetworkRuleSet"],
  ["createOrUpdateNetworkRuleSet", "PUT", `${NETWORK}/default`, BODY, "Namespaces_CreateOrUpdateNetworkRuleSet"],
];

/** 100% of the operations defined in the Event Hubs OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([, method, path, , operationId]) => ({
  method,
  path,
  operationId,
}));
