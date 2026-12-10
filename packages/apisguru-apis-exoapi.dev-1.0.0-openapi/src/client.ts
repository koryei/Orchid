/**
 * Zero-dependency TypeScript SDK for ExoAPI.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type BarcodeFormat = "png" | "svg";

export interface BarcodeRequest {
  type: string;
  value: string;
  backgroundColor?: string;
  fitWidth?: boolean;
  foregroundColor?: string;
  format?: BarcodeFormat;
  height?: number;
  showText?: boolean;
  width?: number;
}

export type RenderFormat = "pdf" | "png";

export type PageSize =
  | "letter"
  | "legal"
  | "tabloid"
  | "ledger"
  | "a0"
  | "a1"
  | "a2"
  | "a3"
  | "a4"
  | "a5"
  | "a6";

export interface HtmlRenderRequest {
  html: string;
  css?: string;
  footer?: string;
  format?: RenderFormat;
  header?: string;
  imageHeight?: number;
  imageWidth?: number;
  landscape?: boolean;
  margin?: string;
  marginBottom?: string;
  marginLeft?: string;
  marginRight?: string;
  marginTop?: string;
  pageHeight?: string;
  pageSize?: PageSize;
  pageWidth?: string;
  title?: string;
}

export interface ReverseGeocodingParams {
  lat: number;
  lon: number;
  locale?: string;
}

export interface ReverseGeocodingResult {
  address?: string;
  city?: string;
  country?: string;
  countryCode?: string;
  countryCode3?: string;
  currency?: string;
  houseNumber?: string;
  lat?: number;
  lon?: number;
  postalCode?: string;
  region?: string;
  regionCode?: string;
  street?: string;
}

export interface UnitConverterParams {
  from: string;
  to: string;
  value: number;
}

export interface UnitConverterResult {
  from?: string;
  result?: number;
  to?: string;
  type?: string;
  value?: number;
}

export interface ApiErrorBody {
  detail?: string;
  status?: string;
  title?: string;
}

export interface BinaryResult {
  contentType: string;
  bytes: Uint8Array;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  bearerToken?: string;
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
  { method: "POST", path: "/barcode-generator", operationId: "barcode-generator-post" },
  { method: "POST", path: "/html-renderer", operationId: "html-renderer-post" },
  { method: "GET", path: "/reverse-geocoding", operationId: "reverse-geocoding-get" },
  { method: "GET", path: "/unit-converter", operationId: "unit-converter-get" },
];

const DEFAULT_BASE_URL = "https://exoapi.dev";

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

type ResponseKind = "json" | "binary";

interface RequestOptions {
  method: string;
  path: string;
  query?: Record<string, string | undefined>;
  body?: unknown;
  kind?: ResponseKind;
}

export class ExoApiClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly bearerToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.bearerToken = options.bearerToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.bearerToken) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
    }
    return headers;
  }

  private async request<T>(options: RequestOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, options.path, options.query ?? {});
    const kind: ResponseKind = options.kind ?? "json";
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = this.buildHeaders();
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method: options.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        if (response.ok) {
          if (kind === "binary") {
            const buffer = await response.arrayBuffer();
            return {
              contentType: response.headers.get("Content-Type") ?? "application/octet-stream",
              bytes: new Uint8Array(buffer),
            } as T;
          }
          const text = await response.text();
          if (text.length === 0) {
            return undefined as T;
          }
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
          }
        }
        const errorText = await response.text();
        let parsedError: unknown = errorText;
        if (errorText.length > 0) {
          try {
            parsedError = JSON.parse(errorText);
          } catch {
            parsedError = errorText;
          }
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
        throw new ApiError(`HTTP ${response.status}`, response.status, parsedError);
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

  /** Generate a QR code or barcode image (POST /barcode-generator). */
  async generateBarcode(request: BarcodeRequest): Promise<BinaryResult> {
    if (!request.type) {
      throw new Error("type is required");
    }
    if (!request.value) {
      throw new Error("value is required");
    }
    return this.request<BinaryResult>({
      method: "POST",
      path: "/barcode-generator",
      body: request,
      kind: "binary",
    });
  }

  /** Render HTML into a PDF document or PNG image (POST /html-renderer). */
  async renderHtml(request: HtmlRenderRequest): Promise<BinaryResult> {
    if (!request.html) {
      throw new Error("html is required");
    }
    return this.request<BinaryResult>({
      method: "POST",
      path: "/html-renderer",
      body: request,
      kind: "binary",
    });
  }

  /** Convert GPS coordinates into a human-readable address (GET /reverse-geocoding). */
  async reverseGeocode(params: ReverseGeocodingParams): Promise<ReverseGeocodingResult> {
    if (typeof params.lat !== "number" || Number.isNaN(params.lat)) {
      throw new Error("lat is required");
    }
    if (typeof params.lon !== "number" || Number.isNaN(params.lon)) {
      throw new Error("lon is required");
    }
    return this.request<ReverseGeocodingResult>({
      method: "GET",
      path: "/reverse-geocoding",
      query: {
        lat: String(params.lat),
        lon: String(params.lon),
        locale: params.locale,
      },
    });
  }

  /** Convert a value between measurement or currency units (GET /unit-converter). */
  async convertUnit(params: UnitConverterParams): Promise<UnitConverterResult> {
    if (!params.from) {
      throw new Error("from is required");
    }
    if (!params.to) {
      throw new Error("to is required");
    }
    if (typeof params.value !== "number" || Number.isNaN(params.value)) {
      throw new Error("value is required");
    }
    return this.request<UnitConverterResult>({
      method: "GET",
      path: "/unit-converter",
      query: {
        from: params.from,
        to: params.to,
        value: String(params.value),
      },
    });
  }
}

export function createClient(options: ClientOptions = {}): ExoApiClient {
  return new ExoApiClient(options);
}
