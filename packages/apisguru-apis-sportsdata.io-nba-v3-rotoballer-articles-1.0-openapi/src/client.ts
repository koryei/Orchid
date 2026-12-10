/**
 * Zero-dependency TypeScript SDK for the SportsDataIO NBA v3 RotoBaller Articles API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface PlayerInfo {
  Name?: string | null;
  PlayerID?: number;
  Position?: string | null;
  Team?: string | null;
  TeamID?: number;
}

export interface Article {
  ArticleID?: number;
  Author?: string | null;
  Content?: string | null;
  Players?: PlayerInfo[];
  Source?: string | null;
  TermsOfUse?: string | null;
  Title?: string | null;
  Updated?: string | null;
  Url?: string | null;
}

/** Desired response format. Valid entries are `xml` or `json`. */
export type ResponseFormat = "xml" | "json";

export interface ArticlesParams {
  format?: ResponseFormat;
  subscriptionKey?: string;
}

export interface ArticlesByDateParams extends ArticlesParams {
  date: string;
}

export interface ArticlesByPlayerParams extends ArticlesParams {
  playerId: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  subscriptionKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/{format}/RotoBallerArticles", operationId: "RotoballerArticles" },
  {
    method: "GET",
    path: "/{format}/RotoBallerArticlesByDate/{date}",
    operationId: "RotoballerArticlesByDate",
  },
  {
    method: "GET",
    path: "/{format}/RotoBallerArticlesByPlayerID/{playerid}",
    operationId: "RotoballerArticlesByPlayer",
  },
];

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nba/articles-rotoballer";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function buildPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}"`);
    }
    return encodeSegment(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function resolveFormat(format: ResponseFormat | undefined): ResponseFormat {
  if (format === undefined) return "json";
  if (format !== "json" && format !== "xml") {
    throw new Error(`Unsupported response format: ${String(format)}`);
  }
  return format;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class RotoBallerArticlesClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly subscriptionKey: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.subscriptionKey = options.subscriptionKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    pathTemplate: string,
    pathParams: Record<string, string>,
    subscriptionKey: string | undefined
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, buildPath(pathTemplate, pathParams), {});
    const key = subscriptionKey ?? this.subscriptionKey;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      if (key !== undefined && key !== "") {
        headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(key));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** RotoBaller Articles (GET /{format}/RotoBallerArticles). */
  async listArticles(params: ArticlesParams = {}): Promise<Article[]> {
    return this.request<Article[]>(
      "/{format}/RotoBallerArticles",
      { format: resolveFormat(params.format) },
      params.subscriptionKey
    );
  }

  /** RotoBaller Articles by Date (GET /{format}/RotoBallerArticlesByDate/{date}). */
  async listArticlesByDate(params: ArticlesByDateParams): Promise<Article[]> {
    if (!params.date) {
      throw new Error("date is required");
    }
    return this.request<Article[]>(
      "/{format}/RotoBallerArticlesByDate/{date}",
      { format: resolveFormat(params.format), date: params.date },
      params.subscriptionKey
    );
  }

  /** RotoBaller Articles by Player (GET /{format}/RotoBallerArticlesByPlayerID/{playerid}). */
  async listArticlesByPlayer(params: ArticlesByPlayerParams): Promise<Article[]> {
    if (!params.playerId) {
      throw new Error("playerId is required");
    }
    return this.request<Article[]>(
      "/{format}/RotoBallerArticlesByPlayerID/{playerid}",
      { format: resolveFormat(params.format), playerid: params.playerId },
      params.subscriptionKey
    );
  }
}

export function createClient(options: ClientOptions = {}): RotoBallerArticlesClient {
  return new RotoBallerArticlesClient(options);
}
