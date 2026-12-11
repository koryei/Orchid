/**
 * Public hardening surface of the package.
 *
 * Re-exports the guards the SDK applies to every outbound request and the MCP
 * server applies to every tool call, plus the vector catalogue used by the
 * exploit regression suite.
 */

export { redactSecrets, REDACTED } from "./redact";

export {
  CRLF_VECTORS,
  PATH_TRAVERSAL_VECTORS,
  POLLUTION_KEYS,
  SSRF_VECTORS,
  hasCrlf,
} from "./patch-note";

export {
  MAX_ARRAY_LENGTH,
  MAX_DEPTH,
  MAX_NODES,
  MAX_TEXT_LENGTH,
  exceedsBudget,
  hasControlChars,
  isOversized,
  sanitizeInput,
} from "./security";
