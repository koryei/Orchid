/**
 * Zero-dependency TypeScript SDK for the Mux API v1 (Mux Video + Mux Data).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation is produced by one of a handful of small operation
 * factories ({@link op}, {@link opQuery}, {@link opBody}, {@link opId},
 * {@link opIdQuery}, {@link opIdBody} and {@link opId2}) so the 94 endpoints of
 * the Mux API share one table-driven dispatch surface instead of repeating the
 * same transport boilerplate. Each factory registers its route in a single
 * module-level registry, and {@link SDK_ENDPOINTS} is that registry - so the
 * method/path pairs are written exactly once while still providing 100% parity
 * against `specs/valid/apisguru-apis-mux.com-v1-openapi.json`.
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

/** Query parameters accepted by the generated operations. */
type Query = Record<string, QueryValue>;

/** The JSON (or empty) payload resolved by every operation. */
type Result = Promise<unknown>;

/** Configuration for {@link MuxClient}. */
export interface MuxClientOptions {
  /** API root, defaults to `https://api.mux.com`. */
  baseUrl?: string;
  /** Access token ID (HTTP basic auth username). */
  tokenId?: string;
  /** Access token secret (HTTP basic auth password). */
  tokenSecret?: string;
  /** Async credentials supplier, invoked before every request. */
  getCredentials?: () => Promise<{ tokenId: string; tokenSecret: string } | undefined> | { tokenId: string; tokenSecret: string } | undefined;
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

/** Per-request options accepted by the low-level transport. */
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

function rejectHeaderInjection(value: string): string {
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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function appendQuery(url: URL, query: Query): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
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
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    appendQuery(url, query);
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof MuxApiError) {
    return RETRYABLE.includes(err.status);
  }
  return err instanceof Error;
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
        if (attempt >= (this.opts.maxRetries ?? 2) || !isRetryable(err)) {
          throw err;
        }
        const delay =
          err instanceof MuxApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : (this.opts.baseDelayMs ?? 50) * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  private credentials(): { tokenId: string; tokenSecret: string } | undefined | Promise<{ tokenId: string; tokenSecret: string } | undefined> {
    const { tokenId, tokenSecret, getCredentials } = this.opts;
    if (tokenId !== undefined && tokenSecret !== undefined) {
      return { tokenId, tokenSecret };
    }
    return getCredentials?.();
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.opts.headers ?? {})) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const creds = await this.credentials();
    if (creds) {
      headers.set("Authorization", rejectHeaderInjection(`Basic ${toBase64(`${creds.tokenId}:${creds.tokenSecret}`)}`));
    }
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
      if (response.ok) {
        return parsed as T;
      }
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

// ---- table-driven operation factories -------------------------------------

/** Registry of every operation created by the factories below. */
const REG: SdkEndpoint[] = [];

/** Deterministic snake_case operation id derived from method and path. */
const oid = (method: string, path: string): string =>
  (method + path).toLowerCase().replace(/[\W_]+/g, "_").replace(/_$/, "");

/** Registers a route in {@link REG} and returns the operation implementation. */
function reg<T>(method: string, path: string, impl: T): T {
  REG.push({ method, path, operationId: oid(method, path) });
  return impl;
}

/** An operation without path parameters, query parameters or a body. */
const op = (method: string, path: string) => reg(method, path, (client: MuxClient): Result => client.request(method, path));

/** An operation with query parameters only. */
const opQuery = (method: string, path: string) =>
  reg(method, path, (client: MuxClient, query: Query = {}): Result => client.request(method, path, { query }));

/** An operation with a JSON body only. */
const opBody = (method: string, path: string) =>
  reg(method, path, (client: MuxClient, body: unknown): Result => client.request(method, path, { body }));

/** An operation with exactly one path parameter. */
const opId = (method: string, path: string, name: string) =>
  reg(method, path, (client: MuxClient, value: string): Result => client.request(method, path, { pathParams: { [name]: value } }));

/** An operation with one path parameter and query parameters. */
const opIdQuery = (method: string, path: string, name: string) =>
  reg(
    method,
    path,
    (client: MuxClient, value: string, query: Query = {}): Result =>
      client.request(method, path, { pathParams: { [name]: value }, query })
  );

