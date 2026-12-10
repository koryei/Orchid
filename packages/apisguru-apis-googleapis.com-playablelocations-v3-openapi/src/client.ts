/**
 * Zero-dependency TypeScript SDK for the Playable Locations API
 * (`apisguru-apis-googleapis.com-playablelocations-v3-openapi`).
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
  { method: "POST", path: "/v3:logImpressions", operationId: "playablelocations.logImpressions" },
  { method: "POST", path: "/v3:logPlayerReports", operationId: "playablelocations.logPlayerReports" },
  {
    method: "POST",
    path: "/v3:samplePlayableLocations",
    operationId: "playablelocations.samplePlayableLocations",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Shared Google API query parameters accepted by every operation. */
export interface CommonParams {
  /** V1 error format (`$.xgafv`), "1" or "2". */
  xgafv?: "1" | "2";
  /** OAuth access token (`access_token`). */
  accessToken?: string;
  /** Data format for response (`alt`). */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name (`callback`). */
  callback?: string;
  /** Partial-response field selector (`fields`). */
  fields?: string;
  /** API key (`key`); overrides the client-level key. */
  key?: string;
  /** OAuth 2.0 token for the current user (`oauth_token`). */
  oauthToken?: string;
  /** Pretty-print the response (`prettyPrint`). */
  prettyPrint?: boolean;
  /** Quota bucket string (`quotaUser`), at most 40 characters. */
  quotaUser?: string;
  /** Legacy upload protocol (`uploadType`). */
  uploadType?: string;
  /** Upload protocol (`upload_protocol`). */
  uploadProtocol?: string;
}

/** A latitude/longitude pair in WGS84 degrees. */
export interface LatLng {
  readonly latitude?: number;
  readonly longitude?: number;
}

/** Client device information attached to logging requests. */
export interface UnityClientInfo {
  readonly apiClient?: string;
  readonly applicationId?: string;
  readonly applicationVersion?: string;
  readonly deviceModel?: string;
  readonly languageCode?: string;
  readonly operatingSystem?: string;
  readonly operatingSystemBuild?: string;
  readonly platform?:
    | "PLATFORM_UNSPECIFIED"
    | "EDITOR"
    | "MAC_OS"
    | "WINDOWS"
    | "LINUX"
    | "ANDROID"
    | "IOS"
    | "WEB_GL";
}

/** Impression event details. */
export interface Impression {
  readonly gameObjectType?: number;
  readonly impressionType?: "IMPRESSION_TYPE_UNSPECIFIED" | "PRESENTED" | "INTERACTED";
  readonly locationName?: string;
}

/** A player-submitted report about an unsuitable playable location. */
export interface PlayerReport {
  readonly languageCode?: string;
  readonly locationName?: string;
  readonly reasonDetails?: string;
  readonly reasons?: readonly (
    | "BAD_LOCATION_REASON_UNSPECIFIED"
    | "OTHER"
    | "NOT_PEDESTRIAN_ACCESSIBLE"
    | "NOT_OPEN_TO_PUBLIC"
    | "PERMANENTLY_CLOSED"
    | "TEMPORARILY_INACCESSIBLE"
  )[];
}

/** Request body for `POST /v3:logImpressions`. */
export interface LogImpressionsRequest {
  readonly clientInfo?: UnityClientInfo;
  readonly impressions?: readonly Impression[];
  readonly requestId?: string;
}

/** Response body for `POST /v3:logImpressions` (no data on success). */
export type LogImpressionsResponse = Record<string, unknown>;

/** Request body for `POST /v3:logPlayerReports`. */
export interface LogPlayerReportsRequest {
  readonly clientInfo?: UnityClientInfo;
  readonly playerReports?: readonly PlayerReport[];
  readonly requestId?: string;
}

/** Response body for `POST /v3:logPlayerReports` (no data on success). */
export type LogPlayerReportsResponse = Record<string, unknown>;

/** Area to search for playable locations. */
export interface SampleAreaFilter {
  readonly s2CellId?: string;
}

/** Spacing constraints between returned playable locations. */
export interface SampleSpacingOptions {
  readonly minSpacingMeters?: number;
  readonly pointType?: "POINT_TYPE_UNSPECIFIED" | "CENTER_POINT" | "SNAPPED_POINT";
}

/** Filtering options for a single sampling criterion. */
export interface SampleFilter {
  readonly includedTypes?: readonly string[];
  readonly maxLocationCount?: number;
  readonly spacing?: SampleSpacingOptions;
}

/** One filter criterion of a sampling request. */
export interface SampleCriterion {
  readonly fieldsToReturn?: string;
  readonly filter?: SampleFilter;
  readonly gameObjectType?: number;
}

/** Request body for `POST /v3:samplePlayableLocations`. */
export interface SamplePlayableLocationsRequest {
  readonly areaFilter?: SampleAreaFilter;
  readonly criteria?: readonly SampleCriterion[];
}

/** A geographical point suitable for placing game objects. */
export interface SamplePlayableLocation {
  readonly centerPoint?: LatLng;
  readonly name?: string;
  readonly placeId?: string;
  readonly plusCode?: string;
  readonly snappedPoint?: LatLng;
  readonly types?: readonly string[];
}

/** Playable locations satisfying a single criterion. */
export interface SamplePlayableLocationList {
  readonly locations?: readonly SamplePlayableLocation[];
}

/** Response body for `POST /v3:samplePlayableLocations`. */
export interface SamplePlayableLocationsResponse {
  readonly locationsPerGameObjectType?: Record<string, SamplePlayableLocationList>;
  readonly ttl?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter on every request. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://playablelocations.googleapis.com/";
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
    return {};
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

function toQuery(params: CommonParams, apiKey: string | undefined): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key ?? apiKey,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    uploadType: params.uploadType,
    upload_protocol: params.uploadProtocol,
  };
}

/**
 * Typed client for the Playable Locations API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const sampled = await client.samplePlayableLocations({
 *   areaFilter: { s2CellId: "0x89c2593d85b2d6c1" },
 *   criteria: [{ gameObjectType: 1 }],
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly bearerToken: string | undefined;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.bearerToken = options.bearerToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const normalized = path.replace(/\\/g, "/").replace(/^\/+/, "");
    const url = new URL(`${base}/${normalized}`);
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

  /** `POST /v3:logImpressions` — logs impression events for displayed locations. */
  async logImpressions(
    body: LogImpressionsRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<LogImpressionsResponse> {
    return this.request<LogImpressionsResponse>("POST", "/v3:logImpressions", body, params, options);
  }

  /** `POST /v3:logPlayerReports` — logs player reports about bad locations. */
  async logPlayerReports(
    body: LogPlayerReportsRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<LogPlayerReportsResponse> {
    return this.request<LogPlayerReportsResponse>("POST", "/v3:logPlayerReports", body, params, options);
  }

  /** `POST /v3:samplePlayableLocations` — samples playable locations inside an area. */
  async samplePlayableLocations(
    body: SamplePlayableLocationsRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SamplePlayableLocationsResponse> {
    return this.request<SamplePlayableLocationsResponse>(
      "POST",
      "/v3:samplePlayableLocations",
      body,
      params,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    params: CommonParams,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, toQuery(params, this.apiKey));
    const payload = JSON.stringify(body ?? {});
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
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");
        if (this.bearerToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
