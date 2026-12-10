/**
 * Zero-dependency TypeScript SDK for the Google Cloud Translation API
 * (`apisguru-apis-googleapis.com-translate-v3beta1-openapi`).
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
  { method: "DELETE", path: "/v3beta1/{name}", operationId: "translate.projects.locations.operations.delete" },
  { method: "GET", path: "/v3beta1/{name}", operationId: "translate.projects.locations.operations.get" },
  { method: "GET", path: "/v3beta1/{name}/locations", operationId: "translate.projects.locations.list" },
  { method: "GET", path: "/v3beta1/{name}/operations", operationId: "translate.projects.locations.operations.list" },
  { method: "POST", path: "/v3beta1/{name}:cancel", operationId: "translate.projects.locations.operations.cancel" },
  { method: "POST", path: "/v3beta1/{name}:wait", operationId: "translate.projects.locations.operations.wait" },
  { method: "GET", path: "/v3beta1/{parent}/glossaries", operationId: "translate.projects.locations.glossaries.list" },
  { method: "POST", path: "/v3beta1/{parent}/glossaries", operationId: "translate.projects.locations.glossaries.create" },
  { method: "GET", path: "/v3beta1/{parent}/supportedLanguages", operationId: "translate.projects.locations.getSupportedLanguages" },
  { method: "POST", path: "/v3beta1/{parent}:batchTranslateDocument", operationId: "translate.projects.locations.batchTranslateDocument" },
  { method: "POST", path: "/v3beta1/{parent}:batchTranslateText", operationId: "translate.projects.locations.batchTranslateText" },
  { method: "POST", path: "/v3beta1/{parent}:detectLanguage", operationId: "translate.projects.locations.detectLanguage" },
  { method: "POST", path: "/v3beta1/{parent}:translateDocument", operationId: "translate.projects.locations.translateDocument" },
  { method: "POST", path: "/v3beta1/{parent}:translateText", operationId: "translate.projects.locations.translateText" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Google API query parameters accepted by every operation. */
export interface CommonParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Parameters shared by the paginated list operations. */
export interface ListParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `getSupportedLanguages`. */
export interface SupportedLanguagesParams extends CommonParams {
  displayLanguageCode?: string;
  model?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent as an `Authorization: Bearer` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429 and transient failures (default 2). */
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

/** Low-level request description used by {@link OrchidClient.request}. */
export interface RequestParams {
  readonly path?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
}

/** The `google.rpc.Status` error model. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation resource. */
export interface Operation {
  readonly name?: string;
  readonly metadata?: Record<string, unknown>;
  readonly done?: boolean;
  readonly error?: Status;
  readonly response?: Record<string, unknown>;
}

/** A generic empty message. */
export type Empty = { readonly [field: string]: unknown };

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: Record<string, unknown>;
}

/** Response of `listLocations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response of `listOperations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Request body of `waitOperation`. */
export interface WaitOperationRequest {
  readonly timeout?: string;
}

/** Request body of `cancelOperation` (no fields are defined by the API). */
export type CancelOperationRequest = Record<string, never>;

/** Google Cloud Storage source location. */
export interface GcsSource {
  readonly inputUri?: string;
}

/** Google Cloud Storage destination location. */
export interface GcsDestination {
  readonly outputUriPrefix?: string;
}

/** Used with unidirectional glossaries. */
export interface LanguageCodePair {
  readonly sourceLanguageCode?: string;
  readonly targetLanguageCode?: string;
}

/** Used with equivalent term set glossaries. */
export interface LanguageCodesSet {
  readonly languageCodes?: readonly string[];
}

/** Input configuration for glossaries. */
export interface GlossaryInputConfig {
  readonly gcsSource?: GcsSource;
}

/** Represents a glossary built from user provided data. */
export interface Glossary {
  readonly name?: string;
  readonly languagePair?: LanguageCodePair;
  readonly languageCodesSet?: LanguageCodesSet;
  readonly inputConfig?: GlossaryInputConfig;
  readonly entryCount?: number;
  readonly submitTime?: string;
  readonly endTime?: string;
}

/** Response of `listGlossaries`. */
export interface ListGlossariesResponse {
  readonly glossaries?: readonly Glossary[];
  readonly nextPageToken?: string;
}

/** A single supported language. */
export interface SupportedLanguage {
  readonly languageCode?: string;
  readonly displayName?: string;
  readonly supportSource?: boolean;
  readonly supportTarget?: boolean;
}

/** Response of `getSupportedLanguages`. */
export interface SupportedLanguages {
  readonly languages?: readonly SupportedLanguage[];
}

/** Configures which glossary is applied for a target language. */
export interface TranslateTextGlossaryConfig {
  readonly glossary?: string;
  readonly ignoreCase?: boolean;
}

/** A single translation response. */
export interface Translation {
  readonly translatedText?: string;
  readonly model?: string;
  readonly detectedLanguageCode?: string;
  readonly glossaryConfig?: TranslateTextGlossaryConfig;
}

/** Response of `translateText`. */
export interface TranslateTextResponse {
  readonly translations?: readonly Translation[];
  readonly glossaryTranslations?: readonly Translation[];
}

