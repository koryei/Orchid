/**
 * Zero-dependency TypeScript SDK for the api.clarify.io API
 * (`apisguru-apis-clarify.io-1.3.7-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/bundles", operationId: "listBundles" },
  { method: "POST", path: "/v1/bundles", operationId: "createBundle" },
  { method: "DELETE", path: "/v1/bundles/{bundle_id}", operationId: "deleteBundle" },
  { method: "GET", path: "/v1/bundles/{bundle_id}", operationId: "getBundle" },
  { method: "PUT", path: "/v1/bundles/{bundle_id}", operationId: "updateBundle" },
  { method: "GET", path: "/v1/bundles/{bundle_id}/insights", operationId: "getBundleInsights" },
  { method: "POST", path: "/v1/bundles/{bundle_id}/insights", operationId: "requestBundleInsight" },
  {
    method: "GET",
    path: "/v1/bundles/{bundle_id}/insights/{insight_id}",
    operationId: "v1bundlesbundle_idinsightsinsight_id",
  },
  { method: "DELETE", path: "/v1/bundles/{bundle_id}/metadata", operationId: "deleteBundleMetadata" },
  { method: "GET", path: "/v1/bundles/{bundle_id}/metadata", operationId: "getBundleMetadata" },
  { method: "PUT", path: "/v1/bundles/{bundle_id}/metadata", operationId: "updateBundleMetadata" },
  { method: "DELETE", path: "/v1/bundles/{bundle_id}/tracks", operationId: "deleteBundleTracks" },
  { method: "GET", path: "/v1/bundles/{bundle_id}/tracks", operationId: "getBundleTracks" },
  { method: "POST", path: "/v1/bundles/{bundle_id}/tracks", operationId: "addBundleTrack" },
  { method: "PUT", path: "/v1/bundles/{bundle_id}/tracks", operationId: "updateBundleTracks" },
  {
    method: "DELETE",
    path: "/v1/bundles/{bundle_id}/tracks/{track_id}",
    operationId: "deleteBundleTrack",
  },
  { method: "GET", path: "/v1/bundles/{bundle_id}/tracks/{track_id}", operationId: "getBundleTrack" },
  { method: "PUT", path: "/v1/bundles/{bundle_id}/tracks/{track_id}", operationId: "addTrackMedia" },
  { method: "GET", path: "/v1/reports/scores", operationId: "v1reportsscores" },
  { method: "GET", path: "/v1/reports/trends", operationId: "v1reportstrends" },
  { method: "GET", path: "/v1/search", operationId: "v1search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Free-form JSON object returned by the HAL API. */
export type HalObject = Record<string, unknown>;

/** Audio channel selector for stereo media. */
export type AudioChannel = "left" | "right";

/** RFC5646 language code supported for track audio. */
export type AudioLanguage = "en-US" | "en-UK" | "es" | "fr";

/** Report period duration. */
export type ReportInterval = "year" | "quarter" | "month" | "week" | "day" | "hour";

/** Supported report/search language. */
export type Language = "en" | "en-UK" | "en-US" | "es" | "fr";

/** Insight names that can be requested for a bundle. */
export type InsightName =
  | "transcript_r9"
  | "captions_r9"
  | "spoken_keywords"
  | "spoken_topics"
  | "spoken_words";

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly code?: number;
  readonly message?: string;
}

/** Constructor options for {@link ClarifyClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Parameters for listing bundles. */
export interface ListBundlesParams {
  /** Limit results to the specified number of bundles (1-100). */
  limit?: number;
  /** Link relations to embed: items, tracks, metadata, insights. */
  embed?: string;
  /** Opaque iterator from a next/prev link, or "first"/"last". */
  iterator?: string;
}

/** Parameters for creating a bundle. */
export interface CreateBundleParams {
  /** Name of the bundle, up to 128 characters. */
  name?: string;
  /** Publicly accessible media URL, up to 2083 characters. */
  mediaUrl?: string;
  /** Audio channel to use for the created track. */
  audioChannel?: AudioChannel;
  /** Language of the audio in the track. */
  audioLanguage?: AudioLanguage;
  /** Time offset in seconds of the media relative to the bundle. */
  startTime?: number;
  /** More media parts will be added to the track. */
  partsPending?: boolean;
  /** Label for the track, up to 128 characters. */
  label?: string;
  /** JSON metadata string, up to 4000 characters. */
  metadata?: string;
  /** Webhook URL for bundle notifications, up to 2083 characters. */
  notifyUrl?: string;
  /** External system identifier, up to 128 characters. */
  externalId?: string;
}

