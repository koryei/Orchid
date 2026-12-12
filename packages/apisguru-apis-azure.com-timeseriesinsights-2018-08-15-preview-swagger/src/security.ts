/**
 * Hostile-input hardening helpers shared by the SDK client and MCP server.
 * The implementations live in `@factory/core` so every package hardens input
 * through the same fail-closed code path.
 */
export {
  isForbiddenKey,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJsonBody,
  sanitizeJsonValue,
  sanitizePathParam,
} from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/security";
