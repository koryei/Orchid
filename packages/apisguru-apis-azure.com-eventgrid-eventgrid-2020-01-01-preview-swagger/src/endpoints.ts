/**
 * Operation table for the Azure EventGrid management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2020-01-01-preview-swagger`).
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is one short row, so the
 * SDK and the MCP server can both be generated with a loop instead of one
 * hand-written method per endpoint.
 */

/** One row of the operation table: method, path and operationId. */
export interface EndpointRow {
  /** Uppercase HTTP method. */
  readonly m: string;
  /** OpenAPI path template, including `{parameter}` placeholders. */
  readonly p: string;
  /** OpenAPI operationId. */
  readonly o: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  { m: "GET", p: "/providers/Microsoft.EventGrid/operations", o: "Operations_List" },
  { m: "GET", p: "/providers/Microsoft.EventGrid/topicTypes", o: "TopicTypes_List" },
  { m: "GET", p: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}", o: "TopicTypes_Get" },
  { m: "GET", p: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes", o: "TopicTypes_ListEventTypes" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains", o: "Domains_ListBySubscription" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions", o: "EventSubscriptions_ListGlobalBySubscription" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions", o: "EventSubscriptions_ListRegionalBySubscription" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions", o: "EventSubscriptions_ListRegionalBySubscriptionForTopicType" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions", o: "EventSubscriptions_ListGlobalBySubscriptionForTopicType" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics", o: "Topics_ListBySubscription" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains", o: "Domains_ListByResourceGroup" },
  { m: "DELETE", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}", o: "Domains_Delete" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}", o: "Domains_Get" },
  { m: "PATCH", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}", o: "Domains_Update" },
  { m: "PUT", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}", o: "Domains_CreateOrUpdate" },
  { m: "POST", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/listKeys", o: "Domains_ListSharedAccessKeys" },
  { m: "POST", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/regenerateKey", o: "Domains_RegenerateKey" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics", o: "DomainTopics_ListByDomain" },
  { m: "DELETE", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}", o: "DomainTopics_Delete" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}", o: "DomainTopics_Get" },
  { m: "PUT", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}", o: "DomainTopics_CreateOrUpdate" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions", o: "EventSubscriptions_ListByDomainTopic" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions", o: "EventSubscriptions_ListGlobalByResourceGroup" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions", o: "EventSubscriptions_ListRegionalByResourceGroup" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions", o: "EventSubscriptions_ListRegionalByResourceGroupForTopicType" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions", o: "EventSubscriptions_ListGlobalByResourceGroupForTopicType" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics", o: "Topics_ListByResourceGroup" },
  { m: "DELETE", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}", o: "Topics_Delete" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}", o: "Topics_Get" },
  { m: "PATCH", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}", o: "Topics_Update" },
  { m: "PUT", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}", o: "Topics_CreateOrUpdate" },
  { m: "POST", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys", o: "Topics_ListSharedAccessKeys" },
  { m: "POST", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey", o: "Topics_RegenerateKey" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions", o: "EventSubscriptions_ListByResource" },
  { m: "GET", p: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes", o: "Topics_ListEventTypes" },
  { m: "DELETE", p: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}", o: "EventSubscriptions_Delete" },
  { m: "GET", p: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}", o: "EventSubscriptions_Get" },
  { m: "PATCH", p: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}", o: "EventSubscriptions_Update" },
  { m: "PUT", p: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}", o: "EventSubscriptions_CreateOrUpdate" },
  { m: "POST", p: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl", o: "EventSubscriptions_GetFullUrl" },
];