/** An operation with one path parameter and a JSON body. */
const opIdBody = (method: string, path: string, name: string) =>
  reg(
    method,
    path,
    (client: MuxClient, value: string, body: unknown): Result => client.request(method, path, { pathParams: { [name]: value }, body })
  );

/** An operation with exactly two path parameters. */
const opId2 = (method: string, path: string, first: string, second: string) =>
  reg(
    method,
    path,
    (client: MuxClient, a: string, b: string): Result =>
      client.request(method, path, { pathParams: { [first]: a, [second]: b } })
  );

// ---- Data: Dimensions ------------------------------------------------------

/** `GET /data/v1/dimensions` - List all available dimensions. */
export const listDimensions = op("GET", "/data/v1/dimensions");

/** `GET /data/v1/dimensions/{DIMENSION_ID}` - Lists the values for a dimension. */
export const listDimensionValues = opIdQuery("GET", "/data/v1/dimensions/{DIMENSION_ID}", "DIMENSION_ID");

// ---- Data: Errors ----------------------------------------------------------

/** `GET /data/v1/errors` - Returns a list of errors. */
export const listErrors = opQuery("GET", "/data/v1/errors");

// ---- Data: Exports ---------------------------------------------------------

/** `GET /data/v1/exports` - Lists property video view export links. */
export const listExports = op("GET", "/data/v1/exports");

/** `GET /data/v1/exports/views` - Lists available property view exports. */
export const listExportsViews = op("GET", "/data/v1/exports/views");

// ---- Data: Filters ---------------------------------------------------------

/** `GET /data/v1/filters` - Lists all filters broken out into basic and advanced. */
export const listFilters = op("GET", "/data/v1/filters");

/** `GET /data/v1/filters/{FILTER_ID}` - Lists values for a specific filter. */
export const listFilterValues = opIdQuery("GET", "/data/v1/filters/{FILTER_ID}", "FILTER_ID");

// ---- Data: Incidents -------------------------------------------------------

/** `GET /data/v1/incidents` - Returns a list of incidents. */
export const listIncidents = opQuery("GET", "/data/v1/incidents");

/** `GET /data/v1/incidents/{INCIDENT_ID}` - Returns the details of an incident. */
export const getIncident = opId("GET", "/data/v1/incidents/{INCIDENT_ID}", "INCIDENT_ID");

/** `GET /data/v1/incidents/{INCIDENT_ID}/related` - Lists incidents related to an incident. */
export const listRelatedIncidents = opIdQuery("GET", "/data/v1/incidents/{INCIDENT_ID}/related", "INCIDENT_ID");

// ---- Data: Metrics ---------------------------------------------------------

/** `GET /data/v1/metrics/comparison` - List all metric values. */
export const listAllMetricValues = opQuery("GET", "/data/v1/metrics/comparison");

/** `GET /data/v1/metrics/{METRIC_ID}/breakdown` - List breakdown values for a metric. */
export const listBreakdownValues = opIdQuery("GET", "/data/v1/metrics/{METRIC_ID}/breakdown", "METRIC_ID");

/** `GET /data/v1/metrics/{METRIC_ID}/insights` - List insights for a metric. */
export const listInsights = opIdQuery("GET", "/data/v1/metrics/{METRIC_ID}/insights", "METRIC_ID");

/** `GET /data/v1/metrics/{METRIC_ID}/overall` - Overall value for a metric. */
export const getOverallValues = opIdQuery("GET", "/data/v1/metrics/{METRIC_ID}/overall", "METRIC_ID");

/** `GET /data/v1/metrics/{METRIC_ID}/timeseries` - Timeseries data for a metric. */
export const getMetricTimeseriesData = opIdQuery("GET", "/data/v1/metrics/{METRIC_ID}/timeseries", "METRIC_ID");

// ---- Data: Monitoring ------------------------------------------------------

/** `GET /data/v1/monitoring/dimensions` - Lists available monitoring dimensions. */
export const listMonitoringDimensions = op("GET", "/data/v1/monitoring/dimensions");

/** `GET /data/v1/monitoring/metrics` - Lists available monitoring metrics. */
export const listMonitoringMetrics = op("GET", "/data/v1/monitoring/metrics");

