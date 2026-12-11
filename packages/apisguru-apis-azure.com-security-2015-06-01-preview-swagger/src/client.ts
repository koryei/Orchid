/**
 * Public entry point of the SDK.
 *
 * The implementation is split for maintainability: `./types` holds the wire
 * types and `./sdk` the transport, the operation table and the hardened
 * security primitives re-exported for callers. This module is the stable face
 * of both, so `import { SecurityCenterClient } from "./client"` keeps working.
 */
export {
  ApiError,
  REDACTED,
  SDK_ENDPOINTS,
  SecurityCenterClient,
  SingleFlight,
  createClient,
  encodePathSegment,
  operationName,
  pathParameters,
  redactDeep,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  type JsonLimits,
  type SendOptions,
} from "./sdk";

export * from "./types";
