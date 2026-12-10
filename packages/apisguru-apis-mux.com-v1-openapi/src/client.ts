/**
 * Zero-dependency TypeScript SDK for the Mux API v1 (Mux Video + Mux Data).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-mux.com-v1-openapi.json`.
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
  query?: Record<string, QueryValue>;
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

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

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

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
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
  query?: Record<string, QueryValue>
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
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Typed client for the Mux API v1. */
export class MuxClient {
  readonly baseUrl: string;
  private readonly tokenId?: string;
  private readonly tokenSecret?: string;
  private readonly getCredentials?: MuxClientOptions["getCredentials"];
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: MuxClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.tokenId = options.tokenId;
    this.tokenSecret = options.tokenSecret;
    this.getCredentials = options.getCredentials;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof MuxApiError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async credentials(): Promise<{ tokenId: string; tokenSecret: string } | undefined> {
    if (this.tokenId !== undefined && this.tokenSecret !== undefined) {
      return { tokenId: this.tokenId, tokenSecret: this.tokenSecret };
    }
    if (this.getCredentials) {
      return await this.getCredentials();
    }
    return undefined;
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const creds = await this.credentials();
    if (creds) {
      const encoded = toBase64(`${creds.tokenId}:${creds.tokenSecret}`);
      headers.set("Authorization", rejectHeaderInjection(`Basic ${encoded}`));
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
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new MuxApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

// ---- Data: Dimensions ------------------------------------------------------

/** `GET /data/v1/dimensions` - List all available dimensions. */
export function listDimensions(client: MuxClient): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/dimensions");
}

/** `GET /data/v1/dimensions/{DIMENSION_ID}` - Lists the values for a dimension. */
export function listDimensionValues(client: MuxClient, dimensionId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/dimensions/{DIMENSION_ID}", { pathParams: { DIMENSION_ID: dimensionId }, query });
}

// ---- Data: Errors ----------------------------------------------------------

/** `GET /data/v1/errors` - Returns a list of errors. */
export function listErrors(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/errors", { query });
}

// ---- Data: Exports ---------------------------------------------------------

/** `GET /data/v1/exports` - Lists property video view export links. */
export function listExports(client: MuxClient): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/exports");
}

/** `GET /data/v1/exports/views` - Lists available property view exports. */
export function listExportsViews(client: MuxClient): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/exports/views");
}

// ---- Data: Filters ---------------------------------------------------------

/** `GET /data/v1/filters` - Lists all filters broken out into basic and advanced. */
export function listFilters(client: MuxClient): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/filters");
}

/** `GET /data/v1/filters/{FILTER_ID}` - Lists values for a specific filter. */
export function listFilterValues(client: MuxClient, filterId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/filters/{FILTER_ID}", { pathParams: { FILTER_ID: filterId }, query });
}

// ---- Data: Incidents -------------------------------------------------------

/** `GET /data/v1/incidents` - Returns a list of incidents. */
export function listIncidents(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/incidents", { query });
}

/** `GET /data/v1/incidents/{INCIDENT_ID}` - Returns the details of an incident. */
export function getIncident(client: MuxClient, incidentId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/incidents/{INCIDENT_ID}", { pathParams: { INCIDENT_ID: incidentId } });
}

/** `GET /data/v1/incidents/{INCIDENT_ID}/related` - Lists incidents related to an incident. */
export function listRelatedIncidents(client: MuxClient, incidentId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/incidents/{INCIDENT_ID}/related", {
    pathParams: { INCIDENT_ID: incidentId },
    query,
  });
}

// ---- Data: Metrics ---------------------------------------------------------

/** `GET /data/v1/metrics/comparison` - List all metric values. */
export function listAllMetricValues(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/metrics/comparison", { query });
}

/** `GET /data/v1/metrics/{METRIC_ID}/breakdown` - List breakdown values for a metric. */
export function listBreakdownValues(client: MuxClient, metricId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/metrics/{METRIC_ID}/breakdown", {
    pathParams: { METRIC_ID: metricId },
    query,
  });
}

/** `GET /data/v1/metrics/{METRIC_ID}/insights` - List insights for a metric. */
export function listInsights(client: MuxClient, metricId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/metrics/{METRIC_ID}/insights", { pathParams: { METRIC_ID: metricId }, query });
}

/** `GET /data/v1/metrics/{METRIC_ID}/overall` - Overall value for a metric. */
export function getOverallValues(client: MuxClient, metricId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/metrics/{METRIC_ID}/overall", { pathParams: { METRIC_ID: metricId }, query });
}

