/**
 * Hostile-input hardening shared by the URL builder, the SDK transport and the
 * MCP server, extracted into `@factory/core`.
 */
export {
  MAX_INPUT_BYTES,
  MAX_INPUT_DEPTH,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeInput,
  decodeForInspection,
  isPollutionKey,
  measureDepth,
  redactSecrets,
  sanitizeJson,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-inspector2-2020-06-08-openapi/security";
