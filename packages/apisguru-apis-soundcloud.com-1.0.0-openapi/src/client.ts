/**
 * Zero-dependency TypeScript SDK for the SoundCloud Public API
 * (`apisguru-apis-soundcloud.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `FormData`, `Blob` and `AbortController`. Shared request, retry, auth and
 * guard helpers live in `@factory/core`.
 */
import {
  DEFAULT_BASE_URL,
  buildUrl,
  configOf,
  fill,
  requestSoundcloud,
  type SoundcloudConfig,
} from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/client-kit";
import {
  ApiError,
  MAX_JSON_DEPTH,
  MAX_RESPONSE_BYTES,
  assertSafePathValue,
  formDataOf,
  isDangerousKey,
  redact,
} from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/transport";
import { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/endpoints";
import type {
  ClientOptions,
  Collection,
  OAuthToken,
  OAuthTokenRequest,
  QueryParams,
  QueryValue,
  RequestOptions,
  Track,
  TrackUploadPayload,
  User,
} from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/types";

export {
  ApiError,
  DEFAULT_BASE_URL,
  MAX_JSON_DEPTH,
  MAX_RESPONSE_BYTES,
  SDK_ENDPOINTS,
  assertSafePathValue,
  isDangerousKey,
  redact,
};
export {
  TokenRefresher,
  type TokenRefresherOptions,
} from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/client-kit";
export type {
  Activity,
  ClientOptions,
  Collection,
  Comment,
  CommentPayload,
  Connection,
  EndpointSpec,
  FetchLike,
  MetaUser,
  OAuthToken,
  OAuthTokenRequest,
  Playlist,
  PlaylistPayload,
  QueryParams,
  QueryValue,
  RangeFilter,
  RequestOptions,
  SoundCloudErrorBody,
  Streams,
  Subscription,
  Track,
  TrackMetadataPayload,
  TrackUploadPayload,
  User,
  WebProfile,
} from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/types";

/**
 * Typed client for the SoundCloud Public API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.SOUNDCLOUD_TOKEN });
 * const me = await client.getMe();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly config: SoundcloudConfig;

  constructor(options: ClientOptions = {}) {
    this.config = configOf(options);
    this.baseUrl = this.config.baseUrl;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return buildUrl(this.baseUrl, path, query);
  }

  /** Interpolate `{name}` path template parameters with validated URL encoding. */
  static fill(template: string, params: Record<string, string | number>): string {
    return fill(template, params);
  }

  /** Perform one OpenAPI operation with bounded retries. */
  request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {},
    body?: BodyInit,
    contentType?: string
  ): Promise<T> {
    return requestSoundcloud<T>(this.config, method, path, query, options, body, contentType);
  }

  /** `GET /me` - authenticated user's information. */
  async getMe(options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", "/me", {}, options);
  }

  /** `GET /tracks/{track_id}` - returns a track. */
  async getTrack(
    trackId: number,
    params: Pick<QueryParams, "secret_token"> = {},
    options: RequestOptions = {}
  ): Promise<Track> {
    return this.request<Track>("GET", OrchidClient.fill("/tracks/{track_id}", { track_id: trackId }), params, options);
  }

  /** `DELETE /tracks/{track_id}` - deletes a track. */
  async deleteTrack(trackId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("DELETE", OrchidClient.fill("/tracks/{track_id}", { track_id: trackId }), {}, options);
  }

  /** `GET /tracks` - track search. */
  async searchTracks(
    params: Pick<
      QueryParams,
      "q" | "ids" | "genres" | "tags" | "bpm" | "duration" | "created_at" | "access" | "limit" | "offset" | "linked_partitioning"
    > = {},
    options: RequestOptions = {}
  ): Promise<Collection<Track>> {
    return this.request<Collection<Track>>("GET", "/tracks", params, options);
  }

  /** `POST /tracks` - uploads a new track (multipart form). */
  async uploadTrack(payload: TrackUploadPayload, options: RequestOptions = {}): Promise<Track> {
    return this.request<Track>("POST", "/tracks", {}, options, formDataOf(payload));
  }

  /** `POST /oauth2/token` - provision OAuth2 access tokens. */
  async exchangeToken(payload: OAuthTokenRequest, options: RequestOptions = {}): Promise<OAuthToken> {
    const body = new URLSearchParams();
    for (const [key, value] of Object.entries(payload)) {
      if (isDangerousKey(key)) {
        throw new Error(`Unsafe form field: ${key}`);
      }
      if (value !== undefined) body.set(key, String(value));
    }
    return this.request<OAuthToken>("POST", "/oauth2/token", {}, options, body, "application/x-www-form-urlencoded");
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
