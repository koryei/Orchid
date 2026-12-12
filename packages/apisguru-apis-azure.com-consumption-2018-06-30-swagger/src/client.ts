/**
 * Thin re-export: the origin-locked request engine, the route manifest and the
 * client live in `@factory/core/kits/apisguru-apis-azure.com-consumption-2018-06-30-swagger`.
 */

export {
  ApiError,
  ConsumptionClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  parseBody,
  assertSameOrigin,
} from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-06-30-swagger/client";
export type * from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-06-30-swagger/client";
