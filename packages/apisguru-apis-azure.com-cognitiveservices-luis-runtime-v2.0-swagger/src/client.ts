/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Services LUIS
 * Runtime (prediction) API
 * (`apisguru-apis-azure.com-cognitiveservices-luis-runtime-v2.0-swagger`).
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
  { method: "GET", path: "/{appId}", operationId: "Prediction_Resolve2" },
  { method: "POST", path: "/{appId}", operationId: "Prediction_Resolve" },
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

/** An entity extracted from the utterance (plus prebuilt resolution fields). */
export interface EntityModel {
  readonly entity: string;
  readonly type: string;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly score?: number;
  readonly resolution?: Record<string, unknown>;
  readonly [extra: string]: unknown;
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
}

/** Error information returned by the API. */
export interface APIError {
  readonly message?: string;
  readonly statusCode?: string;
}

/** Shared query parameters of both prediction operations. */
export interface PredictionQuery {
  /** The timezone offset for the location of the request. */
  timezoneOffset?: number;
  /** If true, return all intents instead of just the top scoring intent. */
  verbose?: boolean;
  /** Use the staging endpoint slot. */
  staging?: boolean;
  /** Enable spell checking. */
  spellCheck?: boolean;
  /** The subscription key to use when enabling bing spell check. */
  bingSpellCheckSubscriptionKey?: string;
  /** Log query (default is true). */
  log?: boolean;
}

/** Parameters for `GET /{appId}` ({@link OrchidClient.resolveViaGet}). */
export interface ResolveViaGetParams extends PredictionQuery {
  /** The LUIS application ID (guid). */
  appId: string;
  /** The utterance to predict (max 500 characters). */
  q: string;
}

/** Parameters for `POST /{appId}` ({@link OrchidClient.resolve}). */
export interface ResolveParams extends PredictionQuery {
  /** The LUIS application ID (guid). */
  appId: string;
  /** The utterance to predict (max 500 characters). */
  query: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the westus regional endpoint of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key`. */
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

/** Supported Azure regions for the Cognitive Services endpoint. */
export const AZURE_REGIONS = [
  "westus",
  "westeurope",
  "southeastasia",
  "eastus2",
  "westcentralus",
  "westus2",
  "eastus",
  "southcentralus",
  "northeurope",
  "eastasia",
  "australiaeast",
  "brazilsouth",
] as const;

/** Azure region of the default endpoint. */
export type AzureRegion = (typeof AZURE_REGIONS)[number];

const DEFAULT_BASE_URL = "https://westus.api.cognitive.microsoft.com/luis/v2.0/apps";
const SUBSCRIPTION_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const MAX_QUERY_LENGTH = 500;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Build the regional API root, e.g. `https://westeurope.api.cognitive.microsoft.com/luis/v2.0/apps`. */
export function regionalBaseUrl(region: AzureRegion = "westus"): string {
  return `https://${region}.api.cognitive.microsoft.com/luis/v2.0/apps`;
}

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

function assertUtterance(value: string): string {
  if (value.length === 0) {
    throw new Error("Utterance must not be empty");
  }
  if (value.length > MAX_QUERY_LENGTH) {
    throw new Error(`Utterance exceeds the ${MAX_QUERY_LENGTH} character maximum`);
  }
  return value;
}

/**
 * Typed client for the LUIS Runtime prediction API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.LUIS_KEY });
 * const result = await client.resolve({ appId, query: "forward to frank 30 dollars" });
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

  /** `GET /{appId}` (Prediction_Resolve2) — predictions via query string. */
  async resolveViaGet(params: ResolveViaGetParams, options: RequestOptions = {}): Promise<LuisResult> {
    return this.request<LuisResult>(
      "GET",
      this.appPath(params.appId),
      this.queryParams(params, assertUtterance(params.q)),
      undefined,
      options
    );
  }

  /** `POST /{appId}` (Prediction_Resolve) — predictions via JSON body. */
  async resolve(params: ResolveParams, options: RequestOptions = {}): Promise<LuisResult> {
    return this.request<LuisResult>(
      "POST",
      this.appPath(params.appId),
      this.queryParams(params, undefined),
      assertUtterance(params.query),
      options
    );
  }

  private appPath(appId: string): string {
    if (appId.length === 0) {
      throw new Error("appId must not be empty");
    }
    return `/${encodeURIComponent(appId)}`;
  }

  private queryParams(params: PredictionQuery, q: string | undefined): Record<string, QueryValue> {
    return {
      q,
      timezoneOffset: params.timezoneOffset,
      verbose: params.verbose,
      staging: params.staging,
      spellCheck: params.spellCheck,
      "bing-spell-check-subscription-key": params.bingSpellCheckSubscriptionKey,
      log: params.log,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: string | undefined,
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
        if (this.subscriptionKey !== undefined) {
          headers.set(SUBSCRIPTION_KEY_HEADER, sanitizeHeaderValue(this.subscriptionKey));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
