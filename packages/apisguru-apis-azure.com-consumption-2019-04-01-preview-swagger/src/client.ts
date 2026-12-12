/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (2019-04-01-preview).
 *
 * The implementation lives in `@factory/core` so the transport guards, retry
 * engine and endpoint table are shared with the other generated packages; this
 * module is the stable public entry point of the package.
 */
export {
  ApiError,
  ConsumptionClient,
  SDK_ENDPOINTS,
  assertSafePayload,
  buildPath,
  createClient,
  parseJsonResponse,
  redact,
  sanitizeHeaders,
  sanitizePathParam,
} from "@factory/core/kits/apisguru-apis-azure.com-consumption-2019-04-01-preview-swagger/client";

export type {
  ClientOptions,
  ConsumptionOperations,
  OperationDispatch,
} from "@factory/core/kits/apisguru-apis-azure.com-consumption-2019-04-01-preview-swagger/client";

export { ENDPOINT_ROWS, pathParamNames, toolNameOf } from "@factory/core/kits/apisguru-apis-azure.com-consumption-2019-04-01-preview-swagger/endpoints";

export type { EndpointRow } from "@factory/core/kits/apisguru-apis-azure.com-consumption-2019-04-01-preview-swagger/endpoints";

export type * from "@factory/core/kits/apisguru-apis-azure.com-consumption-2019-04-01-preview-swagger/types";
