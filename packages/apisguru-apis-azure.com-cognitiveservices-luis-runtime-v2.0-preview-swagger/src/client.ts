import type {
  APIError,
  AzureRegions,
  LuisResult,
  PredictionQueryOptions,
  Q,
  Resolve2Params,
  ResolveParams,
} from "./types.js";

export type {
  APIError,
  AzureRegions,
  CompositeChildModel,
  CompositeEntityModel,
  EntityModel,
  EntityWithResolution,
  EntityWithScore,
  IntentModel,
  LuisResult,
  PredictionQueryOptions,
  Q,
  Resolve2Params,
  ResolveParams,
  Sentiment,
} from "./types.js";

/** One operation of the LUIS runtime API, as declared in the OpenAPI document. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (METHOD, path) pair published by the LUIS runtime v2.0 preview OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/{appId}", operationId: "Prediction_Resolve2" },
  { method: "POST", path: "/{appId}", operationId: "Prediction_Resolve" },
] as const;

/** Default Azure region used when none is supplied. */
export const DEFAULT_AZURE_REGION: AzureRegions = "westus";

/** Configuration accepted by {@link LuisRuntimeClient}. */
export interface LuisRuntimeClientConfig {
  /** Base URL of the API, defaults to the regional Cognitive Services endpoint. */
  baseUrl?: string;
  /** Azure region used to derive the default base URL. */
  azureRegion?: AzureRegions;
  /** Subscription key sent as the Ocp-Apim-Subscription-Key header. */
  subscriptionKey?: string;
  /** Extra headers applied to every request. */
  headers?: Record<string, string>;
  /** Request timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
  /** Number of retries for retryable failures (429, 5xx, network), defaults to 2. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Custom fetch implementation, defaults to the global fetch. */
  fetch?: typeof fetch;
}

/** Error thrown for non successful HTTP responses. */
export class LuisRuntimeApiError extends Error {
  readonly status: number;
  readonly body: APIError | string | undefined;

  constructor(message: string, status: number, body: APIError | string | undefined) {
    super(message);
    this.name = "LuisRuntimeApiError";
    this.status = status;
    this.body = body;
  }
}

/** Build the regional Cognitive Services base URL for a given Azure region. */
export function baseUrlForRegion(region: AzureRegions): string {
  return `https://${region}.api.cognitive.microsoft.com/luis/v2.0/apps`;
}

/** Default API base URL for the default Azure region. */
export const DEFAULT_BASE_URL = baseUrlForRegion(DEFAULT_AZURE_REGION);

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function assertSafeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Header value must not contain CR or LF characters");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL origin does not match the configured base URL");
  }
  return url.toString();
}

function appendQuery(url: string, query: Record<string, unknown>): string {
  const target = new URL(url);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    target.searchParams.set(key, String(value));
  }
  return target.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Zero-dependency TypeScript client for the Azure LUIS runtime v2.0 preview API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */
export class LuisRuntimeClient {
  private readonly baseUrl: string;
  private readonly headers: Headers;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: LuisRuntimeClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? baseUrlForRegion(config.azureRegion ?? DEFAULT_AZURE_REGION);
    this.headers = new Headers();
    this.headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      this.headers.set(key, assertSafeHeaderValue(value));
    }
    if (config.subscriptionKey) {
      this.headers.set("Ocp-Apim-Subscription-Key", assertSafeHeaderValue(config.subscriptionKey));
    }
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
  }

  /** Low level JSON request helper used by every typed method. */
  async request<TResponse>(
    method: string,
    path: string,
    options: { query?: Record<string, unknown>; body?: unknown } = {}
  ): Promise<TResponse> {
    const url = appendQuery(resolveUrl(this.baseUrl, path), options.query ?? {});
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers(this.headers);
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        clearTimeout(timer);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as TResponse;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new LuisRuntimeApiError(
          `LUIS runtime request failed with status ${response.status}`,
          response.status,
          typeof parsed === "string" ? parsed : (parsed as APIError | undefined)
        );
      } catch (error) {
        clearTimeout(timer);
        lastError = error;
        if (error instanceof LuisRuntimeApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
    throw lastError;
  }

  /**
   * Gets predictions for a given utterance via GET.
   * `GET /{appId}` (operationId `Prediction_Resolve2`).
   */
  resolve2(params: Resolve2Params): Promise<LuisResult> {
    const { appId, ...query } = params;
    return this.request<LuisResult>("GET", `/${encodeURIComponent(appId)}`, { query });
  }

  /**
   * Gets predictions for a given utterance via POST.
   * `POST /{appId}` (operationId `Prediction_Resolve`).
   */
  resolve(params: ResolveParams, query: Q): Promise<LuisResult> {
    const { appId, ...rest } = params;
    return this.request<LuisResult>("POST", `/${encodeURIComponent(appId)}`, {
      query: rest satisfies PredictionQueryOptions,
      body: query,
    });
  }
}
