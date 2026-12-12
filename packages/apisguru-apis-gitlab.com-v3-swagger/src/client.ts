/**
 * Zero-dependency TypeScript SDK for the GitLab v3 API
 * (`apisguru-apis-gitlab.com-v3-swagger`).
 *
 * The implementation lives in `@factory/core`; this module re-exports the
 * client, the endpoint manifest and the shared types so the package keeps its
 * public surface.
 */
export {
  OrchidClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-gitlab.com-v3-swagger/client";
export {
  OPERATIONS_BY_ID,
  ROUTES,
  SDK_ENDPOINTS,
} from "@factory/core/kits/apisguru-apis-gitlab.com-v3-swagger/table";
export { ApiError, TimeoutError } from "@factory/core/kits/apisguru-apis-gitlab.com-v3-swagger/errors";
export type {
  CallArgs,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  QueryValue,
  RawResponse,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-gitlab.com-v3-swagger/types";
