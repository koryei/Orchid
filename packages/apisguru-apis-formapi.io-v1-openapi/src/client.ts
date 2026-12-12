/**
 * Zero-dependency TypeScript SDK for the DocSpring API v1
 * (`apisguru-apis-formapi.io-v1-openapi`).
 *
 * Everything is shared from the `@factory/core` DocSpring kit: this module is
 * the single SDK entry point that installs the generated method surface and
 * re-exports the public surface (client, endpoint table, guards, retry policy).
 */
import { DocspringClient } from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/transport";
import { installMethods } from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/methods";
import type { DocspringClientMethods } from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/methods-types";

declare module "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/transport" {
  interface DocspringClient extends DocspringClientMethods {}
}

installMethods(DocspringClient);

export { ApiError, DocspringClient } from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/transport";
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/endpoints";
export {
  assertSafeJson,
  assertSafeKey,
  assertSafePayload,
  basicAuthHeader,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/security";
export {
  AbortedError,
  MAX_BACKOFF_MS,
  MAX_RETRY_AFTER_MS,
  RETRYABLE_STATUS,
  backoffDelay,
  isCallerAbort,
  parseRetryAfter,
} from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/retry-policy";
export type {
  ClientOptions,
  CombinedSubmission,
  EndpointSpec,
  FetchLike,
  Folder,
  JsonArray,
  JsonObject,
  JsonValue,
  ListSubmissionsResponse,
  PathParams,
  PathValue,
  QueryParams,
  QueryValue,
  RequestBody,
  RequestOptions,
  RetryStrategy,
  StatusResponse,
  Submission,
  SubmissionDataRequest,
  Template,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/models";

/** Creates a client with the given configuration. */
export function createClient(options: ConstructorParameters<typeof DocspringClient>[0] = {}) {
  return new DocspringClient(options);
}
