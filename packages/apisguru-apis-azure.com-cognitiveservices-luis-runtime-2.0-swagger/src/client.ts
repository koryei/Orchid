/**
 * Zero-dependency TypeScript SDK for the LUIS Runtime Client API
 * (`apisguru-apis-azure.com-cognitiveservices-luis-runtime-2.0-swagger`).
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
  { method: "GET", path: "/apps/{appId}", operationId: "Prediction_Resolve2" },
  { method: "POST", path: "/apps/{appId}", operationId: "Prediction_Resolve" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An intent detected from the utterance. */
export interface IntentModel {
  readonly intent?: string;
  readonly score?: number;
}

/** Sentiment of the input utterance. */
export interface Sentiment {
  readonly label?: string;
  readonly score?: number;
}

/** An entity extracted from the utterance. */
export interface EntityModel {
  readonly entity: string;
  readonly type: string;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly score?: number;
  readonly resolution?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

/** Child entity in a LUIS composite entity. */
export interface CompositeChildModel {
  readonly type: string;
  readonly value: string;
}

/** LUIS composite entity. */
export interface CompositeEntityModel {
  readonly parentType: string;
  readonly value: string;
  readonly children: readonly CompositeChildModel[];
}

/** Prediction, based on the input query, containing intent(s) and entities. */
export interface LuisResult {
  readonly query?: string;
  readonly alteredQuery?: string;
  readonly topScoringIntent?: IntentModel;
  readonly intents?: readonly IntentModel[];
  readonly entities?: readonly EntityModel[];
  readonly compositeEntities?: readonly CompositeEntityModel[];
  readonly sentimentAnalysis?: Sentiment;
  readonly connectedServiceResult?: LuisResult;
}

/** Error information returned by the API. */
export interface ApiErrorBody {
  readonly statusCode?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the LUIS runtime server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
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

/** Optional query parameters shared by both prediction operations. */
export interface PredictionQueryOptions {
  timezoneOffset?: number;
  verbose?: boolean;
  staging?: boolean;
  spellCheck?: boolean;
  bingSpellCheckSubscriptionKey?: string;
  log?: boolean;
}

/** Parameters accepted by {@link OrchidClient.resolveQueryGet}. */
export interface ResolveGetParams extends PredictionQueryOptions {
  q: string;
  appId: string;
  subscriptionKey?: string;
}

/** Parameters accepted by {@link OrchidClient.resolveQueryPost}. */
export interface ResolvePostParams extends PredictionQueryOptions {
  query: string;
  appId: string;
  subscriptionKey?: string;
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

const DEFAULT_BASE_URL = "https://azure.local/luis/v2.0";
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

function appPath(appId: string): string {
  return `/apps/${encodeURIComponent(appId)}`;
}

function queryOptions(params: PredictionQueryOptions): Record<string, QueryValue> {
  return {
    timezoneOffset: params.timezoneOffset,
    verbose: params.verbose,
    staging: params.staging,
    spellCheck: params.spellCheck,
    "bing-spell-check-subscription-key": params.bingSpellCheckSubscriptionKey,
    log: params.log,
  };
}

/**
 * Typed client for the LUIS Runtime Client API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.LUIS_KEY });
 * const result = await client.resolveQueryGet({ appId, q: "forward to frank 30 dollars" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /apps/{appId}` — predictions for an utterance supplied as `q`. */
  async resolveQueryGet(params: ResolveGetParams, options: RequestOptions = {}): Promise<LuisResult> {
    return this.request<LuisResult>(
      "GET",
      appPath(params.appId),
      { q: params.q, ...queryOptions(params) },
      options,
      params.subscriptionKey
    );
  }

  /** `POST /apps/{appId}` — predictions for an utterance supplied in the JSON body. */
  async resolveQueryPost(params: ResolvePostParams, options: RequestOptions = {}): Promise<LuisResult> {
    return this.request<LuisResult>(
      "POST",
      appPath(params.appId),
      queryOptions(params),
      options,
      params.subscriptionKey,
      { query: params.query }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    subscriptionKey?: string,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const key = subscriptionKey ?? this.subscriptionKey;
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
        if (key !== undefined && key.length > 0) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(key));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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