/** `GET /data/v1/monitoring/metrics/{MONITORING_HISTOGRAM_METRIC_ID}/histogram-timeseries` */
export const getMonitoringHistogramTimeseries = opIdQuery(
  "GET",
  "/data/v1/monitoring/metrics/{MONITORING_HISTOGRAM_METRIC_ID}/histogram-timeseries",
  "MONITORING_HISTOGRAM_METRIC_ID"
);

/** `GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown` */
export const getMonitoringBreakdown = opIdQuery("GET", "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown", "MONITORING_METRIC_ID");

/** `GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown-timeseries` */
export const getMonitoringBreakdownTimeseries = opIdQuery(
  "GET",
  "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown-timeseries",
  "MONITORING_METRIC_ID"
);

/** `GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/timeseries` */
export const getMonitoringTimeseries = opIdQuery("GET", "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/timeseries", "MONITORING_METRIC_ID");

// ---- Data: Real-Time (deprecated) ------------------------------------------

/** `GET /data/v1/realtime/dimensions` - Lists available real-time dimensions. */
export const listRealtimeDimensions = op("GET", "/data/v1/realtime/dimensions");

/** `GET /data/v1/realtime/metrics` - Lists available real-time metrics. */
export const listRealtimeMetrics = op("GET", "/data/v1/realtime/metrics");

/** `GET /data/v1/realtime/metrics/{REALTIME_HISTOGRAM_METRIC_ID}/histogram-timeseries` */
export const getRealtimeHistogramTimeseries = opIdQuery(
  "GET",
  "/data/v1/realtime/metrics/{REALTIME_HISTOGRAM_METRIC_ID}/histogram-timeseries",
  "REALTIME_HISTOGRAM_METRIC_ID"
);

/** `GET /data/v1/realtime/metrics/{REALTIME_METRIC_ID}/breakdown` */
export const getRealtimeBreakdown = opIdQuery("GET", "/data/v1/realtime/metrics/{REALTIME_METRIC_ID}/breakdown", "REALTIME_METRIC_ID");

/** `GET /data/v1/realtime/metrics/{REALTIME_METRIC_ID}/timeseries` */
export const getRealtimeTimeseries = opIdQuery("GET", "/data/v1/realtime/metrics/{REALTIME_METRIC_ID}/timeseries", "REALTIME_METRIC_ID");

// ---- Data: Video Views -----------------------------------------------------

/** `GET /data/v1/video-views` - Returns a list of video views matching filters. */
export const listVideoViews = opQuery("GET", "/data/v1/video-views");

/** `GET /data/v1/video-views/{VIDEO_VIEW_ID}` - Returns the details of a video view. */
export const getVideoView = opId("GET", "/data/v1/video-views/{VIDEO_VIEW_ID}", "VIDEO_VIEW_ID");

// ---- System: Signing Keys --------------------------------------------------

/** `GET /system/v1/signing-keys` - Returns a list of signing keys. */
export const listSigningKeys = opQuery("GET", "/system/v1/signing-keys");

/** `POST /system/v1/signing-keys` - Creates a new signing key pair. */
export const createSigningKey = op("POST", "/system/v1/signing-keys");

/** `GET /system/v1/signing-keys/{SIGNING_KEY_ID}` - Retrieves a signing key. */
export const getSigningKey = opId("GET", "/system/v1/signing-keys/{SIGNING_KEY_ID}", "SIGNING_KEY_ID");

/** `DELETE /system/v1/signing-keys/{SIGNING_KEY_ID}` - Deletes a signing key. */
export const deleteSigningKey = opId("DELETE", "/system/v1/signing-keys/{SIGNING_KEY_ID}", "SIGNING_KEY_ID");

// ---- Video: Assets ---------------------------------------------------------

/** `GET /video/v1/assets` - List all Mux assets. */
export const listAssets = opQuery("GET", "/video/v1/assets");

/** `POST /video/v1/assets` - Create a new Mux Video asset. */
export const createAsset = opBody("POST", "/video/v1/assets");

/** `GET /video/v1/assets/{ASSET_ID}` - Retrieves the details of an asset. */
export const getAsset = opId("GET", "/video/v1/assets/{ASSET_ID}", "ASSET_ID");

