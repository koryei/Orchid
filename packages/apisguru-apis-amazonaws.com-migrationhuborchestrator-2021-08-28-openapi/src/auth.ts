/**
 * Single-flight token provider.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * never trigger a token-refresh stampede. The implementation lives in
 * @factory/core.
 */
export { SingleFlightTokenProvider } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/auth";

export type { TokenSource } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/auth";
