/**
 * Zero-dependency TypeScript SDK for the PeerTube API
 * (`apisguru-apis-cpy.re-peertube-5.1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, fillPath, type EndpointSpec } from "./endpoints";
import { type QueryValue } from "./query-value";

export { SDK_ENDPOINTS, fillPath, pathParamCount, type EndpointSpec } from "./endpoints";
export { type QueryValue } from "./query-value";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** JSON object payload accepted as a request body. */
export type JsonObject = Record<string, unknown>;

/** Generic decoded JSON response. */
export type JsonValue = unknown;

/** Constructor options for {@link PeerTubeClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Body encoding accepted by {@link PeerTubeClient.request}. */
export type RequestBody =
  | { readonly kind: "json"; readonly value: unknown }
  | { readonly kind: "form"; readonly value: Readonly<Record<string, QueryValue>> }
  | { readonly kind: "multipart"; readonly value: Readonly<Record<string, QueryValue | Blob>> }
  | { readonly kind: "raw"; readonly value: string | Blob; readonly contentType?: string };

/** Low-level request description accepted by {@link PeerTubeClient.request}. */
export interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: RequestBody;
  readonly headers?: Readonly<Record<string, string>>;
}

/** OAuth client credentials returned by `GET /api/v1/oauth-clients/local`. */
export interface OAuthClient {
  readonly client_id: string;
  readonly client_secret: string;
}

/** Token payload returned by `POST /api/v1/users/token`. */
export interface OAuthToken {
  readonly access_token: string;
  readonly token_type: string;
  readonly expires_in: number;
  readonly refresh_token: string;
  readonly refresh_token_expires_in: number;
}

/** Parameters of `POST /api/v1/users/token`. */
export interface OAuthTokenParams {
  readonly client_id: string;
  readonly client_secret: string;
  readonly grant_type?: "password" | "refresh_token";
  readonly username?: string;
  readonly password?: string;
  readonly refresh_token?: string;
}

/** Shape of a paginated PeerTube response. */
export interface Page<T> {
  readonly data?: readonly T[];
  readonly total?: number;
}

/** Public server configuration returned by `GET /api/v1/config`. */
export interface ServerConfig {
  readonly serverVersion?: string;
  readonly serverCommit?: string;
  readonly instance?: { readonly name?: string; readonly shortDescription?: string };
}

/** Instance statistics returned by `GET /api/v1/server/stats`. */
export interface ServerStats {
  readonly totalVideos?: number;
  readonly totalUsers?: number;
  readonly totalLocalVideos?: number;
  readonly totalLocalVideoViews?: number;
  readonly totalVideoComments?: number;
}

/** A PeerTube account or channel actor summary. */
export interface ActorSummary {
  readonly id?: number;
  readonly name?: string;
  readonly displayName?: string;
  readonly host?: string;
  readonly url?: string;
}

/** A video summary as returned by the video list endpoints. */
export interface VideoSummary {
  readonly id: number;
  readonly uuid?: string;
  readonly shortUUID?: string;
  readonly name: string;
  readonly views?: number;
  readonly likes?: number;
  readonly channel?: ActorSummary;
  readonly account?: ActorSummary;
}

/** A video channel summary. */
export interface VideoChannelSummary extends ActorSummary {
  readonly isLocal?: boolean;
}

/** Available query parameters for the video listing endpoints. */
export interface VideoListParams {
  readonly sort?: string;
  readonly start?: number;
  readonly count?: number;
  readonly nsfw?: string;
  readonly isLive?: boolean;
  readonly isLocal?: boolean;
  readonly privacyOneOf?: number;
  readonly hasHLSFiles?: boolean;
  readonly hasWebtorrentFiles?: boolean;
  readonly categoryOneOf?: number | readonly number[];
  readonly tagsOneOf?: string | readonly string[];
  readonly tagsAllOf?: string | readonly string[];
  readonly licenceOneOf?: number | readonly number[];
  readonly languageOneOf?: string | readonly string[];
  readonly skipCount?: string;
  readonly excludeAlreadyWatched?: boolean;
  readonly include?: number;
  readonly uuids?: readonly string[];
}

