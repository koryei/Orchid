/**
 * Zero-dependency TypeScript SDK for the Climate FieldView Platform APIs
 * (`apisguru-apis-climate.com-4.0.11-openapi`).
 *
 * The client, operation table and hardening helpers live in the shared
 * `@factory/core` Climate kit so this package stays a thin typed surface.
 */
export {
  ApiError,
  OrchidClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/client";
export { OPS, SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/spec";
export type {
  EndpointSpec,
  OperationRow,
} from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/spec";
export {
  assertSafeJson,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/http";
export type * from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/options";
export type * from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/types";
export type { OrchidApi } from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/api";
