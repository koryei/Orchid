/**
 * Zero-dependency TypeScript SDK for the Fun Generators Riddle API (1.5).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-fungenerators.com-riddle-1.5-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A riddle record returned by the API. */
export interface Riddle {
  readonly id?: string;
  readonly riddle?: string;
  readonly answers?: readonly string[];
  readonly category?: string;
  readonly category_name?: string;
}

/** Envelope returned by every riddle endpoint. */
export interface RiddleResponse {
  readonly success?: { readonly total?: number };
  readonly contents?: Riddle | readonly Riddle[];
  readonly error?: { readonly code?: number; readonly message?: string };
}

/** Optional filters for {@link RiddleClient.getRiddle}. */
export interface GetRiddleParams {
  /** ID of the riddle to fetch. */
  id?: string;
}

/** Optional filters for {@link RiddleClient.getRandomRiddle}. */
export interface RandomRiddleParams {
  /** Category to get the riddle from. */
  category?: string;
}

/** Optional filters for {@link RiddleClient.searchRiddles}. */
export interface SearchRiddleParams {
  /** Text to search for in the riddle. */
  query?: string;
  /** Category to get the riddle from. */
  category?: string;
}

/** Payload for creating a private riddle (`POST` / `PUT /riddle`). */
export interface CreateRiddleParams {
  /** Riddle question. */
  question: string;
  /** Category of the riddle. */
  category: string;
  /** Answer(s) to the riddle question. */
  answer: string;
}

/** Configuration for {@link RiddleClient}. */
export interface RiddleClientOptions {
  /** API root, defaults to `https://api.fungenerators.com`. */
  baseUrl?: string;
  /** Value for the `X-Fungenerators-Api-Secret` header. */
  apiSecret?: string;
  /** Async secret supplier, invoked before every request. */
  getApiSecret?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Query parameters; `undefined` values are omitted. */
  query?: Record<string, string | number | boolean | undefined>;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class RiddleApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RiddleApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.fungenerators.com";
const SECRET_HEADER = "X-Fungenerators-Api-Secret";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Resolves a path against the configured base URL, rejecting any input that
 * could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (/[\r\n]/.test(pathTemplate)) {
    throw new Error("Path must not contain CR or LF");
  }
  if (pathTemplate.includes("..") || pathTemplate.includes("\\")) {
    throw new Error(`Unsafe path: ${pathTemplate}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = pathTemplate.startsWith("/") ? pathTemplate : `/${pathTemplate}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof RiddleApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Fun Generators Riddle API. */
export class RiddleClient {
  readonly baseUrl: string;
  private readonly apiSecret?: string;
  private readonly getApiSecret?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: RiddleClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiSecret = options.apiSecret;
    this.getApiSecret = options.getApiSecret;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof RiddleApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const secret = this.apiSecret ?? (this.getApiSecret ? await this.getApiSecret() : undefined);
    if (secret) {
      headers.set(SECRET_HEADER, rejectHeaderInjection(secret));
    }
    headers.set("Accept", "application/json");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new RiddleApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `GET /riddle` - Get a Riddle entry for a given id. */
  getRiddle(params: GetRiddleParams = {}): Promise<RiddleResponse> {
    return this.request<RiddleResponse>("GET", "/riddle", { query: { id: params.id } });
  }

  /** `POST /riddle` - Create a riddle entry (PUT alternative for clients without PUT). */
  createRiddle(params: CreateRiddleParams): Promise<RiddleResponse> {
    return this.request<RiddleResponse>("POST", "/riddle", {
      query: { question: params.question, category: params.category, answer: params.answer },
    });
  }

  /** `PUT /riddle` - Create a riddle entry. */
  replaceRiddle(params: CreateRiddleParams): Promise<RiddleResponse> {
    return this.request<RiddleResponse>("PUT", "/riddle", {
      query: { question: params.question, category: params.category, answer: params.answer },
    });
  }

  /** `DELETE /riddle` - Delete a riddle entry by id. */
  deleteRiddle(id: string): Promise<RiddleResponse> {
    return this.request<RiddleResponse>("DELETE", "/riddle", { query: { id } });
  }

  /** `GET /riddle/random` - Get a random riddle for an optional category. */
  getRandomRiddle(params: RandomRiddleParams = {}): Promise<RiddleResponse> {
    return this.request<RiddleResponse>("GET", "/riddle/random", { query: { category: params.category } });
  }

  /** `GET /riddle/search` - Search riddles containing the query text. */
  searchRiddles(params: SearchRiddleParams = {}): Promise<RiddleResponse> {
    return this.request<RiddleResponse>("GET", "/riddle/search", {
      query: { query: params.query, category: params.category },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/riddle", operationId: "getRiddle" },
  { method: "POST", path: "/riddle", operationId: "createRiddle" },
  { method: "PUT", path: "/riddle", operationId: "replaceRiddle" },
  { method: "DELETE", path: "/riddle", operationId: "deleteRiddle" },
  { method: "GET", path: "/riddle/random", operationId: "getRandomRiddle" },
  { method: "GET", path: "/riddle/search", operationId: "searchRiddles" },
];
