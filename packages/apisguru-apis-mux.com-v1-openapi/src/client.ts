/**
 * Zero-dependency TypeScript SDK for the Mux API v1 (Mux Video + Mux Data).
 *
 * The entire endpoint surface lives in one compact route table ({@link ROUTES})
 * of `"METHOD /path"` rows. {@link SDK_ENDPOINTS} and every operation helper are
 * derived from that table, so the method/path pairs are written exactly once and
 * can never drift from the transport that serves them.
 *
 * Only Web Standards are used: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** The default API root for the Mux API. */
export const DEFAULT_BASE_URL = "https://api.mux.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A primitive query parameter value. */
export type QueryValue = string | number | boolean | undefined | null | ReadonlyArray<string | number>;

type Query = Record<string, QueryValue>;

/** Configuration for {@link MuxClient}. */
export interface MuxClientOptions {
  /** API root, defaults to `https://api.mux.com`. */
  baseUrl?: string;
  /** Access token ID (HTTP basic auth username). */
  tokenId?: string;
  /** Access token secret (HTTP basic auth password). */
  tokenSecret?: string;
  /** Async credentials supplier, invoked before every request. */
  getCredentials?: () =>
    | Promise<{ tokenId: string; tokenSecret: string } | undefined>
    | { tokenId: string; tokenSecret: string }
    | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Query;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class MuxApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MuxApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE: readonly number[] = [429, 502, 503, 504];

function guardHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || /[/\\]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: Query
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  return err instanceof MuxApiError ? RETRYABLE.includes(err.status) : err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toBase64(input: string): string {
  return btoa(String.fromCharCode(...new TextEncoder().encode(input)));
}

/** Typed client for the Mux API v1. */
export class MuxClient {
  readonly baseUrl: string;
  private readonly opts: MuxClientOptions;

