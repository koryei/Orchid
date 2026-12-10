/**
 * Zero-dependency TypeScript SDK for the Google Real-time Bidding API (v1alpha).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * All four operations of the OpenAPI document are implemented here and
 * declared in {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity with
 * `specs/valid/apisguru-apis-googleapis.com-realtimebidding-v1alpha-openapi.json`.
 */
import type {
  ActivateBiddingFunctionRequest,
  ArchiveBiddingFunctionRequest,
  BiddingFunction,
  ListBiddingFunctionsResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Google's standard cross-service query parameters, shared by every path of
 * the document through `components.parameters`.
 */
export interface CommonQuery {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key of the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media, e.g. `raw` or `multipart`. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media, e.g. `media` or `multipart`. */
  uploadType?: string;
}

/** Wire names of {@link CommonQuery} fields. */
const COMMON_QUERY_WIRE: Record<keyof CommonQuery, string> = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  alt: "alt",
  callback: "callback",
  fields: "fields",
  key: "key",
  oauthToken: "oauth_token",
  prettyPrint: "prettyPrint",
  quotaUser: "quotaUser",
  uploadProtocol: "upload_protocol",
  uploadType: "uploadType",
};

/** Paging parameters accepted by `biddingFunctions.list`. */
export interface ListBiddingFunctionsParams extends CommonQuery {
  /** Maximum number of bidding functions to return. */
  pageSize?: number;
  /** Token received from a previous `ListBiddingFunctions` call. */
  pageToken?: string;
}

/** Configuration for {@link RealtimeBiddingClient}. */
export interface RealtimeBiddingClientOptions {
  /** API root, defaults to `https://realtimebidding.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class RealtimeBiddingApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RealtimeBiddingApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://realtimebidding.googleapis.com";
const MAX_RETRY_AFTER_MS = 5_000;

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes one templated path parameter. Resource names such as
 * `bidders/1/biddingFunctions/f` legitimately contain slashes, so each segment
 * is validated and encoded individually; `.`, `..`, empty segments, backslashes
 * and pre-encoded `%` escapes are rejected to block path traversal.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "" || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      if (segment.includes("\\") || segment.includes("%")) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/** Maps {@link CommonQuery} fields onto their wire names, dropping unset ones. */
function toCommonQuery(common?: CommonQuery): Record<string, string | boolean | undefined> {
  const out: Record<string, string | boolean | undefined> = {};
  if (!common) {
    return out;
  }
  for (const field of Object.keys(COMMON_QUERY_WIRE) as (keyof CommonQuery)[]) {
    const value = common[field];
    if (value !== undefined) {
      out[COMMON_QUERY_WIRE[field]] = value;
    }
  }
  return out;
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
  if (err instanceof RealtimeBiddingApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Real-time Bidding API (v1alpha). */
export class RealtimeBiddingClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: RealtimeBiddingClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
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
          err instanceof RealtimeBiddingApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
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
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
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
      const error = new RealtimeBiddingApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- bidders.biddingFunctions -------------------------------------------

  /** `POST /v1alpha/{name}:activate` - Activates an existing bidding function. */
  activateBiddingFunction(
    name: string,
    body: ActivateBiddingFunctionRequest = {},
    common?: CommonQuery
  ): Promise<BiddingFunction> {
    return this.request<BiddingFunction>("POST", "/v1alpha/{name}:activate", {
      pathParams: { name },
      query: toCommonQuery(common),
      body,
    });
  }

  /** `POST /v1alpha/{name}:archive` - Archives an existing bidding function. */
  archiveBiddingFunction(
    name: string,
    body: ArchiveBiddingFunctionRequest = {},
    common?: CommonQuery
  ): Promise<BiddingFunction> {
    return this.request<BiddingFunction>("POST", "/v1alpha/{name}:archive", {
      pathParams: { name },
      query: toCommonQuery(common),
      body,
    });
  }

  /** `GET /v1alpha/{parent}/biddingFunctions` - Lists a bidder's bidding functions. */
  listBiddingFunctions(
    parent: string,
    params: ListBiddingFunctionsParams = {}
  ): Promise<ListBiddingFunctionsResponse> {
    const { pageSize, pageToken, ...common } = params;
    return this.request<ListBiddingFunctionsResponse>("GET", "/v1alpha/{parent}/biddingFunctions", {
      pathParams: { parent },
      query: { ...toCommonQuery(common), pageSize, pageToken },
    });
  }

  /** `POST /v1alpha/{parent}/biddingFunctions` - Creates a new bidding function. */
  createBiddingFunction(
    parent: string,
    body: BiddingFunction,
    common?: CommonQuery
  ): Promise<BiddingFunction> {
    return this.request<BiddingFunction>("POST", "/v1alpha/{parent}/biddingFunctions", {
      pathParams: { parent },
      query: toCommonQuery(common),
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1alpha/{name}:activate", operationId: "realtimebidding.bidders.biddingFunctions.activate" },
  { method: "POST", path: "/v1alpha/{name}:archive", operationId: "realtimebidding.bidders.biddingFunctions.archive" },
  {
    method: "GET",
    path: "/v1alpha/{parent}/biddingFunctions",
    operationId: "realtimebidding.bidders.biddingFunctions.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/biddingFunctions",
    operationId: "realtimebidding.bidders.biddingFunctions.create",
  },
];
