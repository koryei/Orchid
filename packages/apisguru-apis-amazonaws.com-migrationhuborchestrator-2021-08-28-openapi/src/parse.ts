/**
 * Bounded JSON parsing of untrusted response bodies.
 *
 * The implementation lives in @factory/core so every package shares one
 * size- and depth-checked parser.
 */
export {
  MAX_RESPONSE_CHARS,
  parseJsonSafely,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";
