/**
 * Zero-dependency TypeScript SDK for the SEDRA IV API
 * (`apisguru-apis-bethmardutho.org-1.0.0-swagger`).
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
  { method: "GET", path: "/lexeme/{id}", operationId: "getLexeme" },
  { method: "GET", path: "/word/{id}", operationId: "getWord" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Per-call options shared by every SDK method. */
export interface Call<Body = unknown> {
  readonly path?: PathParams;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: Body;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly raw?: boolean;
}

/** Constructor options for {@link SedraClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://sedra.bethmardutho.org/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Reference to another SEDRA object. */
export interface SedraRef {
  readonly id: number;
  readonly uri: string;
}

/** A hashmap with language name as key and an array of strings in that language. */
export type Glosses = Readonly<Record<string, readonly string[]>>;

/** The Kaylo or conjugation of a Syriac verb. */
export type Kaylo = string;

/** A Syriac lexeme as returned by `GET /lexeme/{id}`. */
export interface Lexeme {
  readonly categoryType?: string;
  readonly etymologies?: Glosses;
  readonly glosses?: Glosses;
  readonly kaylo?: Kaylo;
  readonly lexeme: SedraRef;
  readonly root?: SedraRef;
  readonly syriac: string;
  readonly words?: readonly SedraRef[];
}

/** A Syriac word as returned by `GET /word/{id}`. */
export interface Word {
  readonly eastern?: string;
  readonly gender?: string;
  readonly glosses?: Glosses;
  readonly hasSeyame?: boolean;
  readonly isEnclitic?: boolean;
  readonly isLexicalForm?: boolean;
  readonly isTheoretical?: boolean;
  readonly kaylo?: Kaylo;
  readonly lexeme: SedraRef;
  readonly number?: string;
  readonly person?: string;
  readonly state?: string;
  readonly suffixGender?: string;
  readonly suffixNumber?: string;
  readonly suffixPerson?: string;
  readonly suffixType?: string;
  readonly syriac: string;
  readonly tense?: string;
  readonly western?: string;
  readonly word: SedraRef;
}

/** Options accepted by every single-`id` lookup. */
export interface LookupOptions {
  /** SEDRA word/lexeme id or Syriac text (unicode). */
  readonly id: string | number;
  readonly signal?: AbortSignal;
}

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

/** Substitute `{name}` placeholders of an endpoint template with encoded values. */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function parseBody(text: string, ok: boolean, raw: boolean): unknown {
  if (raw || text.length === 0) {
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
 * Typed client for the SEDRA IV API.
 *
 * @example
 * const client = new SedraClient();
 * const lexeme = await client.getLexeme({ id: 30862 });
 */
export class SedraClient {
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
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /lexeme/{id}` - linguistic information for a Syriac lexeme. */
  async getLexeme(options: LookupOptions): Promise<Lexeme> {
    return this.request<Lexeme>("GET", "/lexeme/{id}", {
      path: { id: options.id },
      signal: options.signal,
    });
  }

  /** `GET /word/{id}` - every word matching a SEDRA id or Syriac text. */
  async getWord(options: LookupOptions): Promise<Word[]> {
    return this.request<Word[]>("GET", "/word/{id}", {
      path: { id: options.id },
      signal: options.signal,
    });
  }

  /** Execute one OpenAPI operation with retries, timeouts and JSON decoding. */
  async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    const url = this.buildUrl(fillPath(template, call.path), call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }

        let body: string | undefined;
        if (call.body !== undefined && method !== "GET" && method !== "HEAD") {
          body = JSON.stringify(call.body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        const text = await response.text();
        const parsed = parseBody(text, response.ok, call.raw === true);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
        );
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
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SedraClient(options)`. */
export function createClient(options: ClientOptions = {}): SedraClient {
  return new SedraClient(options);
}
