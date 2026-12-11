import type { EndpointRow } from "./types";

const SUB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid";

/** First half of the Azure EventGrid operation table. */
export const ENDPOINT_ROWS_PART_1: readonly EndpointRow[] = [
  ["GET", "/providers/Microsoft.EventGrid/operations", "Operations_List"],
  ["GET", "/providers/Microsoft.EventGrid/topicTypes", "TopicTypes_List"],
  ["GET", "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}", "TopicTypes_Get"],
  ["GET", "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes", "TopicTypes_ListEventTypes"],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains",
    "Domains_ListBySubscription",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions",
    "EventSubscriptions_ListGlobalBySubscription",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
    "EventSubscriptions_ListRegionalBySubscription",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
    "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
    "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
  ],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics", "Topics_ListBySubscription"],
  ["GET", `${SUB}/domains`, "Domains_ListByResourceGroup"],
  ["DELETE", `${SUB}/domains/{domainName}`, "Domains_Delete"],
  ["GET", `${SUB}/domains/{domainName}`, "Domains_Get"],
  ["PATCH", `${SUB}/domains/{domainName}`, "Domains_Update"],
  ["PUT", `${SUB}/domains/{domainName}`, "Domains_CreateOrUpdate"],
  ["POST", `${SUB}/domains/{domainName}/listKeys`, "Domains_ListSharedAccessKeys"],
  ["POST", `${SUB}/domains/{domainName}/regenerateKey`, "Domains_RegenerateKey"],
  ["GET", `${SUB}/domains/{domainName}/topics`, "DomainTopics_ListByDomain"],
  ["GET", `${SUB}/domains/{domainName}/topics/{topicName}`, "DomainTopics_Get"],
  [
    "GET",
    `${SUB}/domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions`,
    "EventSubscriptions_ListByDomainTopic",
  ],
];