/** `GET /data/v1/metrics/{METRIC_ID}/timeseries` - Timeseries data for a metric. */
export function getMetricTimeseriesData(client: MuxClient, metricId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/metrics/{METRIC_ID}/timeseries", {
    pathParams: { METRIC_ID: metricId },
    query,
  });
}

// ---- Data: Monitoring ------------------------------------------------------

/** `GET /data/v1/monitoring/dimensions` - Lists available monitoring dimensions. */
export function listMonitoringDimensions(client: MuxClient): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/monitoring/dimensions");
}

/** `GET /data/v1/monitoring/metrics` - Lists available monitoring metrics. */
export function listMonitoringMetrics(client: MuxClient): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/monitoring/metrics");
}

/** `GET /data/v1/monitoring/metrics/{MONITORING_HISTOGRAM_METRIC_ID}/histogram-timeseries` */
export function getMonitoringHistogramTimeseries(
  client: MuxClient,
  monitoringHistogramMetricId: string,
  query: Record<string, QueryValue> = {}
): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/monitoring/metrics/{MONITORING_HISTOGRAM_METRIC_ID}/histogram-timeseries", {
    pathParams: { MONITORING_HISTOGRAM_METRIC_ID: monitoringHistogramMetricId },
    query,
  });
}

/** `GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown` */
export function getMonitoringBreakdown(client: MuxClient, monitoringMetricId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown", {
    pathParams: { MONITORING_METRIC_ID: monitoringMetricId },
    query,
  });
}

/** `GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown-timeseries` */
export function getMonitoringBreakdownTimeseries(
  client: MuxClient,
  monitoringMetricId: string,
  query: Record<string, QueryValue> = {}
): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown-timeseries", {
    pathParams: { MONITORING_METRIC_ID: monitoringMetricId },
    query,
  });
}

/** `GET /data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/timeseries` */
export function getMonitoringTimeseries(client: MuxClient, monitoringMetricId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/timeseries", {
    pathParams: { MONITORING_METRIC_ID: monitoringMetricId },
    query,
  });
}

// ---- Data: Real-Time (deprecated) ------------------------------------------

/** `GET /data/v1/realtime/dimensions` - Lists available real-time dimensions. */
export function listRealtimeDimensions(client: MuxClient): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/realtime/dimensions");
}

/** `GET /data/v1/realtime/metrics` - Lists available real-time metrics. */
export function listRealtimeMetrics(client: MuxClient): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/realtime/metrics");
}

/** `GET /data/v1/realtime/metrics/{REALTIME_HISTOGRAM_METRIC_ID}/histogram-timeseries` */
export function getRealtimeHistogramTimeseries(
  client: MuxClient,
  realtimeHistogramMetricId: string,
  query: Record<string, QueryValue> = {}
): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/realtime/metrics/{REALTIME_HISTOGRAM_METRIC_ID}/histogram-timeseries", {
    pathParams: { REALTIME_HISTOGRAM_METRIC_ID: realtimeHistogramMetricId },
    query,
  });
}

/** `GET /data/v1/realtime/metrics/{REALTIME_METRIC_ID}/breakdown` */
export function getRealtimeBreakdown(client: MuxClient, realtimeMetricId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/realtime/metrics/{REALTIME_METRIC_ID}/breakdown", {
    pathParams: { REALTIME_METRIC_ID: realtimeMetricId },
    query,
  });
}

/** `GET /data/v1/realtime/metrics/{REALTIME_METRIC_ID}/timeseries` */
export function getRealtimeTimeseries(client: MuxClient, realtimeMetricId: string, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/realtime/metrics/{REALTIME_METRIC_ID}/timeseries", {
    pathParams: { REALTIME_METRIC_ID: realtimeMetricId },
    query,
  });
}

// ---- Data: Video Views -----------------------------------------------------

/** `GET /data/v1/video-views` - Returns a list of video views matching filters. */
export function listVideoViews(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/video-views", { query });
}

/** `GET /data/v1/video-views/{VIDEO_VIEW_ID}` - Returns the details of a video view. */
export function getVideoView(client: MuxClient, videoViewId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/data/v1/video-views/{VIDEO_VIEW_ID}", { pathParams: { VIDEO_VIEW_ID: videoViewId } });
}

// ---- System: Signing Keys --------------------------------------------------

/** `GET /system/v1/signing-keys` - Returns a list of signing keys. */
export function listSigningKeys(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/system/v1/signing-keys", { query });
}

/** `POST /system/v1/signing-keys` - Creates a new signing key pair. */
export function createSigningKey(client: MuxClient): Promise<unknown> {
  return client.request<unknown>("POST", "/system/v1/signing-keys");
}

