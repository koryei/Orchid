/**
 * Zero-dependency TypeScript SDK for Amazon Personalize Runtime (2018-05-22).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Both
 * operations are AWS JSON style `POST` calls with a JSON request body.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link PersonalizeRuntimeClient}. */
export interface PersonalizeRuntimeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class PersonalizeRuntimeApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(message);
    this.name = "PersonalizeRuntimeApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://personalize-runtime.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a campaign, recommender or filter. */
export type Arn = string;
/** Identifier of an item in the catalogue. */
export type ItemID = string;
/** Identifier of a user. */
export type UserID = string;
/** Contextual metadata value. */
export type AttributeValue = string;
/** Filter placeholder value. */
export type FilterAttributeValue = string;
/** Opaque identifier of a recommendation response. */
export type RecommendationID = string;

/** Contextual metadata map (at most 150 entries). */
export type Context = Record<string, AttributeValue>;

/** Filter placeholder values (at most 25 entries). */
export type FilterValues = Record<string, FilterAttributeValue>;

/** One predicted item with its score. */
export interface PredictedItem {
  itemId?: ItemID;
  score?: number;
  promotionName?: string;
}

/** Ordered list of predicted items. */
export type ItemList = PredictedItem[];

/** A business-rule promotion applied to a subset of recommended items. */
export interface Promotion {
  name?: string;
  percentPromotedItems?: number;
  filterArn?: Arn;
  filterValues?: FilterValues;
}

/** Request body of `GetPersonalizedRanking`. */
export interface GetPersonalizedRankingRequest {
  campaignArn: Arn;
  inputList: ItemID[];
  userId: UserID;
  context?: Context;
  filterArn?: Arn;
  filterValues?: FilterValues;
}

/** Response of `GetPersonalizedRanking`. */
export interface GetPersonalizedRankingResponse {
  personalizedRanking?: ItemList;
  recommendationId?: RecommendationID;
}

/** Request body of `GetRecommendations`. */
export interface GetRecommendationsRequest {
  campaignArn?: Arn;
  itemId?: ItemID;
  userId?: UserID;
  numResults?: number;
  context?: Context;
  filterArn?: Arn;
  filterValues?: FilterValues;
  recommenderArn?: Arn;
  promotions?: Promotion[];
}

/** Response of `GetRecommendations`. */
export interface GetRecommendationsResponse {
  itemList?: ItemList;
  recommendationId?: RecommendationID;
}

interface CallOptions {
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/personalize-ranking", operationId: "GetPersonalizedRanking" },
  { method: "POST", path: "/recommendations", operationId: "GetRecommendations" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function errorCode(body: unknown, status: number): string {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string" && raw.length > 0) {
      return raw.includes("#") ? raw.slice(raw.lastIndexOf("#") + 1) : raw;
    }
  }
  return `HTTP_${status}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Client for Amazon Personalize Runtime.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each operation stays a thin typed wrapper.
 */
export class PersonalizeRuntimeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PersonalizeRuntimeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://personalize-runtime.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    method: string,
    operationId: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new PersonalizeRuntimeApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          errorCode(parsed, response.status),
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PersonalizeRuntimeApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Re-ranks a list of items for a user, most likely item first. */
  getPersonalizedRanking(
    input: GetPersonalizedRankingRequest,
    options?: RequestOptions
  ): Promise<GetPersonalizedRankingResponse> {
    return this.request<GetPersonalizedRankingResponse>(
      "POST",
      "GetPersonalizedRanking",
      "/personalize-ranking",
      { body: input, ...options }
    );
  }

  /** Returns a list of recommended items for a user, item or recommender. */
  getRecommendations(
    input: GetRecommendationsRequest,
    options?: RequestOptions
  ): Promise<GetRecommendationsResponse> {
    return this.request<GetRecommendationsResponse>("POST", "GetRecommendations", "/recommendations", {
      body: input,
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: PersonalizeRuntimeClientConfig = {}
): PersonalizeRuntimeClient {
  return new PersonalizeRuntimeClient(config);
}
