/**
 * Zero-dependency TypeScript SDK for the Fun Generators Taunt API
 * (`apisguru-apis-fungenerators.com-taunt-1.5-swagger`).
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
  { method: "GET", path: "/taunt/categories", operationId: "get_/taunt/categories" },
  { method: "GET", path: "/taunt/generate", operationId: "get_/taunt/generate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One taunt generation category. */
export interface TauntCategory {
  readonly name: string;
  readonly title?: string;
  readonly description?: string;
}

/** Pagination metadata returned alongside the category list. */
export interface CategoriesSuccess {
  readonly total?: string | number | null;
  readonly start?: number | null;
  readonly limit?: number | null;
}

/** Response of `GET /taunt/categories`. */
export interface CategoriesResult {
  readonly success?: CategoriesSuccess;
  readonly contents?: readonly (readonly TauntCategory[])[];
  readonly copyright?: string;
}

/** Taunts generated for one category. */
export interface GeneratedTaunts {
  readonly category?: string;
  readonly taunts?: readonly string[];
}

/** Response of `GET /taunt/generate`. */
export interface GenerateResult {
  readonly success?: { readonly total?: number | null; readonly limit?: number | null };
  readonly contents?: GeneratedTaunts;
  readonly copyright?: string;
}

/** Error envelope returned by the API for unauthorized access. */
export interface ApiErrorBody {
  readonly error?: { readonly code?: number; readonly message?: string };
}

/** Parameters accepted by {@link OrchidClient.getTauntCategories}. */
export interface CategoriesParams {
  /** Offset of the first category to return. */
  start?: number;
  /** Maximum number of categories to return. */
  limit?: number;
}

/** Parameters accepted by {@link OrchidClient.generateTaunts}. */
export interface GenerateParams {
  /** Category to generate taunts from (required by the API). */
  category: string;
  /** Number of taunts to generate (max 5-10 depending on the plan). */
  limit?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API secret sent as the `X-Fungenerators-Api-Secret` header. */
  apiSecret?: string;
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

const DEFAULT_BASE_URL = "https://api.fungenerators.com";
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

/**
 * Typed client for the Fun Generators Taunt API.
 *
 * @example
 * const client = new OrchidClient({ apiSecret: process.env.TAUNT_API_SECRET });
 * const categories = await client.getTauntCategories({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiSecret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiSecret = options.apiSecret;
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

  /** `GET /taunt/categories` — available taunt generation categories. */
  async getTauntCategories(
    params: CategoriesParams = {},
    options: RequestOptions = {}
  ): Promise<CategoriesResult> {
    return this.request<CategoriesResult>(
      "GET",
      "/taunt/categories",
      { start: params.start, limit: params.limit },
      options
    );
  }

  /** `GET /taunt/generate` — generate taunts for a category. */
  async generateTaunts(params: GenerateParams, options: RequestOptions = {}): Promise<GenerateResult> {
    return this.request<GenerateResult>(
      "GET",
      "/taunt/generate",
      { category: params.category, limit: params.limit },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.apiSecret !== undefined) {
          headers.set("X-Fungenerators-Api-Secret", sanitizeHeaderValue(this.apiSecret));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
