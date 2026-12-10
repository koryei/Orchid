/**
 * Zero-dependency TypeScript SDK for the Tafqit API.
 *
 * Tafqit converts Arabic numerals into their written Arabic text
 * representation. The SDK uses only Web Standards: fetch, URL, Headers,
 * FormData and AbortController, and implements every operation declared in the
 * OpenAPI document (see SDK_ENDPOINTS).
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Parameters accepted by POST /convert (multipart/form-data). */
export interface ConvertRequest {
  /** The number to spell out. Decimals are supported by most units. */
  the_number: string;
  /** The counted subject, for example a currency or a size unit. */
  unit?: string;
  /** Either مائة or مئة; defaults to مائة when omitted. */
  hundreds_form?: string;
}

export interface RetryOptions {
  /** Retries performed after the first attempt. */
  maxRetries?: number;
  /** Base delay in milliseconds for exponential backoff. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds enforced with AbortController. */
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/convert", operationId: "convert" },
];

export const DEFAULT_BASE_URL = "https://tafqit.herokuapp.com";

function buildUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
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

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function retryDelayMs(response: Response | undefined, baseDelayMs: number, attempt: number): number {
  const header = response?.headers.get("Retry-After");
  const seconds = header === null || header === undefined ? 0 : Number(header);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Client for the Tafqit number-to-Arabic-text API. */
export class TafqitClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low level request helper shared by every operation. */
  async request(method: string, path: string, body?: FormData): Promise<string> {
    const url = buildUrl(this.baseUrl, path).toString();
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json, text/plain");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      let response: Response | undefined;
      try {
        response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          await delay(retryDelayMs(response, this.baseDelayMs, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, text);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !isRetryable(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(retryDelayMs(response, this.baseDelayMs, attempt));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /**
   * Convert a number into its Arabic text representation (POST /convert).
   *
   * The request is sent as multipart/form-data and the response body is
   * returned verbatim as text.
   */
  convert(params: ConvertRequest): Promise<string> {
    const form = new FormData();
    form.append("the_number", params.the_number);
    if (params.unit !== undefined) {
      form.append("unit", params.unit);
    }
    if (params.hundreds_form !== undefined) {
      form.append("hundreds_form", params.hundreds_form);
    }
    return this.request("POST", "/convert", form);
  }
}

export function createClient(options: ClientOptions = {}): TafqitClient {
  return new TafqitClient(options);
}
