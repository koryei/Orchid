/**
 * Zero-dependency TypeScript SDK for the Starwars Translations API
 * (`apisguru-apis-funtranslations.com-starwars-2.3-swagger`).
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
  { method: "GET", path: "/translate/cheunh", operationId: "translateCheunh" },
  { method: "GET", path: "/translate/gungan", operationId: "translateGungan" },
  { method: "GET", path: "/translate/huttese", operationId: "translateHuttese" },
  { method: "GET", path: "/translate/mandalorian", operationId: "translateMandalorian" },
  { method: "GET", path: "/translate/sith", operationId: "translateSith" },
  { method: "GET", path: "/translate/yoda", operationId: "translateYoda" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Starwars language dialects supported by this API. */
export type Dialect = "cheunh" | "gungan" | "huttese" | "mandalorian" | "sith" | "yoda";

/** Successful envelope returned by every translation endpoint. */
export interface TranslationSuccess {
  readonly total?: number;
}

/** Translated payload returned by every translation endpoint. */
export interface TranslationContents {
  readonly translated?: string;
  readonly text?: string;
  readonly translation?: string;
}

/** The result of a translation request. */
export interface TranslationResult {
  readonly success?: TranslationSuccess;
  readonly contents?: TranslationContents;
}

/** Error envelope returned by the API for unauthorized or failed requests. */
export interface ApiErrorBody {
  readonly code?: number;
  readonly message?: string;
}

/** Parameters accepted by every translation operation. */
export interface TranslateParams {
  /** Text to translate (required by the API). */
  text: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value sent as the `X-Funtranslations-Api-Secret` header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.funtranslations.com";
const API_KEY_HEADER = "X-Funtranslations-Api-Secret";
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
 * Typed client for the Starwars Translations API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.STARWARS_KEY });
 * const yoda = await client.translateYoda({ text: "Master Obiwan has lost a planet." });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET /translate/cheunh` — translate from English to Starwars cheunh. */
  async translateCheunh(params: TranslateParams, options: RequestOptions = {}): Promise<TranslationResult> {
    return this.translate("cheunh", params, options);
  }

  /** `GET /translate/gungan` — translate from English to Starwars Gungan Language. */
  async translateGungan(params: TranslateParams, options: RequestOptions = {}): Promise<TranslationResult> {
    return this.translate("gungan", params, options);
  }

  /** `GET /translate/huttese` — translate from English to Starwars Huttese Language. */
  async translateHuttese(params: TranslateParams, options: RequestOptions = {}): Promise<TranslationResult> {
    return this.translate("huttese", params, options);
  }

  /** `GET /translate/mandalorian` — translate from English to Starwars Mandalorian Language. */
  async translateMandalorian(
    params: TranslateParams,
    options: RequestOptions = {}
  ): Promise<TranslationResult> {
    return this.translate("mandalorian", params, options);
  }

  /** `GET /translate/sith` — translate from English to Sith Speak. */
  async translateSith(params: TranslateParams, options: RequestOptions = {}): Promise<TranslationResult> {
    return this.translate("sith", params, options);
  }

  /** `GET /translate/yoda` — translate from English to Yoda Speak. */
  async translateYoda(params: TranslateParams, options: RequestOptions = {}): Promise<TranslationResult> {
    return this.translate("yoda", params, options);
  }

  /** Dispatch a translation request for one dialect. */
  async translate(
    dialect: Dialect,
    params: TranslateParams,
    options: RequestOptions = {}
  ): Promise<TranslationResult> {
    if (typeof params.text !== "string" || params.text.length === 0) {
      throw new Error("text is required");
    }
    return this.request<TranslationResult>("GET", `/translate/${dialect}`, { text: params.text }, options);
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
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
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
