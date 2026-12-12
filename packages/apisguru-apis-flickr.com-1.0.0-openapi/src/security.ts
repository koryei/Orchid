/**
 * Security primitives of the Flickr SDK and MCP server, re-exported from the
 * shared `@factory/core` kit.
 */

export {
  DEFAULT_INPUT_LIMITS,
  assertBoundedInput,
  assertSafeRequestPath,
  isDangerousKey,
  parseJsonSafely,
  redactSecrets,
  safeQueryEntries,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  type InputLimits,
  type Scalar,
} from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/guards";

export { CredentialStore, type OAuthCredentials } from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/credentials";