/** Parameters for reading a bundle. */
export interface GetBundleParams {
  /** Link relations to embed: tracks, metadata, insights. */
  embed?: string;
}

/** Parameters for updating a bundle. */
export interface UpdateBundleParams {
  /** Name of the bundle, up to 128 characters. */
  name?: string;
  /** Webhook URL for bundle notifications. */
  notifyUrl?: string;
  /** External system identifier, up to 128 characters. */
  externalId?: string;
  /** Optimistic-concurrency version; mismatch yields HTTP 409. */
  version?: number;
}

/** Parameters for requesting an insight. */
export interface RequestInsightParams {
  /** Insight to run on the bundle (required by the API). */
  insight: InsightName;
}

/** Parameters for updating bundle metadata. */
export interface UpdateMetadataParams {
  /** User-defined JSON metadata, up to 4000 characters (required by the API). */
  data: string;
  /** Optimistic-concurrency version; mismatch yields HTTP 409. */
  version?: number;
}

/** Parameters for adding a track to a bundle. */
export interface AddTrackParams {
  /** Publicly accessible media URL (required by the API). */
  mediaUrl: string;
  /** Label for the track, up to 128 characters. */
  label?: string;
  /** Audio channel to use for the track. */
  audioChannel?: AudioChannel;
  /** Language of the audio in the track. */
  audioLanguage?: AudioLanguage;
  /** Time offset in seconds of the media relative to the bundle. */
  startTime?: number;
  /** More media parts will be added to the track. */
  partsPending?: boolean;
  /** Index in the tracks array where the new track is inserted (0-11). */
  track?: number;
  /** Optimistic-concurrency version; mismatch yields HTTP 409. */
  version?: number;
}

/** Parameters for completing media parts of every track. */
export interface UpdateTracksParams {
  /** Set to true when all media parts are complete (required by the API). */
  partsComplete: boolean;
  /** Optimistic-concurrency version; mismatch yields HTTP 409. */
  version?: number;
}

/** Parameters for adding media to an existing track. */
export interface AddTrackMediaParams {
  /** Publicly accessible media URL (required by the API). */
  mediaUrl: string;
  /** Audio channel to use for the track. */
  audioChannel?: AudioChannel;
  /** Language of the audio in the track. */
  audioLanguage?: AudioLanguage;
  /** Time offset in seconds of the media relative to the bundle. */
  startTime?: number;
  /** More media parts will be added to the track. */
  partsPending?: boolean;
  /** Optimistic-concurrency version; mismatch yields HTTP 409. */
  version?: number;
}

/** Parameters for the grouped score report. */
export interface ScoresReportParams {
  /** Duration of report periods (required). */
  interval: ReportInterval;
  /** A bundle/metadata field to use as a score (required). */
  scoreField: string;
  /** A metadata field by which to group scores (required). */
  groupField: string;
  /** Filter expression, up to 500 characters. */
  filter?: string;
  /** Language of the report, default "en". */
  language?: Language;
}

/** Parameters for the trends report. */
export interface TrendsReportParams {
  /** Duration of report periods (required). */
  interval: ReportInterval;
  /** Content reported per period: tracks, spoken_words, spoken_keywords. */
  content?: string;
  /** Filter expression, up to 500 characters. */
  filter?: string;
  /** Language of the report, default "en". */
  language?: Language;
}

/** Parameters for searching bundles. */
export interface SearchParams {
  /** Search terms, up to 120 characters. */
  query?: string;
  /** Fields to search with the query. */
  queryFields?: string;
  /** Filter expression, up to 500 characters. */
  filter?: string;
  /** Language of the query, default "en". */
  language?: Language;
  /** Limit results to the specified number of bundles (1-100). */
  limit?: number;
  /** Link relations to embed in the result collection. */
  embed?: string;
  /** Opaque iterator provided in next/prev links. */
  iterator?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://api.clarify.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function parseBody(text: string, ok: boolean): unknown {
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

function appendParams(target: URLSearchParams, values: Record<string, ParamValue>): void {
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== "") {
      target.set(key, String(value));
    }
  }
}

function toForm(values: Record<string, ParamValue>): URLSearchParams {
  const form = new URLSearchParams();
  appendParams(form, values);
  return form;
}

