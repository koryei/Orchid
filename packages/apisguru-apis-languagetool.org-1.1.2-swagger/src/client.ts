/**
 * Zero-dependency TypeScript SDK for the LanguageTool API (v1.1.2).
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface DetectedLanguage {
  code?: string;
  name?: string;
}

export interface CheckedLanguage {
  code?: string;
  name?: string;
  detectedLanguage?: DetectedLanguage;
}

export interface MatchContext {
  text?: string;
  offset?: number;
  length?: number;
}

export interface RuleCategory {
  id?: string;
  name?: string;
}

export interface RuleUrl {
  value?: string;
}

export interface MatchRule {
  id?: string;
  description?: string;
  issueType?: string;
  subId?: string;
  category?: RuleCategory;
  urls?: RuleUrl[];
}

export interface Replacement {
  value?: string;
}

export interface CheckMatch {
  message?: string;
  shortMessage?: string;
  offset?: number;
  length?: number;
  replacements?: Replacement[];
  context?: MatchContext;
  sentence?: string;
  rule?: MatchRule;
}

export interface SoftwareInfo {
  name?: string;
  version?: string;
  buildDate?: string;
  apiVersion?: number;
  premium?: boolean;
  status?: string;
}

export interface CheckResult {
  language?: CheckedLanguage;
  matches?: CheckMatch[];
  software?: SoftwareInfo;
}

export interface SupportedLanguage {
  name?: string;
  code?: string;
  longCode?: string;
}

export interface WordsResult {
  words?: string[];
}

export interface AddWordResult {
  added?: boolean;
}

export interface DeleteWordResult {
  deleted?: boolean;
}

export type CheckLevel = "default" | "picky";

export interface CheckParams {
  language: string;
  text?: string;
  data?: string;
  username?: string;
  apiKey?: string;
  dicts?: string;
  motherTongue?: string;
  preferredVariants?: string;
  enabledRules?: string;
  disabledRules?: string;
  enabledCategories?: string;
  disabledCategories?: string;
  enabledOnly?: boolean;
  level?: CheckLevel;
}

export interface ListWordsParams {
  username: string;
  apiKey: string;
  offset?: number;
  limit?: number;
  dicts?: string;
}

export interface AddWordParams {
  word: string;
  username: string;
  apiKey: string;
  dict?: string;
}

export interface DeleteWordParams {
  word: string;
  username: string;
  apiKey: string;
  dict?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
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
  { method: "POST", path: "/check", operationId: "checkText" },
  { method: "GET", path: "/languages", operationId: "listLanguages" },
  { method: "GET", path: "/words", operationId: "listWords" },
  { method: "POST", path: "/words/add", operationId: "addWord" },
  { method: "POST", path: "/words/delete", operationId: "deleteWord" },
];

const DEFAULT_BASE_URL = "https://api.languagetoolplus.com/v2";

type QueryValue = string | number | boolean | undefined;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function encodeForm(fields: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }
  return params.toString();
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

interface RequestSpec {
  method: string;
  path: string;
  query?: Record<string, QueryValue>;
  form?: Record<string, QueryValue>;
}

export class LanguageToolClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const url = buildUrl(this.baseUrl, spec.path, spec.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let body: string | undefined;
      if (spec.form) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        body = encodeForm(spec.form);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        const response = await this.fetchFn(url, init);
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

  /** Check a text for style and grammar issues (POST /check). */
  async checkText(params: CheckParams): Promise<CheckResult> {
    if (!params.language) {
      throw new Error("language is required");
    }
    if (params.text === undefined && params.data === undefined) {
      throw new Error("either text or data is required");
    }
    return this.request<CheckResult>({
      method: "POST",
      path: "/check",
      form: {
        text: params.text,
        data: params.data,
        language: params.language,
        username: params.username,
        apiKey: params.apiKey,
        dicts: params.dicts,
        motherTongue: params.motherTongue,
        preferredVariants: params.preferredVariants,
        enabledRules: params.enabledRules,
        disabledRules: params.disabledRules,
        enabledCategories: params.enabledCategories,
        disabledCategories: params.disabledCategories,
        enabledOnly: params.enabledOnly,
        level: params.level,
      },
    });
  }

  /** Get a list of supported languages (GET /languages). */
  async listLanguages(): Promise<SupportedLanguage[]> {
    return this.request<SupportedLanguage[]>({ method: "GET", path: "/languages" });
  }

  /** List words in the user's personal dictionaries (GET /words). */
  async listWords(params: ListWordsParams): Promise<WordsResult> {
    if (!params.username) {
      throw new Error("username is required");
    }
    if (!params.apiKey) {
      throw new Error("apiKey is required");
    }
    return this.request<WordsResult>({
      method: "GET",
      path: "/words",
      query: {
        offset: params.offset,
        limit: params.limit,
        username: params.username,
        apiKey: params.apiKey,
        dicts: params.dicts,
      },
    });
  }

  /** Add a word to one of the user's personal dictionaries (POST /words/add). */
  async addWord(params: AddWordParams): Promise<AddWordResult> {
    if (!params.word) {
      throw new Error("word is required");
    }
    if (!params.username) {
      throw new Error("username is required");
    }
    if (!params.apiKey) {
      throw new Error("apiKey is required");
    }
    return this.request<AddWordResult>({
      method: "POST",
      path: "/words/add",
      form: {
        word: params.word,
        username: params.username,
        apiKey: params.apiKey,
        dict: params.dict,
      },
    });
  }

  /** Remove a word from one of the user's personal dictionaries (POST /words/delete). */
  async deleteWord(params: DeleteWordParams): Promise<DeleteWordResult> {
    if (!params.word) {
      throw new Error("word is required");
    }
    if (!params.username) {
      throw new Error("username is required");
    }
    if (!params.apiKey) {
      throw new Error("apiKey is required");
    }
    return this.request<DeleteWordResult>({
      method: "POST",
      path: "/words/delete",
      form: {
        word: params.word,
        username: params.username,
        apiKey: params.apiKey,
        dict: params.dict,
      },
    });
  }
}

export function createClient(options: ClientOptions = {}): LanguageToolClient {
  return new LanguageToolClient(options);
}
