/**
 * Request and response models of the Azure Service Bus management API.
 */

/** Entity status of a Service Bus entity. */
export type EntityStatus =
  | "Active"
  | "Creating"
  | "Deleting"
  | "Disabled"
  | "ReceiveDisabled"
  | "Renaming"
  | "Restoring"
  | "SendDisabled"
  | "Unknown";

/** Availability status of a Service Bus entity. */
export type EntityAvailabilityStatus = "Available" | "Limited" | "Renaming" | "Restoring" | "Unknown";

/** Rights associated with a shared access authorization rule. */
export type AccessRights = "Manage" | "Send" | "Listen";

/** Key that needs to be regenerated. */
export type PolicyKey = "PrimaryKey" | "SecondaryKey";

/** Common Azure resource envelope. */
export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
}

/** SKU of a namespace. */
export interface Sku {
  capacity?: number;
  name?: "Basic" | "Standard" | "Premium";
  tier: "Basic" | "Standard" | "Premium";
}

/** Message count details of a Service Bus entity. */
export interface MessageCountDetails {
  activeMessageCount?: number;
  deadLetterMessageCount?: number;
  scheduledMessageCount?: number;
  transferDeadLetterMessageCount?: number;
  transferMessageCount?: number;
}

/** Namespace properties. */
export interface NamespaceProperties {
  createACSNamespace?: boolean;
  createdAt?: string;
  enabled?: boolean;
  provisioningState?: string;
  serviceBusEndpoint?: string;
  status?: string;
  updatedAt?: string;
}

/** Namespace resource description. */
export interface NamespaceResource extends Resource {
  properties?: NamespaceProperties;
  sku?: Sku;
}

/** Payload accepted by the namespace create-or-update operation. */
export interface NamespaceCreateOrUpdateParameters {
  location: string;
  properties?: NamespaceProperties;
  sku?: Sku;
  tags?: Record<string, string>;
}

/** Payload accepted by the namespace patch operation. */
export interface NamespaceUpdateParameters {
  sku?: Sku;
  tags?: Record<string, string>;
}

/** Properties shared by queues, topics and subscriptions. */
export interface EntityProperties {
  accessedAt?: string;
  autoDeleteOnIdle?: string;
  countDetails?: MessageCountDetails;
  createdAt?: string;
  deadLetteringOnFilterEvaluationExceptions?: boolean;
  deadLetteringOnMessageExpiration?: boolean;
  defaultMessageTimeToLive?: string;
  duplicateDetectionHistoryTimeWindow?: string;
  enableBatchedOperations?: boolean;
  enableExpress?: boolean;
  enablePartitioning?: boolean;
  entityAvailabilityStatus?: EntityAvailabilityStatus;
  filteringMessagesBeforePublishing?: boolean;
  isAnonymousAccessible?: boolean;
  isExpress?: boolean;
  isReadOnly?: boolean;
  lockDuration?: string;
  maxDeliveryCount?: number;
  maxSizeInMegabytes?: number;
  messageCount?: number;
  requiresDuplicateDetection?: boolean;
  requiresSession?: boolean;
  sizeInBytes?: number;
  status?: EntityStatus;
  subscriptionCount?: number;
  supportOrdering?: boolean;
  updatedAt?: string;
}

/** Queue properties. */
export type QueueProperties = EntityProperties;

/** Topic properties. */
export type TopicProperties = EntityProperties;

/** Subscription properties. */
export type SubscriptionProperties = EntityProperties;

/** Queue resource description. */
export interface QueueResource extends Resource {
  properties?: QueueProperties;
}

/** Topic resource description. */
export interface TopicResource extends Resource {
  properties?: TopicProperties;
}

/** Subscription resource description. */
export interface SubscriptionResource extends Resource {
  properties?: SubscriptionProperties;
}

/** Payload accepted by the queue create-or-update operation. */
export interface QueueCreateOrUpdateParameters {
  location: string;
  name?: string;
  properties?: QueueProperties;
}

/** Payload accepted by the topic create-or-update operation. */
export interface TopicCreateOrUpdateParameters {
  location: string;
  name?: string;
  properties?: TopicProperties;
}

/** Payload accepted by the subscription create-or-update operation. */
export interface SubscriptionCreateOrUpdateParameters {
  location: string;
  properties?: SubscriptionProperties;
  type?: string;
}

/** Rights of a shared access authorization rule. */
export interface SharedAccessAuthorizationRuleProperties {
  rights: AccessRights[];
}

/** Authorization rule resource description. */
export interface SharedAccessAuthorizationRuleResource extends Resource {
  properties?: SharedAccessAuthorizationRuleProperties;
}

/** Payload accepted by the authorization rule create-or-update operations. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters {
  location?: string;
  name?: string;
  properties?: SharedAccessAuthorizationRuleProperties;
}

/** Payload accepted by the regenerate-keys operations. */
export interface RegenerateKeysParameters {
  Policykey?: PolicyKey;
}

/** Namespace or entity connection string bundle. */
export interface ResourceListKeys {
  keyName?: string;
  primaryConnectionString?: string;
  primaryKey?: string;
  secondaryConnectionString?: string;
  secondaryKey?: string;
}

/** A single Service Bus REST API operation. */
export interface Operation {
  display?: {
    operation?: string;
    provider?: string;
    resource?: string;
  };
  name?: string;
}

/** Result of the operations listing. */
export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

/** Result of the namespace listing. */
export interface NamespaceListResult {
  nextLink?: string;
  value?: NamespaceResource[];
}

/** Result of the queue listing. */
export interface QueueListResult {
  nextLink?: string;
  value?: QueueResource[];
}

/** Result of the topic listing. */
export interface TopicListResult {
  nextLink?: string;
  value?: TopicResource[];
}

/** Result of the subscription listing. */
export interface SubscriptionListResult {
  nextLink?: string;
  value?: SubscriptionResource[];
}

/** Result of the authorization rule listing. */
export interface SharedAccessAuthorizationRuleListResult {
  nextLink?: string;
  value?: SharedAccessAuthorizationRuleResource[];
}

/** Payload accepted by the name-availability check. */
export interface CheckNameAvailability {
  name: string;
}

/** Result of the name-availability check. */
export interface CheckNameAvailabilityResult {
  message?: string;
  nameAvailable?: boolean;
  reason?: string;
}

/** Subscription-only scope. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Resource group scope. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Namespace scope. */
export interface NamespaceParams extends ResourceGroupScope {
  namespaceName: string;
}

/** Namespace authorization rule scope. */
export interface NamespaceRuleParams extends NamespaceParams {
  authorizationRuleName: string;
}

/** Queue scope. */
export interface QueueParams extends NamespaceParams {
  queueName: string;
}

/** Queue authorization rule scope. */
export interface QueueRuleParams extends QueueParams {
  authorizationRuleName: string;
}

/** Topic scope. */
export interface TopicParams extends NamespaceParams {
  topicName: string;
}

/** Topic authorization rule scope. */
export interface TopicRuleParams extends TopicParams {
  authorizationRuleName: string;
}

/** Subscription scope of a topic subscription. */
export interface SubscriptionParams extends TopicParams {
  subscriptionName: string;
}
