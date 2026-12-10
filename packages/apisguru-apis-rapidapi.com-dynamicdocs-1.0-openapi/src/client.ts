/**
 * Zero-dependency TypeScript SDK for the ADVICEment DynamicDocs API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface CompileDocumentResult {
  documentStatusUrl?: string;
}

export interface CompileParams {
  templateToken: string;
  data?: Record<string, unknown>;
  contentType?: string;
  docUrlExpiresIn?: number;
  latexCompiler?: "pdflatex" | "lualatex";
  latexRuns?: number;
  mainFileName?: string;
  docFileName?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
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
  { method: "POST", path: "/templates/{template-token}/compile", operationId: "compile" },
];

const DEFAULT_BASE_URL = "https://dynamicdocs.p.rapidapi.com";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`${label} is required`);
  }
  if (value === "." || value === "..") {
    throw new Error(`${label} must not be a relative path segment`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.includes("%2F") || encoded.includes("%2f")) {
    throw new Error(`${label} must not contain a path separator`);
  }
  return encoded;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): URL {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key.trim(), value);
    }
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

export class DynamicDocsClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    body: unknown,
    extraHeaders: Record<string, string>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query).toString();
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const init: RequestInit = { method, headers };
      if (body !== undefined) {
        init.body = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      init.signal = controller.signal;
      try {
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !isRetryable(error.status)) {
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

  /** Compile a PDF document from a specific template (POST /templates/{template-token}/compile). */
  async compile(params: CompileParams): Promise<CompileDocumentResult> {
    const token = encodePathSegment(params.templateToken, "templateToken");
    if (params.latexRuns !== undefined && (params.latexRuns < 1 || params.latexRuns > 3)) {
      throw new Error("latexRuns must be between 1 and 3");
    }
    if (
      params.latexCompiler !== undefined &&
      params.latexCompiler !== "pdflatex" &&
      params.latexCompiler !== "lualatex"
    ) {
      throw new Error("latexCompiler must be pdflatex or lualatex");
    }
    if (params.docUrlExpiresIn !== undefined && params.docUrlExpiresIn < 0) {
      throw new Error("docUrlExpiresIn must be a positive number of seconds");
    }
    const query: Record<string, string | undefined> = {
      "doc-url-expires-in": params.docUrlExpiresIn === undefined ? undefined : String(params.docUrlExpiresIn),
      "latex-compiler": params.latexCompiler,
      "latex-runs ": params.latexRuns === undefined ? undefined : String(params.latexRuns),
      "main-file-name": params.mainFileName,
      "doc-file-name": params.docFileName,
    };
    return this.request<CompileDocumentResult>(
      "POST",
      `/templates/${token}/compile`,
      query,
      params.data ?? {},
      { "Content-Type": params.contentType ?? "application/json" }
    );
  }
}

export function createClient(options: ClientOptions = {}): DynamicDocsClient {
  return new DynamicDocsClient(options);
}
