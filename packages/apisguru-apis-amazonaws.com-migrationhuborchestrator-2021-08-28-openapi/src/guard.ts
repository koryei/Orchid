/**
 * Defensive payload, key and size guards.
 *
 * The implementation lives in @factory/core so every package shares one
 * hardened copy; this module keeps the historical import path working.
 */
export {
  DEFAULT_MAX_BYTES,
  DEFAULT_MAX_DEPTH,
  DEFAULT_MAX_NODES,
  DEFAULT_MAX_STRING,
  assertBoundedPayload,
  isDangerousKey,
  sanitizeJsonValue,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";

export type { PayloadLimits } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";