/** Typed client for the api.clarify.io search and understanding API. */
export class ClarifyClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, ParamValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Encode a single path segment, rejecting traversal sequences. */
  private segment(value: string): string {
    if (value.length === 0) {
      throw new Error("Path parameter must not be empty");
    }
    if (value.includes("/") || value.includes("\\") || value.includes("..")) {
      throw new Error("Invalid path parameter (traversal blocked)");
    }
    return encodeURIComponent(value);
  }

  /** `GET /v1/bundles` - list bundles. */
  async listBundles(params: ListBundlesParams = {}, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "GET",
      "/v1/bundles",
      { limit: params.limit, embed: params.embed, iterator: params.iterator },
      undefined,
      options
    );
  }

  /** `POST /v1/bundles` - create a bundle. */
  async createBundle(params: CreateBundleParams = {}, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "POST",
      "/v1/bundles",
      undefined,
      toForm({
        name: params.name,
        media_url: params.mediaUrl,
        audio_channel: params.audioChannel,
        audio_language: params.audioLanguage,
        start_time: params.startTime,
        parts_pending: params.partsPending,
        label: params.label,
        metadata: params.metadata,
        notify_url: params.notifyUrl,
        external_id: params.externalId,
      }),
      options
    );
  }

  /** `GET /v1/bundles/{bundle_id}` - get a bundle. */
  async getBundle(
    bundleId: string,
    params: GetBundleParams = {},
    options: RequestOptions = {}
  ): Promise<HalObject> {
    return this.request<HalObject>(
      "GET",
      `/v1/bundles/${this.segment(bundleId)}`,
      { embed: params.embed },
      undefined,
      options
    );
  }

  /** `PUT /v1/bundles/{bundle_id}` - update a bundle. */
  async updateBundle(
    bundleId: string,
    params: UpdateBundleParams = {},
    options: RequestOptions = {}
  ): Promise<HalObject> {
    return this.request<HalObject>(
      "PUT",
      `/v1/bundles/${this.segment(bundleId)}`,
      undefined,
      toForm({
        name: params.name,
        notify_url: params.notifyUrl,
        external_id: params.externalId,
        version: params.version,
      }),
      options
    );
  }

  /** `DELETE /v1/bundles/{bundle_id}` - delete a bundle. */
  async deleteBundle(bundleId: string, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "DELETE",
      `/v1/bundles/${this.segment(bundleId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v1/bundles/{bundle_id}/insights` - get bundle insights. */
  async getBundleInsights(bundleId: string, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "GET",
      `/v1/bundles/${this.segment(bundleId)}/insights`,
      undefined,
      undefined,
      options
    );
  }

  /** `POST /v1/bundles/{bundle_id}/insights` - request an insight to be run. */
  async requestBundleInsight(
    bundleId: string,
    params: RequestInsightParams,
    options: RequestOptions = {}
  ): Promise<HalObject> {
    return this.request<HalObject>(
      "POST",
      `/v1/bundles/${this.segment(bundleId)}/insights`,
      undefined,
      toForm({ insight: params.insight }),
      options
    );
  }

  /** `GET /v1/bundles/{bundle_id}/insights/{insight_id}` - get one insight. */
  async getBundleInsight(
    bundleId: string,
    insightId: string,
    options: RequestOptions = {}
  ): Promise<HalObject> {
    return this.request<HalObject>(
      "GET",
      `/v1/bundles/${this.segment(bundleId)}/insights/${this.segment(insightId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v1/bundles/{bundle_id}/metadata` - get bundle metadata. */
  async getBundleMetadata(bundleId: string, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "GET",
      `/v1/bundles/${this.segment(bundleId)}/metadata`,
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /v1/bundles/{bundle_id}/metadata` - update bundle metadata. */
  async updateBundleMetadata(
    bundleId: string,
    params: UpdateMetadataParams,
    options: RequestOptions = {}
  ): Promise<HalObject> {
    return this.request<HalObject>(
      "PUT",
      `/v1/bundles/${this.segment(bundleId)}/metadata`,
      undefined,
      toForm({ data: params.data, version: params.version }),
      options
    );
  }

  /** `DELETE /v1/bundles/{bundle_id}/metadata` - delete bundle metadata. */
  async deleteBundleMetadata(bundleId: string, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "DELETE",
      `/v1/bundles/${this.segment(bundleId)}/metadata`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v1/bundles/{bundle_id}/tracks` - get bundle tracks. */
  async getBundleTracks(bundleId: string, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "GET",
      `/v1/bundles/${this.segment(bundleId)}/tracks`,
      undefined,
      undefined,
      options
    );
  }

  /** `POST /v1/bundles/{bundle_id}/tracks` - add a track to a bundle. */
  async addBundleTrack(
    bundleId: string,
    params: AddTrackParams,
    options: RequestOptions = {}
  ): Promise<HalObject> {
    return this.request<HalObject>(
      "POST",
      `/v1/bundles/${this.segment(bundleId)}/tracks`,
      undefined,
      toForm({
        media_url: params.mediaUrl,
        label: params.label,
        audio_channel: params.audioChannel,
        audio_language: params.audioLanguage,
        start_time: params.startTime,
        parts_pending: params.partsPending,
        track: params.track,
        version: params.version,
      }),
      options
    );
  }

  /** `PUT /v1/bundles/{bundle_id}/tracks` - mark all media parts complete. */
  async updateBundleTracks(
    bundleId: string,
    params: UpdateTracksParams,
    options: RequestOptions = {}
  ): Promise<HalObject> {
    return this.request<HalObject>(
      "PUT",
      `/v1/bundles/${this.segment(bundleId)}/tracks`,
      undefined,
      toForm({ parts_complete: params.partsComplete, version: params.version }),
      options
    );
  }

  /** `DELETE /v1/bundles/{bundle_id}/tracks` - delete bundle tracks. */
  async deleteBundleTracks(bundleId: string, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "DELETE",
      `/v1/bundles/${this.segment(bundleId)}/tracks`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v1/bundles/{bundle_id}/tracks/{track_id}` - get one track. */
  async getBundleTrack(
    bundleId: string,
    trackId: string,
    options: RequestOptions = {}
  ): Promise<HalObject> {
    return this.request<HalObject>(
      "GET",
      `/v1/bundles/${this.segment(bundleId)}/tracks/${this.segment(trackId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /v1/bundles/{bundle_id}/tracks/{track_id}` - add media to a track. */
  async addTrackMedia(
    bundleId: string,
    trackId: string,
    params: AddTrackMediaParams,
    options: RequestOptions = {}
  ): Promise<HalObject> {
    return this.request<HalObject>(
      "PUT",
      `/v1/bundles/${this.segment(bundleId)}/tracks/${this.segment(trackId)}`,
      undefined,
      toForm({
        media_url: params.mediaUrl,
        audio_channel: params.audioChannel,
        audio_language: params.audioLanguage,
        start_time: params.startTime,
        parts_pending: params.partsPending,
        version: params.version,
      }),
      options
    );
  }

  /** `DELETE /v1/bundles/{bundle_id}/tracks/{track_id}` - delete one track. */
  async deleteBundleTrack(
    bundleId: string,
    trackId: string,
    options: RequestOptions = {}
  ): Promise<HalObject> {
    return this.request<HalObject>(
      "DELETE",
      `/v1/bundles/${this.segment(bundleId)}/tracks/${this.segment(trackId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v1/reports/scores` - grouped score report. */
  async scoresReport(params: ScoresReportParams, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "GET",
      "/v1/reports/scores",
      {
        interval: params.interval,
        score_field: params.scoreField,
        group_field: params.groupField,
        filter: params.filter,
        language: params.language,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/reports/trends` - trends report. */
  async trendsReport(params: TrendsReportParams, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "GET",
      "/v1/reports/trends",
      {
        interval: params.interval,
        content: params.content,
        filter: params.filter,
        language: params.language,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/search` - search bundles. */
  async search(params: SearchParams = {}, options: RequestOptions = {}): Promise<HalObject> {
    return this.request<HalObject>(
      "GET",
      "/v1/search",
      {
        query: params.query,
        query_fields: params.queryFields,
        filter: params.filter,
        language: params.language,
        limit: params.limit,
        embed: params.embed,
        iterator: params.iterator,
      },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, ParamValue> | undefined,
    form: URLSearchParams | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/hal+json, application/json");
        let body: string | undefined;
        if (form) {
          body = form.toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ClarifyClient(options)`. */
export function createClient(options: ClientOptions = {}): ClarifyClient {
  return new ClarifyClient(options);
}
