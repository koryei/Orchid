/**
 * Zero-dependency TypeScript SDK for the Fun Generators Pirates API
 * (`apisguru-apis-fungenerators.com-pirate-1.5-openapi`).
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
  { method: "GET", path: "/pirate/generate/insult", operationId: "get_pirate_generate_insult" },
  { method: "GET", path: "/pirate/generate/lorem-ipsum", operationId: "get_pirate_generate_lorem_ipsum" },
  { method: "GET", path: "/pirate/generate/name", operationId: "get_pirate_generate_name" },
  { method: "GET", path: "/pirate/translate", operationId: "get_pirate_translate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON payload returned by the API. */
export type PiratePayload = Record<string, unknown>;

/** Parameters accepted by {@link OrchidClient.generateInsult}. */
export interface LimitParams {
  /** Number of items to generate. */
  limit?: number;
}

/** Parameters accepted by {@link OrchidClient.generateLoremIpsum}. */
export interface LoremIpsumParams {
  /** Element type: `paragraphs`, `sentences` or `words`. */
  type?: "paragraphs" | "sentences" | "words";
  /** Number of elements to generate. */
  limit?: number;
}

/** Parameters accepted by {@link OrchidClient.generateName}. */
export interface NameParams {
  /** Name variation: `male` or `female`. */
  variation?: "male" | "female";
  /** Number of names to generate. */
  limit?: number;
}

/** Parameters accepted by {@link OrchidClient.translate}. */
export interface TranslateParams {
  /** English text to translate into pirate lingo. */
  text: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.fungenerators.com`. */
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

function toQueryValue(value: string | number | undefined): QueryValue {
  return value === undefined ? undefined : value;
}

/** Typed client for the Fun Generators Pirates API. */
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

  /** `GET /pirate/generate/insult` — random pirate insults. */
  async generateInsult(params: LimitParams = {}, options: RequestOptions = {}): Promise<PiratePayload> {
    return this.request<PiratePayload>("GET", "/pirate/generate/insult", { limit: toQueryValue(params.limit) }, options);
  }

  /** `GET /pirate/generate/lorem-ipsum` — pirate lorem ipsum filler text. */
  async generateLoremIpsum(
    params: LoremIpsumParams = {},
    options: RequestOptions = {}
  ): Promise<PiratePayload> {
    return this.request<PiratePayload>(
      "GET",
      "/pirate/generate/lorem-ipsum",
      { type: toQueryValue(params.type), limit: toQueryValue(params.limit) },
      options
    );
  }

  /** `GET /pirate/generate/name` — random pirate names. */
  async generateName(params: NameParams = {}, options: RequestOptions = {}): Promise<PiratePayload> {
    return this.request<PiratePayload>(
      "GET",
      "/pirate/generate/name",
      { variation: toQueryValue(params.variation), limit: toQueryValue(params.limit) },
      options
    );
  }

  /** `GET /pirate/translate` — translate English text into pirate lingo. */
  async translate(params: TranslateParams, options: RequestOptions = {}): Promise<PiratePayload> {
    return this.request<PiratePayload>(
      "GET",
      "/pirate/translate",
      { text: params.text },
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
