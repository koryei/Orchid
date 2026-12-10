/**
 * Zero-dependency TypeScript SDK for the Bhagavad Gita API
 * (`apisguru-apis-bhagavadgita.io-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/v1/chapters", operationId: "getChapters" },
  { method: "GET", path: "/api/v1/chapters/{chapter_number}", operationId: "getChapter" },
  { method: "GET", path: "/api/v1/chapters/{chapter_number}/verses", operationId: "getChapterVerses" },
  {
    method: "GET",
    path: "/api/v1/chapters/{chapter_number}/verses/{verse_number}",
    operationId: "getChapterVerse",
  },
  { method: "GET", path: "/api/v1/verses", operationId: "getVerses" },
  { method: "POST", path: "/auth/oauth/token", operationId: "createAccessToken" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query language; omit for English (the API only documents Hindi). */
export type Language = "hi";

/** A chapter of the Bhagavad Gita. */
export interface Chapter {
  readonly chapter_number?: number | null;
  readonly chapter_summary?: string | null;
  readonly name?: string | null;
  readonly name_meaning?: string | null;
  readonly name_translation?: string | null;
  readonly name_transliterated?: string | null;
  readonly verses_count?: number | null;
}

/** A single verse of the Bhagavad Gita. */
export interface Verse {
  readonly chapter_number?: number | null;
  readonly meaning?: string | null;
  readonly text?: string | null;
  readonly transliteration?: string | null;
  readonly verse_number?: string | number | null;
  readonly word_meanings?: string | null;
}

/** Payload returned by `GET /api/v1/chapters`. */
export interface ChaptersResponse {
  readonly chapters?: readonly Chapter[];
}

/** Payload returned by the chapter-scoped endpoints. */
export interface ChapterResponse extends Chapter {}

/** Payload returned by `GET /api/v1/chapters/{chapter_number}/verses`. */
export interface VersesResponse {
  readonly verses?: readonly Verse[];
}

/** Payload returned by `GET /api/v1/chapters/{chapter_number}/verses/{verse_number}` and `GET /api/v1/verses`. */
export interface VerseResponse extends Verse {}

/** Payload returned by `POST /auth/oauth/token`. */
export interface TokenResponse {
  readonly access_token?: string;
  readonly token_type?: string;
  readonly scope?: string;
  readonly expires_in?: number;
}

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly code?: number;
  readonly message?: string;
}

/** Parameters shared by the read-only chapter and verse endpoints. */
export interface AuthParams {
  /** Your app's access token. */
  accessToken: string;
  /** Language to query; omit for English. */
  language?: Language;
}

/** Parameters accepted by {@link OrchidClient.getChapter}. */
export interface ChapterParams extends AuthParams {
  /** Chapter number (1-18). */
  chapterNumber: number;
}

/** Parameters accepted by {@link OrchidClient.getChapterVerse}. */
export interface ChapterVerseParams extends ChapterParams {
  /** Verse number inside the chapter. */
  verseNumber: string | number;
}

/** Parameters accepted by {@link OrchidClient.createAccessToken}. */
export interface TokenParams {
  /** Your app's client id. */
  clientId: string;
  /** Your app's client secret. */
  clientSecret: string;
  /** OAuth grant type, defaults to `client_credentials`. */
  grantType?: string;
  /** Requested resources, defaults to `verse chapter`. */
  scope?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://bhagavadgita.io`. */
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

const DEFAULT_BASE_URL = "https://bhagavadgita.io";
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

function pathSegment(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
    throw new Error("Invalid path parameter (path traversal blocked)");
  }
  return encodeURIComponent(raw);
}

/**
 * Typed client for the Bhagavad Gita API.
 *
 * @example
 * const client = new OrchidClient();
 * const chapters = await client.getChapters({ accessToken: "token" });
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

  /** `GET /api/v1/chapters` — all 18 chapters. */
  async getChapters(params: AuthParams, options: RequestOptions = {}): Promise<ChaptersResponse> {
    return this.request<ChaptersResponse>("GET", "/api/v1/chapters", this.authQuery(params), null, options);
  }

  /** `GET /api/v1/chapters/{chapter_number}` — one chapter. */
  async getChapter(params: ChapterParams, options: RequestOptions = {}): Promise<ChapterResponse> {
    const path = `/api/v1/chapters/${pathSegment(params.chapterNumber)}`;
    return this.request<ChapterResponse>("GET", path, this.authQuery(params), null, options);
  }

  /** `GET /api/v1/chapters/{chapter_number}/verses` — every verse of a chapter. */
  async getChapterVerses(params: ChapterParams, options: RequestOptions = {}): Promise<VersesResponse> {
    const path = `/api/v1/chapters/${pathSegment(params.chapterNumber)}/verses`;
    return this.request<VersesResponse>("GET", path, this.authQuery(params), null, options);
  }

  /** `GET /api/v1/chapters/{chapter_number}/verses/{verse_number}` — one verse. */
  async getChapterVerse(params: ChapterVerseParams, options: RequestOptions = {}): Promise<VerseResponse> {
    const path = `/api/v1/chapters/${pathSegment(params.chapterNumber)}/verses/${pathSegment(params.verseNumber)}`;
    return this.request<VerseResponse>("GET", path, this.authQuery(params), null, options);
  }

  /** `GET /api/v1/verses` — every verse. */
  async getVerses(params: AuthParams, options: RequestOptions = {}): Promise<VersesResponse> {
    return this.request<VersesResponse>("GET", "/api/v1/verses", this.authQuery(params), null, options);
  }

  /** `POST /auth/oauth/token` — exchange client credentials for an access token. */
  async createAccessToken(params: TokenParams, options: RequestOptions = {}): Promise<TokenResponse> {
    const form = new URLSearchParams({
      client_id: params.clientId,
      client_secret: params.clientSecret,
      grant_type: params.grantType ?? "client_credentials",
      scope: params.scope ?? "verse chapter",
    });
    return this.request<TokenResponse>("POST", "/auth/oauth/token", {}, form, options);
  }

  private authQuery(params: AuthParams): Record<string, QueryValue> {
    return { access_token: params.accessToken, language: params.language };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    form: URLSearchParams | null,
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
        if (form) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: form ? form.toString() : undefined,
          signal: controller.signal,
        });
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
