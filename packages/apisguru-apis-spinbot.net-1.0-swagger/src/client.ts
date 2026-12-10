/**
 * Zero-dependency TypeScript SDK for the Spinbot Article Rewriter and
 * Article Extractor API (`apisguru-apis-spinbot.net-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/acc", operationId: "getInfo" },
  { method: "POST", path: "/api/article", operationId: "postArticle" },
  { method: "POST", path: "/api/pretty-spinner", operationId: "postPrettySpinner" },
  { method: "POST", path: "/api/spinner", operationId: "postSpinner" },
  { method: "POST", path: "/api/spintax", operationId: "postSpintax" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON object shape returned by the API. */
export type JsonObject = Record<string, unknown>;

/** Account credit information returned by `GET /api/acc`. */
export type AccountInfo = JsonObject;

/** Rewritten/extracted article payload returned by the POST endpoints. */
export type ArticleResult = JsonObject;

/** Parameters accepted by {@link SpinbotClient.getInfo}. */
export interface AccountInfoParams {
  /** Your API key (required by the OpenAPI document). */
  key?: string;
}

/** Fields shared by every multipart POST operation. */
export interface MultipartParams {
  /** Your Spinbot API key (required by the OpenAPI document). */
  key?: string;
}

/** Parameters accepted by {@link SpinbotClient.postArticle}. */
export interface ArticleParams extends MultipartParams {
  /** The url of the target article. */
  url: string;
  /** Set to `1` to skip detecting image dimensions and shorten the response time. */
  fasterMode?: string;
}

/** Parameters accepted by {@link SpinbotClient.postSpinner}. */
export interface SpinnerParams extends MultipartParams {
  /** Input article that needs to be rewritten. */
  text: string;
}

/** Parameters accepted by {@link SpinbotClient.postSpintax}. */
export interface SpintaxParams extends SpinnerParams {
  /** Full mode option. */
  fullMode?: string;
}

/** Accuracy profiles accepted by `POST /api/pretty-spinner`. */
export type Accuracy = "very-low" | "low" | "medium" | "high" | "very-high";

/** Parameters accepted by {@link SpinbotClient.postPrettySpinner}. */
export interface PrettySpinnerParams extends SpinnerParams {
  /** Words/phrases separated by newline that stay unchanged. */
  keep: string;
  /** Rewrite accuracy profile. */
  accuracy: Accuracy;
}

/** Constructor options for {@link SpinbotClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key reused by every operation that needs one. */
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

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://api.spinbot.net";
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

function asObject(value: unknown): JsonObject {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as JsonObject;
  }
  return { data: value };
}

function appendField(form: FormData, name: string, value: string | undefined): void {
  if (value !== undefined && value !== "") {
    form.append(name, value);
  }
}

/**
 * Typed client for the Spinbot Article Rewriter and Article Extractor API.
 *
 * @example
 * const client = new SpinbotClient({ apiKey: process.env.SPINBOT_KEY });
 * const rewritten = await client.postSpinner({ text: "A short article." });
 */
export class SpinbotClient {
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [name, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(name, String(value));
      }
    }
    return url;
  }

  /** `GET /api/acc` — return the user credit information. */
  async getInfo(params: AccountInfoParams = {}, options: RequestOptions = {}): Promise<AccountInfo> {
    const key = params.key ?? this.apiKey;
    if (key === undefined || key === "") {
      throw new ApiError("Missing required query parameter: key", 0, undefined);
    }
    return asObject(await this.request("GET", "/api/acc", { key }, undefined, options));
  }

  /** `POST /api/article` — extract the main article of the given URL. */
  async postArticle(params: ArticleParams, options: RequestOptions = {}): Promise<ArticleResult> {
    const form = new FormData();
    appendField(form, "key", params.key ?? this.apiKey);
    appendField(form, "url", params.url);
    appendField(form, "faster_mode", params.fasterMode);
    return asObject(await this.request("POST", "/api/article", {}, form, options));
  }

  /** `POST /api/pretty-spinner` — human readable auto rewrite of an article. */
  async postPrettySpinner(
    params: PrettySpinnerParams,
    options: RequestOptions = {}
  ): Promise<ArticleResult> {
    const form = new FormData();
    appendField(form, "key", params.key ?? this.apiKey);
    appendField(form, "text", params.text);
    appendField(form, "keep", params.keep);
    appendField(form, "accuracy", params.accuracy);
    return asObject(await this.request("POST", "/api/pretty-spinner", {}, form, options));
  }

  /** `POST /api/spinner` — rewrite (spin) the input article. */
  async postSpinner(params: SpinnerParams, options: RequestOptions = {}): Promise<ArticleResult> {
    const form = new FormData();
    appendField(form, "key", params.key ?? this.apiKey);
    appendField(form, "text", params.text);
    return asObject(await this.request("POST", "/api/spinner", {}, form, options));
  }

  /** `POST /api/spintax` — generate the Spintax format of the input article. */
  async postSpintax(params: SpintaxParams, options: RequestOptions = {}): Promise<ArticleResult> {
    const form = new FormData();
    appendField(form, "key", params.key ?? this.apiKey);
    appendField(form, "text", params.text);
    appendField(form, "full_mode", params.fullMode);
    return asObject(await this.request("POST", "/api/spintax", {}, form, options));
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    form: FormData | undefined,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (form !== undefined) {
          init.body = form;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return parsed;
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

/** Convenience factory mirroring `new SpinbotClient(options)`. */
export function createClient(options: ClientOptions = {}): SpinbotClient {
  return new SpinbotClient(options);
}
