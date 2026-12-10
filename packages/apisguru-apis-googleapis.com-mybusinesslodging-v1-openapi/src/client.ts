/**
 * Zero-dependency TypeScript SDK for the My Business Lodging API
 * (`apisguru-apis-googleapis.com-mybusinesslodging-v1-openapi`).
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
  { method: "GET", path: "/v1/{name}", operationId: "mybusinesslodging.locations.getLodging" },
  { method: "PATCH", path: "/v1/{name}", operationId: "mybusinesslodging.locations.updateLodging" },
  {
    method: "GET",
    path: "/v1/{name}:getGoogleUpdated",
    operationId: "mybusinesslodging.locations.lodging.getGoogleUpdated",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Lodging of a location that provides accommodations. */
export interface Lodging {
  readonly name?: string;
  readonly metadata?: { readonly updateTime?: string };
  readonly [section: string]: unknown;
}

/** Response of `GET /v1/{name}:getGoogleUpdated`. */
export interface GetGoogleUpdatedLodgingResponse {
  readonly diffMask?: string;
  readonly lodging?: Lodging;
}

/** Query parameters shared by every Google API operation. */
export interface CommonParams {
  /** API key identifying the calling project. */
  key?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string used for quota purposes. */
  quotaUser?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** JSONP callback name. */
  callback?: string;
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
}

/** Parameters of `GET /v1/{name}`. */
export interface GetLodgingParams extends CommonParams {
  /** Google identifier: `locations/{location_id}/lodging`. */
  name: string;
  /** Fields to return; `*` includes all fields. */
  readMask?: string;
}

/** Parameters of `PATCH /v1/{name}`. */
export interface UpdateLodgingParams extends CommonParams {
  /** Google identifier: `locations/{location_id}/lodging`. */
  name: string;
  /** Fields to update; `*` updates all fields. */
  updateMask?: string;
  /** Lodging resource to write. */
  body: Lodging;
}

/** Parameters of `GET /v1/{name}:getGoogleUpdated`. */
export interface GetGoogleUpdatedLodgingParams extends CommonParams {
  /** Google identifier: `locations/{location_id}/lodging`. */
  name: string;
  /** Fields to return; `*` includes all fields. */
  readMask?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Default OAuth token sent as the `access_token` query parameter. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://mybusinesslodging.googleapis.com";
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

/** Fill `{placeholders}` of a path template, preserving `/` separators. */
function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match: string, key: string): string => {
    const value = values[key];
    if (value === undefined) {
      return match;
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

/**
 * Typed client for the My Business Lodging API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.GOOGLE_API_KEY });
 * const lodging = await client.getLodging({ name: "locations/123/lodging" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/{name}` — returns the Lodging of a specific location. */
  async getLodging(params: GetLodgingParams, options: RequestOptions = {}): Promise<Lodging> {
    const path = expandPath("/v1/{name}", { name: params.name });
    return this.request<Lodging>("GET", path, this.commonQuery(params, { readMask: params.readMask }), undefined, options);
  }

  /** `PATCH /v1/{name}` — updates the Lodging of a specific location. */
  async updateLodging(params: UpdateLodgingParams, options: RequestOptions = {}): Promise<Lodging> {
    const path = expandPath("/v1/{name}", { name: params.name });
    return this.request<Lodging>(
      "PATCH",
      path,
      this.commonQuery(params, { updateMask: params.updateMask }),
      params.body,
      options
    );
  }

  /** `GET /v1/{name}:getGoogleUpdated` — returns the Google updated Lodging. */
  async getGoogleUpdatedLodging(
    params: GetGoogleUpdatedLodgingParams,
    options: RequestOptions = {}
  ): Promise<GetGoogleUpdatedLodgingResponse> {
    const path = expandPath("/v1/{name}:getGoogleUpdated", { name: params.name });
    return this.request<GetGoogleUpdatedLodgingResponse>(
      "GET",
      path,
      this.commonQuery(params, { readMask: params.readMask }),
      undefined,
      options
    );
  }

  private commonQuery(params: CommonParams, extra: Record<string, QueryValue>): Record<string, QueryValue> {
    return {
      key: params.key ?? this.apiKey,
      access_token: params.accessToken ?? this.accessToken,
      alt: params.alt,
      fields: params.fields,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      oauth_token: params.oauthToken,
      callback: params.callback,
      "$.xgafv": params.xgafv,
      uploadType: params.uploadType,
      upload_protocol: params.uploadProtocol,
      ...extra,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
