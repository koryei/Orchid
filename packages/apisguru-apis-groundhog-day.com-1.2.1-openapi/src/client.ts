/**
 * Zero-dependency TypeScript SDK for the Groundhog Day API
 * (`apisguru-apis-groundhog-day.com-1.2.1-openapi`).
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
  { method: "GET", path: "/api/v1", operationId: "root" },
  { method: "GET", path: "/api/v1/groundhogs", operationId: "groundhogs" },
  { method: "GET", path: "/api/v1/groundhogs/{slug}", operationId: "groundhog" },
  { method: "GET", path: "/api/v1/predictions", operationId: "predictions" },
  { method: "GET", path: "/api/v1/spec", operationId: "spec" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single annual prognostication. */
export interface Prediction {
  readonly year: number;
  readonly shadow: number | null;
  readonly details: string;
  readonly groundhog?: Groundhog;
}

/** A prognosticating animal and its known predictions. */
export interface Groundhog {
  readonly id: number;
  readonly slug: string;
  readonly shortname: string;
  readonly name: string;
  readonly city: string;
  readonly region: string;
  readonly country: string;
  readonly coordinates: string;
  readonly source: string;
  readonly contact: string;
  readonly currentPrediction: string;
  readonly isGroundhog: number;
  readonly type: string;
  readonly active: number;
  readonly description: string;
  readonly image: string;
  readonly predictions?: readonly Prediction[];
  readonly predictionsCount?: number;
}

/** A JSON:API-style hypermedia link. */
export interface Hyperlink {
  readonly href: string;
}

/** Links returned by the root endpoint. */
export interface RootLinks {
  readonly self: Hyperlink;
  readonly spec: Hyperlink;
  readonly groundhog: Hyperlink;
  readonly groundhogs: Hyperlink;
  readonly predictions: Hyperlink;
}

/** Payload of `GET /api/v1`. */
export interface RootResponse {
  readonly message: string;
  readonly _links?: RootLinks;
}

/** Payload of `GET /api/v1/groundhogs`. */
export interface GroundhogsResponse {
  readonly groundhogs?: readonly Groundhog[];
}

/** Payload of `GET /api/v1/groundhogs/{slug}`. */
export interface GroundhogResponse {
  readonly groundhog?: Groundhog;
}

/** Payload of `GET /api/v1/predictions`. */
export interface PredictionsResponse {
  readonly predictions?: readonly Prediction[];
}

/** Error envelope returned by the API for bad requests. */
export interface ApiErrorBody {
  readonly status?: number;
  readonly message?: string;
  readonly timestamp?: string;
}

/** Filters accepted by {@link OrchidClient.listGroundhogs}. */
export interface GroundhogListParams {
  /** Filter by country of origin (`USA` or `Canada`). */
  country?: string;
  /** `1`/`true` for actual groundhogs, `0`/`false` for other prognosticators. */
  isGroundhog?: "1" | "0" | "true" | "false";
}

/** Filters accepted by {@link OrchidClient.listPredictions}. */
export interface PredictionParams {
  /** A calendar year (minimum 1886). */
  year?: number;
}

/** Constructor options for {@link OrchidClient}. */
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

const DEFAULT_BASE_URL = "https://groundhog-day.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSlug(slug: string): string {
  if (!SLUG_PATTERN.test(slug)) {
    throw new Error(`Invalid groundhog slug: '${slug}'`);
  }
  return encodeURIComponent(slug);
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
 * Typed client for the Groundhog Day API.
 *
 * @example
 * const client = new OrchidClient();
 * const { groundhogs } = await client.listGroundhogs({ country: "Canada" });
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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

  /** `GET /api/v1` — welcome message with hypermedia links. */
  async getRoot(options: RequestOptions = {}): Promise<RootResponse> {
    return this.request<RootResponse>("GET", "/api/v1", {}, options);
  }

  /** `GET /api/v1/groundhogs` — all prognosticating animals. */
  async listGroundhogs(
    params: GroundhogListParams = {},
    options: RequestOptions = {}
  ): Promise<GroundhogsResponse> {
    return this.request<GroundhogsResponse>(
      "GET",
      "/api/v1/groundhogs",
      { country: params.country, isGroundhog: params.isGroundhog },
      options
    );
  }

  /** `GET /api/v1/groundhogs/{slug}` — one prognosticator by kebab-case slug. */
  async getGroundhog(slug: string, options: RequestOptions = {}): Promise<GroundhogResponse> {
    return this.request<GroundhogResponse>("GET", `/api/v1/groundhogs/${encodeSlug(slug)}`, {}, options);
  }

  /** `GET /api/v1/predictions` — every prediction for a given year. */
  async listPredictions(
    params: PredictionParams = {},
    options: RequestOptions = {}
  ): Promise<PredictionsResponse> {
    return this.request<PredictionsResponse>("GET", "/api/v1/predictions", { year: params.year }, options);
  }

  /** `GET /api/v1/spec` — the OpenAPI document rendered as YAML text. */
  async getSpec(options: RequestOptions = {}): Promise<string> {
    return this.requestText("GET", "/api/v1/spec", {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const { text, response } = await this.send(method, path, query, "application/json", options);
    const parsed = parseBody(text, response.ok);
    return parsed as T;
  }

  private async requestText(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<string> {
    const { text } = await this.send(method, path, query, "text/yaml", options);
    return text;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    accept: string,
    options: RequestOptions
  ): Promise<{ text: string; response: Response }> {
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
        headers.set("Accept", accept);

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return { text, response };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseBody(text, false)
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
