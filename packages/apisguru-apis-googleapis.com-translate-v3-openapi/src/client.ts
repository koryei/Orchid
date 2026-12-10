/**
 * Zero-dependency TypeScript SDK for the Cloud Translation API v3
 * (`apisguru-apis-googleapis.com-translate-v3-openapi`).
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
  { method: "POST", path: "/v3/{dataset}:exportData", operationId: "translate.projects.locations.datasets.exportData" },
  { method: "POST", path: "/v3/{dataset}:importData", operationId: "translate.projects.locations.datasets.importData" },
  { method: "DELETE", path: "/v3/{name}", operationId: "translate.projects.locations.operations.delete" },
  { method: "GET", path: "/v3/{name}", operationId: "translate.projects.locations.operations.get" },
  { method: "PATCH", path: "/v3/{name}", operationId: "translate.projects.locations.glossaries.glossaryEntries.patch" },
  { method: "GET", path: "/v3/{name}/locations", operationId: "translate.projects.locations.list" },
  { method: "GET", path: "/v3/{name}/operations", operationId: "translate.projects.locations.operations.list" },
  { method: "POST", path: "/v3/{name}:cancel", operationId: "translate.projects.locations.operations.cancel" },
  { method: "POST", path: "/v3/{name}:wait", operationId: "translate.projects.locations.operations.wait" },
  { method: "GET", path: "/v3/{parent}/adaptiveMtDatasets", operationId: "translate.projects.locations.adaptiveMtDatasets.list" },
  { method: "POST", path: "/v3/{parent}/adaptiveMtDatasets", operationId: "translate.projects.locations.adaptiveMtDatasets.create" },
  { method: "GET", path: "/v3/{parent}/adaptiveMtFiles", operationId: "translate.projects.locations.adaptiveMtDatasets.adaptiveMtFiles.list" },
  { method: "GET", path: "/v3/{parent}/adaptiveMtSentences", operationId: "translate.projects.locations.adaptiveMtDatasets.adaptiveMtSentences.list" },
  { method: "GET", path: "/v3/{parent}/datasets", operationId: "translate.projects.locations.datasets.list" },
  { method: "POST", path: "/v3/{parent}/datasets", operationId: "translate.projects.locations.datasets.create" },
  { method: "GET", path: "/v3/{parent}/examples", operationId: "translate.projects.locations.datasets.examples.list" },
  { method: "GET", path: "/v3/{parent}/glossaries", operationId: "translate.projects.locations.glossaries.list" },
  { method: "POST", path: "/v3/{parent}/glossaries", operationId: "translate.projects.locations.glossaries.create" },
  { method: "GET", path: "/v3/{parent}/glossaryEntries", operationId: "translate.projects.locations.glossaries.glossaryEntries.list" },
  { method: "POST", path: "/v3/{parent}/glossaryEntries", operationId: "translate.projects.locations.glossaries.glossaryEntries.create" },
  { method: "GET", path: "/v3/{parent}/models", operationId: "translate.projects.locations.models.list" },
  { method: "POST", path: "/v3/{parent}/models", operationId: "translate.projects.locations.models.create" },
  { method: "GET", path: "/v3/{parent}/supportedLanguages", operationId: "translate.projects.locations.getSupportedLanguages" },
  { method: "POST", path: "/v3/{parent}:adaptiveMtTranslate", operationId: "translate.projects.locations.adaptiveMtTranslate" },
  { method: "POST", path: "/v3/{parent}:batchTranslateDocument", operationId: "translate.projects.locations.batchTranslateDocument" },
  { method: "POST", path: "/v3/{parent}:batchTranslateText", operationId: "translate.projects.locations.batchTranslateText" },
  { method: "POST", path: "/v3/{parent}:detectLanguage", operationId: "translate.projects.locations.detectLanguage" },
  { method: "POST", path: "/v3/{parent}:importAdaptiveMtFile", operationId: "translate.projects.locations.adaptiveMtDatasets.importAdaptiveMtFile" },
  { method: "POST", path: "/v3/{parent}:romanizeText", operationId: "translate.projects.locations.romanizeText" },
  { method: "POST", path: "/v3/{parent}:translateDocument", operationId: "translate.projects.locations.translateDocument" },
  { method: "POST", path: "/v3/{parent}:translateText", operationId: "translate.projects.locations.translateText" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object as returned by the API. */
export type JsonObject = Record<string, unknown>;

/** An empty protobuf message (`google.protobuf.Empty`). */
export type Empty = Record<string, never>;

