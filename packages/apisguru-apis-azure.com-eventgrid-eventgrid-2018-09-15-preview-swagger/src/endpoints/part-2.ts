import type { EndpointRow } from "./types";

const SUB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers";

/** Second half of the Azure EventGrid operation table. */
export const ENDPOINT_ROWS_PART_2: readonly EndpointRow[] = [
  ["GET", `${SUB}/eventSubscriptions`, "EventSubscriptions_ListGlobalByResourceGroup"],
  [
    "GET",
    `${SUB}/locations/{location}/eventSubscriptions`,
    "EventSubscriptions_ListRegionalByResourceGroup",
  ],
  [
    "GET",
    `${SUB}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`,
    "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
  ],
  [
    "GET",
    `${SUB}/topicTypes/{topicTypeName}/eventSubscriptions`,
    "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
  ],
  ["GET", `${SUB}/topics`, "Topics_ListByResourceGroup"],
  ["DELETE", `${SUB}/topics/{topicName}`, "Topics_Delete"],
  ["GET", `${SUB}/topics/{topicName}`, "Topics_Get"],
  ["PATCH", `${SUB}/topics/{topicName}`, "Topics_Update"],
  ["PUT", `${SUB}/topics/{topicName}`, "Topics_CreateOrUpdate"],
  ["POST", `${SUB}/topics/{topicName}/listKeys`, "Topics_ListSharedAccessKeys"],
  ["POST", `${SUB}/topics/{topicName}/regenerateKey`, "Topics_RegenerateKey"],
  [
    "GET",
    `${RG}/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions`,
    "EventSubscriptions_ListByResource",
  ],
  [
    "GET",
    `${RG}/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes`,
    "Topics_ListEventTypes",
  ],
  [
    "DELETE",
    "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    "EventSubscriptions_Delete",
  ],
  [
    "GET",
    "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    "EventSubscriptions_Get",
  ],
  [
    "PATCH",
    "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    "EventSubscriptions_Update",
  ],
  [
    "PUT",
    "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    "EventSubscriptions_CreateOrUpdate",
  ],
  [
    "POST",
    "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl",
    "EventSubscriptions_GetFullUrl",
  ],
];
