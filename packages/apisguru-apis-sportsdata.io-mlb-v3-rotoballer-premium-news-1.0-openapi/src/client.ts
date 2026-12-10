/**
 * Zero-dependency TypeScript SDK for the MLB v3 RotoBaller Premium News API
 * (`apisguru-apis-sportsdata.io-mlb-v3-rotoballer-premium-news-1.0-openapi`).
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
  { method: "GET", path: "/{format}/RotoBallerPremiumNews", operationId: "PremiumNews" },
  { method: "GET", path: "/{format}/RotoBallerPremiumNewsByDate/{date}", operationId: "PremiumNewsByDate" },
  {
    method: "GET",
    path: "/{format}/RotoBallerPremiumNewsByPlayerID/{playerid}",
    operationId: "PremiumNewsByPlayer",
  },
];

/** Response serialization accepted by the `{format}` path parameter. */
export type ResponseFormat = "xml" | "json";

/** A single RotoBaller premium news item (`components.schemas.News`). */
export interface News {
  readonly Author?: string | null;
  readonly Categories?: string | null;
  readonly Content?: string | null;
  readonly NewsID?: number | null;
  readonly OriginalSource?: string | null;
  readonly OriginalSourceUrl?: string | null;
  readonly PlayerID?: number | null;
  readonly PlayerID2?: number | null;
  readonly Source?: string | null;
  readonly Team?: string | null;
  readonly Team2?: string | null;
  readonly TeamID?: number | null;
  readonly TeamID2?: number | null;
  readonly TermsOfUse?: string | null;
  readonly TimeAgo?: string | null;
  readonly Title?: string | null;
  readonly Updated?: string | null;
  readonly Url?: string | null;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the HTTPS server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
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

/** Shared options for the news endpoints. */
export interface NewsParams {
  /** Desired response format (default `json`). */
  format?: ResponseFormat;
  /** Alternative subscription key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/mlb/news-rotoballer";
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

function segment(value: string, name: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(trimmed);
}

/**
 * Typed client for the MLB v3 RotoBaller Premium News API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const news = await client.premiumNews();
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

  /** `GET /{format}/RotoBallerPremiumNews` — latest premium news. */
  premiumNews(params: NewsParams = {}, options: RequestOptions = {}): Promise<News[]> {
    const format = params.format ?? "json";
    return this.request<News[]>("GET", `/${segment(format, "format")}/RotoBallerPremiumNews`, params, options);
  }

  /** `GET /{format}/RotoBallerPremiumNewsByDate/{date}` — premium news for one date. */
  premiumNewsByDate(date: string, params: NewsParams = {}, options: RequestOptions = {}): Promise<News[]> {
    const format = params.format ?? "json";
    return this.request<News[]>(
      "GET",
      `/${segment(format, "format")}/RotoBallerPremiumNewsByDate/${segment(date, "date")}`,
      params,
      options
    );
  }

  /** `GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}` — premium news for one player. */
  premiumNewsByPlayer(playerid: string | number, params: NewsParams = {}, options: RequestOptions = {}): Promise<News[]> {
    const format = params.format ?? "json";
    return this.request<News[]>(
      "GET",
      `/${segment(format, "format")}/RotoBallerPremiumNewsByPlayerID/${segment(String(playerid), "playerid")}`,
      params,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    params: NewsParams,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { key: params.apiKey });
    const subscriptionKey = this.apiKey ?? params.apiKey;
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
        if (subscriptionKey !== undefined && subscriptionKey.length > 0) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(subscriptionKey));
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
