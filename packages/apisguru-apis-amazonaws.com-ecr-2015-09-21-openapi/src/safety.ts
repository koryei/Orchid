/**
 * Input-hardening helpers shared by the SDK transport and the MCP server.
 *
 * Everything here is defensive: hostile input is either rejected with a plain
 * `Error` or neutralised, and secrets are removed before text reaches a log or
 * an error message.
 */
export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  assertSafeHeader,
  assertSafeInput,
  redactSecrets,
  sanitizeHeaders,
  stripUnsafeKeys,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/safety";
