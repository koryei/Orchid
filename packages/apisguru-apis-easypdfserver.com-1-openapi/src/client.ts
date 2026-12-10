/**
 * Zero-dependency TypeScript SDK for the EasyPDFServer API.
 *
 * Built only on Web Standards: fetch, URL, Headers, AbortController and
 * Uint8Array. Every operation in the OpenAPI document is implemented here and
 * listed in SDK_ENDPOINTS.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default API origin from the OpenAPI `servers` block. */
export const DEFAULT_BASE_URL = "https://api.easypdfserver.com";

/** Request body for POST /make-pdf. */
export interface MakePdfRequest {
  /**
   * API key issued by easypdfserver.com. Required by the API; when omitted the
   * client falls back to its `apiKey` option.
   */
  key?: string;
  /** Raw HTML document to render. Provide this or `url`. */
  html?: string;
  /** Page URL to render. Provide this or `html`. */
  url?: string;
}

/** Binary PDF payload returned by POST /make-pdf. */
export interface PdfResult {
  readonly status: number;
  readonly contentType: string;
  readonly bytes: Uint8Array;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  /** Default API key used when a request body omits `key`. */
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

/** Error thrown for non-2xx responses, timeouts and malformed payloads. */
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
  { method: "POST", path: "/make-pdf", operationId: "makePdf" },
];

function buildUrl(baseUrl: string, path: string): string {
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

async function readErrorBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Client for the EasyPDFServer HTML/URL to PDF conversion API.
 *
 * ```ts
 * const pdf = await createClient({ apiKey: "secret" }).makePdf({ html: "<h1>Hi</h1>" });
 * ```
 */
export class EasyPdfServerClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Generate a PDF from HTML or URL (POST /make-pdf). */
  async makePdf(body: MakePdfRequest): Promise<PdfResult> {
    const key = body.key || this.apiKey;
    if (!key) {
      throw new Error("Missing API key: pass `key` in the body or `apiKey` to the client");
    }
    if (!body.html && !body.url) {
      throw new Error("Provide either `html` or `url` to generate a PDF");
    }
    const payload = JSON.stringify({ key, html: body.html, url: body.url });
    const url = buildUrl(this.baseUrl, "/make-pdf");
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/pdf");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        if (response.ok) {
          const buffer = await response.arrayBuffer();
          const contentType = response.headers.get("Content-Type") ?? "application/pdf";
          if (contentType.toLowerCase().includes("json")) {
            const text = new TextDecoder().decode(buffer);
            throw new ApiError("Expected a PDF payload but received JSON", response.status, text);
          }
          return { status: response.status, contentType, bytes: new Uint8Array(buffer) };
        }
        const parsed = await readErrorBody(response);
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
}

export function createClient(options: ClientOptions = {}): EasyPdfServerClient {
  return new EasyPdfServerClient(options);
}
