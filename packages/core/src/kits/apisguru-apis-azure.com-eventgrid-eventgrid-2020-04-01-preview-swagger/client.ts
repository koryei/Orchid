/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger`).
 * Route table, path fragments and public constants of the package.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * A route tuple: `[method, path template, operationId, kind]`.
 *
 * `kind` selects the call shape of the generated method:
 * `0` = path params + options, `1` = path params + list params + options,
 * `2` = path params + JSON body + options.
 */
export type Route = readonly [method: string, path: string, operationId: string, kind: 0 | 1 | 2];

/**
 * Shared path fragments, indexed by the digits used in the route table.
 *
 * Event Grid paths are long and highly repetitive; storing each fragment once
 * and expanding it at module load keeps the source (and the shipped bundle)
 * free of duplicated literals. A path template contains no digits of its own,
 * so every digit is unambiguously a fragment reference.
 */
const P = [
  "/subscriptions/{subscriptionId}",
  "/resourceGroups/{resourceGroupName}",
  "/providers/Microsoft.EventGrid",
  "/providers/{providerNamespace}/{resourceTypeName}/{resourceName}",
  "/domains/{domainName}",
  "/topics/{topicName}",
  "/eventSubscriptions",
  "/topicTypes/{topicTypeName}",
  "/locations/{location}",
];

/** Expands the digit placeholders of a compact path template. */
export function expand(template: string): string {
  return template.replace(/\d/g, (digit) => P[Number(digit)] ?? "");
}

/**
 * The single source of truth for every operation of the OpenAPI document.
 *
 * Each operation is stored exactly once as a compact tuple: the public
 * `SDK_ENDPOINTS` manifest and the typed client methods are both derived from
 * this table, so no path template is ever duplicated in the source.
 */
export const R: readonly Route[] = [
  ["GET", "2/operations", "Operations_List", 0],
  ["GET", "2/topicTypes", "TopicTypes_List", 0],
  ["GET", "27", "TopicTypes_Get", 0],
  ["GET", "27/eventTypes", "TopicTypes_ListEventTypes", 0],
  ["GET", "02/domains", "Domains_ListBySubscription", 1],
  ["GET", "026", "EventSubscriptions_ListGlobalBySubscription", 1],
  ["GET", "0286", "EventSubscriptions_ListRegionalBySubscription", 1],
  ["GET", "02876", "EventSubscriptions_ListRegionalBySubscriptionForTopicType", 1],
  ["GET", "0276", "EventSubscriptions_ListGlobalBySubscriptionForTopicType", 1],
  ["GET", "02/topics", "Topics_ListBySubscription", 1],
  ["GET", "012/domains", "Domains_ListByResourceGroup", 1],
  ["DELETE", "0124", "Domains_Delete", 0],
  ["GET", "0124", "Domains_Get", 0],
  ["PATCH", "0124", "Domains_Update", 2],
  ["PUT", "0124", "Domains_CreateOrUpdate", 2],
  ["POST", "0124/listKeys", "Domains_ListSharedAccessKeys", 0],
  ["POST", "0124/regenerateKey", "Domains_RegenerateKey", 2],
  ["GET", "0124/topics", "DomainTopics_ListByDomain", 1],
  ["DELETE", "0124/topics/{domainTopicName}", "DomainTopics_Delete", 0],
  ["GET", "0124/topics/{domainTopicName}", "DomainTopics_Get", 0],
  ["PUT", "0124/topics/{domainTopicName}", "DomainTopics_CreateOrUpdate", 0],
  ["GET", "0124526", "EventSubscriptions_ListByDomainTopic", 1],
  ["GET", "0126", "EventSubscriptions_ListGlobalByResourceGroup", 1],
  ["GET", "01286", "EventSubscriptions_ListRegionalByResourceGroup", 1],
  ["GET", "012876", "EventSubscriptions_ListRegionalByResourceGroupForTopicType", 1],
  ["GET", "01276", "EventSubscriptions_ListGlobalByResourceGroupForTopicType", 1],
  ["GET", "012/topics", "Topics_ListByResourceGroup", 1],
  ["DELETE", "0125", "Topics_Delete", 0],
  ["GET", "0125", "Topics_Get", 0],
  ["PATCH", "0125", "Topics_Update", 2],
  ["PUT", "0125", "Topics_CreateOrUpdate", 2],
  ["POST", "0125/listKeys", "Topics_ListSharedAccessKeys", 0],
  ["POST", "0125/regenerateKey", "Topics_RegenerateKey", 2],
  ["GET", "01326", "EventSubscriptions_ListByResource", 1],
  ["GET", "0132/eventTypes", "Topics_ListEventTypes", 0],
  ["DELETE", "/{scope}26/{eventSubscriptionName}", "EventSubscriptions_Delete", 0],
  ["GET", "/{scope}26/{eventSubscriptionName}", "EventSubscriptions_Get", 0],
  ["PATCH", "/{scope}26/{eventSubscriptionName}", "EventSubscriptions_Update", 2],
  ["PUT", "/{scope}26/{eventSubscriptionName}", "EventSubscriptions_CreateOrUpdate", 2],
  ["POST", "/{scope}26/{eventSubscriptionName}/getFullUrl", "EventSubscriptions_GetFullUrl", 0],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = R.map(([method, path, operationId]) => ({
  method,
  path: expand(path),
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters of a route template. */
export type PathParams = Record<string, string | number | boolean>;

/** A path parameter value accepted by the generated methods. */
export type PathValue = string | number | boolean;

/** The API version served by this SDK when none is configured. */
export const DEFAULT_API_VERSION = "2020-04-01-preview";

/** The management endpoint of the OpenAPI document's first server. */
export const DEFAULT_BASE_URL = "https://management.azure.com";
