/**
 * Zero-dependency TypeScript SDK for the ContentDepot API
 * (`apisguru-apis-prss.org-2.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Authentication is OAuth 2.0 (`cd_oauth2`); pass a bearer token via `token`.
 * Every operation is described once in the compact route table
 * (`./endpoints`) and served by one generic request function.
 */
import { ROWS, type EndpointSpec } from "./endpoints";
import {
  assertSafeQuery,
  assertSafeUrl,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  toSafeError,
} from "./security";

export type { EndpointSpec } from "./endpoints";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by the OpenAPI placeholder name. */
export type PathParams = Record<string, string | number>;

/** Paging options shared by list endpoints. */
export interface PageParams {
  pageStart?: number;
  pageSize?: number;
  orderById?: "asc" | "desc";
}

/** Piece metadata (story, song, report...). */
export interface Piece {
  readonly id?: number;
  readonly episodeId: number;
  readonly title?: string;
  readonly description?: string;
  readonly fullDescription?: string;
  readonly contributor?: string;
  readonly relativeStartTime: number;
  readonly relativeEndTime: number;
  readonly segmentNumber?: number;
  readonly imageCdDriveUri?: string;
  readonly imageFileName?: string;
  readonly imageFileSize?: number;
  readonly imageOriginalFileName?: string;
  readonly createdDate?: string;
  readonly lastModifiedDate?: string;
}

/** Spot insertion played when a cue is received. */
export interface SpotInsertion {
  readonly id?: number;
  readonly programId: number;
  readonly broadcastServiceId: number;
  readonly cue: string;
  readonly duration: number;
  readonly spots: readonly number[];
  readonly startDate: string;
  readonly endDate: string;
  readonly customerId?: number;
  readonly createdDate?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://contentdepot.prss.org`. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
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
  /** One-off headers merged over the client headers for this call only. */
  headers?: Record<string, string>;
}

/** Arguments of one generic API call. */
export interface CallArgs {
  /** Path parameter values keyed by placeholder name. */
  path?: PathParams;
  /** Query-string parameters (empty values are dropped). */
  query?: Record<string, QueryValue>;
  /** Request body (FormData, URLSearchParams, JSON string...). */
  body?: BodyInit | null;
  /** One-off headers for this call. */
  headers?: Record<string, string>;
  /** Abort signal and headers for this call. */
  options?: RequestOptions;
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

const DEFAULT_BASE_URL = "https://contentdepot.prss.org";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const ACCEPT = "application/json, application/xml, application/octet-stream";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the ContentDepot API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.CD_TOKEN });
 * const program = await client.call("GET", "/api/v2/programs/{id}", { path: { id: 42 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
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

  /** Origin every request is pinned to (SSRF allow-list). */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** True when `(method, path)` is one of the documented operations. */
  has(method: string, path: string): boolean {
    return ROWS.some((row) => row.method === method && row.path === path);
  }

  /**
   * Build an absolute URL for a known endpoint path.
   *
   * Path parameters are encoded segment by segment and traversal sequences are
   * refused; query names/values are validated; the final URL must keep the
   * configured origin.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>, params?: PathParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const expectedOrigin = new URL(base).origin;
    let relative = path.startsWith("/") ? path : `/${path}`;
    for (const [key, value] of Object.entries(params ?? {})) {
      relative = relative.split(`{${key}}`).join(sanitizePathParam(key, value));
    }
    if (/[{}]/.test(relative)) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    if (/\.\.|\\|%2e/i.test(relative)) {
      throw new Error(`Rejected path traversal sequence in ${path}`);
    }
    const url = assertSafeUrl(new URL(`${base}${relative}`), expectedOrigin);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSafeQuery(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Generic request helper used by every operation of the route table. */
  async call<T>(method: string, path: string, args: CallArgs = {}): Promise<T> {
    const url = this.buildUrl(path, args.query, args.path);
    const options = args.options ?? {};
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers, ...args.headers })) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", ACCEPT);
        if (typeof args.body === "string") {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: args.body ?? null,
          signal: controller.signal,
        });
        const text = await response.text();
        const type = response.headers.get("Content-Type") ?? "";
        let parsed: unknown = text.length === 0 ? undefined : text;
        if (text.length > 0 && type.includes("json")) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw toSafeError(error, this.token);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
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
