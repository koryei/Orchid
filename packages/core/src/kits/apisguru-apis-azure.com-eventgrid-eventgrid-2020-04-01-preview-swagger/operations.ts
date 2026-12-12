/**
 * Typed method surface of the SDK client, generated from the route table.
 *
 * These declarations are static types only: they are erased at build time and
 * the implementations are installed from `R` by the `OrchidClient`
 * constructor. `engine.ts` merges this surface into the class.
 */

import type {
  Domain,
  DomainRegenerateKeyRequest,
  DomainSharedAccessKeys,
  DomainTopic,
  DomainUpdateParameters,
  EventSubscription,
  EventSubscriptionFullUrl,
  EventSubscriptionUpdateParameters,
  EventType,
  ListParams,
  ListResult,
  Operation,
  RequestOptions,
  Topic,
  TopicRegenerateKeyRequest,
  TopicSharedAccessKeys,
  TopicTypeInfo,
  TopicUpdateParameters,
} from "./models";

export interface OperationsSurface {
  operationsList(options?: RequestOptions): Promise<ListResult<Operation>>;
  topicTypesList(options?: RequestOptions): Promise<ListResult<TopicTypeInfo>>;
  topicTypesGet(topicTypeName: string, options?: RequestOptions): Promise<TopicTypeInfo>;
  topicTypesListEventTypes(topicTypeName: string, options?: RequestOptions): Promise<ListResult<EventType>>;
  domainsListBySubscription(
    subscriptionId: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<Domain>>;
  eventSubscriptionsListGlobalBySubscription(
    subscriptionId: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListRegionalBySubscription(
    subscriptionId: string,
    location: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListRegionalBySubscriptionForTopicType(
    subscriptionId: string,
    location: string,
    topicTypeName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListGlobalBySubscriptionForTopicType(
    subscriptionId: string,
    topicTypeName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  topicsListBySubscription(
    subscriptionId: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<Topic>>;
  domainsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<Domain>>;
  domainsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<void>;
  domainsGet(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<Domain>;
  domainsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: DomainUpdateParameters,
    options?: RequestOptions
  ): Promise<Domain>;
  domainsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: Domain,
    options?: RequestOptions
  ): Promise<Domain>;
  domainsListSharedAccessKeys(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<DomainSharedAccessKeys>;
  domainsRegenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: DomainRegenerateKeyRequest,
    options?: RequestOptions
  ): Promise<DomainSharedAccessKeys>;
  domainTopicsListByDomain(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<DomainTopic>>;
  domainTopicsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    domainTopicName: string,
    options?: RequestOptions
  ): Promise<void>;
  domainTopicsGet(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    domainTopicName: string,
    options?: RequestOptions
  ): Promise<DomainTopic>;
  domainTopicsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    domainTopicName: string,
    options?: RequestOptions
  ): Promise<DomainTopic>;
  eventSubscriptionsListByDomainTopic(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    topicName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListGlobalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListRegionalByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListRegionalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    topicTypeName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  eventSubscriptionsListGlobalByResourceGroupForTopicType(
    subscriptionId: string,
    resourceGroupName: string,
    topicTypeName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  topicsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<Topic>>;
  topicsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options?: RequestOptions
  ): Promise<void>;
  topicsGet(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options?: RequestOptions
  ): Promise<Topic>;
  topicsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicUpdateParameters,
    options?: RequestOptions
  ): Promise<Topic>;
  topicsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: Topic,
    options?: RequestOptions
  ): Promise<Topic>;
  topicsListSharedAccessKeys(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    options?: RequestOptions
  ): Promise<TopicSharedAccessKeys>;
  topicsRegenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    topicName: string,
    body: TopicRegenerateKeyRequest,
    options?: RequestOptions
  ): Promise<TopicSharedAccessKeys>;
  eventSubscriptionsListByResource(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<ListResult<EventSubscription>>;
  topicsListEventTypes(
    subscriptionId: string,
    resourceGroupName: string,
    providerNamespace: string,
    resourceTypeName: string,
    resourceName: string,
    options?: RequestOptions
  ): Promise<ListResult<EventType>>;
  eventSubscriptionsDelete(
    scope: string,
    eventSubscriptionName: string,
    options?: RequestOptions
  ): Promise<void>;
  eventSubscriptionsGet(
    scope: string,
    eventSubscriptionName: string,
    options?: RequestOptions
  ): Promise<EventSubscription>;
  eventSubscriptionsUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscriptionUpdateParameters,
    options?: RequestOptions
  ): Promise<EventSubscription>;
  eventSubscriptionsCreateOrUpdate(
    scope: string,
    eventSubscriptionName: string,
    body: EventSubscription,
    options?: RequestOptions
  ): Promise<EventSubscription>;
  eventSubscriptionsGetFullUrl(
    scope: string,
    eventSubscriptionName: string,
    options?: RequestOptions
  ): Promise<EventSubscriptionFullUrl>;
}
