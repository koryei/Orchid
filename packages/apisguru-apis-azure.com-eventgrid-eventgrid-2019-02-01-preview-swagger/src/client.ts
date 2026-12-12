/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management plane
 * (`apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger`).
 *
 * The request engine, the endpoint table and the hardening primitives live in
 * `@factory/core`; this module is the stable public entry point of the package.
 */
import { SDK_ENDPOINTS as CORE_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/endpoints";

export {
  AbortError,
  ApiError,
  OrchidClient,
  RefreshingTokenSource,
  createClient,
  createTokenSource,
  parseRetryAfter,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/client";
export type {
  OperationMethod,
  OperationParams,
  OrchidOperations,
  TokenSource,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/client";
export type { RefreshingTokenOptions } from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/auth";
export { pathParamNames, toolNameOf } from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/endpoints";
export type { EndpointSpec } from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/endpoints";
export type * from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = CORE_ENDPOINTS;
