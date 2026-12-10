/**
 * Zero-dependency TypeScript SDK for the Icons8 API
 * (`apisguru-apis-icons8.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CATEGORIES_PATH = "/api/iconsets/v3/categories?platform={platform}&language={language}";
const CATEGORY_PATH =
  "/api/iconsets/v3/category?category={category}&subcategory={subcategory}&amount={amount}&offset={offset}&platform={platform}&language={language}";
const LATEST_PATH =
  "/api/iconsets/v3/latest?term={term}&amount={amount}&offset={offset}&platform={platform}&language={language}";
const SEARCH_V3_PATH =
  "/api/iconsets/v3/search?term={term}&amount={amount}&offset={offset}&platform={platform}&language={language}&exact_amount={exact_amount}";
const TOTALS_PATH = "/api/iconsets/v3/total?since={since}";
const SEARCH_V4_PATH =
  "/api/iconsets/v4/search?term={term}&amount={amount}&offset={offset}&platform={platform}&language={language}&exact_amount={exact_amount}";
const WEB_FONT_COLLECTION_PATH = "/api/task/web-font/collection";
const WEB_FONT_ICONS_PATH = "/api/task/web-font/icons";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CATEGORIES_PATH, operationId: "Categories" },
  { method: "GET", path: CATEGORY_PATH, operationId: "By Category" },
  { method: "GET", path: LATEST_PATH, operationId: "Latest" },
  { method: "GET", path: SEARCH_V3_PATH, operationId: "By Keyword v3" },
  { method: "GET", path: TOTALS_PATH, operationId: "Totals" },
  { method: "GET", path: SEARCH_V4_PATH, operationId: "By Keyword v4" },
  { method: "POST", path: WEB_FONT_COLLECTION_PATH, operationId: "From a Collection" },
  { method: "POST", path: WEB_FONT_ICONS_PATH, operationId: "From Separate Icons" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Icon style code accepted by the v3 endpoints. */
export type PlatformV3 = "ios7" | "win8" | "win10" | "android" | "androidL" | "color" | "office";

/** Language code accepted by the v3 endpoints. */
export type LanguageV3 = "en-US" | "fr-FR" | "de-DE" | "it-IT" | "pt-BR" | "pl-PL" | "ru-RU" | "es-ES";

/** Icon style code accepted by the v4 search endpoint. */
export type PlatformV4 =
  | "all"
  | "ios7"
  | "ios11"
  | "win8"
  | "win10"
  | "android"
  | "androidL"
  | "color"
  | "office"
  | "ultraviolet"
  | "nolan"
  | "p1em"
  | "dotty"
  | "dusk"
  | "Dusk_Wired"
  | "cotton"
  | "doodle"
  | "flat_round";

/** Language code accepted by the v4 search endpoint. */
export type LanguageV4 =
  | "en-US"
  | "fr-FR"
  | "de-DE"
  | "it-IT"
  | "pt-BR"
  | "pl-PL"
  | "ru-RU"
  | "es-ES"
  | "zh-CN"
  | "ja-JP";

/** Generic v3 response envelope: echoed parameters plus a result object. */
export interface V3Envelope {
  readonly parameters?: Readonly<Record<string, unknown>>;
  readonly result?: Readonly<Record<string, unknown>>;
}

/** v4 search response: flat icon list plus echoed parameters. */
export interface SearchV4Response {
  readonly icons?: readonly Readonly<Record<string, unknown>>[];
  readonly parameters?: Readonly<Record<string, unknown>>;
}

/** Result object of an asynchronous web-font task. */
export interface WebFontTaskResult {
  readonly description?: string;
  readonly id: string;
  readonly results?: { readonly zip?: string };
  readonly status: string;
  readonly type: string;
}

/** Response of the web-font task endpoints. */
export interface WebFontTaskResponse {
  readonly messages?: readonly Readonly<Record<string, unknown>>[];
  readonly result?: WebFontTaskResult;
}

/** Arguments shared by both web-font task endpoints. */
export interface WebFontArguments {
  collection: string;
  font_name: string;
  css_prefix?: string;
  css_rules_case?: "lowercase" | "as_is";
  css_selector?: string;
}

/** Parameters of `GET /api/iconsets/v3/categories`. */
export type CategoriesParams = {
  platform: PlatformV3;
  language: LanguageV3;
};

/** Parameters of `GET /api/iconsets/v3/category`. */
export type CategoryParams = {
  category: string;
  subcategory: string;
  amount: number;
  offset: number;
  platform: PlatformV3;
  language: LanguageV3;
};

