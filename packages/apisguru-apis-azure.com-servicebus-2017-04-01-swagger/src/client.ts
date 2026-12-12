/**
 * Zero-dependency TypeScript SDK for the Azure Service Bus management API.
 *
 * The table-driven client, the route table and the hardening helpers live in
 * `@factory/core/kits/apisguru-apis-azure.com-servicebus-2017-04-01-swagger` so
 * other packages of the family can share them; this module is the package's
 * public entry point.
 */
export * from "@factory/core/kits/apisguru-apis-azure.com-servicebus-2017-04-01-swagger/client";
export type {
  AccessKeys,
  AccessTokenProvider,
  AliasAuthorizationRuleParams,
  AliasParams,
  ApiVersionParams,
  CheckNameAvailabilityParams,
  ClientOptions,
  EndpointSpec,
  EntitySubscriptionListParams,
  EntitySubscriptionParams,
  FetchLike,
  JsonObject,
  ListResult,
  MigrationConfigParams,
  NameAvailabilityResult,
  NamespaceAuthorizationRuleParams,
  NamespaceListParams,
  NamespaceParams,
  PagingParams,
  QueryValue,
  QueueAuthorizationRuleParams,
  QueueListParams,
  QueueParams,
  RegionsListBySkuParams,
  RequestOptions,
  Resource,
  ResourceGroupParams,
  RuleListParams,
  RuleParams,
  SBNamespace,
  SubscriptionParams,
  TopicAuthorizationRuleParams,
  TopicListParams,
  TopicParams,
} from "@factory/core/kits/apisguru-apis-azure.com-servicebus-2017-04-01-swagger/types";
