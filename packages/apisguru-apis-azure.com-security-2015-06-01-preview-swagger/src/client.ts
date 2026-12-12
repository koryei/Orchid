/**
 * Public entry point of the SDK: the typed operation surface, the endpoint
 * manifest and the hardened primitives re-exported for callers.
 */
export {
  SDK_ENDPOINTS,
  SecurityCenterClient,
  createClient,
  operationName,
  pathParameters,
} from "./sdk";

export {
  AscApiError as ApiError,
  AscSingleFlight as SingleFlight,
  ASC_REDACTED as REDACTED,
  ascEncodePathSegment as encodePathSegment,
  ascRedactDeep as redactDeep,
  ascRedactSecrets as redactSecrets,
  ascSanitizeHeaderValue as sanitizeHeaderValue,
  ascSanitizeJsonValue as sanitizeJsonValue,
} from "@factory/core";

export * from "./types";
