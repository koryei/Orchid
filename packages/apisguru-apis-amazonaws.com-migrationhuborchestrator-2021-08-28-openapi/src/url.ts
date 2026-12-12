/**
 * Origin-locked URL helpers for the SDK.
 *
 * The implementation lives in @factory/core so every package shares one
 * hardened SSRF guard; this module keeps the historical import path working.
 */
export {
  appendQuery,
  assertNoControlChars,
  assertSafeOrigin,
  resolveSameOrigin,
  stripFragment,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";

export type { QueryValue } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";
