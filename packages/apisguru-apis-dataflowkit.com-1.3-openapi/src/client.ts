/**
 * Zero-dependency TypeScript SDK for the Dataflow Kit Web Scraper API (v1.3).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** An action executed by the headless Chrome renderer before the page is captured. */
export interface PageAction {
  readonly title?: string;
  readonly selector?: string;
  readonly value?: string;
  readonly script?: string;
  readonly waitDelay?: string;
  readonly times?: number;
  readonly scrollByPixels?: number;
  readonly scrollingElementSelector?: string;
  readonly actions?: readonly PageAction[];
  readonly [extra: string]: unknown;
}

/** Cookie injected into the browser session before navigation. */
export interface InitialCookie {
  readonly name?: string;
  readonly value?: string;
  readonly domain?: string;
  readonly path?: string;
  readonly expirationDate?: number;
  readonly hostOnly?: boolean;
  readonly httpOnly?: boolean;
  readonly secure?: boolean;
  readonly session?: boolean;
  readonly sameSite?: "unspecified" | "strict" | "lax" | "no_restriction";
  readonly storeID?: string;
  readonly id?: number;
}

export type OutputMode = "buffer" | "file";
export type ResultFormat = "csv" | "json" | "jsonl" | "excel" | "xml";

/** Common rendering options shared by every Chrome-backed endpoint. */
export interface RenderOptions {
  actions?: readonly PageAction[];
  initialCookies?: readonly InitialCookie[];
  ignoreHTTPStatusErrCodes?: boolean;
  output?: OutputMode;
  proxy?: string;
  waitDelay?: number;
}

/** Body of `POST /fetch`. */
export interface FetchRequest extends RenderOptions {
  type: "base" | "chrome";
  url: string;
}

/** Body of `POST /parse`. */
export interface ScrapeField {
  name: string;
  selector: string;
  type: 0 | 1 | 2;
  attrs: readonly string[];
  filters?: readonly Record<string, unknown>[];
  details?: ParseRequest;
}

export interface Paginator {
  nextPageSelector?: string;
  pageNum?: number;
}

export interface ParseRequest {
  name: string;
  format: ResultFormat;
  fields: readonly ScrapeField[];
  request: FetchRequest;
  commonParent?: string;
  paginator?: Paginator;
  path?: boolean;
}

/** Body of `POST /serp`. */
export interface SerpRequest {
  name: string;
  format: ResultFormat;
  fields: readonly ScrapeField[];
  url: string;
  type: string;
  proxy: string;
  pageNum?: number;
}

/** Body of `POST /convert/url/pdf`. */
export interface UrlToPdfRequest extends RenderOptions {
  url: string;
  landscape?: boolean;
  marginBottom?: number;
  marginLeft?: number;
  marginRight?: number;
  marginTop?: number;
  pageRanges?: string;
  paperSize?: "A3" | "A4" | "A5" | "A6" | "Letter" | "Legal" | "Tabloid";
  printBackground?: boolean;
  printHeaderFooter?: boolean;
  scale?: number;
}

/** Body of `POST /convert/url/screenshot`. */
export interface UrlToScreenshotRequest extends RenderOptions {
  url: string;
  clipSelector?: string;
  format?: "png" | "jpeg";
  fullPage?: boolean;
  height?: number;
  width?: number;
  offsetx?: number;
  offsety?: number;
  printBackground?: boolean;
  quality?: number;
  scale?: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

/** Result of a call: either the parsed payload or the raw binary/text body. */
export interface ApiResult<T> {
  status: number;
  contentType: string;
  data: T;
  body: Uint8Array;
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
  { method: "POST", path: "/convert/url/pdf", operationId: "url-to-pdf" },
  { method: "POST", path: "/convert/url/screenshot", operationId: "url-to-screenshot" },
  { method: "POST", path: "/fetch", operationId: "fetch" },
  { method: "POST", path: "/parse", operationId: "parse" },
  { method: "POST", path: "/serp", operationId: "serp" },
];

const DEFAULT_BASE_URL = "https://api.dataflowkit.com/v1";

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

function isJsonContentType(contentType: string): boolean {
  return contentType.includes("json");
}

function parseJsonBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class DataflowKitClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    apiKey: string | undefined
  ): Promise<ApiResult<T>> {
    const key = apiKey ?? this.apiKey;
    const url = buildUrl(this.baseUrl, path, { api_key: key });
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ "Content-Type": "application/json", Accept: "application/json" });
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const bytes = new Uint8Array(await response.arrayBuffer());
        const contentType = response.headers.get("Content-Type") ?? "";
        const text = new TextDecoder().decode(bytes);
        if (response.ok) {
          const data = (isJsonContentType(contentType) ? parseJsonBody(text) : text) as T;
          return { status: response.status, contentType, data, body: bytes };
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
        throw new ApiError(`HTTP ${response.status}`, response.status, text);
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

  /** Download web page content (POST /fetch). */
  async fetchPage(request: FetchRequest, apiKey?: string): Promise<ApiResult<unknown>> {
    if (!request.url) {
      throw new Error("url is required");
    }
    return this.request<unknown>("POST", "/fetch", request, apiKey);
  }

  /** Extract structured data from web pages (POST /parse). */
  async parse(request: ParseRequest, apiKey?: string): Promise<ApiResult<unknown>> {
    if (!request.request?.url) {
      throw new Error("request.url is required");
    }
    if (request.fields.length === 0) {
      throw new Error("at least one field is required");
    }
    return this.request<unknown>("POST", "/parse", request, apiKey);
  }

  /** Collect search results from search engines (POST /serp). */
  async serp(request: SerpRequest, apiKey?: string): Promise<ApiResult<unknown>> {
    if (!request.url) {
      throw new Error("url is required");
    }
    return this.request<unknown>("POST", "/serp", request, apiKey);
  }

  /** Save web page as PDF (POST /convert/url/pdf). */
  async urlToPdf(request: UrlToPdfRequest, apiKey?: string): Promise<ApiResult<unknown>> {
    if (!request.url) {
      throw new Error("url is required");
    }
    return this.request<unknown>("POST", "/convert/url/pdf", request, apiKey);
  }

  /** Capture web page screenshots (POST /convert/url/screenshot). */
  async urlToScreenshot(request: UrlToScreenshotRequest, apiKey?: string): Promise<ApiResult<unknown>> {
    if (!request.url) {
      throw new Error("url is required");
    }
    return this.request<unknown>("POST", "/convert/url/screenshot", request, apiKey);
  }
}

export function createClient(options: ClientOptions = {}): DataflowKitClient {
  return new DataflowKitClient(options);
}