/** Per-call options. */
export interface RequestOptions {
  /** Caller cancellation signal forwarded to `fetch`. */
  signal?: AbortSignal;
  /** Extra query parameters merged into the request URL. */
  query?: Record<string, QueryValue>;
}

/** Common pagination and filtering query parameters of `list` operations. */
export interface ListParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth access token sent as the `access_token` query parameter. */
  accessToken?: string;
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

/** The request message for language detection. */
export interface DetectLanguageRequest {
  content?: string;
  labels?: Record<string, string>;
  mimeType?: string;
  model?: string;
}

/** A single detected language. */
export interface DetectedLanguage {
  confidence?: number;
  languageCode?: string;
}

/** The response message for language detection. */
export interface DetectLanguageResponse {
  languages?: DetectedLanguage[];
}

/** The request message for synchronous romanization. */
export interface RomanizeTextRequest {
  contents: string[];
  sourceLanguageCode?: string;
}

/** A single romanization response. */
export interface Romanization {
  detectedLanguageCode?: string;
  romanizedText?: string;
}

/** The response message for synchronous romanization. */
export interface RomanizeTextResponse {
  romanizations?: Romanization[];
}

/** Configures which glossary is used for a specific target language. */
export interface TranslateTextGlossaryConfig {
  glossary?: string;
  ignoreCase?: boolean;
}

/** Configures transliteration on top of translation. */
export interface TransliterationConfig {
  enableTransliteration?: boolean;
}

/** The request message for synchronous translation. */
export interface TranslateTextRequest {
  contents?: string[];
  glossaryConfig?: TranslateTextGlossaryConfig;
  labels?: Record<string, string>;
  mimeType?: string;
  model?: string;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
  transliterationConfig?: TransliterationConfig;
}

/** A single translation response. */
export interface Translation {
  detectedLanguageCode?: string;
  glossaryConfig?: TranslateTextGlossaryConfig;
  model?: string;
  translatedText?: string;
}

/** The response message for synchronous translation. */
export interface TranslateTextResponse {
  glossaryTranslations?: Translation[];
  translations?: Translation[];
}

