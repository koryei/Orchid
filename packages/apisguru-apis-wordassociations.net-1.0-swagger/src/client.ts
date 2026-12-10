/**
 * Zero-dependency TypeScript SDK for the Word Associations API
 * (`apisguru-apis-wordassociations.net-1.0-swagger`).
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
  { method: "GET", path: "/json/search", operationId: "get_json_search" },
  { method: "POST", path: "/json/search", operationId: "post_json_search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Supported query languages. */
export type Language = "de" | "en" | "es" | "fr" | "it" | "pt" | "ru";

/** Result interpretation of the `text` parameter. */
export type SearchType = "stimulus" | "response";

/** Parts of speech a result may be filtered by. */
export type PartOfSpeech = "noun" | "adjective" | "verb" | "adverb";

/** Indentation switch for the pretty-printed JSON payload. */
export type Indent = "yes" | "no";

/** A single association returned for one input word. */
export interface AssociationItem {
  readonly item?: string;
  readonly pos?: string;
  readonly weight?: number;
}

/** Associations grouped per input word. */
export interface AssociationResponse {
  readonly items?: readonly AssociationItem[];
  readonly text?: string;
}

/** Echo of the effective request parameters. */
export interface AssociationRequestEcho {
  readonly indent?: string;
  readonly lang?: string;
  readonly limit?: number;
  readonly pos?: string;
  readonly text?: readonly string[];
  readonly type?: string;
}

/** Envelope returned by `GET`/`POST /json/search`. */
export interface AssociationBody {
  readonly code?: number;
  readonly request?: AssociationRequestEcho;
  readonly response?: readonly AssociationResponse[];
  readonly version?: string;
}

/** Parameters shared by both search operations. */
export interface SearchParams {
  /** Word or phrase to find associations with (1 to 10 values). */
  text: string | readonly string[];
  /** Query language code. */
  lang: Language;
  /** `stimulus` (default) or `response`. */
  type?: SearchType;
  /** Maximum number of results, 1 to 300 (default 50). */
  limit?: number;
  /** Parts of speech to return (default all four). */
  pos?: readonly PartOfSpeech[];
  /** Toggle space indentation of the JSON payload. */
  indent?: Indent;
  /** Per-call API key overriding the client key. */
  apiKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `apikey` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.wordassociations.net/associations/v1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SEARCH_PATH = "/json/search";
const ALL_PARTS_OF_SPEECH: readonly PartOfSpeech[] = ["noun", "adjective", "verb", "adverb"];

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

function textValues(text: string | readonly string[]): readonly string[] {
  return typeof text === "string" ? [text] : [...text];
}

/**
 * Typed client for the Word Associations API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const body = await client.search({ text: "cat", lang: "en" });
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

  /** `GET /json/search` — associations as query-string parameters. */
  async search(params: SearchParams, options: RequestOptions = {}): Promise<AssociationBody> {
    const query = new URLSearchParams();
    for (const value of textValues(params.text)) {
      query.append("text", value);
    }
    query.set("lang", params.lang);
    if (params.type !== undefined) {
      query.set("type", params.type);
    }
    if (params.limit !== undefined) {
      query.set("limit", String(params.limit));
    }
    if (params.pos !== undefined && params.pos.length > 0) {
      query.set("pos", params.pos.join(","));
    }
    if (params.indent !== undefined) {
      query.set("indent", params.indent);
    }
    const apiKey = params.apiKey ?? this.apiKey;
    if (apiKey !== undefined) {
      query.set("apikey", apiKey);
    }
    return this.request<AssociationBody>("GET", SEARCH_PATH, query, options);
  }

  /** `POST /json/search` — the same lookup sent as a form-urlencoded body. */
  async searchForm(params: SearchParams, options: RequestOptions = {}): Promise<AssociationBody> {
    const form = new URLSearchParams();
    for (const value of textValues(params.text)) {
      form.append("text", value);
    }
    form.set("lang", params.lang);
    if (params.type !== undefined) {
      form.set("type", params.type);
    }
    if (params.limit !== undefined) {
      form.set("limit", String(params.limit));
    }
    for (const pos of params.pos ?? ALL_PARTS_OF_SPEECH) {
      form.append("pos", pos);
    }
    if (params.indent !== undefined) {
      form.set("indent", params.indent);
    }
    const apiKey = params.apiKey ?? this.apiKey;
    if (apiKey !== undefined) {
      form.set("apikey", apiKey);
    }
    return this.request<AssociationBody>("POST", SEARCH_PATH, new URLSearchParams(), options, form);
  }

  private async request<T>(
    method: string,
    path: string,
    query: URLSearchParams,
    options: RequestOptions,
    form?: URLSearchParams
  ): Promise<T> {
    const url = this.buildUrl(path);
    for (const [key, value] of query.entries()) {
      url.searchParams.append(key, value);
    }
    const body = form === undefined ? undefined : form.toString();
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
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
