/**
 * Secret redaction for error messages and logs.
 *
 * Auth tokens, session tokens, API keys, passwords and signatures must never
 * survive into a thrown error message, a log line or a receipt. The
 * implementation lives in @factory/core.
 */
export {
  REDACTED,
  redactMessage,
  toRedactedError,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";
