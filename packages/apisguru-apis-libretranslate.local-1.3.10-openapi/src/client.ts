/**
 * Zero-dependency TypeScript SDK for the LibreTranslate API (1.3.10).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController` and `FormData`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-libretranslate.local-1.3.10-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One language guess produced by `POST /detect`. */
export interface Detection {
  /** Language code, e.g. `en`. */
  language?: string;
  /** Confidence value between 0 and 1. */
  confidence?: number;
}

/** Body of a `POST /detect` response. */
export type Detections = Detection[];

/** Error envelope returned by LibreTranslate for 4xx/5xx responses. */
export interface ErrorResponse {
  error?: string;
}

/** A language code/name pair used by the frontend settings endpoint. */
export interface LanguagePairEntry {
  code?: string;
  name?: string;
}

/** Body of a `GET /frontend/settings` response. */
export interface FrontendSettings {
  apiKeys?: boolean;
  charLimit?: number;
  frontendTimeout?: number;
  keyRequired?: boolean;
  language?: {
    source?: LanguagePairEntry;
    target?: LanguagePairEntry;
  };
  suggestions?: boolean;
  supportedFilesFormat?: string[];
}

/** One supported language from `GET /languages`. */
export interface Language {
  code?: string;
  name?: string;
  targets?: string[];
}

/** Body of a `GET /languages` response. */
export type Languages = Language[];

/** Body of a `POST /suggest` response. */
export interface SuggestResponse {
  success?: boolean;
}

/** Body of a `POST /translate` response. */
export interface TranslateResponse {
  translatedText?: string | unknown[];
}

/** Body of a `POST /translate_file` response. */
export interface TranslateFileResponse {
  translatedFileUrl?: string;
}

/** Configuration for {@link LibreTranslateClient}. */
export interface LibreTranslateClientOptions {
  /** API root, defaults to `http://libretranslate.local`. */
  baseUrl?: string;
  /** Optional API key, forwarded as the `api_key` form field. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class LibreTranslateApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LibreTranslateApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "http://libretranslate.local";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Joins the configured base URL with an API path, rejecting anything that
 * could escape the configured origin (SSRF / protocol smuggling).
 */
export function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (!path.startsWith("/")) {
    throw new Error(`API path must start with "/": ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof LibreTranslateApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Fields accepted by `POST /suggest`. */
export interface SuggestInput {
  q: string;
  source?: string;
  target?: string;
  suggestion: string;
}

/** Fields accepted by `POST /translate`. */
export interface TranslateInput {
  q: string | string[];
  source?: string;
  target: string;
  format?: "text" | "html";
}

/** Fields accepted by `POST /translate_file`. */
export interface TranslateFileInput {
  file: Blob;
  fileName?: string;
  source?: string;
  target: string;
}

interface RequestOptions {
  method: string;
  path: string;
  form?: Record<string, string>;
  multipart?: FormData;
  signal?: AbortSignal;
}

/** Typed client for the LibreTranslate API. */
export class LibreTranslateClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: LibreTranslateClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(options: RequestOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, options.path);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(url, options);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof LibreTranslateApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(url: string, options: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    let body: BodyInit | undefined;
    if (options.multipart) {
      body = options.multipart;
    } else if (options.form) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(options.form)) {
        params.set(key, value);
      }
      if (this.apiKey) {
        params.set("api_key", this.apiKey);
      }
      headers.set("Content-Type", "application/x-www-form-urlencoded");
      body = params.toString();
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onOuterAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", onOuterAbort);
    try {
      const response = await this.fetchFn(url, {
        method: options.method,
        headers,
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new LibreTranslateApiError(
        `HTTP ${response.status} for ${options.method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onOuterAbort);
    }
  }

  // ---- translate ---------------------------------------------------------

  /** Detect the language of a single text. `POST /detect`. */
  detect(text: string, signal?: AbortSignal): Promise<Detections> {
    return this.request<Detections>({ method: "POST", path: "/detect", form: { q: text }, signal });
  }

  /** Translate text from a language to another. `POST /translate`. */
  translate(input: TranslateInput, signal?: AbortSignal): Promise<TranslateResponse> {
    const form: Record<string, string> = {
      q: Array.isArray(input.q) ? input.q.join("\n") : input.q,
      target: input.target,
    };
    if (input.source !== undefined) form.source = input.source;
    if (input.format !== undefined) form.format = input.format;
    return this.request<TranslateResponse>({ method: "POST", path: "/translate", form, signal });
  }

  /** Translate a file from a language to another. `POST /translate_file`. */
  translateFile(input: TranslateFileInput, signal?: AbortSignal): Promise<TranslateFileResponse> {
    const form = new FormData();
    form.set("file", input.file, input.fileName ?? "upload.bin");
    form.set("target", input.target);
    if (input.source !== undefined) form.set("source", input.source);
    if (this.apiKey) form.set("api_key", this.apiKey);
    return this.request<TranslateFileResponse>({ method: "POST", path: "/translate_file", multipart: form, signal });
  }

  // ---- languages ---------------------------------------------------------

  /** Retrieve the list of supported languages. `GET /languages`. */
  getLanguages(signal?: AbortSignal): Promise<Languages> {
    return this.request<Languages>({ method: "GET", path: "/languages", signal });
  }

  // ---- frontend ----------------------------------------------------------

  /** Retrieve frontend specific settings. `GET /frontend/settings`. */
  getFrontendSettings(signal?: AbortSignal): Promise<FrontendSettings> {
    return this.request<FrontendSettings>({ method: "GET", path: "/frontend/settings", signal });
  }

  // ---- feedback ----------------------------------------------------------

  /** Submit a suggestion to improve a translation. `POST /suggest`. */
  suggest(input: SuggestInput, signal?: AbortSignal): Promise<SuggestResponse> {
    const form: Record<string, string> = { q: input.q, suggestion: input.suggestion };
    if (input.source !== undefined) form.source = input.source;
    if (input.target !== undefined) form.target = input.target;
    return this.request<SuggestResponse>({ method: "POST", path: "/suggest", form, signal });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/detect", operationId: "detect" },
  { method: "POST", path: "/translate", operationId: "translate" },
  { method: "POST", path: "/translate_file", operationId: "translate_file" },
  { method: "GET", path: "/languages", operationId: "languages" },
  { method: "GET", path: "/frontend/settings", operationId: "frontend_settings" },
  { method: "POST", path: "/suggest", operationId: "suggest" },
];