/** A document translation request. */
export interface TranslateDocumentRequest {
  customizedAttribution?: string;
  documentInputConfig?: JsonObject;
  documentOutputConfig?: JsonObject;
  enableRotationCorrection?: boolean;
  enableShadowRemovalNativePdf?: boolean;
  glossaryConfig?: TranslateTextGlossaryConfig;
  isTranslateNativePdfOnly?: boolean;
  labels?: Record<string, string>;
  model?: string;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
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

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal blocked");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function toQuery(params: object): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Cloud Translation API v3.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const res = await client.projectsLocationsTranslateText("projects/demo", {
 *   contents: ["hello"],
 *   targetLanguageCode: "de",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v3/{dataset}:exportData` */
  projectsLocationsDatasetsExportData(dataset: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v3/{dataset}:exportData", { dataset }, body, options);
  }

  /** `POST /v3/{dataset}:importData` */
  projectsLocationsDatasetsImportData(dataset: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v3/{dataset}:importData", { dataset }, body, options);
  }

  /** `DELETE /v3/{name}` */
  projectsLocationsOperationsDelete(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v3/{name}", { name }, undefined, options);
  }

  /** `GET /v3/{name}` */
  projectsLocationsOperationsGet(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v3/{name}", { name }, undefined, options);
  }

  /** `PATCH /v3/{name}` */
  projectsLocationsGlossariesGlossaryEntriesPatch(
    name: string,
    body: JsonObject = {},
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PATCH", "/v3/{name}", { name }, body, {
      ...options,
      query: { updateMask: params.updateMask, ...options.query },
    });
  }

  /** `GET /v3/{name}/locations` */
  projectsLocationsList(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v3/{name}/locations", { name }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `GET /v3/{name}/operations` */
  projectsLocationsOperationsList(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v3/{name}/operations", { name }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `POST /v3/{name}:cancel` */
  projectsLocationsOperationsCancel(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v3/{name}:cancel", { name }, body, options);
  }

  /** `POST /v3/{name}:wait` */
  projectsLocationsOperationsWait(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v3/{name}:wait", { name }, body, options);
  }

  /** `GET /v3/{parent}/adaptiveMtDatasets` */
  projectsLocationsAdaptiveMtDatasetsList(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v3/{parent}/adaptiveMtDatasets", { parent }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `POST /v3/{parent}/adaptiveMtDatasets` */
  projectsLocationsAdaptiveMtDatasetsCreate(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v3/{parent}/adaptiveMtDatasets", { parent }, body, options);
  }

  /** `GET /v3/{parent}/adaptiveMtFiles` */
  projectsLocationsAdaptiveMtDatasetsAdaptiveMtFilesList(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v3/{parent}/adaptiveMtFiles", { parent }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `GET /v3/{parent}/adaptiveMtSentences` */
  projectsLocationsAdaptiveMtDatasetsAdaptiveMtSentencesList(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v3/{parent}/adaptiveMtSentences", { parent }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `GET /v3/{parent}/datasets` */
  projectsLocationsDatasetsList(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v3/{parent}/datasets", { parent }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `POST /v3/{parent}/datasets` */
  projectsLocationsDatasetsCreate(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v3/{parent}/datasets", { parent }, body, options);
  }

  /** `GET /v3/{parent}/examples` */
  projectsLocationsDatasetsExamplesList(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v3/{parent}/examples", { parent }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `GET /v3/{parent}/glossaries` */
  projectsLocationsGlossariesList(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v3/{parent}/glossaries", { parent }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `POST /v3/{parent}/glossaries` */
  projectsLocationsGlossariesCreate(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v3/{parent}/glossaries", { parent }, body, options);
  }

  /** `GET /v3/{parent}/glossaryEntries` */
  projectsLocationsGlossariesGlossaryEntriesList(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v3/{parent}/glossaryEntries", { parent }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `POST /v3/{parent}/glossaryEntries` */
  projectsLocationsGlossariesGlossaryEntriesCreate(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v3/{parent}/glossaryEntries", { parent }, body, options);
  }

  /** `GET /v3/{parent}/models` */
  projectsLocationsModelsList(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v3/{parent}/models", { parent }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `POST /v3/{parent}/models` */
  projectsLocationsModelsCreate(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v3/{parent}/models", { parent }, body, options);
  }

  /** `GET /v3/{parent}/supportedLanguages` */
  projectsLocationsSupportedLanguages(
    parent: string,
    params: { displayLanguageCode?: string; model?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", "/v3/{parent}/supportedLanguages", { parent }, undefined, {
      ...options,
      query: { ...toQuery(params), ...options.query },
    });
  }

  /** `POST /v3/{parent}:adaptiveMtTranslate` */
  projectsLocationsAdaptiveMtTranslate(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v3/{parent}:adaptiveMtTranslate", { parent }, body, options);
  }

  /** `POST /v3/{parent}:batchTranslateDocument` */
  projectsLocationsBatchTranslateDocument(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v3/{parent}:batchTranslateDocument", { parent }, body, options);
  }

  /** `POST /v3/{parent}:batchTranslateText` */
  projectsLocationsBatchTranslateText(parent: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v3/{parent}:batchTranslateText", { parent }, body, options);
  }

  /** `POST /v3/{parent}:detectLanguage` */
  projectsLocationsDetectLanguage(
    parent: string,
    body: DetectLanguageRequest = {},
    options: RequestOptions = {}
  ): Promise<DetectLanguageResponse> {
    return this.request<DetectLanguageResponse>("POST", "/v3/{parent}:detectLanguage", { parent }, body, options);
  }

  /** `POST /v3/{parent}:importAdaptiveMtFile` */
  projectsLocationsAdaptiveMtDatasetsImportAdaptiveMtFile(
    parent: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v3/{parent}:importAdaptiveMtFile", { parent }, body, options);
  }

  /** `POST /v3/{parent}:romanizeText` */
  projectsLocationsRomanizeText(
    parent: string,
    body: RomanizeTextRequest,
    options: RequestOptions = {}
  ): Promise<RomanizeTextResponse> {
    return this.request<RomanizeTextResponse>("POST", "/v3/{parent}:romanizeText", { parent }, body, options);
  }

  /** `POST /v3/{parent}:translateDocument` */
  projectsLocationsTranslateDocument(
    parent: string,
    body: TranslateDocumentRequest,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v3/{parent}:translateDocument", { parent }, body, options);
  }

  /** `POST /v3/{parent}:translateText` */
  projectsLocationsTranslateText(
    parent: string,
    body: TranslateTextRequest,
    options: RequestOptions = {}
  ): Promise<TranslateTextResponse> {
    return this.request<TranslateTextResponse>("POST", "/v3/{parent}:translateText", { parent }, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const auth: Record<string, QueryValue> = { key: this.apiKey, access_token: this.accessToken };
    const url = this.buildUrl(path, pathParams, { ...auth, ...options.query });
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