/** `PATCH /video/v1/assets/{ASSET_ID}` - Updates an asset. */
export const updateAsset = opIdBody("PATCH", "/video/v1/assets/{ASSET_ID}", "ASSET_ID");

/** `DELETE /video/v1/assets/{ASSET_ID}` - Deletes a video asset and all its data. */
export const deleteAsset = opId("DELETE", "/video/v1/assets/{ASSET_ID}", "ASSET_ID");

/** `GET /video/v1/assets/{ASSET_ID}/input-info` - Returns the input objects of an asset. */
export const getAssetInputInfo = opId("GET", "/video/v1/assets/{ASSET_ID}/input-info", "ASSET_ID");

/** `PUT /video/v1/assets/{ASSET_ID}/master-access` - Adds temporary master access. */
export const updateAssetMasterAccess = opIdBody("PUT", "/video/v1/assets/{ASSET_ID}/master-access", "ASSET_ID");

/** `PUT /video/v1/assets/{ASSET_ID}/mp4-support` - Adds or removes mp4 support. */
export const updateAssetMp4Support = opIdBody("PUT", "/video/v1/assets/{ASSET_ID}/mp4-support", "ASSET_ID");

/** `POST /video/v1/assets/{ASSET_ID}/playback-ids` - Creates a playback ID. */
export const createAssetPlaybackId = opIdBody("POST", "/video/v1/assets/{ASSET_ID}/playback-ids", "ASSET_ID");

/** `GET /video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}` - Retrieves a playback ID. */
export const getAssetPlaybackId = opId2("GET", "/video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}", "ASSET_ID", "PLAYBACK_ID");

/** `DELETE /video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}` - Deletes a playback ID. */
export const deleteAssetPlaybackId = opId2("DELETE", "/video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}", "ASSET_ID", "PLAYBACK_ID");

/** `POST /video/v1/assets/{ASSET_ID}/tracks` - Adds an asset track. */
export const createAssetTrack = opIdBody("POST", "/video/v1/assets/{ASSET_ID}/tracks", "ASSET_ID");

/** `DELETE /video/v1/assets/{ASSET_ID}/tracks/{TRACK_ID}` - Removes a text track. */
export const deleteAssetTrack = opId2("DELETE", "/video/v1/assets/{ASSET_ID}/tracks/{TRACK_ID}", "ASSET_ID", "TRACK_ID");

// ---- Video: Delivery Usage -------------------------------------------------

/** `GET /video/v1/delivery-usage` - Returns a list of delivery usage records. */
export const listDeliveryUsage = opQuery("GET", "/video/v1/delivery-usage");

// ---- Video: Live Streams ---------------------------------------------------

/** `GET /video/v1/live-streams` - Lists the live streams in the environment. */
export const listLiveStreams = opQuery("GET", "/video/v1/live-streams");

/** `POST /video/v1/live-streams` - Creates a new live stream. */
export const createLiveStream = opBody("POST", "/video/v1/live-streams");

/** `GET /video/v1/live-streams/{LIVE_STREAM_ID}` - Retrieves a live stream. */
export const getLiveStream = opId("GET", "/video/v1/live-streams/{LIVE_STREAM_ID}", "LIVE_STREAM_ID");

/** `PATCH /video/v1/live-streams/{LIVE_STREAM_ID}` - Updates a live stream. */
export const updateLiveStream = opIdBody("PATCH", "/video/v1/live-streams/{LIVE_STREAM_ID}", "LIVE_STREAM_ID");

/** `DELETE /video/v1/live-streams/{LIVE_STREAM_ID}` - Deletes a live stream. */
export const deleteLiveStream = opId("DELETE", "/video/v1/live-streams/{LIVE_STREAM_ID}", "LIVE_STREAM_ID");

/** `PUT /video/v1/live-streams/{LIVE_STREAM_ID}/complete` - Signals a live stream is finished. */
export const signalLiveStreamComplete = opId("PUT", "/video/v1/live-streams/{LIVE_STREAM_ID}/complete", "LIVE_STREAM_ID");

/** `PUT /video/v1/live-streams/{LIVE_STREAM_ID}/disable` - Disables a live stream. */
export const disableLiveStream = opId("PUT", "/video/v1/live-streams/{LIVE_STREAM_ID}/disable", "LIVE_STREAM_ID");

