/**
 * Defensive primitives of the WorkLink package, shared through @factory/core.
 */
export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_KEYS,
  MAX_STRING_LENGTH,
  SingleFlightCredentials,
  UnsafeInputError,
  assertBounded,
  assertSafeHeader,
  assertSafeKey,
  assertSafeQueryPart,
  isSafeKey,
  redactMessage,
  redactSecrets,
  sanitizePayload,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/hardening";
export type { CredentialSource } from "@factory/core/kits/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/hardening";
