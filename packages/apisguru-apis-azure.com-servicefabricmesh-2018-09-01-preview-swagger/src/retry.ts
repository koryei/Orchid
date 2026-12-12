/**
 * Retry helpers, shared through `@factory/core`: an abort-aware backoff sleep
 * and a `Retry-After` parser that understands delta-seconds and HTTP-date.
 */
export {
  MAX_BACKOFF_MS,
  pause,
  retryDelay,
} from "@factory/core/kits/apisguru-apis-azure.com-servicefabricmesh-2018-09-01-preview-swagger/security";