/** Pagination parameters shared by list endpoints. */
export interface PaginationParams {
  readonly start?: number;
  readonly count?: number;
  readonly sort?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: JsonValue;

  constructor(message: string, status: number, body: JsonValue) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://peertube2.cpy.re";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/**
 * Reject host values that could escape the configured origin: empty hosts,
 * embedded credentials, whitespace/control characters, or path separators.
 */
export function assertSafeHost(host: string): string {
  if (host.length === 0) {
    throw new Error("Host must not be empty");
  }
  if (/[\s\\/@?#]/.test(host) || host.includes("..")) {
    throw new Error(`Unsafe host value: ${host}`);
  }
  if (host.startsWith(".") || host.endsWith(".") || host.startsWith("-") || host.endsWith("-")) {
    throw new Error(`Unsafe host value: ${host}`);
  }
  return host;
}

/**
 * Reject static or upload filenames that could traverse directories or inject
 * content through control characters.
 */
export function assertSafeFilename(filename: string): string {
  if (filename.length === 0) {
    throw new Error("Filename must not be empty");
  }
  if (/[\u0000-\u001f\u007f]/.test(filename)) {
    throw new Error("Filename must not contain control characters");
  }
  if (filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    throw new Error(`Unsafe filename: ${filename}`);
  }
  return filename;
}

/** Guard against prototype pollution when merging user supplied objects. */
export function assertSafeKey(key: string): string {
  if (key === "__proto__" || key === "prototype" || key === "constructor") {
    throw new Error(`Unsafe object key: ${key}`);
  }
  return key;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): JsonValue {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function appendQuery(url: URL, query: Readonly<Record<string, QueryValue>> | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    assertSafeKey(key);
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

function toStringRecord(input: Readonly<Record<string, QueryValue>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    assertSafeKey(key);
    if (value === undefined || value === null || Array.isArray(value)) {
      continue;
    }
    out[key] = String(value);
  }
  return out;
}

function buildBody(body: RequestBody | undefined): { payload: BodyInit | undefined; contentType: string | undefined } {
  if (body === undefined) {
    return { payload: undefined, contentType: undefined };
  }
  switch (body.kind) {
    case "json":
      return { payload: JSON.stringify(body.value), contentType: "application/json" };
    case "form":
      return {
        payload: new URLSearchParams(toStringRecord(body.value)).toString(),
        contentType: "application/x-www-form-urlencoded",
      };
    case "multipart": {
      const form = new FormData();
      for (const [key, value] of Object.entries(body.value)) {
        assertSafeKey(key);
        if (value === undefined || value === null) {
          continue;
        }
        if (value instanceof Blob) {
          form.append(key, value);
        } else if (Array.isArray(value)) {
          for (const item of value) {
            form.append(key, String(item));
          }
        } else {
          form.append(key, String(value));
        }
      }
      return { payload: form, contentType: undefined };
    }
    case "raw":
      return { payload: body.value, contentType: body.contentType };
  }
}

/**
 * Typed client for the PeerTube API.
 *
 * @example
 * const client = new PeerTubeClient({ baseUrl: "https://peertube.example", token });
 * const videos = await client.getVideos({ count: 10 });
 */
export class PeerTubeClient {
  readonly baseUrl: string;
  private token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Store or clear the OAuth access token used for subsequent requests. */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    query?: Readonly<Record<string, QueryValue>>,
    pathParams?: Readonly<Record<string, string>>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const rendered = pathParams ? fillPath(relative, pathParams) : relative;
    const url = new URL(`${base}${rendered}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Dispatch any endpoint of the OpenAPI document. */
  async request<T = JsonValue>(spec: RequestSpec, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(spec.path, spec.query, spec.pathParams);
    const { payload, contentType } = buildBody(spec.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeKey(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(assertSafeKey(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (contentType !== undefined) {
          headers.set("Content-Type", contentType);
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${spec.path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /api/v1/oauth-clients/local` — credentials required to log in. */
  getOAuthClient(options: RequestOptions = {}): Promise<OAuthClient> {
    return this.request<OAuthClient>({ method: "GET", path: "/api/v1/oauth-clients/local" }, options);
  }

  /** `POST /api/v1/users/token` — exchange credentials for OAuth tokens. */
  async getOAuthToken(params: OAuthTokenParams, options: RequestOptions = {}): Promise<OAuthToken> {
    const token = await this.request<OAuthToken>(
      {
        method: "POST",
        path: "/api/v1/users/token",
        body: {
          kind: "form",
          value: {
            client_id: params.client_id,
            client_secret: params.client_secret,
            grant_type: params.grant_type ?? "password",
            username: params.username,
            password: params.password,
            refresh_token: params.refresh_token,
          },
        },
      },
      options
    );
    this.token = token.access_token;
    return token;
  }

  /** `POST /api/v1/users/revoke-token` — destroy the current session. */
  async revokeOAuthToken(options: RequestOptions = {}): Promise<void> {
    await this.request<JsonValue>({ method: "POST", path: "/api/v1/users/revoke-token" }, options);
    this.token = undefined;
  }

  /** `GET /api/v1/config` — public instance configuration. */
  getConfig(options: RequestOptions = {}): Promise<ServerConfig> {
    return this.request<ServerConfig>({ method: "GET", path: "/api/v1/config" }, options);
  }

  /** `GET /api/v1/server/stats` — public instance statistics. */
  getInstanceStats(options: RequestOptions = {}): Promise<ServerStats> {
    return this.request<ServerStats>({ method: "GET", path: "/api/v1/server/stats" }, options);
  }

  /** `GET /api/v1/videos` — paginated video listing. */
  getVideos(params: VideoListParams = {}, options: RequestOptions = {}): Promise<Page<VideoSummary>> {
    return this.request<Page<VideoSummary>>({ method: "GET", path: "/api/v1/videos", query: { ...params } }, options);
  }

  /** `GET /api/v1/videos/{id}` — full details of one video. */
  getVideo(id: number | string, options: RequestOptions = {}): Promise<VideoSummary> {
    return this.request<VideoSummary>(
      { method: "GET", path: "/api/v1/videos/{id}", pathParams: { id: String(id) } },
      options
    );
  }

  /** `DELETE /api/v1/videos/{id}` — remove a video. */
  async delVideo(id: number | string, options: RequestOptions = {}): Promise<void> {
    await this.request<JsonValue>(
      { method: "DELETE", path: "/api/v1/videos/{id}", pathParams: { id: String(id) } },
      options
    );
  }

  /** `GET /api/v1/video-channels` — paginated channel listing. */
  getVideoChannels(params: PaginationParams = {}, options: RequestOptions = {}): Promise<Page<VideoChannelSummary>> {
    return this.request<Page<VideoChannelSummary>>(
      { method: "GET", path: "/api/v1/video-channels", query: { ...params } },
      options
    );
  }

  /** `GET /api/v1/video-channels/{channelHandle}` — one channel. */
  getVideoChannel(channelHandle: string, options: RequestOptions = {}): Promise<VideoChannelSummary> {
    return this.request<VideoChannelSummary>(
      { method: "GET", path: "/api/v1/video-channels/{channelHandle}", pathParams: { channelHandle } },
      options
    );
  }

  /** `GET /api/v1/accounts` — paginated account listing. */
  getAccounts(params: PaginationParams = {}, options: RequestOptions = {}): Promise<readonly ActorSummary[]> {
    return this.request<readonly ActorSummary[]>(
      { method: "GET", path: "/api/v1/accounts", query: { ...params } },
      options
    );
  }

  /** `GET /api/v1/accounts/{name}` — one account. */
  getAccount(name: string, options: RequestOptions = {}): Promise<ActorSummary> {
    return this.request<ActorSummary>(
      { method: "GET", path: "/api/v1/accounts/{name}", pathParams: { name } },
      options
    );
  }

  /** `GET /api/v1/video-playlists` — paginated playlist listing. */
  getPlaylists(params: PaginationParams = {}, options: RequestOptions = {}): Promise<Page<JsonObject>> {
    return this.request<Page<JsonObject>>(
      { method: "GET", path: "/api/v1/video-playlists", query: { ...params } },
      options
    );
  }

  /** `POST /api/v1/video-playlists` — create a playlist. */
  addPlaylist(body: JsonObject, options: RequestOptions = {}): Promise<{ videoPlaylist?: JsonObject }> {
    return this.request<{ videoPlaylist?: JsonObject }>(
      { method: "POST", path: "/api/v1/video-playlists", body: { kind: "json", value: body } },
      options
    );
  }

  /** `POST /api/v1/videos/{id}/views` — notify the server a video is being watched. */
  async addView(
    id: number | string,
    body: { currentTime: number; viewEvent?: "seek" },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<JsonValue>(
      {
        method: "POST",
        path: "/api/v1/videos/{id}/views",
        pathParams: { id: String(id) },
        body: { kind: "json", value: body },
      },
      options
    );
  }

  /** `PUT /api/v1/videos/{id}/rate` — like or dislike a video. */
  async rateVideo(id: number | string, rating: "like" | "dislike", options: RequestOptions = {}): Promise<void> {
    await this.request<JsonValue>(
      {
        method: "PUT",
        path: "/api/v1/videos/{id}/rate",
        pathParams: { id: String(id) },
        body: { kind: "json", value: { rating } },
      },
      options
    );
  }

  /** `GET /api/v1/server/blocklist/servers` — paginated server block list. */
  getServerBlocks(params: PaginationParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      { method: "GET", path: "/api/v1/server/blocklist/servers", query: { ...params } },
      options
    );
  }

  /** `POST /api/v1/server/blocklist/servers` — block a server by domain. */
  async blockServer(host: string, options: RequestOptions = {}): Promise<void> {
    await this.request<JsonValue>(
      {
        method: "POST",
        path: "/api/v1/server/blocklist/servers",
        body: { kind: "json", value: { host: assertSafeHost(host) } },
      },
      options
    );
  }

  /** `DELETE /api/v1/server/blocklist/servers/{host}` — unblock a server. */
  async unblockServer(host: string, options: RequestOptions = {}): Promise<void> {
    await this.request<JsonValue>(
      {
        method: "DELETE",
        path: "/api/v1/server/blocklist/servers/{host}",
        pathParams: { host: assertSafeHost(host) },
      },
      options
    );
  }

  /** `GET /static/webseed/{filename}` — fetch a public WebTorrent video file. */
  getStaticWebseedFile(filename: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      { method: "GET", path: "/static/webseed/{filename}", pathParams: { filename: assertSafeFilename(filename) } },
      options
    );
  }

  /** `GET /static/streaming-playlists/hls/{filename}` — fetch a public HLS file. */
  getStaticHlsFile(filename: string, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>(
      {
        method: "GET",
        path: "/static/streaming-playlists/hls/{filename}",
        pathParams: { filename: assertSafeFilename(filename) },
      },
      options
    );
  }

  /** Look up a manifest entry by method and path. */
  static findEndpoint(method: string, path: string): EndpointSpec | undefined {
    const wanted = `${method.toUpperCase()} ${path}`;
    return SDK_ENDPOINTS.find((entry) => `${entry.method} ${entry.path}` === wanted);
  }
}

/** Convenience factory mirroring `new PeerTubeClient(options)`. */
export function createClient(options: ClientOptions = {}): PeerTubeClient {
  return new PeerTubeClient(options);
}
