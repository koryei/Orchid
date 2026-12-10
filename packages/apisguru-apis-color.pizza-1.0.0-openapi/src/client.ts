/**
 * Zero-dependency TypeScript SDK for the Color Name API
 * (`apisguru-apis-color.pizza-1.0.0-openapi`).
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
  { method: "GET", path: "/", operationId: "get_" },
  { method: "GET", path: "/lists/", operationId: "get_lists_" },
  { method: "GET", path: "/names/", operationId: "get_names_" },
  { method: "GET", path: "/swatch/", operationId: "get_swatch_" },
];

/** Every color name list supported by the API. */
export const COLOR_LISTS = [
  "default",
  "bestOf",
  "wikipedia",
  "french",
  "ridgway",
  "risograph",
  "basic",
  "chineseTraditional",
  "html",
  "japaneseTraditional",
  "leCorbusier",
  "nbsIscc",
  "ntc",
  "osxcrayons",
  "ral",
  "sanzoWadaI",
  "thesaurus",
  "werner",
  "windows",
  "x11",
  "xkcd",
] as const;

/** Name of a color name list accepted by the API. */
export type ColorList = (typeof COLOR_LISTS)[number];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** HSL representation of a color. */
export interface Hsl {
  readonly h: number;
  readonly s: number;
  readonly l: number;
}

/** CIE-Lab representation of a color. */
export interface Lab {
  readonly l: number;
  readonly a: number;
  readonly b: number;
}

/** 8-bit RGB representation of a color. */
export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** Swatch images rendered for a color. */
export interface SwatchImg {
  readonly svg?: string;
  readonly svgNamed?: string;
}

/** A named color as returned by the API. */
export interface Color {
  readonly hex?: string;
  readonly name?: string;
  readonly requestedHex?: string;
  readonly distance?: number;
  readonly luminance?: number;
  readonly luminanceWCAG?: number;
  readonly hsl?: Hsl;
  readonly lab?: Lab;
  readonly rgb?: Rgb;
  readonly svg?: string;
  readonly svgNamed?: string;
  readonly swatchImg?: SwatchImg;
}

/** Base color fields shared by list entries. */
export interface ColorBase {
  readonly hex?: string;
  readonly name?: string;
  readonly luminance?: number;
  readonly luminanceWCAG?: number;
  readonly hsl?: Hsl;
  readonly lab?: Lab;
  readonly rgb?: Rgb;
  readonly swatchImg?: SwatchImg;
}

/** Error payload returned by the API on failure. */
export interface ApiErrorBody {
  readonly message?: string;
  readonly status?: string;
}

/** Description of one color name list. */
export interface ListDescription {
  readonly colorCount?: number;
  readonly description?: string;
  readonly key?: string;
  readonly license?: string;
  readonly source?: string;
  readonly title?: string;
  readonly url?: string;
}

/** Response of `GET /`. */
export interface ColorsResponse {
  readonly colors: readonly Color[];
  readonly paletteTitle?: string;
}

/** Response of `GET /lists/`. */
export interface ListsResponse {
  readonly listDescriptions: Readonly<Record<string, ListDescription>>;
  readonly localAvailableColorNameLists?: readonly string[];
}

/** Query parameters accepted by `GET /`. */
export type ColorsQuery = {
  readonly list?: ColorList;
  readonly values?: string;
  readonly noduplicates?: boolean;
};

/** Query parameters accepted by `GET /names/`. */
export type NamesQuery = {
  readonly name: string;
  readonly list?: ColorList;
};

/** Query parameters accepted by `GET /swatch/`. */
export type SwatchQuery = {
  readonly color: string;
  readonly name?: string;
};

/** Constructor options for {@link ColorPizzaClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://api.color.pizza/v1/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string, ok: boolean): unknown {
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
 * Typed client for the Color Name API.
 *
 * @example
 * const client = new ColorPizzaClient();
 * const { colors } = await client.getColors({ values: "ff0000" });
 */
export class ColorPizzaClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /` — colors of the default (or requested) color name list. */
  async getColors(query: ColorsQuery = {}, options: RequestOptions = {}): Promise<ColorsResponse> {
    return this.request<ColorsResponse>("GET", "/", {}, query, options);
  }

  /** `GET /lists/` — metadata for every available color name list. */
  async getLists(options: RequestOptions = {}): Promise<ListsResponse> {
    return this.request<ListsResponse>("GET", "/lists/", {}, undefined, options);
  }

  /** `GET /names/` — colors matching a name (minimum 3 characters). */
  async getByName(query: NamesQuery, options: RequestOptions = {}): Promise<ColorsResponse> {
    return this.request<ColorsResponse>("GET", "/names/", {}, query, options);
  }

  /** `GET /swatch/` — SVG swatch for an arbitrary hex color. */
  async getSwatch(query: SwatchQuery, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/swatch/", {}, query, options, "image/svg+xml");
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions,
    accept = "application/json"
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);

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
        headers.set("Accept", accept);

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return (accept === "application/json" ? parseJson(text, true) : text) as T;
        }
        const parsed = accept === "application/json" ? parseJson(text, false) : text;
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

/** Convenience factory mirroring `new ColorPizzaClient(options)`. */
export function createClient(options: ClientOptions = {}): ColorPizzaClient {
  return new ColorPizzaClient(options);
}
