/**
 * Zero-dependency TypeScript SDK for the Moon API served through RapidAPI
 * (`apisguru-apis-rapidapi.com-1.0.0-openapi`).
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
  { method: "GET", path: "/advanced", operationId: "getAdvancedMoonPhaseData" },
  { method: "GET", path: "/basic", operationId: "getBasicMoonPhaseData" },
  { method: "GET", path: "/calendar", operationId: "getLunarCalendar" },
  { method: "GET", path: "/emoji", operationId: "getEmojiOfMoonPhase" },
  { method: "GET", path: "/plain-text", operationId: "getPlainTextMoonPhaseData" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object payload returned by the Moon API. */
export type JsonObject = Record<string, unknown>;

/** Compact summary returned by `GET /basic`. */
export interface BasicMoonPhase {
  readonly phase_name?: string;
  readonly stage?: string;
  readonly days_until_next_full_moon?: number;
  readonly days_until_next_new_moon?: number;
  readonly [key: string]: unknown;
}

/** Detailed payload returned by `GET /advanced`. */
export interface AdvancedMoonPhase {
  readonly datestamp?: string;
  readonly timestamp?: number;
  readonly moon?: JsonObject;
  readonly moon_phases?: JsonObject;
  readonly sun?: JsonObject;
  readonly [key: string]: unknown;
}

/** Constructor options for {@link MoonApiClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** RapidAPI subscription key sent as `X-Rapidapi-Key`. */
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

/** Query options shared by the filterable endpoints. */
export interface FilterOptions {
  /** Comma-separated list of keys, e.g. `moon.phase_name,moon.stage`. */
  filters?: string;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://moon-phase.p.rapidapi.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const API_KEY_HEADER = "X-Rapidapi-Key";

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

/**
 * Typed client for the Moon API.
 *
 * @example
 * const client = new MoonApiClient({ apiKey: "..." });
 * const phase = await client.getBasicMoonPhaseData();
 */
export class MoonApiClient {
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
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /advanced` — advanced moon phase data, optionally filtered. */
  async getAdvancedMoonPhaseData(
    options: FilterOptions & RequestOptions = {}
  ): Promise<AdvancedMoonPhase> {
    const text = await this.request("/advanced", { filters: options.filters }, options.signal);
    return this.parseJson<AdvancedMoonPhase>(text, "/advanced");
  }

  /** `GET /basic` — compact moon phase summary. */
  async getBasicMoonPhaseData(options: RequestOptions = {}): Promise<BasicMoonPhase> {
    const text = await this.request("/basic", undefined, options.signal);
    return this.parseJson<BasicMoonPhase>(text, "/basic");
  }

  /** `GET /calendar` — lunar calendar for the current year as markdown. */
  async getLunarCalendar(options: FilterOptions & RequestOptions = {}): Promise<string> {
    return this.request("/calendar", { filters: options.filters }, options.signal);
  }

  /** `GET /emoji` — emoji of the current moon phase. */
  async getEmojiOfMoonPhase(options: RequestOptions = {}): Promise<string> {
    return this.request("/emoji", undefined, options.signal);
  }

  /** `GET /plain-text` — plain text name of the current moon phase. */
  async getPlainTextMoonPhaseData(options: RequestOptions = {}): Promise<string> {
    return this.request("/plain-text", undefined, options.signal);
  }

  private parseJson<T>(text: string, path: string): T {
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError(`Malformed JSON response for ${path}`, 200, text);
    }
  }

  private async request(
    path: string,
    query: Record<string, QueryValue> | undefined,
    signal: AbortSignal | undefined
  ): Promise<string> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
        }

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, text);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new MoonApiClient(options)`. */
export function createClient(options: ClientOptions = {}): MoonApiClient {
  return new MoonApiClient(options);
}
