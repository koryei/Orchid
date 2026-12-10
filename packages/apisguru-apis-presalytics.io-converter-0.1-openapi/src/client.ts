/**
 * Zero-dependency TypeScript SDK for the Presalytics Doc Converter API
 * (`apisguru-apis-presalytics.io-converter-0.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/svgconvert", operationId: "svgconvert" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Document payload accepted by {@link DocConverterClient.svgconvert}. */
export type ConvertibleDocument = Blob | ArrayBuffer | Uint8Array;

/** Successful `POST /svgconvert` payload (`{"blob_name", "blob_url"}`). */
export interface SvgConvertResponse {
  readonly blob_name?: string;
  readonly blob_url?: string;
}

/** Constructor options for {@link DocConverterClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization` when provided. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 60000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options for a single conversion. */
export interface ConvertOptions extends RequestOptions {
  /** File name reported in the multipart body (default `document.pptx`). */
  filename?: string;
  /** MIME type of the uploaded document. */
  contentType?: string;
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

const DEFAULT_BASE_URL = "https://api.presalytics.io/doc-converter";
const DEFAULT_FILENAME = "document.pptx";
const DEFAULT_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function toBlob(document: ConvertibleDocument, contentType: string): Blob {
  if (document instanceof Blob) {
    return document;
  }
  const bytes = document instanceof Uint8Array ? document : new Uint8Array(document);
  if (bytes.byteLength === 0) {
    throw new Error("Document payload must not be empty");
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: contentType });
}

function parseBody(text: string, allowText: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (allowText) {
      return text;
    }
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Presalytics Doc Converter API.
 *
 * @example
 * const client = new DocConverterClient();
 * const svg = await client.svgconvert(pptxBytes, { filename: "deck.pptx" });
 * console.log(svg.blob_url);
 */
export class DocConverterClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 60_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string | number> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(String(value));
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /**
   * `POST /svgconvert` — convert a pptx/OpenXml or OpenOffice document into an
   * SVG vector file. Returns the stored blob name and its public URL.
   */
  async svgconvert(
    document: ConvertibleDocument,
    options: ConvertOptions = {}
  ): Promise<SvgConvertResponse> {
    const contentType = options.contentType ?? DEFAULT_CONTENT_TYPE;
    const blob = toBlob(document, contentType);
    const filename = options.filename ?? DEFAULT_FILENAME;
    if (filename.length === 0 || /[\\/]/.test(filename)) {
      throw new Error(`Unsafe file name: ${filename}`);
    }
    const form = new FormData();
    form.set("file", blob, filename);
    return this.request<SvgConvertResponse>("POST", "/svgconvert", form, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: FormData,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.apiKey}`));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, body, signal: controller.signal };

        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.ok) {
          return parseBody(text, true) as T;
        }
        const parsed = parseBody(text, true);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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

/** Convenience factory mirroring `new DocConverterClient(options)`. */
export function createClient(options: ClientOptions = {}): DocConverterClient {
  return new DocConverterClient(options);
}
