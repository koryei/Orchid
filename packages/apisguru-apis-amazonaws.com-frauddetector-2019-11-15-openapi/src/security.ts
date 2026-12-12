/**
 * Security primitives shared by the SDK client and the MCP tool layer,
 * re-exported from `@factory/core/aws-json-guard`.
 */
export {
  GUARD_MAX_INPUT_DEPTH as MAX_INPUT_DEPTH,
  GUARD_MAX_INPUT_NODES as MAX_INPUT_NODES,
  GUARD_MAX_STRING_LENGTH as MAX_STRING_LENGTH,
  GUARD_UNSAFE_KEYS as UNSAFE_KEYS,
  guardBaseUrl as parseBaseUrl,
  guardHeaderName as sanitizeHeaderName,
  guardHeaderValue as sanitizeHeaderValue,
  guardOperationId as sanitizeOperationId,
  guardRedactSecrets as redactSecrets,
  guardSafeInput as assertSafeInput,
  guardSafePath as assertSafePath,
} from "@factory/core/aws-json-guard";
