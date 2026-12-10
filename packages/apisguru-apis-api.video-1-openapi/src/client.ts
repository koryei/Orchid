/**
 * Zero-dependency TypeScript SDK for the api.video REST API.
 * Built exclusively on Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined | null;

export type QueryParams = Record<string, unknown>;

export interface PaginationLink {
  rel?: string;
  uri?: string;
}

export interface Pagination {
  currentPage?: number;
  currentPageItems?: number;
  itemsTotal?: number;
  pageSize?: number;
  pagesTotal?: number;
  links?: PaginationLink[];
}

export interface Paginated<T> {
  data?: T[];
  pagination?: Pagination;
}

export interface Metadata {
  key?: string;
  value?: string;
}

export interface VideoAssets {
  hls?: string;
  iframe?: string;
  mp4?: string;
  player?: string;
  thumbnail?: string;
}

export interface VideoSource {
  uri?: string;
  type?: string;
  liveStream?: { liveStreamId?: string; links?: PaginationLink[] };
}

export interface Video {
  videoId?: string;
  title?: string;
  description?: string;
  public?: boolean;
  mp4Support?: boolean;
  panoramic?: boolean;
  tags?: string[];
  metadata?: Metadata[];
  playerId?: string;
  publishedAt?: string;
  updatedAt?: string;
  assets?: VideoAssets;
  source?: VideoSource;
}

export interface VideoCreatePayload {
  title: string;
  description?: string;
  source?: string;
  playerId?: string;
  public?: boolean;
  mp4Support?: boolean;
  panoramic?: boolean;
  tags?: string[];
  metadata?: Metadata[];
  publishedAt?: string;
}

export interface VideoUpdatePayload {
  title?: string;
  description?: string;
  playerId?: string;
  public?: boolean;
  mp4Support?: boolean;
  panoramic?: boolean;
  tags?: string[];
  metadata?: Metadata[];
}

export interface LiveStreamAssets {
  hls?: string;
  iframe?: string;
  player?: string;
  thumbnail?: string;
}

export interface LiveStream {
  liveStreamId?: string;
  name?: string;
  streamKey?: string;
  broadcasting?: boolean;
  public?: boolean;
  record?: boolean;
  playerId?: string;
  assets?: LiveStreamAssets;
}

export interface LiveStreamCreatePayload {
  name: string;
  playerId?: string;
  public?: boolean;
  record?: boolean;
}

export interface LiveStreamUpdatePayload {
  name?: string;
  playerId?: string;
  public?: boolean;
  record?: boolean;
}

export interface PlayerInput {
  backgroundBottom?: string;
  backgroundText?: string;
  backgroundTop?: string;
  enableApi?: boolean;
  enableControls?: boolean;
  forceAutoplay?: boolean;
  forceLoop?: boolean;
  hideTitle?: boolean;
  link?: string;
  linkHover?: string;
  text?: string;
  trackBackground?: string;
  trackPlayed?: string;
  trackUnplayed?: string;
}

export interface Player extends PlayerInput {
  playerId?: string;
  createdAt?: string;
  updatedAt?: string;
  assets?: { logo?: string; link?: string };
}

export interface Webhook {
  webhookId?: string;
  url?: string;
  events?: string[];
  createdAt?: string;
}

export interface WebhookCreatePayload {
  events: string[];
  url: string;
}

export interface UploadToken {
  token?: string;
  ttl?: number;
  createdAt?: string;
  expiresAt?: string | null;
}

export interface UploadTokenCreatePayload {
  ttl?: number;
}

export interface AccessToken {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  token_type?: string;
}

export interface AuthenticatePayload {
  apiKey: string;
}

export interface RefreshPayload {
  refreshToken: string;
}

export interface Subtitle {
  default?: boolean;
  src?: string;
  srclang?: string;
  uri?: string;
}

export interface Chapter {
  language?: string;
  src?: string;
  uri?: string;
}

export interface Quality {
  quality?: string;
  status?: string;
}

export interface VideoStatus {
  encoding?: {
    playable?: boolean;
    qualities?: Quality[];
    metadata?: Record<string, string | number>;
  };
  ingest?: {
    filesize?: number;
    status?: string;
    receivedBytes?: { from?: number; to?: number; total?: number }[];
  };
}

export interface Account {
  environment?: string;
  features?: string[];
  quota?: { quotaRemaining?: number; quotaTotal?: number; quotaUsed?: number };
}

export interface ThumbnailPickPayload {
  timecode: string;
}

export interface JsonObject {
  [key: string]: unknown;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  token?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/account", operationId: "GET_account" },
  {
    method: "GET",
    path: "/analytics/live-streams/{liveStreamId}",
    operationId: "GET_analytics-live-streams-liveStreamId",
  },
  {
    method: "GET",
    path: "/analytics/sessions/{sessionId}/events",
    operationId: "GET_analytics-sessions-sessionId-events",
  },
  { method: "GET", path: "/analytics/videos/{videoId}", operationId: "GET_analytics-videos-videoId" },
  { method: "POST", path: "/auth/api-key", operationId: "POST_auth-api-key" },
  { method: "POST", path: "/auth/refresh", operationId: "POST_auth-refresh" },
  { method: "GET", path: "/live-streams", operationId: "GET_live-streams" },
  { method: "POST", path: "/live-streams", operationId: "POST_live-streams" },
  { method: "DELETE", path: "/live-streams/{liveStreamId}", operationId: "DELETE_live-streams-liveStreamId" },
  { method: "GET", path: "/live-streams/{liveStreamId}", operationId: "GET_live-streams-liveStreamId" },
  { method: "PATCH", path: "/live-streams/{liveStreamId}", operationId: "PATCH_live-streams-liveStreamId" },
  {
    method: "DELETE",
    path: "/live-streams/{liveStreamId}/thumbnail",
    operationId: "DELETE_live-streams-liveStreamId-thumbnail",
  },
  {
    method: "POST",
    path: "/live-streams/{liveStreamId}/thumbnail",
    operationId: "POST_live-streams-liveStreamId-thumbnail",
  },
  { method: "GET", path: "/players", operationId: "GET_players" },
  { method: "POST", path: "/players", operationId: "POST_players" },
  { method: "DELETE", path: "/players/{playerId}", operationId: "DELETE_players-playerId" },
  { method: "GET", path: "/players/{playerId}", operationId: "GET_players-playerId" },
  { method: "PATCH", path: "/players/{playerId}", operationId: "PATCH_players-playerId" },
  { method: "DELETE", path: "/players/{playerId}/logo", operationId: "DELETE_players-playerId-logo" },
  { method: "POST", path: "/players/{playerId}/logo", operationId: "POST_players-playerId-logo" },
  { method: "POST", path: "/upload", operationId: "POST_upload" },
  { method: "GET", path: "/upload-tokens", operationId: "GET_upload-tokens" },
  { method: "POST", path: "/upload-tokens", operationId: "POST_upload-tokens" },
  { method: "DELETE", path: "/upload-tokens/{uploadToken}", operationId: "DELETE_upload-tokens-uploadToken" },
  { method: "GET", path: "/upload-tokens/{uploadToken}", operationId: "GET_upload-tokens-uploadToken" },
  { method: "GET", path: "/videos", operationId: "LIST-videos" },
  { method: "POST", path: "/videos", operationId: "POST-video" },
  { method: "DELETE", path: "/videos/{videoId}", operationId: "DELETE-video" },
  { method: "GET", path: "/videos/{videoId}", operationId: "GET-video" },
  { method: "PATCH", path: "/videos/{videoId}", operationId: "PATCH-video" },
  { method: "GET", path: "/videos/{videoId}/captions", operationId: "GET_videos-videoId-captions" },
  {
    method: "DELETE",
    path: "/videos/{videoId}/captions/{language}",
    operationId: "DELETE_videos-videoId-captions-language",
  },
  {
    method: "GET",
    path: "/videos/{videoId}/captions/{language}",
    operationId: "GET_videos-videoId-captions-language",
  },
  {
    method: "PATCH",
    path: "/videos/{videoId}/captions/{language}",
    operationId: "PATCH_videos-videoId-captions-language",
  },
  {
    method: "POST",
    path: "/videos/{videoId}/captions/{language}",
    operationId: "POST_videos-videoId-captions-language",
  },
  { method: "GET", path: "/videos/{videoId}/chapters", operationId: "GET_videos-videoId-chapters" },
  {
    method: "DELETE",
    path: "/videos/{videoId}/chapters/{language}",
    operationId: "DELETE_videos-videoId-chapters-language",
  },
  {
    method: "GET",
    path: "/videos/{videoId}/chapters/{language}",
    operationId: "GET_videos-videoId-chapters-language",
  },
  {
    method: "POST",
    path: "/videos/{videoId}/chapters/{language}",
    operationId: "POST_videos-videoId-chapters-language",
  },
  { method: "POST", path: "/videos/{videoId}/source", operationId: "POST_videos-videoId-source" },
  { method: "GET", path: "/videos/{videoId}/status", operationId: "GET-video-status" },
  { method: "PATCH", path: "/videos/{videoId}/thumbnail", operationId: "PATCH_videos-videoId-thumbnail" },
  { method: "POST", path: "/videos/{videoId}/thumbnail", operationId: "POST_videos-videoId-thumbnail" },
  { method: "GET", path: "/webhooks", operationId: "LIST-webhooks" },
  { method: "POST", path: "/webhooks", operationId: "POST-webhooks" },
  { method: "DELETE", path: "/webhooks/{webhookId}", operationId: "DELETE-webhook" },
  { method: "GET", path: "/webhooks/{webhookId}", operationId: "GET-Webhook" },
];

export const DEFAULT_BASE_URL = "https://ws.api.video";

interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ApiVideoClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private token: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Stores a bearer token used for subsequent requests. */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      if (this.token) headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
      for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: BodyInit | undefined;
      if (options.body !== undefined) {
        if (isFormData) {
          payload = options.body as FormData;
        } else {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** GET /account */
  getAccount(): Promise<Account> {
    return this.request<Account>("GET", "/account");
  }

  /** GET /analytics/live-streams/{liveStreamId} */
  getLiveStreamAnalytics(liveStreamId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/analytics/live-streams/{liveStreamId}", { liveStreamId }),
      { query }
    );
  }

  /** GET /analytics/sessions/{sessionId}/events */
  listPlayerSessionEvents(sessionId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/analytics/sessions/{sessionId}/events", { sessionId }),
      { query }
    );
  }

  /** GET /analytics/videos/{videoId} */
  listSessions(videoId: string, query: QueryParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/analytics/videos/{videoId}", { videoId }), { query });
  }

  /** POST /auth/api-key */
  authenticate(payload: AuthenticatePayload): Promise<AccessToken> {
    if (!payload.apiKey) throw new Error("apiKey is required");
    return this.request<AccessToken>("POST", "/auth/api-key", { body: payload });
  }

  /** POST /auth/refresh */
  refresh(payload: RefreshPayload): Promise<AccessToken> {
    if (!payload.refreshToken) throw new Error("refreshToken is required");
    return this.request<AccessToken>("POST", "/auth/refresh", { body: payload });
  }

  /** GET /live-streams */
  listLiveStreams(query: QueryParams = {}): Promise<Paginated<LiveStream>> {
    return this.request<Paginated<LiveStream>>("GET", "/live-streams", { query });
  }

  /** POST /live-streams */
  createLiveStream(payload: LiveStreamCreatePayload): Promise<LiveStream> {
    return this.request<LiveStream>("POST", "/live-streams", { body: payload });
  }

  /** DELETE /live-streams/{liveStreamId} */
  deleteLiveStream(liveStreamId: string): Promise<void> {
    return this.request<void>("DELETE", fillPath("/live-streams/{liveStreamId}", { liveStreamId }));
  }

  /** GET /live-streams/{liveStreamId} */
  getLiveStream(liveStreamId: string): Promise<LiveStream> {
    return this.request<LiveStream>("GET", fillPath("/live-streams/{liveStreamId}", { liveStreamId }));
  }

  /** PATCH /live-streams/{liveStreamId} */
  updateLiveStream(liveStreamId: string, payload: LiveStreamUpdatePayload): Promise<LiveStream> {
    return this.request<LiveStream>("PATCH", fillPath("/live-streams/{liveStreamId}", { liveStreamId }), {
      body: payload,
    });
  }

  /** DELETE /live-streams/{liveStreamId}/thumbnail */
  deleteLiveStreamThumbnail(liveStreamId: string): Promise<LiveStream> {
    return this.request<LiveStream>(
      "DELETE",
      fillPath("/live-streams/{liveStreamId}/thumbnail", { liveStreamId })
    );
  }

  /** POST /live-streams/{liveStreamId}/thumbnail */
  uploadLiveStreamThumbnail(liveStreamId: string, form: FormData): Promise<LiveStream> {
    return this.request<LiveStream>(
      "POST",
      fillPath("/live-streams/{liveStreamId}/thumbnail", { liveStreamId }),
      { body: form }
    );
  }

  /** GET /players */
  listPlayers(query: QueryParams = {}): Promise<Paginated<Player>> {
    return this.request<Paginated<Player>>("GET", "/players", { query });
  }

  /** POST /players */
  createPlayer(payload: PlayerInput): Promise<Player> {
    return this.request<Player>("POST", "/players", { body: payload });
  }

  /** DELETE /players/{playerId} */
  deletePlayer(playerId: string): Promise<void> {
    return this.request<void>("DELETE", fillPath("/players/{playerId}", { playerId }));
  }

  /** GET /players/{playerId} */
  getPlayer(playerId: string): Promise<Player> {
    return this.request<Player>("GET", fillPath("/players/{playerId}", { playerId }));
  }

  /** PATCH /players/{playerId} */
  updatePlayer(playerId: string, payload: PlayerInput): Promise<Player> {
    return this.request<Player>("PATCH", fillPath("/players/{playerId}", { playerId }), { body: payload });
  }

  /** DELETE /players/{playerId}/logo */
  deletePlayerLogo(playerId: string): Promise<void> {
    return this.request<void>("DELETE", fillPath("/players/{playerId}/logo", { playerId }));
  }

  /** POST /players/{playerId}/logo */
  uploadPlayerLogo(playerId: string, form: FormData): Promise<Player> {
    return this.request<Player>("POST", fillPath("/players/{playerId}/logo", { playerId }), { body: form });
  }

  /** POST /upload */
  uploadWithToken(token: string, form: FormData, contentRange?: string): Promise<Video> {
    if (!token) throw new Error("token is required");
    const headers: Record<string, string> = {};
    if (contentRange) headers["Content-Range"] = contentRange;
    return this.request<Video>("POST", "/upload", { query: { token }, body: form, headers });
  }

  /** GET /upload-tokens */
  listUploadTokens(query: QueryParams = {}): Promise<Paginated<UploadToken>> {
    return this.request<Paginated<UploadToken>>("GET", "/upload-tokens", { query });
  }

  /** POST /upload-tokens */
  createUploadToken(payload: UploadTokenCreatePayload = {}): Promise<UploadToken> {
    return this.request<UploadToken>("POST", "/upload-tokens", { body: payload });
  }

  /** DELETE /upload-tokens/{uploadToken} */
  deleteUploadToken(uploadToken: string): Promise<void> {
    return this.request<void>("DELETE", fillPath("/upload-tokens/{uploadToken}", { uploadToken }));
  }

  /** GET /upload-tokens/{uploadToken} */
  getUploadToken(uploadToken: string): Promise<UploadToken> {
    return this.request<UploadToken>("GET", fillPath("/upload-tokens/{uploadToken}", { uploadToken }));
  }

  /** GET /videos */
  listVideos(query: QueryParams = {}): Promise<Paginated<Video>> {
    return this.request<Paginated<Video>>("GET", "/videos", { query });
  }

  /** POST /videos */
  createVideo(payload: VideoCreatePayload): Promise<Video> {
    return this.request<Video>("POST", "/videos", { body: payload });
  }

  /** DELETE /videos/{videoId} */
  deleteVideo(videoId: string): Promise<void> {
    return this.request<void>("DELETE", fillPath("/videos/{videoId}", { videoId }));
  }

  /** GET /videos/{videoId} */
  getVideo(videoId: string): Promise<Video> {
    return this.request<Video>("GET", fillPath("/videos/{videoId}", { videoId }));
  }

  /** PATCH /videos/{videoId} */
  updateVideo(videoId: string, payload: VideoUpdatePayload): Promise<Video> {
    return this.request<Video>("PATCH", fillPath("/videos/{videoId}", { videoId }), { body: payload });
  }

  /** GET /videos/{videoId}/captions */
  listCaptions(videoId: string, query: QueryParams = {}): Promise<Paginated<Subtitle>> {
    return this.request<Paginated<Subtitle>>(
      "GET",
      fillPath("/videos/{videoId}/captions", { videoId }),
      { query }
    );
  }

  /** DELETE /videos/{videoId}/captions/{language} */
  deleteCaption(videoId: string, language: string): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/videos/{videoId}/captions/{language}", { videoId, language })
    );
  }

  /** GET /videos/{videoId}/captions/{language} */
  getCaption(videoId: string, language: string): Promise<Subtitle> {
    return this.request<Subtitle>(
      "GET",
      fillPath("/videos/{videoId}/captions/{language}", { videoId, language })
    );
  }

  /** PATCH /videos/{videoId}/captions/{language} */
  updateCaption(videoId: string, language: string, payload: { default?: boolean }): Promise<Subtitle> {
    return this.request<Subtitle>(
      "PATCH",
      fillPath("/videos/{videoId}/captions/{language}", { videoId, language }),
      { body: payload }
    );
  }

  /** POST /videos/{videoId}/captions/{language} */
  uploadCaption(videoId: string, language: string, form: FormData): Promise<Subtitle> {
    return this.request<Subtitle>(
      "POST",
      fillPath("/videos/{videoId}/captions/{language}", { videoId, language }),
      { body: form }
    );
  }

  /** GET /videos/{videoId}/chapters */
  listChapters(videoId: string, query: QueryParams = {}): Promise<Paginated<Chapter>> {
    return this.request<Paginated<Chapter>>(
      "GET",
      fillPath("/videos/{videoId}/chapters", { videoId }),
      { query }
    );
  }

  /** DELETE /videos/{videoId}/chapters/{language} */
  deleteChapter(videoId: string, language: string): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/videos/{videoId}/chapters/{language}", { videoId, language })
    );
  }

  /** GET /videos/{videoId}/chapters/{language} */
  getChapter(videoId: string, language: string): Promise<Chapter> {
    return this.request<Chapter>(
      "GET",
      fillPath("/videos/{videoId}/chapters/{language}", { videoId, language })
    );
  }

  /** POST /videos/{videoId}/chapters/{language} */
  uploadChapter(videoId: string, language: string, form: FormData): Promise<Chapter> {
    return this.request<Chapter>(
      "POST",
      fillPath("/videos/{videoId}/chapters/{language}", { videoId, language }),
      { body: form }
    );
  }

  /** POST /videos/{videoId}/source */
  uploadVideoSource(videoId: string, form: FormData): Promise<Video> {
    return this.request<Video>("POST", fillPath("/videos/{videoId}/source", { videoId }), { body: form });
  }

  /** GET /videos/{videoId}/status */
  getVideoStatus(videoId: string): Promise<VideoStatus> {
    return this.request<VideoStatus>("GET", fillPath("/videos/{videoId}/status", { videoId }));
  }

  /** PATCH /videos/{videoId}/thumbnail */
  pickThumbnail(videoId: string, payload: ThumbnailPickPayload): Promise<Video> {
    return this.request<Video>("PATCH", fillPath("/videos/{videoId}/thumbnail", { videoId }), {
      body: payload,
    });
  }

  /** POST /videos/{videoId}/thumbnail */
  uploadVideoThumbnail(videoId: string, form: FormData): Promise<Video> {
    return this.request<Video>("POST", fillPath("/videos/{videoId}/thumbnail", { videoId }), {
      body: form,
    });
  }

  /** GET /webhooks */
  listWebhooks(query: QueryParams = {}): Promise<Paginated<Webhook>> {
    return this.request<Paginated<Webhook>>("GET", "/webhooks", { query });
  }

  /** POST /webhooks */
  createWebhook(payload: WebhookCreatePayload): Promise<Webhook> {
    return this.request<Webhook>("POST", "/webhooks", { body: payload });
  }

  /** DELETE /webhooks/{webhookId} */
  deleteWebhook(webhookId: string): Promise<void> {
    return this.request<void>("DELETE", fillPath("/webhooks/{webhookId}", { webhookId }));
  }

  /** GET /webhooks/{webhookId} */
  getWebhook(webhookId: string): Promise<Webhook> {
    return this.request<Webhook>("GET", fillPath("/webhooks/{webhookId}", { webhookId }));
  }
}

export function createClient(options: ClientOptions = {}): ApiVideoClient {
  return new ApiVideoClient(options);
}
