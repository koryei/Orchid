/**
 * Hardening helpers shared by the SDK client, the semantic MCP server and the
 * bearer-token layer. The implementation lives in `@factory/core` so every
 * package enforces the same origin, header and payload rules.
 */
export {
  DANGEROUS_KEYS,
  MAX_HEADER_VALUE_LENGTH,
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_INPUT_STRING_LENGTH,
  MAX_PATH_PARAM_LENGTH,
  MAX_QUERY_VALUE_LENGTH,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafePathParam,
  assertSafeQueryValue,
  sanitizeHeaders,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/security";

export type { WalkLimits } from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/security";

export {
  assertBoundedInput,
  redactError,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/hardening";
