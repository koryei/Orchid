/**
 * Zero-dependency TypeScript SDK for the AWS Inspector2 API (2020-06-08).
 *
 * The transport, the route table and the typed surface live in
 * `@factory/core`; this module re-exports them as the package's public client
 * surface. Every operation is one row of the shared table, so the SDK method
 * surface and {@link SDK_ENDPOINTS} stay in lockstep with the OpenAPI
 * document.
 */
export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  Inspector2ApiError,
  Inspector2Client,
  createClient,
  hostFor,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/transport";

export type {
  Inspector2ClientConfig,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/transport";

export {
  ROUTES,
  SDK_ENDPOINTS,
  operationIdOf,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/routes";

export type {
  EndpointSpec,
  Route,
  SdkEndpoint,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/routes";

export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/models";

export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/models-2";

export type { Inspector2Surface } from "@factory/core/kits/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/surface";
