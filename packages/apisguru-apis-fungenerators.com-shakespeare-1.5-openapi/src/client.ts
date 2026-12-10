/**
 * Zero-dependency TypeScript SDK for the Shakespeare API v1.5
 * (`apisguru-apis-fungenerators.com-shakespeare-1.5-openapi`).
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
  { method: "GET", path: "/shakespeare/generate/insult", operationId: "get_shakespeare_generate_insult" },
  {
    method: "GET",
    path: "/shakespeare/generate/lorem-ipsum",
    operationId: "get_shakespeare_generate_lorem_ipsum",
  },
  { method: "GET", path: "/shakespeare/generate/name", operationId: "get_shakespeare_generate_name" },
  { method: "GET", path: "/shakespeare/quote", operationId: "get_shakespeare_quote" },
  { method: "GET", path: "/shakespeare/translate", operationId: "get_shakespeare_translate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Envelope metadata returned alongside every success payload. */
export interface SuccessMeta {
  readonly total?: number;
  readonly limit?: number;
  readonly start?: number;
}

/** Error body returned for unauthorized requests. */
export interface ApiErrorBody {
  readonly error?: { readonly code?: number; readonly message?: string };
}

/** Generic API envelope: `success` metadata, `contents` payload and copyright notice. */
export interface ApiEnvelope<Contents> {
  readonly success?: SuccessMeta;
  readonly contents?: Contents;
  readonly copyright?: string;
  readonly error?: { readonly code?: number; readonly message?: string };
}

/** Generated insult payload from `GET /shakespeare/generate/insult`. */
export interface InsultContents {
  readonly taunts?: readonly string[];
}

/** Generated lorem ipsum payload from `GET /shakespeare/generate/lorem-ipsum`. */
export interface LoremIpsumContents {
  readonly "lorem-ipsum"?: string;
}

/** Generated name payload from `GET /shakespeare/generate/name`. */
export interface NameContents {
  readonly variation?: string;
  readonly names?: readonly string[];
}

/** Random quote payload from `GET /shakespeare/quote`. */
export interface QuoteContents {
  readonly quote?: string;
  readonly author?: string;
}

/** Translation payload from `GET /shakespeare/translate`. */
export interface TranslateContents {
  readonly translated?: string;
  readonly text?: string;
}

/** Parameters accepted by {@link OrchidClient.generateInsult}. */
export interface InsultParams {
  /** Number of insults to generate. */
  limit?: number;
}

/** Parameters accepted by {@link OrchidClient.generateLoremIpsum}. */
export interface LoremIpsumParams {
  /** Type of element to generate: `paragraphs`, `sentences` or `words`. */
  type?: string;
  /** Number of elements to generate. */
  limit?: number;
}

/** Parameters accepted by {@link OrchidClient.generateName}. */
export interface NameParams {
  /** Name variation: `male` or `female`. */
  variation?: string;
  /** Number of names to generate. */
  limit?: number;
}

/** Parameters accepted by {@link OrchidClient.translate}. */
export interface TranslateParams {
  /** Text to translate into Shakespeare English. */
  text: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the HTTPS server of the OpenAPI document. */
  baseUrl?: string;
  /** API secret sent in the `X-Fungenerators-Api-Secret` header. */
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
const API_SECRET_HEADER = "X-Fungenerators-Api-Secret";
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

function numberParam(value: number | undefined): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid numeric parameter: ${value}`);
  }
  return Math.trunc(value);
}

/**
 * Typed client for the Shakespeare API.
 *
 * @example
 * const client = new OrchidClient({ apiSecret: process.env.FUNGENERATORS_SECRET });
 * const quote = await client.getQuote();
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

  /** `GET /shakespeare/generate/insult` — random Shakespeare style insults. */
  async generateInsult(
    params: InsultParams = {},
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<InsultContents>> {
    return this.request<ApiEnvelope<InsultContents>>(
      "GET",
      "/shakespeare/generate/insult",
      { limit: numberParam(params.limit) },
      options
    );
  }

  /** `GET /shakespeare/generate/lorem-ipsum` — Shakespeare lorem ipsum. */
  async generateLoremIpsum(
    params: LoremIpsumParams = {},
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<LoremIpsumContents>> {
    return this.request<ApiEnvelope<LoremIpsumContents>>(
      "GET",
      "/shakespeare/generate/lorem-ipsum",
      { type: params.type, limit: numberParam(params.limit) },
      options
    );
  }

  /** `GET /shakespeare/generate/name` — random Shakespearean names. */
  async generateName(
    params: NameParams = {},
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<NameContents>> {
    return this.request<ApiEnvelope<NameContents>>(
      "GET",
      "/shakespeare/generate/name",
      { variation: params.variation, limit: numberParam(params.limit) },
      options
    );
  }

  /** `GET /shakespeare/quote` — a random Shakespeare quote. */
  async getQuote(options: RequestOptions = {}): Promise<ApiEnvelope<QuoteContents>> {
    return this.request<ApiEnvelope<QuoteContents>>("GET", "/shakespeare/quote", {}, options);
  }

  /** `GET /shakespeare/translate` — English to Shakespeare English. */
  async translate(
    params: TranslateParams,
    options: RequestOptions = {}
  ): Promise<ApiEnvelope<TranslateContents>> {
    const text = params.text;
    if (typeof text !== "string" || text.length === 0) {
      throw new Error("translate requires a non-empty text parameter");
    }
    return this.request<ApiEnvelope<TranslateContents>>(
      "GET",
      "/shakespeare/translate",
      { text },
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
        headers.set("Accept", "application/json");
        if (this.apiSecret !== undefined) {
          headers.set(API_SECRET_HEADER, sanitizeHeaderValue(this.apiSecret));
        }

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
