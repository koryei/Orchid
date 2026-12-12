/**
 * Single-flight credential refresh, extracted into `@factory/core`.
 */
export {
  REFRESH_ATTEMPT_LIMIT,
  SingleFlightTokenSource,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/auth";

export type {
  RefreshedToken,
  TokenSource,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/auth";
