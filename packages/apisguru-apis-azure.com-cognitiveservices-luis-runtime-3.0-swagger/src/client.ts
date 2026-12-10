/**
 * Zero-dependency TypeScript SDK for the Azure LUIS Runtime API
 * (`apisguru-apis-azure.com-cognitiveservices-luis-runtime-3.0-swagger`).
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

/** Defines a sub-list to append to an existing list entity. */
export interface RequestList {
  canonicalForm: string;
  name?: string;
  synonyms?: string[];
}

/** Defines an extension for a list entity. */
export interface DynamicList {
  listEntityName: string;
  requestLists: RequestList[];
}

/** Defines a user predicted entity that extends an already existing one. */
export interface ExternalEntity {
  entityLength: number;
  entityName: string;
  resolution?: unknown;
  score?: number;
  startIndex: number;
}

/** The custom options for the prediction request. */
export interface PredictionRequestOptions {
  datetimeReference?: string;
  preferExternalEntities?: boolean;
}

/** Represents the prediction request parameters. */
export interface PredictionRequest {
  dynamicLists?: DynamicList[];
  externalEntities?: ExternalEntity[];
  options?: PredictionRequestOptions;
  query: string;
}

/** The result of the sentiment analysis. */
export interface Sentiment {
  label?: string;
  score: number;
}

/** Represents an intent prediction. */
export interface Intent {
  childApp?: Prediction;
  score?: number;
}

/** Represents the prediction of a query. */
export interface Prediction {
  alteredQuery?: string;
  entities: Record<string, unknown>;
  intents: Record<string, Intent>;
  sentiment?: Sentiment;
  topIntent: string;
}

/** Represents the prediction response. */
export interface PredictionResponse {
  prediction: Prediction;
  query: string;
}

/** Represents the error body that occurred. */
export interface ErrorBody {
  code: string;
  message: string;
}

/** Represents the error that occurred. */
export interface ErrorResponse {
  error: ErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `{Endpoint}/luis/prediction/v3.0`. */
  baseUrl?: string;
  /** Value substituted into the `{Endpoint}` server variable (default `https://azure.local`). */
  endpoint?: string;
  /** Subscription key sent in the `Ocp-Apim-Subscription-Key` header. */
  subscriptionKey?: string;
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
  signal?: AbortSignal;
}

/** Options shared by the four prediction operations. */
export interface PredictionQueryParams {
  verbose?: boolean;
  showAllIntents?: boolean;
  log?: boolean;
}

/** Options accepted by the GET slot prediction operation. */
export interface SlotPredictionGetParams extends PredictionQueryParams {
  query: string;
}

/** Options accepted by the GET version prediction operation. */
export interface VersionPredictionGetParams extends PredictionQueryParams {
  query: string;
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

const DEFAULT_ENDPOINT = "https://azure.local";
const DEFAULT_BASE_URL = "{Endpoint}/luis/prediction/v3.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

function boolQuery(value: boolean | undefined): string | undefined {
  return value === undefined ? undefined : String(value);
}

/**
 * Typed client for the Azure LUIS Runtime API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.LUIS_KEY });
 * const result = await client.getSlotPrediction("app-guid", "production", { query: "book a flight" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl = base.replace("{Endpoint}", options.endpoint ?? DEFAULT_ENDPOINT);
    this.subscriptionKey = options.subscriptionKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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

  /**
   * `GET /apps/{appId}/slots/{slotName}/predict` — get predictions for an application slot
   * with the query passed as a query-string parameter.
   */
  async getSlotPrediction(
    appId: string,
    slotName: string,
    params: SlotPredictionGetParams,
    options: RequestOptions = {}
  ): Promise<PredictionResponse> {
    return this.request<PredictionResponse>(
      "GET",
      `/apps/${encodeSegment(appId)}/slots/${encodeSegment(slotName)}/predict`,
      {
        query: params.query,
        verbose: boolQuery(params.verbose),
        "show-all-intents": boolQuery(params.showAllIntents),
        log: boolQuery(params.log),
      },
      undefined,
      options
    );
  }

  /**
   * `POST /apps/{appId}/slots/{slotName}/predict` — get predictions for an application slot
   * with the query supplied in the JSON request body.
   */
  async getSlotPredictionPost(
    appId: string,
    slotName: string,
    body: PredictionRequest,
    params: PredictionQueryParams = {},
    options: RequestOptions = {}
  ): Promise<PredictionResponse> {
    return this.request<PredictionResponse>(
      "POST",
      `/apps/${encodeSegment(appId)}/slots/${encodeSegment(slotName)}/predict`,
      {
        verbose: boolQuery(params.verbose),
        "show-all-intents": boolQuery(params.showAllIntents),
        log: boolQuery(params.log),
      },
      body,
      options
    );
  }

  /**
   * `GET /apps/{appId}/versions/{versionId}/predict` — get predictions for an application
   * version with the query passed as a query-string parameter.
   */
  async getVersionPrediction(
    appId: string,
    versionId: string,
    params: VersionPredictionGetParams,
    options: RequestOptions = {}
  ): Promise<PredictionResponse> {
    return this.request<PredictionResponse>(
      "GET",
      `/apps/${encodeSegment(appId)}/versions/${encodeSegment(versionId)}/predict`,
      {
        query: params.query,
        verbose: boolQuery(params.verbose),
        "show-all-intents": boolQuery(params.showAllIntents),
        log: boolQuery(params.log),
      },
      undefined,
      options
    );
  }

  /**
   * `POST /apps/{appId}/versions/{versionId}/predict` — get predictions for an application
   * version with the query supplied in the JSON request body.
   */
  async getVersionPredictionPost(
    appId: string,
    versionId: string,
    body: PredictionRequest,
    params: PredictionQueryParams = {},
    options: RequestOptions = {}
  ): Promise<PredictionResponse> {
    return this.request<PredictionResponse>(
      "POST",
      `/apps/${encodeSegment(appId)}/versions/${encodeSegment(versionId)}/predict`,
      {
        verbose: boolQuery(params.verbose),
        "show-all-intents": boolQuery(params.showAllIntents),
        log: boolQuery(params.log),
      },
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
        if (this.subscriptionKey) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.subscriptionKey));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