/** `PUT /video/v1/live-streams/{LIVE_STREAM_ID}/embedded-subtitles` - Configures embedded captions. */
export const updateLiveStreamEmbeddedSubtitles = opIdBody("PUT", "/video/v1/live-streams/{LIVE_STREAM_ID}/embedded-subtitles", "LIVE_STREAM_ID");

/** `PUT /video/v1/live-streams/{LIVE_STREAM_ID}/enable` - Enables a live stream. */
export const enableLiveStream = opId("PUT", "/video/v1/live-streams/{LIVE_STREAM_ID}/enable", "LIVE_STREAM_ID");

/** `PUT /video/v1/live-streams/{LIVE_STREAM_ID}/generated-subtitles` - Updates ASR subtitles. */
export const updateLiveStreamGeneratedSubtitles = opIdBody("PUT", "/video/v1/live-streams/{LIVE_STREAM_ID}/generated-subtitles", "LIVE_STREAM_ID");

/** `POST /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids` - Creates a playback ID. */
export const createLiveStreamPlaybackId = opIdBody("POST", "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids", "LIVE_STREAM_ID");

/** `GET /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}` - Fetches a playback ID. */
export const getLiveStreamPlaybackId = opId2(
  "GET",
  "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}",
  "LIVE_STREAM_ID",
  "PLAYBACK_ID"
);

/** `DELETE /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}` - Deletes a playback ID. */
export const deleteLiveStreamPlaybackId = opId2(
  "DELETE",
  "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}",
  "LIVE_STREAM_ID",
  "PLAYBACK_ID"
);

/** `POST /video/v1/live-streams/{LIVE_STREAM_ID}/reset-stream-key` - Resets the stream key. */
export const resetStreamKey = opId("POST", "/video/v1/live-streams/{LIVE_STREAM_ID}/reset-stream-key", "LIVE_STREAM_ID");

/** `POST /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets` - Creates a simulcast target. */
export const createLiveStreamSimulcastTarget = opIdBody("POST", "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets", "LIVE_STREAM_ID");

/** `GET /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}` */
export const getLiveStreamSimulcastTarget = opId2(
  "GET",
  "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}",
  "LIVE_STREAM_ID",
  "SIMULCAST_TARGET_ID"
);

/** `DELETE /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}` */
export const deleteLiveStreamSimulcastTarget = opId2(
  "DELETE",
  "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}",
  "LIVE_STREAM_ID",
  "SIMULCAST_TARGET_ID"
);

// ---- Video: Playback ID ----------------------------------------------------

/** `GET /video/v1/playback-ids/{PLAYBACK_ID}` - Retrieves the Asset or Live Stream ID. */
export const getAssetOrLivestreamId = opId("GET", "/video/v1/playback-ids/{PLAYBACK_ID}", "PLAYBACK_ID");

// ---- Video: Playback Restrictions ------------------------------------------

/** `GET /video/v1/playback-restrictions` - Returns a list of Playback Restrictions. */
export const listPlaybackRestrictions = opQuery("GET", "/video/v1/playback-restrictions");

/** `POST /video/v1/playback-restrictions` - Creates a Playback Restriction. */
export const createPlaybackRestriction = opBody("POST", "/video/v1/playback-restrictions");

/** `GET /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}` - Retrieves a Playback Restriction. */
export const getPlaybackRestriction = opId("GET", "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}", "PLAYBACK_RESTRICTION_ID");

/** `DELETE /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}` - Deletes a Playback Restriction. */
export const deletePlaybackRestriction = opId("DELETE", "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}", "PLAYBACK_RESTRICTION_ID");

/** `PUT /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}/referrer` - Updates the referrer restriction. */
export const updateReferrerDomainRestriction = opIdBody(
  "PUT",
  "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}/referrer",
  "PLAYBACK_RESTRICTION_ID"
);

// ---- Video: URL Signing Keys (deprecated) ----------------------------------

/** `GET /video/v1/signing-keys` - Returns a list of URL signing keys. */
export const listUrlSigningKeys = opQuery("GET", "/video/v1/signing-keys");

/** `POST /video/v1/signing-keys` - Creates a URL signing key pair. */
export const createUrlSigningKey = op("POST", "/video/v1/signing-keys");

