/**
 * Zero-dependency TypeScript SDK for the Azure Content Moderator API
 * (`apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The transport, the route table, the guards and the domain models live in the
 * shared `@factory/core` kit for this API, so this package only declares its
 * surface.
 */
export {
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  isApiError,
  isJsonObject,
  redactSecrets,
  type EndpointSpec,
} from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/client";
export {
  ApiError,
  ContentModeratorTransport,
  DEFAULT_BASE_URL,
  toBlob,
} from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/transport";
export {
  assertSafeJson,
  assertSafePath,
  headerValue,
  isBinary,
  parseBody,
  segment,
  sleep,
} from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/guards";
export { PATHS, ROUTES } from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/routes";
export type {
  AddImageParams,
  ClientOptions,
  CreateJobParams,
  FramesParams,
  ImageParams,
  JobParams,
  ListImageParams,
  ListParams,
  RequestOptions,
  ReviewsParams,
  ReviewParams,
  SingleTermParams,
  TeamParams,
  TermParams,
  TermQueryParams,
  TextParams,
  VideoFrameParams,
} from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/params";
export type * from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/types";
