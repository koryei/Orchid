/**
 * Spotify Web API SDK: zero-dependency client over web-standard `fetch`.
 *
 * The transport, the route table and the hostile-input guards live in
 * `@factory/core/kits/apisguru-apis-spotify.com-sonallux-2023.2.27-openapi`, so this
 * package only re-exports the typed surface and keeps the package-local path.
 */
export { ApiError, type OperationRequest } from "@factory/core/kits/apisguru-apis-spotify.com-sonallux-2023.2.27-openapi/guards";
export {
  type FetchLike,
  type Json,
  type JsonObject,
  type JsonPrimitive,
  type JsonValue,
  type Params,
  type QueryValue,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-spotify.com-sonallux-2023.2.27-openapi/guards";
export {
  OrchidClient,
  createClient,
  type ClientOptions,
} from "@factory/core/kits/apisguru-apis-spotify.com-sonallux-2023.2.27-openapi/client";
export {
  SDK_ENDPOINTS,
  type EndpointSpec,
} from "@factory/core/kits/apisguru-apis-spotify.com-sonallux-2023.2.27-openapi/routes";