/** `GET /system/v1/signing-keys/{SIGNING_KEY_ID}` - Retrieves a signing key. */
export function getSigningKey(client: MuxClient, signingKeyId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/system/v1/signing-keys/{SIGNING_KEY_ID}", { pathParams: { SIGNING_KEY_ID: signingKeyId } });
}

/** `DELETE /system/v1/signing-keys/{SIGNING_KEY_ID}` - Deletes a signing key. */
export function deleteSigningKey(client: MuxClient, signingKeyId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/system/v1/signing-keys/{SIGNING_KEY_ID}", { pathParams: { SIGNING_KEY_ID: signingKeyId } });
}

// ---- Video: Assets ---------------------------------------------------------

/** `GET /video/v1/assets` - List all Mux assets. */
export function listAssets(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/assets", { query });
}

/** `POST /video/v1/assets` - Create a new Mux Video asset. */
export function createAsset(client: MuxClient, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/assets", { body });
}

/** `GET /video/v1/assets/{ASSET_ID}` - Retrieves the details of an asset. */
export function getAsset(client: MuxClient, assetId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/assets/{ASSET_ID}", { pathParams: { ASSET_ID: assetId } });
}

/** `PATCH /video/v1/assets/{ASSET_ID}` - Updates an asset. */
export function updateAsset(client: MuxClient, assetId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("PATCH", "/video/v1/assets/{ASSET_ID}", { pathParams: { ASSET_ID: assetId }, body });
}

/** `DELETE /video/v1/assets/{ASSET_ID}` - Deletes a video asset and all its data. */
export function deleteAsset(client: MuxClient, assetId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/assets/{ASSET_ID}", { pathParams: { ASSET_ID: assetId } });
}

/** `GET /video/v1/assets/{ASSET_ID}/input-info` - Returns the input objects of an asset. */
export function getAssetInputInfo(client: MuxClient, assetId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/assets/{ASSET_ID}/input-info", { pathParams: { ASSET_ID: assetId } });
}

/** `PUT /video/v1/assets/{ASSET_ID}/master-access` - Adds temporary master access. */
export function updateAssetMasterAccess(client: MuxClient, assetId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("PUT", "/video/v1/assets/{ASSET_ID}/master-access", { pathParams: { ASSET_ID: assetId }, body });
}

/** `PUT /video/v1/assets/{ASSET_ID}/mp4-support` - Adds or removes mp4 support. */
export function updateAssetMp4Support(client: MuxClient, assetId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("PUT", "/video/v1/assets/{ASSET_ID}/mp4-support", { pathParams: { ASSET_ID: assetId }, body });
}

/** `POST /video/v1/assets/{ASSET_ID}/playback-ids` - Creates a playback ID. */
export function createAssetPlaybackId(client: MuxClient, assetId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/assets/{ASSET_ID}/playback-ids", { pathParams: { ASSET_ID: assetId }, body });
}

/** `GET /video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}` - Retrieves a playback ID. */
export function getAssetPlaybackId(client: MuxClient, assetId: string, playbackId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}", {
    pathParams: { ASSET_ID: assetId, PLAYBACK_ID: playbackId },
  });
}

/** `DELETE /video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}` - Deletes a playback ID. */
export function deleteAssetPlaybackId(client: MuxClient, assetId: string, playbackId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}", {
    pathParams: { ASSET_ID: assetId, PLAYBACK_ID: playbackId },
  });
}

/** `POST /video/v1/assets/{ASSET_ID}/tracks` - Adds an asset track. */
export function createAssetTrack(client: MuxClient, assetId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/assets/{ASSET_ID}/tracks", { pathParams: { ASSET_ID: assetId }, body });
}

/** `DELETE /video/v1/assets/{ASSET_ID}/tracks/{TRACK_ID}` - Removes a text track. */
export function deleteAssetTrack(client: MuxClient, assetId: string, trackId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/assets/{ASSET_ID}/tracks/{TRACK_ID}", {
    pathParams: { ASSET_ID: assetId, TRACK_ID: trackId },
  });
}

// ---- Video: Delivery Usage -------------------------------------------------

/** `GET /video/v1/delivery-usage` - Returns a list of delivery usage records. */
export function listDeliveryUsage(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/delivery-usage", { query });
}

// ---- Video: Live Streams ---------------------------------------------------

/** `GET /video/v1/live-streams` - Lists the live streams in the environment. */
export function listLiveStreams(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/live-streams", { query });
}

/** `POST /video/v1/live-streams` - Creates a new live stream. */
export function createLiveStream(client: MuxClient, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/live-streams", { body });
}

