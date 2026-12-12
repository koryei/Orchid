/**
 * Hostile-input hardening of the Amazon ECS SDK.
 *
 * The guards are shared with every other AWS JSON kit in `@factory/core`.
 */
export {
  MAX_DEPTH,
  MAX_HEADER_LENGTH,
  MAX_STRING_LENGTH,
  assertSafePath,
  assertSafeQueryValue,
  inspectPayload,
  redactError,
  redactSecrets,
  sanitizeHeaders,
  withinPayloadLimits,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi/security";
