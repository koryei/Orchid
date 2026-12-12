/** Hardening primitives (path, payload and secret guards) from the shared kit. */

export {
  assertBoundedInput,
  assertSafePath,
  decodeSegment,
  hasControlCharacters,
  redactSecrets,
  redactText,
  safeJson,
  safePathSegment,
  sanitizePayload,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/security";
