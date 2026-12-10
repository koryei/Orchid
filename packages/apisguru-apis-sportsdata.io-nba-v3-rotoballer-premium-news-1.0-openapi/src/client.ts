/**
 * Zero-dependency TypeScript SDK for the NBA v3 RotoBaller Premium News API
 * (`apisguru-apis-sportsdata.io-nba-v3-rotoballer-premium-news-1.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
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

/** Response encoding accepted by the `format` path parameter. */
export type NewsFormat = "json" | "xml";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A single premium news item as described by the `News` schema. */
export interface News {
  readonly Author?: string | null;
  readonly Categories?: string | null;
  readonly Content?: string | null;
  readonly NewsID: number;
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

/** Decoded payload: a JSON news array, or the raw XML document. */
export type NewsPayload = readonly News[] | string;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first `https` server of the OpenAPI document. */
  baseUrl?: string;
  /** Value sent in the `Ocp-Apim-Subscription-Key` header. */
  subscriptionKey?: string;
  /** Value sent as the `key` query parameter. */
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

/** Shared parameters for every news operation. */
export interface FormatParams {
  /** Response encoding, defaults to `json`. */
  format?: NewsFormat;
}

/** Parameters accepted by {@link OrchidClient.premiumNewsByDate}. */
export interface PremiumNewsByDateParams extends FormatParams {
  /** News date, e.g. `2017-JUL-31`. */
  date: string;
}

/** Parameters accepted by {@link OrchidClient.premiumNewsByPlayer}. */
export interface PremiumNewsByPlayerParams extends FormatParams {
  /** Unique FantasyData player id, e.g. `10000507`. */
  playerid: string;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nba/news-rotoballer";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\\/\u0000-\u001f]/.test(value) || value === "." || value === "..") {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/** Substitute `{name}` placeholders of an OpenAPI path template. */
export function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  const filled = template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return pathSegment(value);
  });
  if (/[{}]/.test(filled)) {
    throw new Error(`Unresolved path template: ${template}`);
  }
  return filled;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.includes("json") || /^[[{]/.test(text.trim());
  if (!looksJson) {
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
 * Typed client for the NBA v3 RotoBaller Premium News API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.API_KEY });
 * const news = await client.premiumNewsByDate({ date: "2017-JUL-31" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, string | undefined>>): URL {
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, value);
      }
    }
    return url;
  }

  /** `GET /{format}/RotoBallerPremiumNews` — every premium news item. */
  async premiumNews(params: FormatParams = {}, options: RequestOptions = {}): Promise<NewsPayload> {
    return this.request<NewsPayload>("/{format}/RotoBallerPremiumNews", { format: params.format ?? "json" }, options);
  }

  /** `GET /{format}/RotoBallerPremiumNewsByDate/{date}` — premium news for one date. */
  async premiumNewsByDate(params: PremiumNewsByDateParams, options: RequestOptions = {}): Promise<NewsPayload> {
    return this.request<NewsPayload>(
      "/{format}/RotoBallerPremiumNewsByDate/{date}",
      { format: params.format ?? "json", date: params.date },
      options
    );
  }

  /** `GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}` — premium news for one player. */
  async premiumNewsByPlayer(params: PremiumNewsByPlayerParams, options: RequestOptions = {}): Promise<NewsPayload> {
    return this.request<NewsPayload>(
      "/{format}/RotoBallerPremiumNewsByPlayerID/{playerid}",
      { format: params.format ?? "json", playerid: params.playerid },
      options
    );
  }

  private async request<T>(
    template: string,
    params: Readonly<Record<string, string>>,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, { key: this.apiKey });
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
        if (this.subscriptionKey !== undefined) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.subscriptionKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