/** `GET /video/v1/live-streams/{LIVE_STREAM_ID}` - Retrieves a live stream. */
export function getLiveStream(client: MuxClient, liveStreamId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/live-streams/{LIVE_STREAM_ID}", { pathParams: { LIVE_STREAM_ID: liveStreamId } });
}

/** `PATCH /video/v1/live-streams/{LIVE_STREAM_ID}` - Updates a live stream. */
export function updateLiveStream(client: MuxClient, liveStreamId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("PATCH", "/video/v1/live-streams/{LIVE_STREAM_ID}", {
    pathParams: { LIVE_STREAM_ID: liveStreamId },
    body,
  });
}

/** `DELETE /video/v1/live-streams/{LIVE_STREAM_ID}` - Deletes a live stream. */
export function deleteLiveStream(client: MuxClient, liveStreamId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/live-streams/{LIVE_STREAM_ID}", {
    pathParams: { LIVE_STREAM_ID: liveStreamId },
  });
}

/** `PUT /video/v1/live-streams/{LIVE_STREAM_ID}/complete` - Signals a live stream is finished. */
export function signalLiveStreamComplete(client: MuxClient, liveStreamId: string): Promise<unknown> {
  return client.request<unknown>("PUT", "/video/v1/live-streams/{LIVE_STREAM_ID}/complete", {
    pathParams: { LIVE_STREAM_ID: liveStreamId },
  });
}

/** `PUT /video/v1/live-streams/{LIVE_STREAM_ID}/disable` - Disables a live stream. */
export function disableLiveStream(client: MuxClient, liveStreamId: string): Promise<unknown> {
  return client.request<unknown>("PUT", "/video/v1/live-streams/{LIVE_STREAM_ID}/disable", {
    pathParams: { LIVE_STREAM_ID: liveStreamId },
  });
}

/** `PUT /video/v1/live-streams/{LIVE_STREAM_ID}/embedded-subtitles` - Configures embedded captions. */
export function updateLiveStreamEmbeddedSubtitles(client: MuxClient, liveStreamId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("PUT", "/video/v1/live-streams/{LIVE_STREAM_ID}/embedded-subtitles", {
    pathParams: { LIVE_STREAM_ID: liveStreamId },
    body,
  });
}

/** `PUT /video/v1/live-streams/{LIVE_STREAM_ID}/enable` - Enables a live stream. */
export function enableLiveStream(client: MuxClient, liveStreamId: string): Promise<unknown> {
  return client.request<unknown>("PUT", "/video/v1/live-streams/{LIVE_STREAM_ID}/enable", {
    pathParams: { LIVE_STREAM_ID: liveStreamId },
  });
}

/** `PUT /video/v1/live-streams/{LIVE_STREAM_ID}/generated-subtitles` - Updates ASR subtitles. */
export function updateLiveStreamGeneratedSubtitles(client: MuxClient, liveStreamId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("PUT", "/video/v1/live-streams/{LIVE_STREAM_ID}/generated-subtitles", {
    pathParams: { LIVE_STREAM_ID: liveStreamId },
    body,
  });
}

/** `POST /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids` - Creates a playback ID. */
export function createLiveStreamPlaybackId(client: MuxClient, liveStreamId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids", {
    pathParams: { LIVE_STREAM_ID: liveStreamId },
    body,
  });
}

/** `GET /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}` - Fetches a playback ID. */
export function getLiveStreamPlaybackId(client: MuxClient, liveStreamId: string, playbackId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}", {
    pathParams: { LIVE_STREAM_ID: liveStreamId, PLAYBACK_ID: playbackId },
  });
}

/** `DELETE /video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}` - Deletes a playback ID. */
export function deleteLiveStreamPlaybackId(client: MuxClient, liveStreamId: string, playbackId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}", {
    pathParams: { LIVE_STREAM_ID: liveStreamId, PLAYBACK_ID: playbackId },
  });
}

/** `POST /video/v1/live-streams/{LIVE_STREAM_ID}/reset-stream-key` - Resets the stream key. */
export function resetStreamKey(client: MuxClient, liveStreamId: string): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/live-streams/{LIVE_STREAM_ID}/reset-stream-key", {
    pathParams: { LIVE_STREAM_ID: liveStreamId },
  });
}

/** `POST /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets` - Creates a simulcast target. */
export function createLiveStreamSimulcastTarget(client: MuxClient, liveStreamId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets", {
    pathParams: { LIVE_STREAM_ID: liveStreamId },
    body,
  });
}

