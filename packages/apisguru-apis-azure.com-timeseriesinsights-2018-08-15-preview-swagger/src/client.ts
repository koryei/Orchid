/**
 * Zero-dependency TypeScript SDK for the Azure Time Series Insights management
 * API. The request pipeline, the hardening guards, the typed methods and the
 * endpoint table live in `@factory/core`; this package names the API defaults.
 */
export {
  ApiError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  OrchidClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/client";

export { parseRetryAfter } from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/transport";

export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/endpoints";

export type * from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/types";