  constructor(options: MuxClientOptions = {}) {
    this.opts = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= (this.opts.maxRetries ?? 2) || !isRetryable(err)) throw err;
        const delay =
          err instanceof MuxApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : (this.opts.baseDelayMs ?? 50) * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  private credentials():
    | { tokenId: string; tokenSecret: string }
    | undefined
    | Promise<{ tokenId: string; tokenSecret: string } | undefined> {
    const { tokenId, tokenSecret, getCredentials } = this.opts;
    if (tokenId !== undefined && tokenSecret !== undefined) return { tokenId, tokenSecret };
    return getCredentials?.();
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.opts.headers ?? {})) headers.set(key, guardHeader(value));
    for (const [key, value] of Object.entries(opts.headers ?? {})) headers.set(key, guardHeader(value));
    const creds = await this.credentials();
    if (creds) headers.set("Authorization", guardHeader(`Basic ${toBase64(`${creds.tokenId}:${creds.tokenSecret}`)}`));
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.opts.timeoutMs ?? 15_000);
    try {
      const response = await (this.opts.fetch ?? globalThis.fetch)(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text());
      if (response.ok) return parsed as T;
      const error = new MuxApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE.includes(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

// ---- the single route table ------------------------------------------------

/**
 * Every `(METHOD, path)` pair of the Mux OpenAPI document, one row per line.
 * This is the only place the endpoint surface is written down.
 */
const ROUTES = `
GET /data/v1/dimensions
GET /data/v1/dimensions/{DIMENSION_ID}
GET /data/v1/errors
GET /data/v1/exports
GET /data/v1/exports/views
GET /data/v1/filters
GET /data/v1/filters/{FILTER_ID}
GET /data/v1/incidents
GET /data/v1/incidents/{INCIDENT_ID}
GET /data/v1/incidents/{INCIDENT_ID}/related
GET /data/v1/metrics/comparison
GET /data/v1/metrics/{METRIC_ID}/breakdown
GET /data/v1/metrics/{METRIC_ID}/insights
GET /data/v1/metrics/{METRIC_ID}/overall
GET /data/v1/metrics/{METRIC_ID}/timeseries
GET /data/v1/monitoring/dimensions
GET /data/v1/monitoring/metrics
GET /data/v1/monitoring/metrics/{MONITORING_HISTOGRAM_METRIC_ID}/histogram-timeseries
GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown
GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown-timeseries
GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/timeseries
GET /data/v1/realtime/dimensions
GET /data/v1/realtime/metrics
GET /data/v1/realtime/metrics/{REALTIME_HISTOGRAM_METRIC_ID}/histogram-timeseries
GET /data/v1/realtime/metrics/{REALTIME_METRIC_ID}/breakdown
GET /data/v1/realtime/metrics/{REALTIME_METRIC_ID}/timeseries
GET /data/v1/video-views
GET /data/v1/video-views/{VIDEO_VIEW_ID}
GET /system/v1/signing-keys
POST /system/v1/signing-keys
GET /system/v1/signing-keys/{SIGNING_KEY_ID}
DELETE /system/v1/signing-keys/{SIGNING_KEY_ID}
GET /video/v1/assets
POST /video/v1/assets
GET /video/v1/assets/{ASSET_ID}
PATCH /video/v1/assets/{ASSET_ID}
DELETE /video/v1/assets/{ASSET_ID}
GET /video/v1/assets/{ASSET_ID}/input-info
PUT /video/v1/assets/{ASSET_ID}/master-access
PUT /video/v1/assets/{ASSET_ID}/mp4-support
POST /video/v1/assets/{ASSET_ID}/playback-ids
GET /video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}
DELETE /video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}
POST /video/v1/assets/{ASSET_ID}/tracks
DELETE /video/v1/assets/{ASSET_ID}/tracks/{TRACK_ID}
GET /video/v1/delivery-usage
GET /video/v1/live-streams
POST /video/v1/live-streams
GET /video/v1/live-streams/{LIVE_STREAM_ID}
PATCH /video/v1/live-streams/{LIVE_STREAM_ID}
DELETE /video/v1/live-streams/{LIVE_STREAM_ID}
PUT /video/v1/live-streams/{LIVE_STREAM_ID}/complete
PUT /video/v1/live-streams/{LIVE_STREAM_ID}/disable
PUT /video/v1/live-streams/{LIVE_STREAM_ID}/embedded-subtitles
PUT /video/v1/live-streams/{LIVE_STREAM_ID}/enable
PUT /video/v1/live-streams/{LIVE_STREAM_ID}/generated-subtitles
POST /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids
GET /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}
DELETE /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}
POST /video/v1/live-streams/{LIVE_STREAM_ID}/reset-stream-key
POST /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets
GET /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}
DELETE /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}
GET /video/v1/playback-ids/{PLAYBACK_ID}
GET /video/v1/playback-restrictions
POST /video/v1/playback-restrictions
GET /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}
DELETE /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}
PUT /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}/referrer
GET /video/v1/signing-keys
POST /video/v1/signing-keys
GET /video/v1/signing-keys/{SIGNING_KEY_ID}
DELETE /video/v1/signing-keys/{SIGNING_KEY_ID}
GET /video/v1/spaces
POST /video/v1/spaces
GET /video/v1/spaces/{SPACE_ID}
DELETE /video/v1/spaces/{SPACE_ID}
POST /video/v1/spaces/{SPACE_ID}/broadcasts
GET /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}
DELETE /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}
POST /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/start
POST /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/stop
GET /video/v1/transcription-vocabularies
POST /video/v1/transcription-vocabularies
GET /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}
PUT /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}
DELETE /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}
GET /video/v1/uploads
POST /video/v1/uploads
GET /video/v1/uploads/{UPLOAD_ID}
PUT /video/v1/uploads/{UPLOAD_ID}/cancel
`.trim().split("\n");

/** Deterministic snake_case operation id derived from method and path. */
const oid = (method: string, path: string): string =>
  (method + path).toLowerCase().replace(/[\W_]+/g, "_").replace(/_$/, "");

/**
 * Machine-readable manifest of every operation implemented by this SDK: one
 * entry per `(METHOD, path)` pair, produced from {@link ROUTES}.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map((row) => {
  const [method = "", path = ""] = row.split(" ");
  return { method, path, operationId: oid(method, path) };
});

/** Builds an operation helper bound to one route of {@link ROUTES}. */
export const operation =
  (method: string, path: string) =>
  (client: MuxClient, opts: RequestOptions = {}): Promise<unknown> =>
    client.request(method, path, opts);

/** `GET /video/v1/assets` - list every Mux asset. */
export const listAssets = operation("GET", "/video/v1/assets");

/** `GET /video/v1/assets/{ASSET_ID}` - retrieve one asset. */
export const getAsset = operation("GET", "/video/v1/assets/{ASSET_ID}");