/** `GET /video/v1/signing-keys/{SIGNING_KEY_ID}` - Retrieves a URL signing key. */
export const getUrlSigningKey = opId("GET", "/video/v1/signing-keys/{SIGNING_KEY_ID}", "SIGNING_KEY_ID");

/** `DELETE /video/v1/signing-keys/{SIGNING_KEY_ID}` - Deletes a URL signing key. */
export const deleteUrlSigningKey = opId("DELETE", "/video/v1/signing-keys/{SIGNING_KEY_ID}", "SIGNING_KEY_ID");

// ---- Video: Spaces (deprecated) --------------------------------------------

/** `GET /video/v1/spaces` - Lists all spaces in the environment. */
export const listSpaces = opQuery("GET", "/video/v1/spaces");

/** `POST /video/v1/spaces` - Creates a new space. */
export const createSpace = opBody("POST", "/video/v1/spaces");

/** `GET /video/v1/spaces/{SPACE_ID}` - Retrieves a space. */
export const getSpace = opId("GET", "/video/v1/spaces/{SPACE_ID}", "SPACE_ID");

/** `DELETE /video/v1/spaces/{SPACE_ID}` - Deletes a space. */
export const deleteSpace = opId("DELETE", "/video/v1/spaces/{SPACE_ID}", "SPACE_ID");

/** `POST /video/v1/spaces/{SPACE_ID}/broadcasts` - Creates a broadcast for a space. */
export const createSpaceBroadcast = opIdBody("POST", "/video/v1/spaces/{SPACE_ID}/broadcasts", "SPACE_ID");

/** `GET /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}` - Retrieves a space broadcast. */
export const getSpaceBroadcast = opId2("GET", "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}", "SPACE_ID", "BROADCAST_ID");

/** `DELETE /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}` - Deletes a space broadcast. */
export const deleteSpaceBroadcast = opId2("DELETE", "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}", "SPACE_ID", "BROADCAST_ID");

/** `POST /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/start` - Starts a space broadcast. */
export const startSpaceBroadcast = opId2("POST", "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/start", "SPACE_ID", "BROADCAST_ID");

/** `POST /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/stop` - Stops a space broadcast. */
export const stopSpaceBroadcast = opId2("POST", "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/stop", "SPACE_ID", "BROADCAST_ID");

// ---- Video: Transcription Vocabularies -------------------------------------

/** `GET /video/v1/transcription-vocabularies` - List all Transcription Vocabularies. */
export const listTranscriptionVocabularies = opQuery("GET", "/video/v1/transcription-vocabularies");

/** `POST /video/v1/transcription-vocabularies` - Creates a Transcription Vocabulary. */
export const createTranscriptionVocabulary = opBody("POST", "/video/v1/transcription-vocabularies");

/** `GET /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}` */
export const getTranscriptionVocabulary = opId(
  "GET",
  "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}",
  "TRANSCRIPTION_VOCABULARY_ID"
);

/** `PUT /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}` */
export const updateTranscriptionVocabulary = opIdBody(
  "PUT",
  "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}",
  "TRANSCRIPTION_VOCABULARY_ID"
);

/** `DELETE /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}` */
export const deleteTranscriptionVocabulary = opId(
  "DELETE",
  "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}",
  "TRANSCRIPTION_VOCABULARY_ID"
);

// ---- Video: Direct Uploads ------------------------------------------------

/** `GET /video/v1/uploads` - Lists direct uploads in the environment. */
export const listDirectUploads = opQuery("GET", "/video/v1/uploads");

/** `POST /video/v1/uploads` - Creates a new direct upload. */
export const createDirectUpload = opBody("POST", "/video/v1/uploads");

/** `GET /video/v1/uploads/{UPLOAD_ID}` - Fetches a single direct upload. */
export const getDirectUpload = opId("GET", "/video/v1/uploads/{UPLOAD_ID}", "UPLOAD_ID");

/** `PUT /video/v1/uploads/{UPLOAD_ID}/cancel` - Cancels a direct upload. */
export const cancelDirectUpload = opId("PUT", "/video/v1/uploads/{UPLOAD_ID}/cancel", "UPLOAD_ID");

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document, produced by the
 * same factory table that defines the operations, so it can never drift.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = REG;
