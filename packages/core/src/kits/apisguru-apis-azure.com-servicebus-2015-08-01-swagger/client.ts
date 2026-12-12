/**
 * Azure Service Bus SDK: the endpoint manifest, the typed client surface and
 * the factory. The request engine lives in `./impl`, the operation table in
 * `./rows` and the resource models in `./models`.
 */

import { BaseClient, type ClientOptions, type RequestOptions } from "./impl";
import { ENDPOINTS, ROW_SHAPES } from "./rows";
import type {
  CheckNameAvailability,
  CheckNameAvailabilityResult,
  NamespaceCreateOrUpdateParameters,
  NamespaceListResult,
  NamespaceParams,
  NamespaceResource,
  NamespaceRuleParams,
  NamespaceUpdateParameters,
  OperationListResult,
  QueueCreateOrUpdateParameters,
  QueueListResult,
  QueueParams,
  QueueResource,
  QueueRuleParams,
  RegenerateKeysParameters,
  ResourceGroupScope,
  ResourceListKeys,
  SharedAccessAuthorizationRuleCreateOrUpdateParameters,
  SharedAccessAuthorizationRuleListResult,
  SharedAccessAuthorizationRuleResource,
  SubscriptionCreateOrUpdateParameters,
  SubscriptionListResult,
  SubscriptionParams,
  SubscriptionResource,
  SubscriptionScope,
  TopicCreateOrUpdateParameters,
  TopicListResult,
  TopicParams,
  TopicResource,
  TopicRuleParams,
} from "./models";

export * from "./impl";
export * from "./models";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS;

/**
 * Typed client for the Azure Service Bus management API.
 *
 * The generated methods dispatch through the shared engine using the
 * operation table, so the URL, the HTTP method and the endpoint manifest can
 * never drift apart.
 */
export class OrchidClient extends BaseClient {
  constructor(options: ClientOptions = {}) {
    super(options, ROW_SHAPES);
  }

  declare listOperations: (o?: RequestOptions) => Promise<OperationListResult>;
  declare checkNameAvailability: (
    params: SubscriptionScope,
    body: CheckNameAvailability,
    o?: RequestOptions
  ) => Promise<CheckNameAvailabilityResult>;
  declare listNamespacesBySubscription: (params: SubscriptionScope, o?: RequestOptions) => Promise<NamespaceListResult>;
  declare listNamespacesByResourceGroup: (
    params: ResourceGroupScope,
    o?: RequestOptions
  ) => Promise<NamespaceListResult>;
  declare deleteNamespace: (params: NamespaceParams, o?: RequestOptions) => Promise<void>;
  declare getNamespace: (params: NamespaceParams, o?: RequestOptions) => Promise<NamespaceResource>;
  declare updateNamespace: (
    params: NamespaceParams,
    body: NamespaceUpdateParameters,
    o?: RequestOptions
  ) => Promise<NamespaceResource>;
  declare createOrUpdateNamespace: (
    params: NamespaceParams,
    body: NamespaceCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<NamespaceResource>;
  declare listNamespaceAuthorizationRules: (
    params: NamespaceParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleListResult>;
  declare deleteNamespaceAuthorizationRule: (params: NamespaceRuleParams, o?: RequestOptions) => Promise<void>;
  declare getNamespaceAuthorizationRule: (
    params: NamespaceRuleParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare createOrUpdateNamespaceAuthorizationRule: (
    params: NamespaceRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare listNamespaceKeys: (params: NamespaceRuleParams, o?: RequestOptions) => Promise<ResourceListKeys>;
  declare regenerateNamespaceKeys: (
    params: NamespaceRuleParams,
    body: RegenerateKeysParameters,
    o?: RequestOptions
  ) => Promise<ResourceListKeys>;
  declare listQueues: (params: NamespaceParams, o?: RequestOptions) => Promise<QueueListResult>;
  declare deleteQueue: (params: QueueParams, o?: RequestOptions) => Promise<void>;
  declare getQueue: (params: QueueParams, o?: RequestOptions) => Promise<QueueResource>;
  declare createOrUpdateQueue: (
    params: QueueParams,
    body: QueueCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<QueueResource>;
  declare listQueueAuthorizationRules: (
    params: QueueParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleListResult>;
  declare deleteQueueAuthorizationRule: (params: QueueRuleParams, o?: RequestOptions) => Promise<void>;
  declare getQueueAuthorizationRule: (
    params: QueueRuleParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare postQueueAuthorizationRule: (
    params: QueueRuleParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare createOrUpdateQueueAuthorizationRule: (
    params: QueueRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare listQueueKeys: (params: QueueRuleParams, o?: RequestOptions) => Promise<ResourceListKeys>;
  declare regenerateQueueKeys: (
    params: QueueRuleParams,
    body: RegenerateKeysParameters,
    o?: RequestOptions
  ) => Promise<ResourceListKeys>;
  declare listTopics: (params: NamespaceParams, o?: RequestOptions) => Promise<TopicListResult>;
  declare deleteTopic: (params: TopicParams, o?: RequestOptions) => Promise<void>;
  declare getTopic: (params: TopicParams, o?: RequestOptions) => Promise<TopicResource>;
  declare createOrUpdateTopic: (
    params: TopicParams,
    body: TopicCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<TopicResource>;
  declare listTopicAuthorizationRules: (
    params: TopicParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleListResult>;
  declare deleteTopicAuthorizationRule: (params: TopicRuleParams, o?: RequestOptions) => Promise<void>;
  declare getTopicAuthorizationRule: (
    params: TopicRuleParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare postTopicAuthorizationRule: (
    params: TopicRuleParams,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare createOrUpdateTopicAuthorizationRule: (
    params: TopicRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<SharedAccessAuthorizationRuleResource>;
  declare listTopicKeys: (params: TopicRuleParams, o?: RequestOptions) => Promise<ResourceListKeys>;
  declare regenerateTopicKeys: (
    params: TopicRuleParams,
    body: RegenerateKeysParameters,
    o?: RequestOptions
  ) => Promise<ResourceListKeys>;
  declare listSubscriptions: (params: TopicParams, o?: RequestOptions) => Promise<SubscriptionListResult>;
  declare deleteSubscription: (params: SubscriptionParams, o?: RequestOptions) => Promise<void>;
  declare getSubscription: (params: SubscriptionParams, o?: RequestOptions) => Promise<SubscriptionResource>;
  declare createOrUpdateSubscription: (
    params: SubscriptionParams,
    body: SubscriptionCreateOrUpdateParameters,
    o?: RequestOptions
  ) => Promise<SubscriptionResource>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
