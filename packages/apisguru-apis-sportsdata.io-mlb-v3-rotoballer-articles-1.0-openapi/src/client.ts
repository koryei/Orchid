/**
 * Zero-dependency TypeScript SDK for the MLB v3 RotoBaller Articles API
 * (`apisguru-apis-sportsdata.io-mlb-v3-rotoballer-articles-1.0-openapi`).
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
  { method: "GET", path: "/{format}/RotoBallerArticles", operationId: "RotoballerArticles" },
  { method: "GET", path: "/{format}/RotoBallerArticlesByDate/{date}", operationId: "RotoballerArticlesByDate" },
  {
    method: "GET",
    path: "/{format}/RotoBallerArticlesByPlayerID/{playerid}",
    operationId: "RotoballerArticlesByPlayer",
  },
];

/** Desired response format accepted by the `{format}` path parameter. */
export type ResponseFormat = "xml" | "json";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A player referenced by an article. */
export interface PlayerInfo {
  readonly PlayerID: number;
  readonly Name?: string | null;
  readonly TeamID?: number | null;
  readonly Team?: string | null;
  readonly Position?: string | null;
}

/** A RotoBaller article. */
export interface Article {
  readonly ArticleID: number;
  readonly Title?: string | null;
  readonly Source?: string | null;
  readonly Updated?: string | null;
  readonly Content?: string | null;
  readonly Url?: string | null;
  readonly TermsOfUse?: string | null;
  readonly Author?: string | null;
  readonly Players?: readonly PlayerInfo[] | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Shared parameters for every article endpoint. */
export interface ArticlesParams {
  /** Desired response format (default `json`). */
  format?: ResponseFormat;
}

/** Parameters accepted by {@link OrchidClient.getArticlesByDate}. */
export interface ArticlesByDateParams extends ArticlesParams {
  /** The date of the news, e.g. `2017-JUL-31`. */
  date: string;
}

/** Parameters accepted by {@link OrchidClient.getArticlesByPlayerId}. */
export interface ArticlesByPlayerIdParams extends ArticlesParams {
  /** Unique FantasyData player id, e.g. `10000507`. */
  playerid: string | number;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/mlb/articles-rotoballer";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSafePath(path: string): void {
  for (const segment of path.split("/")) {
    const decoded = (() => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    })();
    if (decoded === ".." || decoded === "." || decoded.includes("\\") || decoded.includes("\0")) {
      throw new Error("Invalid path segment");
    }
  }
}

function encodeSegment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.includes("..") || encoded.includes("/") || encoded.includes("\\")) {
    throw new Error("Invalid path segment");
  }
  return encoded;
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
 * Typed client for the MLB v3 RotoBaller Articles API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const articles = await client.getArticles();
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
    assertSafePath(path);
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

  /** `GET /{format}/RotoBallerArticles` — all RotoBaller articles. */
  async getArticles(params: ArticlesParams = {}, options: RequestOptions = {}): Promise<Article[]> {
    const format = params.format ?? "json";
    return this.request<Article[]>("GET", `/${encodeSegment(format)}/RotoBallerArticles`, options);
  }

  /** `GET /{format}/RotoBallerArticlesByDate/{date}` — articles published on a date. */
  async getArticlesByDate(
    params: ArticlesByDateParams,
    options: RequestOptions = {}
  ): Promise<Article[]> {
    const format = params.format ?? "json";
    return this.request<Article[]>(
      "GET",
      `/${encodeSegment(format)}/RotoBallerArticlesByDate/${encodeSegment(params.date)}`,
      options
    );
  }

  /** `GET /{format}/RotoBallerArticlesByPlayerID/{playerid}` — articles about a player. */
  async getArticlesByPlayerId(
    params: ArticlesByPlayerIdParams,
    options: RequestOptions = {}
  ): Promise<Article[]> {
    const format = params.format ?? "json";
    return this.request<Article[]>(
      "GET",
      `/${encodeSegment(format)}/RotoBallerArticlesByPlayerID/${encodeSegment(String(params.playerid))}`,
      options
    );
  }

  private async request<T>(method: string, path: string, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.apiKey !== undefined) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.apiKey));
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
