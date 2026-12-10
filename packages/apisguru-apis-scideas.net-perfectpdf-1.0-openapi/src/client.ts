/**
 * Zero-dependency TypeScript SDK for the perfectpdf API.
 *
 * The perfectpdf service does one thing: it converts html/css markup into a
 * PDF document using headless Google Chrome. The whole API surface is a single
 * operation, `POST /perfectpdf/api`, which is implemented here with pure Web
 * Standards (`fetch`, `URL`, `Headers`, `AbortController`) and no runtime
 * dependencies.
 */

/** One OpenAPI operation implemented by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Request body for `POST /perfectpdf/api`. */
export interface PerfectPdfApiBody {
  /** api key issued by scideas */
  api_key: string;
  /** html/css markup to render as a PDF */
  html: string;
}

/** Request body accepted by {@link PerfectPdfClient.convertToPdf}. */
export interface ConvertToPdfRequest {
  /** api key; defaults to the client `apiKey` option when omitted */
  api_key?: string;
  /** html/css markup to render as a PDF */
  html: string;
}

/** Options shared by every request issued through the client. */
export interface RetryOptions {
  /** number of retries for retryable failures (default 2) */
  maxRetries?: number;
  /** base backoff in milliseconds (default 20) */
  baseDelayMs?: number;
  /** per-request timeout in milliseconds (default 30000) */
  timeoutMs?: number;
}

/** Construction options for {@link PerfectPdfClient}. */
export interface ClientOptions extends RetryOptions {
  /** API origin, defaults to {@link DEFAULT_BASE_URL} */
  baseUrl?: string;
  /** default api key injected into request bodies */
  apiKey?: string;
  /** fetch implementation, defaults to the global one */
  fetch?: typeof globalThis.fetch;
  /** extra headers sent with every request */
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

/** Every operation declared in the perfectpdf OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/perfectpdf/api", operationId: "post_perfectpdf_api" },
];

/** Default API origin taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://scideas.net";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string): string {
  const base = assertSafeBaseUrl(baseUrl);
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

/**
 * The documented 200 response is `text/html` carrying either the rendered PDF
 * document or an error message, so the payload is returned as text. JSON
 * payloads are decoded when the server answers with a JSON content type.
 */
function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return "";
  }
  if (!contentType.toLowerCase().includes("json")) {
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
 * Client for the perfectpdf html-to-pdf API.
 *
 * ```ts
 * const client = createClient({ apiKey: process.env.PERFECTPDF_API_KEY });
 * const pdf = await client.convertToPdf({ html: "<h1>Hello</h1>" });
 * ```
 */
export class PerfectPdfClient {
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

  private async request(method: string, path: string, body?: unknown): Promise<string> {
    const url = buildUrl(this.baseUrl, path);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "text/html, application/json");
        payload = JSON.stringify(body);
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
          return typeof parsed === "string" ? parsed : JSON.stringify(parsed);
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

  /**
   * Render html/css markup as a PDF document.
   *
   * Resolves with the response body: either the PDF document or the error
   * message produced by the service.
   */
  async convertToPdf(request: ConvertToPdfRequest): Promise<string> {
    const apiKey = request.api_key ?? this.apiKey;
    if (apiKey === undefined || apiKey.length === 0) {
      throw new Error("Missing api_key: pass it in the request or as the client apiKey option");
    }
    const body: PerfectPdfApiBody = { api_key: apiKey, html: request.html };
    return this.request("POST", "/perfectpdf/api", body);
  }
}

/** Create a {@link PerfectPdfClient}. */
export function createClient(options: ClientOptions = {}): PerfectPdfClient {
  return new PerfectPdfClient(options);
}