/** `GET /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}` */
export function getLiveStreamSimulcastTarget(client: MuxClient, liveStreamId: string, simulcastTargetId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}", {
    pathParams: { LIVE_STREAM_ID: liveStreamId, SIMULCAST_TARGET_ID: simulcastTargetId },
  });
}

/** `DELETE /video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}` */
export function deleteLiveStreamSimulcastTarget(client: MuxClient, liveStreamId: string, simulcastTargetId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}", {
    pathParams: { LIVE_STREAM_ID: liveStreamId, SIMULCAST_TARGET_ID: simulcastTargetId },
  });
}

// ---- Video: Playback ID ----------------------------------------------------

/** `GET /video/v1/playback-ids/{PLAYBACK_ID}` - Retrieves the Asset or Live Stream ID. */
export function getAssetOrLivestreamId(client: MuxClient, playbackId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/playback-ids/{PLAYBACK_ID}", { pathParams: { PLAYBACK_ID: playbackId } });
}

// ---- Video: Playback Restrictions ------------------------------------------

/** `GET /video/v1/playback-restrictions` - Returns a list of Playback Restrictions. */
export function listPlaybackRestrictions(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/playback-restrictions", { query });
}

/** `POST /video/v1/playback-restrictions` - Creates a Playback Restriction. */
export function createPlaybackRestriction(client: MuxClient, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/playback-restrictions", { body });
}

/** `GET /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}` - Retrieves a Playback Restriction. */
export function getPlaybackRestriction(client: MuxClient, playbackRestrictionId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}", {
    pathParams: { PLAYBACK_RESTRICTION_ID: playbackRestrictionId },
  });
}

/** `DELETE /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}` - Deletes a Playback Restriction. */
export function deletePlaybackRestriction(client: MuxClient, playbackRestrictionId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}", {
    pathParams: { PLAYBACK_RESTRICTION_ID: playbackRestrictionId },
  });
}

/** `PUT /video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}/referrer` - Updates the referrer restriction. */
export function updateReferrerDomainRestriction(client: MuxClient, playbackRestrictionId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("PUT", "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}/referrer", {
    pathParams: { PLAYBACK_RESTRICTION_ID: playbackRestrictionId },
    body,
  });
}

// ---- Video: URL Signing Keys (deprecated) ----------------------------------

/** `GET /video/v1/signing-keys` - Returns a list of URL signing keys. */
export function listUrlSigningKeys(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/signing-keys", { query });
}

/** `POST /video/v1/signing-keys` - Creates a URL signing key pair. */
export function createUrlSigningKey(client: MuxClient): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/signing-keys");
}

/** `GET /video/v1/signing-keys/{SIGNING_KEY_ID}` - Retrieves a URL signing key. */
export function getUrlSigningKey(client: MuxClient, signingKeyId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/signing-keys/{SIGNING_KEY_ID}", { pathParams: { SIGNING_KEY_ID: signingKeyId } });
}

/** `DELETE /video/v1/signing-keys/{SIGNING_KEY_ID}` - Deletes a URL signing key. */
export function deleteUrlSigningKey(client: MuxClient, signingKeyId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/signing-keys/{SIGNING_KEY_ID}", {
    pathParams: { SIGNING_KEY_ID: signingKeyId },
  });
}

// ---- Video: Spaces (deprecated) --------------------------------------------

/** `GET /video/v1/spaces` - Lists all spaces in the environment. */
export function listSpaces(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/spaces", { query });
}

/** `POST /video/v1/spaces` - Creates a new space. */
export function createSpace(client: MuxClient, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/spaces", { body });
}

/** `GET /video/v1/spaces/{SPACE_ID}` - Retrieves a space. */
export function getSpace(client: MuxClient, spaceId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/spaces/{SPACE_ID}", { pathParams: { SPACE_ID: spaceId } });
}

/** `DELETE /video/v1/spaces/{SPACE_ID}` - Deletes a space. */
export function deleteSpace(client: MuxClient, spaceId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/spaces/{SPACE_ID}", { pathParams: { SPACE_ID: spaceId } });
}

/** `POST /video/v1/spaces/{SPACE_ID}/broadcasts` - Creates a broadcast for a space. */
export function createSpaceBroadcast(client: MuxClient, spaceId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/spaces/{SPACE_ID}/broadcasts", { pathParams: { SPACE_ID: spaceId }, body });
}

/** `GET /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}` - Retrieves a space broadcast. */
export function getSpaceBroadcast(client: MuxClient, spaceId: string, broadcastId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}", {
    pathParams: { SPACE_ID: spaceId, BROADCAST_ID: broadcastId },
  });
}

