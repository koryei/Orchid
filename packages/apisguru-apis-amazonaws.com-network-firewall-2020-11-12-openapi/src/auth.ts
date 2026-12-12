/**
 * Single-flight token authentication for the Network Firewall SDK.
 *
 * Concurrent callers share one in-flight refresh, so a rotated credential is
 * never observed half-written, and a 401 is retried exactly once with a fresh
 * token.
 */
export { RefreshingAuth, createAuth } from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/auth";
export type {
  AuthHeaders,
  RefreshingAuthConfig,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/auth";
