/**
 * Zero-dependency TypeScript SDK for the Accelerated Mobile Pages (AMP) URL API
 * (`apisguru-apis-googleapis.com-acceleratedmobilepageurl-v1-openapi`).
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
  {
    method: "POST",
    path: "/v1/ampUrls:batchGet",
    operationId: "acceleratedmobilepageurl.ampUrls.batchGet",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Lookup strategy accepted by `BatchGetAmpUrlsRequest`. */
export type LookupStrategy = "FETCH_LIVE_DOC" | "IN_INDEX_DOC";

/** Error codes returned per requested URL. */
export type AmpUrlErrorCode =
  | "ERROR_CODE_UNSPECIFIED"
  | "INPUT_URL_NOT_FOUND"
  | "NO_AMP_URL"
  | "APPLICATION_ERROR"
  | "URL_IS_VALID_AMP"
  | "URL_IS_INVALID_AMP";

/** AMP URL request for a batch of URLs. */
export interface BatchGetAmpUrlsRequest {
  readonly lookupStrategy?: LookupStrategy;
  readonly urls?: readonly string[];
}

/** AMP URL response for a requested URL. */
export interface AmpUrl {
  readonly ampUrl?: string;
  readonly cdnAmpUrl?: string;
  readonly originalUrl?: string;
}

/** AMP URL Error resource for a requested URL that could not be found. */
export interface AmpUrlError {
  readonly errorCode?: AmpUrlErrorCode;
  readonly errorMessage?: string;
  readonly originalUrl?: string;
}

/** Batch AMP URL response. */
export interface BatchGetAmpUrlsResponse {
  readonly ampUrls?: readonly AmpUrl[];
  readonly urlErrors?: readonly AmpUrlError[];
}

/** Data format for the response. */
export type AltFormat = "json" | "media" | "proto";

/** V1 error format. */
export type XgafvFormat = "1" | "2";

/** The query parameters shared by every operation of the API. */
export interface QueryParams {
  readonly xgafv?: XgafvFormat;
  readonly accessToken?: string;
  readonly alt?: AltFormat;
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

/** A query value the transport knows how to serialize. */
export type QueryValue = string | boolean | undefined;

/** Constructor options for {@link AmpUrlClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth access token sent as the `access_token` query parameter. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://acceleratedmobilepageurl.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";
const SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:/i;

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

/**
 * Typed client for the Accelerated Mobile Pages (AMP) URL API.
 *
 * @example
 * const client = new AmpUrlClient({ apiKey: process.env.API_KEY });
 * const res = await client.batchGetAmpUrls({ urls: ["https://example.com/article"] });
 */
export class AmpUrlClient {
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
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const relative = path.startsWith("/") ? path.slice(1) : path;
    if (relative.startsWith("/") || SCHEME_PREFIX.test(relative)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const prefix = base.pathname.endsWith("/") ? base.pathname : `${base.pathname}/`;
    const url = new URL(`${prefix}${relative}`, base.origin);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [name, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(name, String(value));
      }
    }
    return url;
  }

  /**
   * `POST /v1/ampUrls:batchGet` — returns AMP URL(s) and equivalent AMP Cache URL(s)
   * for a batch of public URLs.
   */
  async batchGetAmpUrls(
    request: BatchGetAmpUrlsRequest,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<BatchGetAmpUrlsResponse> {
    return this.request<BatchGetAmpUrlsResponse>(
      "POST",
      "/v1/ampUrls:batchGet",
      this.queryRecord(params),
      { lookupStrategy: request.lookupStrategy, urls: request.urls },
      options
    );
  }

  /** Map the API-wide query parameters onto their wire names. */
  private queryRecord(params: QueryParams): Record<string, QueryValue> {
    return {
      "$.xgafv": params.xgafv,
      access_token: params.accessToken ?? this.accessToken,
      alt: params.alt,
      callback: params.callback,
      fields: params.fields,
      key: params.key ?? this.apiKey,
      oauth_token: params.oauthToken,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      upload_protocol: params.uploadProtocol,
      uploadType: params.uploadType,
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
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", JSON_CONTENT_TYPE);
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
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

/** Convenience factory mirroring `new AmpUrlClient(options)`. */
export function createClient(options: ClientOptions = {}): AmpUrlClient {
  return new AmpUrlClient(options);
}
