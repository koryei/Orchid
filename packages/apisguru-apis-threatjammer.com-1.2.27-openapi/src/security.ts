/**
 * Hardening primitives re-exported for the SDK client and the MCP server.
 *
 * The implementation lives in `@factory/core` so every generated package
 * shares one audited copy of the injection guards and secret redaction.
 */
export {
  MAX_JSON_DEPTH,
  MAX_JSON_NODES,
  MAX_JSON_STRING,
  assertSafeKey,
  assertSafePath,
  encodePathParam,
  inspectJsonPayload,
  redactToken,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizeQuery,
} from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/guards";
