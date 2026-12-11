/**
 * Compact operation table of the Azure Event Grid Management API.
 *
 * One line per OpenAPI operation:
 *
 *     <METHOD> <path template> <operationId> [B]
 *
 * The trailing `B` marks an operation that accepts a JSON request body. Every
 * consumer (SDK endpoint manifest, typed client methods and MCP tools) is
 * derived from this single table, so endpoint parity can never drift.
 */
import type { OperationRow } from "./ops-local";

const PLACEHOLDER = /\{([^}]+)\}/g;

const OPERATION_TABLE = `GET /providers/Microsoft.EventGrid/operations Operations_List
GET /providers/Microsoft.EventGrid/topicTypes TopicTypes_List
GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName} TopicTypes_Get
GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes TopicTypes_ListEventTypes
GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions EventSubscriptions_ListGlobalBySubscription
GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions EventSubscriptions_ListRegionalBySubscription
GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListRegionalBySubscriptionForTopicType
GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListGlobalBySubscriptionForTopicType
GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics Topics_ListBySubscription
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions EventSubscriptions_ListGlobalByResourceGroup
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions EventSubscriptions_ListRegionalByResourceGroup
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListRegionalByResourceGroupForTopicType
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions EventSubscriptions_ListGlobalByResourceGroupForTopicType
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics Topics_ListByResourceGroup
DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName} Topics_Delete
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName} Topics_Get
PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName} Topics_Update B
PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName} Topics_CreateOrUpdate B
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys Topics_ListSharedAccessKeys
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey Topics_RegenerateKey B
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions EventSubscriptions_ListByResource
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes Topics_ListEventTypes
DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName} EventSubscriptions_Delete
GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName} EventSubscriptions_Get
PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName} EventSubscriptions_Update B
PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName} EventSubscriptions_CreateOrUpdate B
POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl EventSubscriptions_GetFullUrl`;

/** Path parameter names of a template, in order. */
export function pathKeys(template: string): string[] {
  return [...template.matchAll(PLACEHOLDER)].map((hit) => hit[1] ?? "");
}

/** Parsed rows of {@link OPERATION_TABLE}. */
export const ROWS: readonly OperationRow[] = OPERATION_TABLE.split("\n").map((line) => {
  const [m = "", p = "", o = "", flag = ""] = line.trim().split(" ");
  return { m, p, o, b: flag === "B", k: pathKeys(p) };
});