/** `DELETE /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}` - Deletes a space broadcast. */
export function deleteSpaceBroadcast(client: MuxClient, spaceId: string, broadcastId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}", {
    pathParams: { SPACE_ID: spaceId, BROADCAST_ID: broadcastId },
  });
}

/** `POST /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/start` - Starts a space broadcast. */
export function startSpaceBroadcast(client: MuxClient, spaceId: string, broadcastId: string): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/start", {
    pathParams: { SPACE_ID: spaceId, BROADCAST_ID: broadcastId },
  });
}

/** `POST /video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/stop` - Stops a space broadcast. */
export function stopSpaceBroadcast(client: MuxClient, spaceId: string, broadcastId: string): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/stop", {
    pathParams: { SPACE_ID: spaceId, BROADCAST_ID: broadcastId },
  });
}

// ---- Video: Transcription Vocabularies -------------------------------------

/** `GET /video/v1/transcription-vocabularies` - List all Transcription Vocabularies. */
export function listTranscriptionVocabularies(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/transcription-vocabularies", { query });
}

/** `POST /video/v1/transcription-vocabularies` - Creates a Transcription Vocabulary. */
export function createTranscriptionVocabulary(client: MuxClient, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/transcription-vocabularies", { body });
}

/** `GET /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}` */
export function getTranscriptionVocabulary(client: MuxClient, transcriptionVocabularyId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}", {
    pathParams: { TRANSCRIPTION_VOCABULARY_ID: transcriptionVocabularyId },
  });
}

/** `PUT /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}` */
export function updateTranscriptionVocabulary(client: MuxClient, transcriptionVocabularyId: string, body: unknown): Promise<unknown> {
  return client.request<unknown>("PUT", "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}", {
    pathParams: { TRANSCRIPTION_VOCABULARY_ID: transcriptionVocabularyId },
    body,
  });
}

/** `DELETE /video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}` */
export function deleteTranscriptionVocabulary(client: MuxClient, transcriptionVocabularyId: string): Promise<unknown> {
  return client.request<unknown>("DELETE", "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}", {
    pathParams: { TRANSCRIPTION_VOCABULARY_ID: transcriptionVocabularyId },
  });
}

// ---- Video: Direct Uploads ------------------------------------------------

/** `GET /video/v1/uploads` - Lists direct uploads in the environment. */
export function listDirectUploads(client: MuxClient, query: Record<string, QueryValue> = {}): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/uploads", { query });
}

/** `POST /video/v1/uploads` - Creates a new direct upload. */
export function createDirectUpload(client: MuxClient, body: unknown): Promise<unknown> {
  return client.request<unknown>("POST", "/video/v1/uploads", { body });
}

/** `GET /video/v1/uploads/{UPLOAD_ID}` - Fetches a single direct upload. */
export function getDirectUpload(client: MuxClient, uploadId: string): Promise<unknown> {
  return client.request<unknown>("GET", "/video/v1/uploads/{UPLOAD_ID}", { pathParams: { UPLOAD_ID: uploadId } });
}