/** A single detected language. */
export interface DetectedLanguage {
  readonly languageCode?: string;
  readonly confidence?: number;
}

/** Response of `detectLanguage`. */
export interface DetectLanguageResponse {
  readonly languages?: readonly DetectedLanguage[];
}

/** A translated document message. */
export interface DocumentTranslation {
  readonly byteStreamOutputs?: readonly string[];
  readonly mimeType?: string;
  readonly detectedLanguageCode?: string;
}

/** Response of `translateDocument`. */
export interface TranslateDocumentResponse {
  readonly documentTranslation?: DocumentTranslation;
  readonly glossaryDocumentTranslation?: DocumentTranslation;
  readonly model?: string;
  readonly glossaryConfig?: TranslateTextGlossaryConfig;
}

/** The request message for synchronous translation. */
export interface TranslateTextRequest {
  readonly contents?: readonly string[];
  readonly targetLanguageCode?: string;
  readonly sourceLanguageCode?: string;
  readonly mimeType?: string;
  readonly model?: string;
  readonly labels?: Record<string, string>;
  readonly glossaryConfig?: TranslateTextGlossaryConfig;
}

/** The request message for language detection. */
export interface DetectLanguageRequest {
  readonly content?: string;
  readonly mimeType?: string;
  readonly model?: string;
  readonly labels?: Record<string, string>;
}

/** A document translation request input config. */
export interface DocumentInputConfig {
  readonly content?: string;
  readonly mimeType?: string;
  readonly gcsSource?: GcsSource;
}

/** A document translation request output config. */
export interface DocumentOutputConfig {
  readonly gcsDestination?: GcsDestination;
  readonly mimeType?: string;
}

/** A document translation request. */
export interface TranslateDocumentRequest {
  readonly documentInputConfig?: DocumentInputConfig;
  readonly targetLanguageCode?: string;
  readonly sourceLanguageCode?: string;
  readonly documentOutputConfig?: DocumentOutputConfig;
  readonly glossaryConfig?: TranslateTextGlossaryConfig;
  readonly model?: string;
  readonly labels?: Record<string, string>;
  readonly customizedAttribution?: string;
  readonly enableRotationCorrection?: boolean;
  readonly enableShadowRemovalNativePdf?: boolean;
  readonly isTranslateNativePdfOnly?: boolean;
}

/** The batch translation request. */
export interface BatchTranslateTextRequest {
  readonly sourceLanguageCode?: string;
  readonly targetLanguageCodes?: readonly string[];
  readonly inputConfigs?: readonly { readonly gcsSource?: GcsSource; readonly mimeType?: string }[];
  readonly outputConfig?: { readonly gcsDestination?: GcsDestination };
  readonly glossaries?: Record<string, TranslateTextGlossaryConfig>;
  readonly models?: Record<string, string>;
  readonly labels?: Record<string, string>;
}

/** The batch document translation request. */
export interface BatchTranslateDocumentRequest {
  readonly sourceLanguageCode?: string;
  readonly targetLanguageCodes?: readonly string[];
  readonly inputConfigs?: readonly { readonly gcsSource?: GcsSource }[];
  readonly outputConfig?: { readonly gcsDestination?: GcsDestination };
  readonly glossaries?: Record<string, TranslateTextGlossaryConfig>;
  readonly models?: Record<string, string>;
  readonly formatConversions?: Record<string, string>;
  readonly customizedAttribution?: string;
  readonly enableRotationCorrection?: boolean;
  readonly enableShadowRemovalNativePdf?: boolean;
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

const DEFAULT_BASE_URL = "https://translation.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const IDEMPOTENT_METHODS = new Set<string>(["GET", "HEAD", "DELETE", "PUT"]);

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

function encodeSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(segment);
}

function expandPath(template: string, params: Readonly<Record<string, string>> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value.split("/").map(encodeSegment).join("/");
  });
}

function commonQuery(common: CommonParams | undefined): Record<string, QueryValue> {
  if (!common) {
    return {};
  }
  const query: Record<string, QueryValue> = {};
  if (common.xgafv !== undefined) query["$.xgafv"] = common.xgafv;
  if (common.accessToken !== undefined) query.access_token = common.accessToken;
  if (common.alt !== undefined) query.alt = common.alt;
  if (common.callback !== undefined) query.callback = common.callback;
  if (common.fields !== undefined) query.fields = common.fields;
  if (common.key !== undefined) query.key = common.key;
  if (common.oauthToken !== undefined) query.oauth_token = common.oauthToken;
  if (common.prettyPrint !== undefined) query.prettyPrint = common.prettyPrint;
  if (common.quotaUser !== undefined) query.quotaUser = common.quotaUser;
  if (common.uploadProtocol !== undefined) query.upload_protocol = common.uploadProtocol;
  if (common.uploadType !== undefined) query.uploadType = common.uploadType;
  return query;
}

function listQuery(params: ListParams): Record<string, QueryValue> {
  return {
    filter: params.filter,
    pageSize: params.pageSize,
    pageToken: params.pageToken,
    ...commonQuery(params),
  };
}

