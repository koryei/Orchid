/**
 * Zero-dependency TypeScript SDK for the Amazon FinSpace API (2021-03-12).
 *
 * The transport, the endpoint table, the operation surface and the generated
 * client live in @factory/core so several packages share one implementation;
 * this module is the package's public entry point into them.
 */
export {
  FinSpaceClient,
  SDK_ENDPOINTS,
  createClient,
  DEFAULT_BASE_URL,
  DEFAULT_JSON_LIMITS,
  DEFAULT_REGION,
  FinSpaceApiError,
  type EndpointSpec,
  type FinSpaceClientConfig,
  type JsonLimits,
  type RequestOptions,
  type SdkEndpoint,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-finspace-2021-03-12-openapi/sdk-client";

export type { JsonObject } from "@factory/core/kits/apisguru-apis-amazonaws.com-finspace-2021-03-12-openapi/transport";
