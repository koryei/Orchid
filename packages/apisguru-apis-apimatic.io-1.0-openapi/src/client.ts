/**
 * Zero-dependency TypeScript SDK for the APIMATIC API Transformer.
 * Uses only Web Standards: fetch, URL, Headers, FormData, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Output formats accepted by the transformer `format` query parameter. */
export type TransformFormat =
  | "swagger10"
  | "swagger20"
  | "swaggeryaml"
  | "apiblueprint"
  | "wadl2009"
  | "raml"
  | "apimatic";

export const TRANSFORM_FORMATS: readonly TransformFormat[] = [
  "swagger10",
  "swagger20",
  "swaggeryaml",
  "apiblueprint",
  "wadl2009",
  "raml",
  "apimatic",
];

/** Raw API description uploaded as multipart content. */
export interface TransformFile {
  content: string | Uint8Array;
  filename?: string;
  contentType?: string;
}

export interface TransformParams {
  /** Target format of the converted specification. */
  format: TransformFormat;
  /** Public URL of the API description to fetch and convert. */
  url?: string;
  /** Inline API description uploaded with the request. */
  file?: TransformFile;
  /** Optional API key forwarded as the `apikey` query parameter. */
  apiKey?: string;
  /** Preferred response media type, defaults to `application/json`. */
  accept?: string;
}

export interface TransformResult {
  /** Media type returned by the transformer. */
  contentType: string;
  /** Parsed JSON payload when the response is JSON, otherwise the raw text. */
  data: unknown;
  /** Unmodified response body. */
  raw: string;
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
  { method: "POST", path: "/transform", operationId: "ConvertAPI" },
];

const DEFAULT_BASE_URL = "https://apimatic.io/api/transform";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = parseBaseUrl(baseUrl);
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

function buildMultipart(params: TransformParams): FormData {
  const form = new FormData();
  if (params.url !== undefined && params.url !== "") {
    form.append("url", params.url);
  }
  if (params.file) {
    const { content, filename, contentType } = params.file;
    const type = contentType ?? "application/octet-stream";
    const bytes: Uint8Array<ArrayBuffer> =
      typeof content === "string" ? new TextEncoder().encode(content) : new Uint8Array(content);
    const blob = new Blob([bytes], { type });
    form.append("file", blob, filename ?? "api-description.json");
  }
  return form;
}

export class ApimaticTransformerClient {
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

  private async request(params: TransformParams): Promise<TransformResult> {
    if (!TRANSFORM_FORMATS.includes(params.format)) {
      throw new Error(`Unsupported transform format: ${String(params.format)}`);
    }
    if (!params.url && !params.file) {
      throw new Error("Provide either a url or a file to transform");
    }
    const url = buildUrl(this.baseUrl, "/transform", {
      format: params.format,
      apikey: params.apiKey,
    });
    const body = buildMultipart(params);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", sanitizeHeaderValue(params.accept ?? "application/json"));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        });
        const raw = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        let parsed: unknown = raw;
        if (raw.length > 0 && contentType.includes("json")) {
          try {
            parsed = JSON.parse(raw);
          } catch {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, raw);
          }
        }
        if (response.ok) {
          return { contentType, data: parsed, raw };
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** Convert an API description into the requested format (POST /transform). */
  async transform(params: TransformParams): Promise<TransformResult> {
    return this.request(params);
  }
}

export function createClient(options: ClientOptions = {}): ApimaticTransformerClient {
  return new ApimaticTransformerClient(options);
}
