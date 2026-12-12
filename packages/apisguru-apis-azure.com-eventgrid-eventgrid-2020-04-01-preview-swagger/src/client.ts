/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management API
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger`).
 *
 * The request engine, the route table and the hardening primitives live in
 * `@factory/core`; this module is the stable public entry point of the package.
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import { SDK_ENDPOINTS as CORE_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/client";

export {
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/client";
export type {
  EndpointSpec,
  FetchLike,
  PathParams,
  PathValue,
  QueryValue,
  Route,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/client";

export {
  OrchidClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/engine";

export {
  ApiError,
  MAX_BODY_BYTES,
  MAX_BODY_DEPTH,
  MAX_BODY_NODES,
  ValidationError,
  assertSafePayload,
  isForbiddenKey,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizeScopeParam,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/hardening";

export type {
  ClientOptions,
  DeadLetterDestination,
  Domain,
  DomainRegenerateKeyRequest,
  DomainSharedAccessKeys,
  DomainTopic,
  DomainUpdateParameters,
  EventDeliverySchema,
  EventSubscription,
  EventSubscriptionDestination,
  EventSubscriptionFilter,
  EventSubscriptionFullUrl,
  EventSubscriptionUpdateParameters,
  EventType,
  InboundIpRule,
  InputSchema,
  ListParams,
  ListResult,
  Operation,
  ProvisioningState,
  RequestOptions,
  Resource,
  RetryPolicy,
  Topic,
  TopicRegenerateKeyRequest,
  TopicSharedAccessKeys,
  TopicTypeInfo,
  TopicUpdateParameters,
  TrackedResource,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger/models";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = CORE_ENDPOINTS;
