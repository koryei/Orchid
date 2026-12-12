/**
 * Endpoint table of the Azure Event Grid management plane
 * (api-version 2019-02-01-preview).
 *
 * Every operation is one row `[method, path, operationId, methodName]`; the SDK
 * manifest, the SDK method surface and the MCP catalogue all derive from it.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One row: HTTP method, path template, operation id and SDK method name. */
export type EndpointRow = readonly [method: string, path: string, operationId: string, methodName: string];

const P = "/providers/Microsoft.EventGrid";
const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}`;
const GP = `${G}${P}`;
const T = `${GP}/topics/{topicName}`;
const D = `${GP}/domains/{domainName}`;
const DT = `${D}/topics/{domainTopicName}`;
const TT = `${P}/topicTypes`;
const ES = `${GP}/eventSubscriptions`;
const R = `${G}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}${P}`;
const SC = `/{scope}${P}/eventSubscriptions/{eventSubscriptionName}`;
const SP = `${S}${P}`;

/** Every operation of the OpenAPI document, in Paths object order. */
export const ENDPOINT_ROWS = [
  ["GET", `${P}/operations`, "Operations_List", "operationsList"],
  ["GET", TT, "TopicTypes_List", "topicTypesList"],
  ["GET", `${TT}/{topicTypeName}`, "TopicTypes_Get", "topicTypesGet"],
  ["GET", `${TT}/{topicTypeName}/eventTypes`, "TopicTypes_ListEventTypes", "topicTypesListEventTypes"],
  ["GET", `${SP}/domains`, "Domains_ListBySubscription", "domainsListBySubscription"],
  ["GET", `${SP}/eventSubscriptions`, "EventSubscriptions_ListGlobalBySubscription", "eventSubscriptionsListGlobalBySubscription"],
  ["GET", `${SP}/locations/{location}/eventSubscriptions`, "EventSubscriptions_ListRegionalBySubscription", "eventSubscriptionsListRegionalBySubscription"],
  ["GET", `${SP}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, "EventSubscriptions_ListRegionalBySubscriptionForTopicType", "eventSubscriptionsListRegionalBySubscriptionForTopicType"],
  ["GET", `${SP}/topicTypes/{topicTypeName}/eventSubscriptions`, "EventSubscriptions_ListGlobalBySubscriptionForTopicType", "eventSubscriptionsListGlobalBySubscriptionForTopicType"],
  ["GET", `${SP}/topics`, "Topics_ListBySubscription", "topicsListBySubscription"],
  ["GET", `${GP}/domains`, "Domains_ListByResourceGroup", "domainsListByResourceGroup"],
  ["DELETE", D, "Domains_Delete", "domainsDelete"],
  ["GET", D, "Domains_Get", "domainsGet"],
  ["PATCH", D, "Domains_Update", "domainsUpdate"],
  ["PUT", D, "Domains_CreateOrUpdate", "domainsCreateOrUpdate"],
  ["POST", `${D}/listKeys`, "Domains_ListSharedAccessKeys", "domainsListSharedAccessKeys"],
  ["POST", `${D}/regenerateKey`, "Domains_RegenerateKey", "domainsRegenerateKey"],
  ["GET", `${D}/topics`, "DomainTopics_ListByDomain", "domainTopicsListByDomain"],
  ["DELETE", DT, "DomainTopics_Delete", "domainTopicsDelete"],
  ["GET", DT, "DomainTopics_Get", "domainTopicsGet"],
  ["PUT", DT, "DomainTopics_CreateOrUpdate", "domainTopicsCreateOrUpdate"],
  ["GET", `${D}/topics/{topicName}${P}/eventSubscriptions`, "EventSubscriptions_ListByDomainTopic", "eventSubscriptionsListByDomainTopic"],
  ["GET", ES, "EventSubscriptions_ListGlobalByResourceGroup", "eventSubscriptionsListGlobalByResourceGroup"],
  ["GET", `${GP}/locations/{location}/eventSubscriptions`, "EventSubscriptions_ListRegionalByResourceGroup", "eventSubscriptionsListRegionalByResourceGroup"],
  ["GET", `${GP}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`, "EventSubscriptions_ListRegionalByResourceGroupForTopicType", "eventSubscriptionsListRegionalByResourceGroupForTopicType"],
  ["GET", `${GP}/topicTypes/{topicTypeName}/eventSubscriptions`, "EventSubscriptions_ListGlobalByResourceGroupForTopicType", "eventSubscriptionsListGlobalByResourceGroupForTopicType"],
  ["GET", `${GP}/topics`, "Topics_ListByResourceGroup", "topicsListByResourceGroup"],
  ["DELETE", T, "Topics_Delete", "topicsDelete"],
  ["GET", T, "Topics_Get", "topicsGet"],
  ["PATCH", T, "Topics_Update", "topicsUpdate"],
  ["PUT", T, "Topics_CreateOrUpdate", "topicsCreateOrUpdate"],
  ["POST", `${T}/listKeys`, "Topics_ListSharedAccessKeys", "topicsListSharedAccessKeys"],
  ["POST", `${T}/regenerateKey`, "Topics_RegenerateKey", "topicsRegenerateKey"],
  ["GET", `${R}/eventSubscriptions`, "EventSubscriptions_ListByResource", "eventSubscriptionsListByResource"],
  ["GET", `${R}/eventTypes`, "Topics_ListEventTypes", "topicsListEventTypes"],
  ["DELETE", SC, "EventSubscriptions_Delete", "eventSubscriptionsDelete"],
  ["GET", SC, "EventSubscriptions_Get", "eventSubscriptionsGet"],
  ["PATCH", SC, "EventSubscriptions_Update", "eventSubscriptionsUpdate"],
  ["PUT", SC, "EventSubscriptions_CreateOrUpdate", "eventSubscriptionsCreateOrUpdate"],
  ["POST", `${SC}/getFullUrl`, "EventSubscriptions_GetFullUrl", "eventSubscriptionsGetFullUrl"],
] as const;

/** Name of every generated SDK method. */
export type OperationName = (typeof ENDPOINT_ROWS)[number][3];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `EventSubscriptions_Get` becomes `event_subscriptions_get`, the tool convention. */
export function toolNameOf(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}
