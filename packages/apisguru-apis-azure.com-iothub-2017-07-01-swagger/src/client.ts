/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Resource Provider
 * (`apisguru-apis-azure.com-iothub-2017-07-01-swagger`).
 *
 * The implementation lives in `@factory/core` so it can be shared with the
 * other generated Azure resource-provider packages; this module is the stable
 * public entry point of the package.
 */
export {
  ApiError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_MAX_RESPONSE_BYTES,
  IotHubClient,
  PATHS,
  SDK_ENDPOINTS,
  buildOriginUrl,
  certificatePath,
  consumerGroupPath,
  createClient,
  encodePathSegment,
  expandTemplate,
  hubPath,
  ifMatchHeaders,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "@factory/core/kits/apisguru-apis-azure.com-iothub-2017-07-01-swagger/client";

export type {
  ApiVersionParams,
  CertificateParams,
  ClientOptions,
  ConsumerGroupParams,
  ETagOptions,
  FetchLike,
  HubParams,
  IotHubOperations,
  JobParams,
  JsonObject,
  KeyParams,
  OperationDispatch,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  SubscriptionParams,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-azure.com-iothub-2017-07-01-swagger/client";

export {
  CERT_PATH,
  CONSUMER_GROUP_PATH,
  CONSUMER_GROUPS_PATH,
  ENDPOINT_ROWS,
  HUB_PATH,
  NAME_AVAILABILITY_PATH,
  OPERATIONS_PATH,
  RESOURCE_GROUP_HUBS_PATH,
  SUBSCRIPTION_HUBS_PATH,
  pathParamNames,
  toolNameOf,
} from "@factory/core/kits/apisguru-apis-azure.com-iothub-2017-07-01-swagger/endpoints";

export type {
  EndpointRow,
  EndpointSpec,
} from "@factory/core/kits/apisguru-apis-azure.com-iothub-2017-07-01-swagger/endpoints";

export type * from "@factory/core/kits/apisguru-apis-azure.com-iothub-2017-07-01-swagger/types";
