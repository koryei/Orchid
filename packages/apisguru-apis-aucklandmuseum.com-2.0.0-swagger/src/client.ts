/**
 * Zero-dependency TypeScript SDK for the Auckland Museum API
 * (`apisguru-apis-aucklandmuseum.com-2.0.0-swagger`).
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
  { method: "GET", path: "/id/media/{path}", operationId: "get media" },
  { method: "GET", path: "/id/{identifier}", operationId: "get subject" },
  { method: "GET", path: "/search/{index}/{operation}", operationId: "get search" },
  { method: "POST", path: "/search/{index}/{operation}", operationId: "post search" },
  { method: "GET", path: "/sparql", operationId: "get sparql" },
  { method: "POST", path: "/sparql", operationId: "post sparql" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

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

const DEFAULT_BASE_URL = "https://api.aucklandmuseum.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** A generic JSON document returned by the search and SPARQL endpoints. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Elasticsearch style search response. */
export interface SearchResponse {
  readonly took?: number;
  readonly timed_out?: boolean;
  readonly hits?: {
    readonly total?: number;
    readonly max_score?: number | null;
    readonly hits?: readonly {
      readonly _index?: string;
      readonly _type?: string;
      readonly _id?: string;
      readonly _score?: number | null;
      readonly _source?: JsonValue;
    }[];
  };
  readonly aggregations?: JsonValue;
}

/** SPARQL 1.1 JSON results document. */
export interface SparqlJsonResults {
  readonly head?: { readonly vars?: readonly string[] };
  readonly results?: {
    readonly bindings?: readonly { readonly [variable: string]: JsonValue }[];
  };
}

/** Query options for the media endpoint. */
export interface MediaOptions {
  /** Media identifier, may contain `/` separated segments. */
  readonly path: string;
  /** Rendering: `original.jpg`, `original.pdf`, `thumbnail.jpg`, `standard.jpg` or `preview.jpg`. */
  readonly rendering?: string;
  readonly signal?: AbortSignal;
}

/** Query options for the subject endpoint. */
export interface SubjectOptions {
  /** Identifier path of the subject, e.g. `subject/1234`. */
  readonly identifier: string;
  /** Desired response media type (`text/html`, `application/ld+json`, `application/json`). */
  readonly accept?: string;
  readonly signal?: AbortSignal;
}

/** Query options for `GET /search/{index}/{operation}`. */
export interface SearchQuery {
  /** Elasticsearch query string parameter `q`. */
  readonly q?: string;
  /** Additional Elasticsearch query parameters forwarded verbatim. */
  readonly params?: Readonly<Record<string, QueryValue>>;
  readonly signal?: AbortSignal;
}

/** Options for `POST /search/{index}/{operation}`. */
export interface SearchBodyOptions {
  /** Elasticsearch query body. */
  readonly body?: JsonValue;
  readonly params?: Readonly<Record<string, QueryValue>>;
  readonly signal?: AbortSignal;
}

/** Options for `GET /sparql`. */
export interface SparqlOptions {
  /** The SPARQL query. */
  readonly query: string;
  /** JSON-P callback name (default `callback`). */
  readonly callback?: string;
  /** Whether to get inferred results (default `true`). */
  readonly infer?: boolean;
  /** Requested response media type. */
  readonly accept?: string;
  readonly signal?: AbortSignal;
}

/** Options for `POST /sparql` (form encoded). */
export interface SparqlFormOptions {
  readonly query: string;
  readonly infer?: boolean;
  readonly accept?: string;
  readonly signal?: AbortSignal;
}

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
 * Typed client for the Auckland Museum API.
 *
 * @example
 * const client = new OrchidClient();
 * const subject = await client.getSubject({ identifier: "subject/1234" });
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

  /** `GET /id/media/{path}` - retrieve media for Collections and Cenotaph subjects. */
  async getMedia(options: MediaOptions): Promise<ArrayBuffer> {
    return this.requestBinary("GET", "/id/media/{path}", {
      path: { path: options.path },
      query: { rendering: options.rendering },
      signal: options.signal,
    });
  }

  /** `GET /id/{identifier}` - explore details about a subject node. */
  async getSubject(options: SubjectOptions): Promise<unknown> {
    return this.request<unknown>("GET", "/id/{identifier}", {
      path: { identifier: options.identifier },
      headers: options.accept === undefined ? undefined : { Accept: options.accept },
      signal: options.signal,
    });
  }

  /** `GET /search/{index}/{operation}` - simple search queries. */
  async search(index: string, operation: string, options: SearchQuery = {}): Promise<SearchResponse> {
    return this.request<SearchResponse>("GET", "/search/{index}/{operation}", {
      path: { index, operation },
      query: { q: options.q, ...options.params },
      signal: options.signal,
    });
  }

  /** `POST /search/{index}/{operation}` - complex search queries. */
  async searchPost(
    index: string,
    operation: string,
    options: SearchBodyOptions = {}
  ): Promise<SearchResponse> {
    return this.request<SearchResponse>("POST", "/search/{index}/{operation}", {
      path: { index, operation },
      query: options.params,
      body: options.body,
      signal: options.signal,
    });
  }

  /** `GET /sparql` - execute a SPARQL query via query string. */
  async sparql(options: SparqlOptions): Promise<unknown> {
    return this.request<unknown>("GET", "/sparql", {
      query: { query: options.query, callback: options.callback, infer: options.infer },
      headers: options.accept === undefined ? undefined : { Accept: options.accept },
      signal: options.signal,
    });
  }

  /** `POST /sparql` - execute a SPARQL query via form body. */
  async sparqlPost(options: SparqlFormOptions): Promise<unknown> {
    return this.request<unknown>("POST", "/sparql", {
      form: { query: options.query, infer: options.infer },
      headers: options.accept === undefined ? undefined : { Accept: options.accept },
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
