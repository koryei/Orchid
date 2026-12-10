/**
 * Zero-dependency TypeScript SDK for the SelectPdf HTML To PDF API
 * (`apisguru-apis-selectpdf.com-1.0.0-swagger`).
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
  { method: "POST", path: "/api2/convert", operationId: "post_api2_convert" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Page orientation accepted by the conversion endpoint. */
export type PageOrientation = "Portrait" | "Landscape";

/** Page size accepted by the conversion endpoint. */
export type PageSize = "A1" | "A2" | "A3" | "A4" | "A5" | "Letter" | "HalfLetter" | "Ledger" | "Legal";

/** Body encoding of the conversion request. */
export type ConversionEncoding = "json" | "form";

/**
 * Conversion parameters of `POST /api2/convert`.
 *
 * Supply either `html` or `url` (plus the mandatory `key`) to convert a source
 * document into a PDF.
 */
export interface ConversionParameters {
  /** The license key required to use the API. */
  key: string;
  /** The raw html string that will be converted to PDF. */
  html?: string;
  /** The url that will be converted to PDF. */
  url?: string;
  /** Base url used to resolve relative paths inside the html string. */
  base_url?: string;
  /** Top margin of the generated PDF document in points. */
  margin_top?: number;
  /** Bottom margin of the generated PDF document in points. */
  margin_bottom?: number;
  /** Left margin of the generated PDF document in points. */
  margin_left?: number;
  /** Right margin of the generated PDF document in points. */
  margin_right?: number;
  /** Page orientation of the generated PDF document. */
  page_orientation?: PageOrientation;
  /** Page size of the generated PDF document. */
  page_size?: PageSize;
}

/** Constructor options for {@link SelectPdfClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default license key reused by every conversion. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Per-conversion options. */
export interface ConvertOptions extends RequestOptions {
  /** Request body encoding (default `json`). */
  encoding?: ConversionEncoding;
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

const DEFAULT_BASE_URL = "https://selectpdf.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PDF_MAGIC = "%PDF";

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

function encodeForm(params: Record<string, QueryValue>): string {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      body.set(key, String(value));
    }
  }
  return body.toString();
}

function definedEntries(params: Record<string, QueryValue>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the SelectPdf HTML To PDF API.
 *
 * @example
 * const client = new SelectPdfClient({ apiKey: process.env.SELECTPDF_KEY });
 * const pdf = await client.convert({ html: "<b>hello</b>" });
 */
export class SelectPdfClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /**
   * `POST /api2/convert` — converts the supplied html string or url to PDF and
   * returns the raw PDF bytes.
   */
  async convert(params: ConversionParameters, options: ConvertOptions = {}): Promise<Uint8Array> {
    const encoding: ConversionEncoding = options.encoding ?? "json";
    const payload = definedEntries({
      key: params.key,
      html: params.html,
      url: params.url,
      base_url: params.base_url,
      margin_top: params.margin_top,
      margin_bottom: params.margin_bottom,
      margin_left: params.margin_left,
      margin_right: params.margin_right,
      page_orientation: params.page_orientation,
      page_size: params.page_size,
    });
    const body = encoding === "form" ? encodeForm(payload) : JSON.stringify(payload);
    return this.request("/api2/convert", body, encoding, options);
  }

  /** `POST /api2/convert` with the default license key of the client. */
  async convertWithKey(
    params: Omit<ConversionParameters, "key">,
    options: ConvertOptions = {}
  ): Promise<Uint8Array> {
    if (!this.apiKey) {
      throw new Error("No license key configured on the client");
    }
    return this.convert({ ...params, key: this.apiKey }, options);
  }

  private async request(
    path: string,
    body: string,
    encoding: ConversionEncoding,
    options: ConvertOptions
  ): Promise<Uint8Array> {
    const url = this.buildUrl(path);
    const contentType = encoding === "form" ? "application/x-www-form-urlencoded" : "application/json";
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
        headers.set("Accept", "application/pdf, text/plain");
        headers.set("Content-Type", contentType);

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        });

        if (response.ok) {
          return new Uint8Array(await response.arrayBuffer());
        }

        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, text);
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
    throw new Error(`Request failed: POST ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Decode PDF bytes into a UTF-8 string (useful for assertions and logging). */
export function pdfToText(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

/** True when the payload starts with the `%PDF` magic header. */
export function isPdf(bytes: Uint8Array): boolean {
  const head = new TextDecoder().decode(bytes.subarray(0, PDF_MAGIC.length));
  return head === PDF_MAGIC;
}

/** Convenience factory mirroring `new SelectPdfClient(options)`. */
export function createClient(options: ClientOptions = {}): SelectPdfClient {
  return new SelectPdfClient(options);
}
