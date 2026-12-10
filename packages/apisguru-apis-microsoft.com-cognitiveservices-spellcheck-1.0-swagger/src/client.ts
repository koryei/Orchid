/**
 * Zero-dependency TypeScript SDK for the Bing Spell Check API (v7).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type SpellCheckMode = "proof" | "spell";

export type ActionType = "Edit" | "Load";

export type FlaggedTokenType = "UnknownToken" | "RepeatedToken";

export interface SpellingTokenSuggestion {
  suggestion: string;
  score?: number;
  pingUrlSuffix?: string;
}

export interface SpellingFlaggedToken {
  offset: number;
  token: string;
  type: FlaggedTokenType;
  suggestions?: SpellingTokenSuggestion[];
  pingUrlSuffix?: string;
}

export interface ResponseBase {
  _type: string;
}

export interface Identifiable extends ResponseBase {
  id?: string;
}

export interface Response extends Identifiable {}

export interface Answer extends Response {}

export interface SpellCheck extends Answer {
  flaggedTokens: SpellingFlaggedToken[];
}

export interface ErrorInfo {
  code: string;
  message: string;
  subCode?: string;
  moreDetails?: string;
  parameter?: string;
  value?: string;
}

export interface ErrorResponse extends Response {
  errors: ErrorInfo[];
}

export interface SpellCheckQuery {
  /** The text string to check for spelling and grammar errors (required). */
  text: string;
  /** Context text placed before the checked string. */
  preContextText?: string;
  /** Context text placed after the checked string. */
  postContextText?: string;
  /** The type of spelling and grammar checks to perform. Defaults to proof. */
  mode?: SpellCheckMode;
  /** Market where the results come from, for example en-US. */
  market?: string;
  /** Two character country code; only "us" is supported. */
  countryCode?: string;
  /** Language used for user interface strings, for example en. */
  setLang?: string;
  /** Whether the request comes from an interactive session or a page load. */
  actionType?: ActionType;
  /** Unique name of the calling app, when registered with Bing. */
  appName?: string;
  /** Unique name of the device issuing the request. */
  clientMachineName?: string;
  /** Unique identifier of the document the text belongs to. */
  docId?: string;
  /** Unique identifier of the user session. */
  sessionId?: string;
  /** Unique identifier of the user. */
  userId?: string;
}

export interface SpellCheckHeaders {
  /** Response media type, for example application/json or application/ld+json. */
  accept?: string;
  /** Comma separated list of languages for user interface strings. */
  acceptLanguage?: string;
  /** Set to no-cache to bypass cached Bing content. */
  pragma?: string;
  /** User agent string of the originating request. */
  userAgent?: string;
  /** Bing client identifier used to keep flight assignments consistent. */
  clientId?: string;
  /** IPv4 or IPv6 address of the client device. */
  clientIp?: string;
  /** Semicolon delimited key/value pairs describing the client location. */
  location?: string;
}

export interface SpellCheckParams extends SpellCheckQuery, SpellCheckHeaders {
  /** Cognitive Services subscription key (Ocp-Apim-Subscription-Key). */
  subscriptionKey?: string;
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
  { method: "POST", path: "/spellcheck", operationId: "SpellChecker" },
];

const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bing/v7.0";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SpellCheckClient {
  private readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    extraHeaders: Record<string, string | undefined>,
    retry: RetryOptions = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    const maxRetries = retry.maxRetries ?? this.maxRetries;
    const baseDelayMs = retry.baseDelayMs ?? this.baseDelayMs;
    const timeoutMs = retry.timeoutMs ?? this.timeoutMs;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(extraHeaders)) {
        if (value !== undefined && value !== "") {
          headers.set(key, sanitizeHeaderValue(value));
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
        if (retryable && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < maxRetries) {
          await delay(baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /**
   * Perform contextual grammar and spell checking on a text string.
   * POST /spellcheck
   */
  async spellCheck(params: SpellCheckParams, options: RetryOptions = {}): Promise<SpellCheck> {
    if (!params.text) {
      throw new Error("text is required");
    }
    const subscriptionKey = params.subscriptionKey ?? this.subscriptionKey;
    if (!subscriptionKey) {
      throw new Error("subscriptionKey is required");
    }
    const query: Record<string, string | undefined> = {
      Text: params.text,
      PreContextText: params.preContextText,
      PostContextText: params.postContextText,
      Mode: params.mode,
      mkt: params.market,
      cc: params.countryCode,
      SetLang: params.setLang,
      ActionType: params.actionType,
      AppName: params.appName,
      ClientMachineName: params.clientMachineName,
      DocId: params.docId,
      SessionId: params.sessionId,
      UserId: params.userId,
    };
    const headers: Record<string, string | undefined> = {
      "Ocp-Apim-Subscription-Key": subscriptionKey,
      "X-BingApis-SDK": "true",
      Accept: params.accept,
      "Accept-Language": params.acceptLanguage,
      Pragma: params.pragma,
      "User-Agent": params.userAgent,
      "X-MSEdge-ClientID": params.clientId,
      "X-MSEdge-ClientIP": params.clientIp,
      "X-Search-Location": params.location,
    };
    return this.request<SpellCheck>("POST", "/spellcheck", query, headers, options);
  }
}

export function createClient(options: ClientOptions = {}): SpellCheckClient {
  return new SpellCheckClient(options);
}