/** Parameters of `GET /api/iconsets/v3/latest`. */
export type LatestParams = {
  term?: string;
  amount: number;
  offset: number;
  platform: PlatformV3;
  language: LanguageV3;
};

/** Parameters of `GET /api/iconsets/v3/search`. */
export type SearchV3Params = {
  term: string;
  amount: number;
  offset: number;
  platform: PlatformV3;
  language: LanguageV3;
  exact_amount: boolean;
};

/** Parameters of `GET /api/iconsets/v3/total`. */
export type TotalsParams = {
  since: string;
};

/** Parameters of `GET /api/iconsets/v4/search`. */
export type SearchV4Params = {
  term: string;
  amount: number;
  offset: number;
  platform: PlatformV4;
  language: LanguageV4;
  exact_amount?: boolean;
};

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Authorization hash sent to the web-font task endpoints when set. */
  authHash?: string;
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

const DEFAULT_BASE_URL = "https://api.icons8.com";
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

/**
 * Typed client for the Icons8 API.
 *
 * @example
 * const client = new OrchidClient();
 * const categories = await client.categories({ platform: "color", language: "en-US" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authHash: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authHash = options.authHash;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL from an OpenAPI path template such as
   * `/api/iconsets/v3/total?since={since}`.
   */
  buildUrl(template: string, params: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const [pathPart = "", searchPart = ""] = template.split("?");
    const relative = pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const pair of searchPart.split("&")) {
      if (!pair) continue;
      const eq = pair.indexOf("=");
      const key = (eq < 0 ? pair : pair.slice(0, eq)).replace(/[{}]/g, "");
      const value = params[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/iconsets/v3/categories` — categories with at least 10 icons. */
  async categories(params: CategoriesParams, options: RequestOptions = {}): Promise<V3Envelope> {
    return this.request<V3Envelope>("GET", CATEGORIES_PATH, params, undefined, options);
  }

  /** `GET /api/iconsets/v3/category` — icons of one category/subcategory. */
  async byCategory(params: CategoryParams, options: RequestOptions = {}): Promise<V3Envelope> {
    return this.request<V3Envelope>("GET", CATEGORY_PATH, params, undefined, options);
  }

  /** `GET /api/iconsets/v3/latest` — most recently published icons. */
  async latest(params: LatestParams, options: RequestOptions = {}): Promise<V3Envelope> {
    return this.request<V3Envelope>("GET", LATEST_PATH, params, undefined, options);
  }

  /** `GET /api/iconsets/v3/search` — keyword search over the v3 icon set. */
  async searchV3(params: SearchV3Params, options: RequestOptions = {}): Promise<V3Envelope> {
    return this.request<V3Envelope>("GET", SEARCH_V3_PATH, params, undefined, options);
  }

  /** `GET /api/iconsets/v3/total` — icon totals per platform. */
  async totals(params: TotalsParams, options: RequestOptions = {}): Promise<V3Envelope> {
    return this.request<V3Envelope>("GET", TOTALS_PATH, params, undefined, options);
  }

  /** `GET /api/iconsets/v4/search` — keyword search over the v4 icon set. */
  async searchV4(params: SearchV4Params, options: RequestOptions = {}): Promise<SearchV4Response> {
    return this.request<SearchV4Response>("GET", SEARCH_V4_PATH, params, undefined, options);
  }

  /** `POST /api/task/web-font/collection` — build a web font from a collection. */
  async webFontFromCollection(
    args: WebFontArguments,
    options: RequestOptions = {}
  ): Promise<WebFontTaskResponse> {
    return this.webFontTask(WEB_FONT_COLLECTION_PATH, args, options);
  }

  /** `POST /api/task/web-font/icons` — build a web font from separate icons. */
  async webFontFromIcons(
    args: WebFontArguments,
    options: RequestOptions = {}
  ): Promise<WebFontTaskResponse> {
    return this.webFontTask(WEB_FONT_ICONS_PATH, args, options);
  }

  private webFontTask(
    path: string,
    args: WebFontArguments,
    options: RequestOptions
  ): Promise<WebFontTaskResponse> {
    const body = {
      auth: { hash: this.authHash ?? "" },
      task: { arguments: args },
    };
    return this.request<WebFontTaskResponse>("POST", path, {}, body, options);
  }

  private async request<T>(
    method: string,
    template: string,
    params: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, params);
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
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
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
        options.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
