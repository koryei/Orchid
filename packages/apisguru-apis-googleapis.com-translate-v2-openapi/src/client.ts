/**
 * Zero-dependency TypeScript SDK for the Google Cloud Translation API v2
 * (`apisguru-apis-googleapis.com-translate-v2-openapi`).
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
  { method: "GET", path: "/v2", operationId: "language.translations.list" },
  { method: "POST", path: "/v2", operationId: "language.translations.translate" },
  { method: "GET", path: "/v2/detect", operationId: "language.detections.list" },
  { method: "POST", path: "/v2/detect", operationId: "language.detections.detect" },
  { method: "GET", path: "/v2/languages", operationId: "language.languages.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Shared Google API query parameters (present on every path of the document). */
export interface GoogleCommonParams {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** OAuth bearer token. */
  bearerToken?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Pretty-print response. */
  pp?: boolean;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request. */
  quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
}

/** Single translation result. */
export interface TranslationsResource {
  readonly detectedSourceLanguage?: string;
  readonly model?: string;
  readonly translatedText?: string;
}

/** Response envelope of `GET /v2` and `POST /v2`. */
export interface TranslationsListResponse {
  readonly translations?: readonly TranslationsResource[];
}

/** One detected language candidate, most likely first. */
export interface Detection {
  readonly confidence?: number;
  readonly isReliable?: boolean;
  readonly language?: string;
}

/** Array of detection candidates for a single input text. */
export type DetectionsResource = readonly Detection[];

/** Response envelope of `GET /v2/detect` and `POST /v2/detect`. */
export interface DetectionsListResponse {
  readonly detections?: readonly DetectionsResource[];
}

/** One supported language. */
export interface LanguagesResource {
  readonly language?: string;
  readonly name?: string;
}

/** Response envelope of `GET /v2/languages`. */
export interface LanguagesListResponse {
  readonly languages?: readonly LanguagesResource[];
}

/** Body of `POST /v2`. */
export interface TranslateTextRequest {
  readonly format?: "html" | "text";
  readonly model?: string;
  readonly q?: readonly string[];
  readonly source?: string;
  readonly target?: string;
}

/** Body of `POST /v2/detect`. */
export interface DetectLanguageRequest {
  readonly q?: readonly string[];
}

/** Body of the languages discovery message. */
export interface GetSupportedLanguagesRequest {
  readonly target?: string;
}

/** Query parameters of `GET /v2`. */
export interface TranslationsListParams extends GoogleCommonParams {
  /** The input text to translate. Repeat to translate several inputs. */
  q: string | readonly string[];
  /** The language to translate the input text into. */
  target: string;
  /** The customization id for translate. */
  cid?: string | readonly string[];
  /** Format of the source text, HTML (default) or plain-text. */
  format?: "html" | "text";
  /** The `model` type requested for this translation. */
  model?: string;
  /** The language of the source text. */
  source?: string;
}

/** Query parameters of `GET /v2/detect`. */
export interface DetectionsListParams extends GoogleCommonParams {
  /** The input text upon which to perform language detection. */
  q: string | readonly string[];
}

/** Query parameters of `GET /v2/languages`. */
export interface LanguagesListParams extends GoogleCommonParams {
  /** The model type for which supported languages are returned. */
  model?: string;
  /** The language used to localize the human readable language names. */
  target?: string;
}

/** Per-call options. */
export interface RequestOptions extends GoogleCommonParams {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter when none is given per call. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://translation.googleapis.com/language/translate";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [name, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (typeof value === "object") {
      for (const item of value) {
        if (item !== "") {
          url.searchParams.append(name, item);
        }
      }
    } else if (value !== "") {
      url.searchParams.set(name, String(value));
    }
  }
}

function commonQuery(input: GoogleCommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": input.xgafv,
    access_token: input.accessToken,
    alt: input.alt,
    bearer_token: input.bearerToken,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauth_token: input.oauthToken,
    pp: input.pp,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    upload_protocol: input.uploadProtocol,
    uploadType: input.uploadType,
  };
}

/**
 * Typed client for the Google Cloud Translation API v2.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.GOOGLE_API_KEY });
 * const languages = await client.listLanguages({ target: "en" });
 */
export class OrchidClient {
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** `GET /v2` (`language.translations.list`) — translate text via query params. */
  listTranslations(
    params: TranslationsListParams,
    options: RequestOptions = {}
  ): Promise<TranslationsListResponse> {
    return this.request<TranslationsListResponse>(
      "GET",
      "/v2",
      {
        ...commonQuery({ ...options, ...params }),
        q: params.q,
        target: params.target,
        cid: params.cid,
        format: params.format,
        model: params.model,
        source: params.source,
      },
      undefined,
      options
    );
  }

  /** `POST /v2` (`language.translations.translate`) — translate text via JSON body. */
  translateText(
    body: TranslateTextRequest,
    options: RequestOptions = {}
  ): Promise<TranslationsListResponse> {
    return this.request<TranslationsListResponse>("POST", "/v2", commonQuery(options), body, options);
  }

  /** `GET /v2/detect` (`language.detections.list`) — detect languages via query params. */
  listDetections(
    params: DetectionsListParams,
    options: RequestOptions = {}
  ): Promise<DetectionsListResponse> {
    return this.request<DetectionsListResponse>(
      "GET",
      "/v2/detect",
      { ...commonQuery({ ...options, ...params }), q: params.q },
      undefined,
      options
    );
  }

  /** `POST /v2/detect` (`language.detections.detect`) — detect languages via JSON body. */
  detectLanguage(
    body: DetectLanguageRequest,
    options: RequestOptions = {}
  ): Promise<DetectionsListResponse> {
    return this.request<DetectionsListResponse>(
      "POST",
      "/v2/detect",
      commonQuery(options),
      body,
      options
    );
  }

  /** `GET /v2/languages` (`language.languages.list`) — supported languages. */
  listLanguages(
    params: LanguagesListParams = {},
    options: RequestOptions = {}
  ): Promise<LanguagesListResponse> {
    return this.request<LanguagesListResponse>(
      "GET",
      "/v2/languages",
      { ...commonQuery({ ...options, ...params }), model: params.model, target: params.target },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, this.withApiKey(query));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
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

  /** Fill in the client-level API key when the call did not provide one. */
  private withApiKey(query: Record<string, QueryValue>): Record<string, QueryValue> {
    const merged: Record<string, QueryValue> = { ...query };
    const provided = merged.key;
    if (provided === undefined || provided === null || provided === "") {
      merged.key = this.apiKey;
    }
    return merged;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
