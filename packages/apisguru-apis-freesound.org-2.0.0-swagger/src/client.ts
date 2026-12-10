/**
 * Zero-dependency TypeScript SDK for the Freesound API v2
 * (`apisguru-apis-freesound.org-2.0.0-swagger`).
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
  { method: "GET", path: "/search/text", operationId: "searchText" },
  { method: "GET", path: "/sounds/{soundId}", operationId: "getSoundById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** A generic JSON document returned by the Freesound API. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** A sound resource as described by the OpenAPI `Sound` schema. */
export interface Sound {
  /** The sound's unique identifier. */
  readonly id?: number;
  /** The name user gave to the sound. */
  readonly name?: string;
  /** The URI for this sound on the Freesound website. */
  readonly url?: string;
}

/** Paginated text-search response (`GET /search/text`). */
export interface SearchResponse {
  readonly count?: number;
  readonly next?: string | null;
  readonly previous?: string | null;
  readonly results?: readonly Sound[];
}

/** Per-call options shared by every SDK method. */
export interface Call<Body = unknown> {
  readonly path?: PathParams;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: Body;
  readonly form?: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly raw?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Supported values of the `sort` parameter of `GET /search/text`. */
export type SearchSort =
  | "score"
  | "duration_desc"
  | "duration_asc"
  | "created_desc"
  | "created_asc"
  | "downloads_desc"
  | "downloads_asc"
  | "rating_desc"
  | "rating_asc";

/** Options for `GET /search/text`. */
export interface TextSearchOptions {
  /** The query string, e.g. `rain -thunder`. */
  readonly query?: string;
  /** Freesound filter expression, e.g. `duration:[0 TO 10]`. */
  readonly filter?: string;
  /** Result ordering (default `score`). */
  readonly sort?: SearchSort;
  /** Collapse results belonging to the same pack when `1` (default `0`). */
  readonly groupByPack?: 0 | 1;
  /** Page number, starting at 1 (default 1). */
  readonly page?: number;
  /** Results per page, maximum 150 (default 15). */
  readonly pageSize?: number;
  /** Extra query parameters forwarded verbatim. */
  readonly params?: Readonly<Record<string, QueryValue>>;
  readonly signal?: AbortSignal;
}

/** Options for `GET /sounds/{soundId}`. */
export interface SoundOptions {
  /** Identifier of the sound that needs to be fetched. */
  readonly soundId: number | string;
  /** Extra query parameters forwarded verbatim. */
  readonly params?: Readonly<Record<string, QueryValue>>;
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

const DEFAULT_BASE_URL = "http://www.freesound.org/apiv2";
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

function encodeSegment(key: string, params: PathParams): string {
  const value = params[key];
  if (value === undefined) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return String(value)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

/** Substitute `{name}` placeholders of an endpoint template, keeping `/` separators. */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) =>
    encodeSegment(key, params)
  );
}

function parseBody(text: string, ok: boolean, raw: boolean): unknown {
  if (raw || text.length === 0) {
    return text;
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
 * Typed client for the Freesound API v2.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.FREESOUND_TOKEN });
 * const page = await client.searchText({ query: "rain", pageSize: 10 });
 */
export class OrchidClient {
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
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /search/text` - search sounds by tags and metadata. */
  async searchText(options: TextSearchOptions = {}): Promise<SearchResponse> {
    return this.request<SearchResponse>("GET", "/search/text", {
      query: {
        query: options.query,
        filter: options.filter,
        sort: options.sort,
        group_by_pack: options.groupByPack,
        page: options.page,
        page_size: options.pageSize,
        ...options.params,
      },
      signal: options.signal,
    });
  }

  /** `GET /sounds/{soundId}` - details of a single sound. */
  async getSoundById(options: SoundOptions): Promise<Sound> {
    return this.request<Sound>("GET", "/sounds/{soundId}", {
      path: { soundId: options.soundId },
      query: options.params,
      signal: options.signal,
    });
  }

  /** Execute one OpenAPI operation with retries, timeouts and JSON decoding. */
  async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    return (await this.execute(method, template, call, false)) as T;
  }

  /** Execute one OpenAPI operation and return the raw response bytes. */
  async requestBinary(method: string, template: string, call: Call = {}): Promise<ArrayBuffer> {
    return (await this.execute(method, template, call, true)) as ArrayBuffer;
  }

  private async execute(
    method: string,
    template: string,
    call: Call,
    binary: boolean
  ): Promise<unknown> {
    const url = this.buildUrl(fillPath(template, call.path), call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }

        let body: string | undefined;
        if (call.form !== undefined && method !== "GET" && method !== "HEAD") {
          const form = new URLSearchParams();
          for (const [key, value] of Object.entries(call.form)) {
            if (value !== undefined && value !== null) {
              form.set(key, String(value));
            }
          }
          body = form.toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        } else if (call.body !== undefined && method !== "GET" && method !== "HEAD") {
          body = JSON.stringify(call.body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        if (binary && response.ok) {
          return await response.arrayBuffer();
        }

        const text = await response.text();
        const parsed = parseBody(text, response.ok, call.raw === true);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
        );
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
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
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
