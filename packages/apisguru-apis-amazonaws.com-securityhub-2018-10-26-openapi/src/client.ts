/**
 * Zero-dependency TypeScript SDK for the AWS Security Hub API (2018-10-26).
 *
 * The transport, operation table and hardening live in `@factory/core`; this
 * module re-exports them as the package's public client surface. Every
 * operation is one row of the shared table, so the SDK method surface and
 * {@link SDK_ENDPOINTS} stay in lockstep with the OpenAPI document.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  ProtocolError,
  SecurityHubClient,
  appendQuery,
  createClient,
  expandPath,
  resolveSameOrigin,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-securityhub-2018-10-26-openapi/transport";

export {
  OPERATIONS,
  SDK_ENDPOINTS,
  findEndpoint,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-securityhub-2018-10-26-openapi/operations";

export type {
  EndpointSpec,
  OperationId,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-securityhub-2018-10-26-openapi/operations";

export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-securityhub-2018-10-26-openapi/types";

export { SecurityHubApiError } from "./errors";
