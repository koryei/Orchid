/**
 * Zero-dependency TypeScript SDK for the Api2Pdf PDF generation API.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Cost and size metadata returned by a successful PDF generation. */
export interface ApiResponseSuccess {
  cost?: number;
  mbIn?: number;
  mbOut?: number;
  pdf?: string;
  success?: boolean;
}

/** Failure payload returned with a 401 response. */
export interface ApiResponseFailure {
  reason?: string;
  success?: boolean;
}

export interface ChromeAdvancedOptions {
  landscape?: string;
  printBackground?: boolean;
}

export interface WkHtmlToPdfAdvancedOptions {
  orientation?: string;
  pageSize?: string;
}

export interface ChromeHtmlToPdfRequest {
  fileName?: string;
  html: string;
  inlinePdf?: boolean;
  options?: ChromeAdvancedOptions;
}

export interface ChromeUrlToPdfRequest {
  fileName?: string;
  inlinePdf?: boolean;
  options?: ChromeAdvancedOptions;
  url: string;
}

export interface LibreOfficeConvertRequest {
  fileName?: string;
  inlinePdf?: boolean;
  url: string;
}

export interface MergeRequest {
  fileName?: string;
  inlinePdf?: boolean;
  urls: string[];
}

export interface WkHtmlToPdfHtmlToPdfRequest {
  fileName?: string;
  html: string;
  inlinePdf?: boolean;
  options?: WkHtmlToPdfAdvancedOptions;
}

export interface WkHtmlToPdfUrlToPdfRequest {
  fileName?: string;
  inlinePdf?: boolean;
  options?: WkHtmlToPdfAdvancedOptions;
  url: string;
}

/** Query parameters for GET /chrome/url. */
export interface ChromeFromUrlGetParams {
  url: string;
  output?: string;
  apikey?: string;
}

/** Query parameters for GET /wkhtmltopdf/url. */
export interface WkHtmlToPdfFromUrlGetParams {
  url: string;
  output?: string;
  apikey?: string;
}

/** Query parameters for GET /zebra. */
export interface ZebraGetParams {
  format: string;
  value: string;
  showlabel?: boolean;
  height?: number;
  width?: number;
  apikey?: string;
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
  { method: "POST", path: "/chrome/html", operationId: "chromeFromHtmlPost" },
  { method: "GET", path: "/chrome/url", operationId: "chromeFromUrlGET" },
  { method: "POST", path: "/chrome/url", operationId: "chromeFromUrlPost" },
  { method: "POST", path: "/libreoffice/convert", operationId: "libreConvertPost" },
  { method: "POST", path: "/merge", operationId: "mergePost" },
  { method: "POST", path: "/wkhtmltopdf/html", operationId: "wkhtmltopdfFromHtmlPost" },
  { method: "GET", path: "/wkhtmltopdf/url", operationId: "wkhtmltopdfFromUrlGET" },
  { method: "POST", path: "/wkhtmltopdf/url", operationId: "wkhtmltopdfFromUrlPost" },
  { method: "GET", path: "/zebra", operationId: "zebraGET" },
];

export const DEFAULT_BASE_URL = "https://v2018.api2pdf.com";

type QueryValue = string | number | boolean | undefined;
type QueryParams = Record<string, QueryValue>;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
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

/**
 * Decodes a response body. JSON payloads become objects, while PDF and image
 * payloads (for example the PNG barcode output) are returned as raw text.
 */
function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Client for the Api2Pdf API.
 *
 * POST operations authenticate with the `Authorization` header, GET operations
 * accept the key as an `apikey` query parameter. Both are populated from the
 * client `apiKey` option, and per-call values take precedence.
 */
export class Api2PdfClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly apiKey: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.apiKey = options.apiKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    opts: { query?: QueryParams; body?: unknown; apiKey?: string } = {}
  ): Promise<T> {
    const key = opts.apiKey ?? this.apiKey;
    const query: QueryParams = { ...opts.query };
    if (method === "GET" && key) {
      query.apikey = key;
    }
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      if (method !== "GET" && key) {
        headers.set("Authorization", sanitizeHeaderValue(key));
      }
      let payload: string | undefined;
      if (opts.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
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

  /** Convert raw HTML to PDF with Headless Chrome (POST /chrome/html). */
  chromeFromHtml(body: ChromeHtmlToPdfRequest): Promise<ApiResponseSuccess> {
    return this.request<ApiResponseSuccess>("POST", "/chrome/html", { body });
  }

  /** Convert a URL to PDF with Headless Chrome using query parameters (GET /chrome/url). */
  chromeFromUrlGET(params: ChromeFromUrlGetParams): Promise<ApiResponseSuccess> {
    return this.request<ApiResponseSuccess>("GET", "/chrome/url", {
      query: { url: params.url, output: params.output },
      apiKey: params.apikey,
    });
  }

  /** Convert a URL to PDF with Headless Chrome (POST /chrome/url). */
  chromeFromUrlPost(body: ChromeUrlToPdfRequest): Promise<ApiResponseSuccess> {
    return this.request<ApiResponseSuccess>("POST", "/chrome/url", { body });
  }

  /** Convert an office document or image to PDF with LibreOffice (POST /libreoffice/convert). */
  libreConvert(body: LibreOfficeConvertRequest): Promise<ApiResponseSuccess> {
    return this.request<ApiResponseSuccess>("POST", "/libreoffice/convert", { body });
  }

  /** Merge two or more PDFs together (POST /merge). */
  merge(body: MergeRequest): Promise<ApiResponseSuccess> {
    return this.request<ApiResponseSuccess>("POST", "/merge", { body });
  }

  /** Convert raw HTML to PDF with wkhtmltopdf (POST /wkhtmltopdf/html). */
  wkhtmltopdfFromHtml(body: WkHtmlToPdfHtmlToPdfRequest): Promise<ApiResponseSuccess> {
    return this.request<ApiResponseSuccess>("POST", "/wkhtmltopdf/html", { body });
  }

  /** Convert a URL to PDF with wkhtmltopdf using query parameters (GET /wkhtmltopdf/url). */
  wkhtmltopdfFromUrlGET(params: WkHtmlToPdfFromUrlGetParams): Promise<ApiResponseSuccess> {
    return this.request<ApiResponseSuccess>("GET", "/wkhtmltopdf/url", {
      query: { url: params.url, output: params.output },
      apiKey: params.apikey,
    });
  }

  /** Convert a URL to PDF with wkhtmltopdf (POST /wkhtmltopdf/url). */
  wkhtmltopdfFromUrlPost(body: WkHtmlToPdfUrlToPdfRequest): Promise<ApiResponseSuccess> {
    return this.request<ApiResponseSuccess>("POST", "/wkhtmltopdf/url", { body });
  }

  /** Generate bar codes and QR codes with ZXING (GET /zebra). */
  zebraGET(params: ZebraGetParams): Promise<string> {
    return this.request<string>("GET", "/zebra", {
      query: {
        format: params.format,
        value: params.value,
        showlabel: params.showlabel,
        height: params.height,
        width: params.width,
      },
      apiKey: params.apikey,
    });
  }
}

export function createClient(options: ClientOptions = {}): Api2PdfClient {
  return new Api2PdfClient(options);
}
