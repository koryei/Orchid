/**
 * Single-flight credential provider.
 *
 * Concurrent callers share one refresh attempt, so a burst of requests can
 * never race several token refreshes, and a failed refresh never leaks the
 * credential into the error it raises.
 */
export { createTokenProvider } from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/auth";
export type {
  TokenProvider,
  TokenRefresher,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/auth";
