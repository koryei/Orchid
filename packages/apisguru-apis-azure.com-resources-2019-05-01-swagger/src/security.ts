/**
 * Hardening guards used by the SDK client and the MCP server.
 *
 * Every untrusted value (path parameter, header, JSON body, tool input) is
 * funnelled through one of these guards so that SSRF, path traversal,
 * prototype pollution, CRLF injection, payload denial of service and secret
 * leakage are neutralised in a single place.
 */
export {
  MAX_DEPTH,
  MAX_NODES,
  MAX_PARAM_LENGTH,
  MAX_STRING_LENGTH,
  assertSafePayload,
  isDangerousKey,
  isSafePathParam,
  isSafePayload,
  parseBaseUrl,
  redactBearer,
  redactError,
  redactSecrets,
  safeStringify,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2019-05-01-swagger/security";
