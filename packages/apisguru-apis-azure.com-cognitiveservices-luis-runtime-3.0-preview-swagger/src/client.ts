/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Services LUIS Runtime
 * API (`apisguru-apis-azure.com-cognitiveservices-luis-runtime-3.0-preview-swagger`).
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
  {
    method: "GET",
    path: "/apps/{appId}/slots/{slotName}/predict",
    operationId: "Prediction_GetSlotPredictionGET",
  },
  {
    method: "POST",
    path: "/apps/{appId}/slots/{slotName}/predict",
    operationId: "Prediction_GetSlotPrediction",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/predict",
    operationId: "Prediction_GetVersionPredictionGET",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/predict",
    operationId: "Prediction_GetVersionPrediction",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The result of the sentiment analysis. */
export interface Sentiment {
  readonly label?: string;
  readonly score: number;
}

/** Represents an intent prediction. */
export interface Intent {
  readonly childApp?: Prediction;
  readonly score?: number;
}

/** Represents the prediction of a query. */
export interface Prediction {
  readonly alteredQuery?: string;
  readonly entities?: Record<string, unknown>;
  readonly intents?: Record<string, Intent>;
  readonly normalizedQuery?: string;
  readonly sentiment?: Sentiment;
  readonly topIntent?: string;
}

/** Represents the prediction response. */
export interface PredictionResponse {
  readonly query: string;
  readonly prediction: Prediction;
}

/** Defines a sub-list to append to an existing list entity. */
export interface RequestList {
  readonly canonicalForm: string;
  readonly name?: string;
  readonly synonyms?: readonly string[];
}

/** Defines an extension for a list entity. */
export interface DynamicList {
  readonly listEntityName: string;
  readonly requestLists: readonly RequestList[];
}

/** Defines a user predicted entity that extends an already existing one. */
export interface ExternalEntity {
  readonly entityName: string;
  readonly startIndex: number;
  readonly entityLength: number;
  readonly resolution?: unknown;
}

/** The custom options for the prediction request. */
export interface PredictionRequestOptions {
  readonly datetimeReference?: string;
  readonly overridePredictions?: boolean;
}

/** Represents the prediction request parameters. */
export interface PredictionRequest {
  readonly query: string;
  readonly dynamicLists?: readonly DynamicList[];
  readonly externalEntities?: readonly ExternalEntity[];
  readonly options?: PredictionRequestOptions;
}

/** Represents the definition of the error that occurred. */
export interface ErrorBody {
  readonly code: string;
  readonly message: string;
}

/** Represents the error that occurred. */
export interface ErrorResponse {
  readonly error: ErrorBody;
}

/** Optional prediction flags shared by every predict operation. */
export interface PredictionFlags {
  /** Get extra metadata for the entities predictions. */
  readonly verbose?: boolean;
  /** Return all intents instead of only the top intent. */
  readonly showAllIntents?: boolean;
  /** Log the endpoint query. */
  readonly log?: boolean;
}

/** Parameters of the GET slot prediction operation (`query` is required). */
export interface SlotPredictionQueryParams extends PredictionFlags {
  readonly query: string;
}

/** Parameters of the GET version prediction operation (`query` is required). */
export interface VersionPredictionQueryParams extends PredictionFlags {
  readonly query: string;
}

/** Constructor options for {@link LuisRuntimeClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://azure.local";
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

function segment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Typed client for the LUIS Runtime API.
 *
 * @example
 * const client = new LuisRuntimeClient({ apiKey: process.env.LUIS_KEY });
 * const result = await client.getSlotPrediction("app-id", "production", { query: "hi" });
 */
export class LuisRuntimeClient {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /apps/{appId}/slots/{slotName}/predict` */
  getSlotPrediction(
    appId: string,
    slotName: string,
    params: SlotPredictionQueryParams,
    options: RequestOptions = {}
  ): Promise<PredictionResponse> {
    return this.request<PredictionResponse>(
      "GET",
      `/apps/${segment(appId)}/slots/${segment(slotName)}/predict`,
      flags(params),
      undefined,
      options
    );
  }

  /** `POST /apps/{appId}/slots/{slotName}/predict` */
  postSlotPrediction(
    appId: string,
    slotName: string,
    body: PredictionRequest,
    params: PredictionFlags = {},
    options: RequestOptions = {}
  ): Promise<PredictionResponse> {
    return this.request<PredictionResponse>(
      "POST",
      `/apps/${segment(appId)}/slots/${segment(slotName)}/predict`,
      flags(params),
      body,
      options
    );
  }

  /** `GET /apps/{appId}/versions/{versionId}/predict` */
  getVersionPrediction(
    appId: string,
    versionId: string,
    params: VersionPredictionQueryParams,
    options: RequestOptions = {}
  ): Promise<PredictionResponse> {
    return this.request<PredictionResponse>(
      "GET",
      `/apps/${segment(appId)}/versions/${segment(versionId)}/predict`,
      flags(params),
      undefined,
      options
    );
  }

  /** `POST /apps/{appId}/versions/{versionId}/predict` */
  postVersionPrediction(
    appId: string,
    versionId: string,
    body: PredictionRequest,
    params: PredictionFlags = {},
    options: RequestOptions = {}
  ): Promise<PredictionResponse> {
    return this.request<PredictionResponse>(
      "POST",
      `/apps/${segment(appId)}/versions/${segment(versionId)}/predict`,
      flags(params),
      body,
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
    const url = this.buildUrl(path, query);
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
        if (this.apiKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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

function flags(params: PredictionFlags & { readonly query?: string }): Record<string, QueryValue> {
  return {
    query: params.query,
    verbose: params.verbose,
    "show-all-intents": params.showAllIntents,
    log: params.log,
  };
}

/** Convenience factory mirroring `new LuisRuntimeClient(options)`. */
export function createClient(options: ClientOptions = {}): LuisRuntimeClient {
  return new LuisRuntimeClient(options);
}