/** `PUT /video/v1/uploads/{UPLOAD_ID}/cancel` - Cancels a direct upload. */
export function cancelDirectUpload(client: MuxClient, uploadId: string): Promise<unknown> {
  return client.request<unknown>("PUT", "/video/v1/uploads/{UPLOAD_ID}/cancel", { pathParams: { UPLOAD_ID: uploadId } });
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/data/v1/dimensions", operationId: "listDimensions" },
  { method: "GET", path: "/data/v1/dimensions/{DIMENSION_ID}", operationId: "listDimensionValues" },
  { method: "GET", path: "/data/v1/errors", operationId: "listErrors" },
  { method: "GET", path: "/data/v1/exports", operationId: "listExports" },
  { method: "GET", path: "/data/v1/exports/views", operationId: "listExportsViews" },
  { method: "GET", path: "/data/v1/filters", operationId: "listFilters" },
  { method: "GET", path: "/data/v1/filters/{FILTER_ID}", operationId: "listFilterValues" },
  { method: "GET", path: "/data/v1/incidents", operationId: "listIncidents" },
  { method: "GET", path: "/data/v1/incidents/{INCIDENT_ID}", operationId: "getIncident" },
  { method: "GET", path: "/data/v1/incidents/{INCIDENT_ID}/related", operationId: "listRelatedIncidents" },
  { method: "GET", path: "/data/v1/metrics/comparison", operationId: "listAllMetricValues" },
  { method: "GET", path: "/data/v1/metrics/{METRIC_ID}/breakdown", operationId: "listBreakdownValues" },
  { method: "GET", path: "/data/v1/metrics/{METRIC_ID}/insights", operationId: "listInsights" },
  { method: "GET", path: "/data/v1/metrics/{METRIC_ID}/overall", operationId: "getOverallValues" },
  { method: "GET", path: "/data/v1/metrics/{METRIC_ID}/timeseries", operationId: "getMetricTimeseriesData" },
  { method: "GET", path: "/data/v1/monitoring/dimensions", operationId: "listMonitoringDimensions" },
  { method: "GET", path: "/data/v1/monitoring/metrics", operationId: "listMonitoringMetrics" },
  { method: "GET", path: "/data/v1/monitoring/metrics/{MONITORING_HISTOGRAM_METRIC_ID}/histogram-timeseries", operationId: "getMonitoringHistogramTimeseries" },
  { method: "GET", path: "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown", operationId: "getMonitoringBreakdown" },
  { method: "GET", path: "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/breakdown-timeseries", operationId: "getMonitoringBreakdownTimeseries" },
  { method: "GET", path: "/data/v1/monitoring/metrics/{MONITORING_METRIC_ID}/timeseries", operationId: "getMonitoringTimeseries" },
  { method: "GET", path: "/data/v1/realtime/dimensions", operationId: "listRealtimeDimensions" },
  { method: "GET", path: "/data/v1/realtime/metrics", operationId: "listRealtimeMetrics" },
  { method: "GET", path: "/data/v1/realtime/metrics/{REALTIME_HISTOGRAM_METRIC_ID}/histogram-timeseries", operationId: "getRealtimeHistogramTimeseries" },
  { method: "GET", path: "/data/v1/realtime/metrics/{REALTIME_METRIC_ID}/breakdown", operationId: "getRealtimeBreakdown" },
  { method: "GET", path: "/data/v1/realtime/metrics/{REALTIME_METRIC_ID}/timeseries", operationId: "getRealtimeTimeseries" },
  { method: "GET", path: "/data/v1/video-views", operationId: "listVideoViews" },
  { method: "GET", path: "/data/v1/video-views/{VIDEO_VIEW_ID}", operationId: "getVideoView" },
  { method: "GET", path: "/system/v1/signing-keys", operationId: "listSigningKeys" },
  { method: "POST", path: "/system/v1/signing-keys", operationId: "createSigningKey" },
  { method: "DELETE", path: "/system/v1/signing-keys/{SIGNING_KEY_ID}", operationId: "deleteSigningKey" },
  { method: "GET", path: "/system/v1/signing-keys/{SIGNING_KEY_ID}", operationId: "getSigningKey" },
  { method: "GET", path: "/video/v1/assets", operationId: "listAssets" },
  { method: "POST", path: "/video/v1/assets", operationId: "createAsset" },
  { method: "DELETE", path: "/video/v1/assets/{ASSET_ID}", operationId: "deleteAsset" },
  { method: "GET", path: "/video/v1/assets/{ASSET_ID}", operationId: "getAsset" },
  { method: "PATCH", path: "/video/v1/assets/{ASSET_ID}", operationId: "updateAsset" },
  { method: "GET", path: "/video/v1/assets/{ASSET_ID}/input-info", operationId: "getAssetInputInfo" },
  { method: "PUT", path: "/video/v1/assets/{ASSET_ID}/master-access", operationId: "updateAssetMasterAccess" },
  { method: "PUT", path: "/video/v1/assets/{ASSET_ID}/mp4-support", operationId: "updateAssetMp4Support" },
  { method: "POST", path: "/video/v1/assets/{ASSET_ID}/playback-ids", operationId: "createAssetPlaybackId" },
  { method: "DELETE", path: "/video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}", operationId: "deleteAssetPlaybackId" },
  { method: "GET", path: "/video/v1/assets/{ASSET_ID}/playback-ids/{PLAYBACK_ID}", operationId: "getAssetPlaybackId" },
  { method: "POST", path: "/video/v1/assets/{ASSET_ID}/tracks", operationId: "createAssetTrack" },
  { method: "DELETE", path: "/video/v1/assets/{ASSET_ID}/tracks/{TRACK_ID}", operationId: "deleteAssetTrack" },
  { method: "GET", path: "/video/v1/delivery-usage", operationId: "listDeliveryUsage" },
  { method: "GET", path: "/video/v1/live-streams", operationId: "listLiveStreams" },
  { method: "POST", path: "/video/v1/live-streams", operationId: "createLiveStream" },
  { method: "DELETE", path: "/video/v1/live-streams/{LIVE_STREAM_ID}", operationId: "deleteLiveStream" },
  { method: "GET", path: "/video/v1/live-streams/{LIVE_STREAM_ID}", operationId: "getLiveStream" },
  { method: "PATCH", path: "/video/v1/live-streams/{LIVE_STREAM_ID}", operationId: "updateLiveStream" },
  { method: "PUT", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/complete", operationId: "signalLiveStreamComplete" },
  { method: "PUT", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/disable", operationId: "disableLiveStream" },
  { method: "PUT", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/embedded-subtitles", operationId: "updateLiveStreamEmbeddedSubtitles" },
  { method: "PUT", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/enable", operationId: "enableLiveStream" },
  { method: "PUT", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/generated-subtitles", operationId: "updateLiveStreamGeneratedSubtitles" },
  { method: "POST", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids", operationId: "createLiveStreamPlaybackId" },
  { method: "DELETE", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}", operationId: "deleteLiveStreamPlaybackId" },
  { method: "GET", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/playback-ids/{PLAYBACK_ID}", operationId: "getLiveStreamPlaybackId" },
  { method: "POST", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/reset-stream-key", operationId: "resetStreamKey" },
  { method: "POST", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets", operationId: "createLiveStreamSimulcastTarget" },
  { method: "DELETE", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}", operationId: "deleteLiveStreamSimulcastTarget" },
  { method: "GET", path: "/video/v1/live-streams/{LIVE_STREAM_ID}/simulcast-targets/{SIMULCAST_TARGET_ID}", operationId: "getLiveStreamSimulcastTarget" },
  { method: "GET", path: "/video/v1/playback-ids/{PLAYBACK_ID}", operationId: "getAssetOrLivestreamId" },
  { method: "GET", path: "/video/v1/playback-restrictions", operationId: "listPlaybackRestrictions" },
  { method: "POST", path: "/video/v1/playback-restrictions", operationId: "createPlaybackRestriction" },
  { method: "DELETE", path: "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}", operationId: "deletePlaybackRestriction" },
  { method: "GET", path: "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}", operationId: "getPlaybackRestriction" },
  { method: "PUT", path: "/video/v1/playback-restrictions/{PLAYBACK_RESTRICTION_ID}/referrer", operationId: "updateReferrerDomainRestriction" },
  { method: "GET", path: "/video/v1/signing-keys", operationId: "listUrlSigningKeys" },
  { method: "POST", path: "/video/v1/signing-keys", operationId: "createUrlSigningKey" },
  { method: "DELETE", path: "/video/v1/signing-keys/{SIGNING_KEY_ID}", operationId: "deleteUrlSigningKey" },
  { method: "GET", path: "/video/v1/signing-keys/{SIGNING_KEY_ID}", operationId: "getUrlSigningKey" },
  { method: "GET", path: "/video/v1/spaces", operationId: "listSpaces" },
  { method: "POST", path: "/video/v1/spaces", operationId: "createSpace" },
  { method: "DELETE", path: "/video/v1/spaces/{SPACE_ID}", operationId: "deleteSpace" },
  { method: "GET", path: "/video/v1/spaces/{SPACE_ID}", operationId: "getSpace" },
  { method: "POST", path: "/video/v1/spaces/{SPACE_ID}/broadcasts", operationId: "createSpaceBroadcast" },
  { method: "DELETE", path: "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}", operationId: "deleteSpaceBroadcast" },
  { method: "GET", path: "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}", operationId: "getSpaceBroadcast" },
  { method: "POST", path: "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/start", operationId: "startSpaceBroadcast" },
  { method: "POST", path: "/video/v1/spaces/{SPACE_ID}/broadcasts/{BROADCAST_ID}/stop", operationId: "stopSpaceBroadcast" },
  { method: "GET", path: "/video/v1/transcription-vocabularies", operationId: "listTranscriptionVocabularies" },
  { method: "POST", path: "/video/v1/transcription-vocabularies", operationId: "createTranscriptionVocabulary" },
  { method: "DELETE", path: "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}", operationId: "deleteTranscriptionVocabulary" },
  { method: "GET", path: "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}", operationId: "getTranscriptionVocabulary" },
  { method: "PUT", path: "/video/v1/transcription-vocabularies/{TRANSCRIPTION_VOCABULARY_ID}", operationId: "updateTranscriptionVocabulary" },
  { method: "GET", path: "/video/v1/uploads", operationId: "listDirectUploads" },
  { method: "POST", path: "/video/v1/uploads", operationId: "createDirectUpload" },
  { method: "GET", path: "/video/v1/uploads/{UPLOAD_ID}", operationId: "getDirectUpload" },
  { method: "PUT", path: "/video/v1/uploads/{UPLOAD_ID}/cancel", operationId: "cancelDirectUpload" },
];