/**
 * Typed client for the Google Cloud Translation API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const res = await client.translateText("projects/demo/locations/global", {
 *   contents: ["hello"],
 *   targetLanguageCode: "es",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v3beta1/{name}` - deletes a long-running operation. */
  deleteOperation(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v3beta1/{name}", { path: { name }, query: commonQuery(params) }, options);
  }

  /** `GET /v3beta1/{name}` - gets the latest state of a long-running operation. */
  getOperation(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v3beta1/{name}", { path: { name }, query: commonQuery(params) }, options);
  }

  /** `GET /v3beta1/{name}/locations` - lists the supported locations. */
  listLocations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v3beta1/{name}/locations",
      { path: { name }, query: listQuery(params) },
      options
    );
  }

  /** `GET /v3beta1/{name}/operations` - lists operations of a parent resource. */
  listOperations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v3beta1/{name}/operations",
      { path: { name }, query: listQuery(params) },
      options
    );
  }

  /** `POST /v3beta1/{name}:cancel` - starts asynchronous cancellation of an operation. */
  cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      "/v3beta1/{name}:cancel",
      { path: { name }, query: commonQuery(params), body },
      options
    );
  }

  /** `POST /v3beta1/{name}:wait` - waits for an operation to reach a terminal state. */
  waitOperation(
    name: string,
    body: WaitOperationRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v3beta1/{name}:wait",
      { path: { name }, query: commonQuery(params), body },
      options
    );
  }

  /** `GET /v3beta1/{parent}/glossaries` - lists glossaries in a project. */
  listGlossaries(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListGlossariesResponse> {
    return this.request<ListGlossariesResponse>(
      "GET",
      "/v3beta1/{parent}/glossaries",
      { path: { parent }, query: listQuery(params) },
      options
    );
  }

  /** `POST /v3beta1/{parent}/glossaries` - creates a glossary. */
  createGlossary(
    parent: string,
    glossary: Glossary,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v3beta1/{parent}/glossaries",
      { path: { parent }, query: commonQuery(params), body: glossary },
      options
    );
  }

  /** `GET /v3beta1/{parent}/supportedLanguages` - lists supported languages. */
  getSupportedLanguages(
    parent: string,
    params: SupportedLanguagesParams = {},
    options: RequestOptions = {}
  ): Promise<SupportedLanguages> {
    return this.request<SupportedLanguages>(
      "GET",
      "/v3beta1/{parent}/supportedLanguages",
      {
        path: { parent },
        query: {
          displayLanguageCode: params.displayLanguageCode,
          model: params.model,
          ...commonQuery(params),
        },
      },
      options
    );
  }

  /** `POST /v3beta1/{parent}:batchTranslateDocument` - async batch document translation. */
  batchTranslateDocument(
    parent: string,
    request: BatchTranslateDocumentRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v3beta1/{parent}:batchTranslateDocument",
      { path: { parent }, query: commonQuery(params), body: request },
      options
    );
  }

  /** `POST /v3beta1/{parent}:batchTranslateText` - async batch text translation. */
  batchTranslateText(
    parent: string,
    request: BatchTranslateTextRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v3beta1/{parent}:batchTranslateText",
      { path: { parent }, query: commonQuery(params), body: request },
      options
    );
  }

  /** `POST /v3beta1/{parent}:detectLanguage` - detects the language of text. */
  detectLanguage(
    parent: string,
    request: DetectLanguageRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<DetectLanguageResponse> {
    return this.request<DetectLanguageResponse>(
      "POST",
      "/v3beta1/{parent}:detectLanguage",
      { path: { parent }, query: commonQuery(params), body: request },
      options
    );
  }

  /** `POST /v3beta1/{parent}:translateDocument` - translates documents synchronously. */
  translateDocument(
    parent: string,
    request: TranslateDocumentRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<TranslateDocumentResponse> {
    return this.request<TranslateDocumentResponse>(
      "POST",
      "/v3beta1/{parent}:translateDocument",
      { path: { parent }, query: commonQuery(params), body: request },
      options
    );
  }

  /** `POST /v3beta1/{parent}:translateText` - translates input text. */
  translateText(
    parent: string,
    request: TranslateTextRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<TranslateTextResponse> {
    return this.request<TranslateTextResponse>(
      "POST",
      "/v3beta1/{parent}:translateText",
      { path: { parent }, query: commonQuery(params), body: request },
      options
    );
  }

  /** Execute an arbitrary OpenAPI operation with retries, timeouts and abort support. */
  async request<T>(method: string, template: string, params: RequestParams, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(expandPath(template, params.path), {
      ...params.query,
      ...(this.apiKey !== undefined ? { key: params.query?.key ?? this.apiKey } : {}),
    });
    const body = params.body === undefined ? undefined : JSON.stringify(params.body);
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        const retryable = response.status === 429 || (IDEMPOTENT_METHODS.has(method) && RETRYABLE_STATUS.has(response.status));
        if (retryable && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          attempt += 1;
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries && IDEMPOTENT_METHODS.has(method) && options.signal?.aborted !== true) {
          await sleep(this.baseDelayMs * (attempt + 1));
          attempt += 1;
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
