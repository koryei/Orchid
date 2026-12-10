/**
 * Zero-dependency TypeScript SDK for Amazon Personalize Events (2018-03-22).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is an AWS JSON 1.1 style `POST` against a fixed resource path
 * (`/events`, `/items`, `/users`) described by the OpenAPI document.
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

/** Configuration for {@link PersonalizeEventsClient}. */
export interface PersonalizeEventsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class PersonalizeEventsApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(message);
    this.name = "PersonalizeEventsApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://personalize-events.${DEFAULT_REGION}.amazonaws.com`;

/** Header carrying the AWS SigV4 date stamp. */
export const AMZ_DATE_HEADER = "X-Amz-Date";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a dataset (`arn:...:personalize:...`). */
export type Arn = string;
/** ISO-8601 date-time string. */
export type Date = string;
/** Short string attribute with a 1-256 length range. */
export type StringType = string;
/** Floating point event value. */
export type FloatType = number;
/** Item identifier (sensitive, 1-256 chars). */
export type ItemId = string;
/** User identifier (sensitive, 1-256 chars). */
export type UserId = string;
/** Recommendation list identifier (1-40 chars). */
export type RecommendationId = string;
/** Metric attribution source string (up to 1024 printable chars). */
export type EventAttributionSource = string;

/** Sequence of item IDs shown to the user, 1-25 entries. */
export type Impression = ItemId[];

/** Contains information about a metric attribution associated with an event. */
export interface MetricAttribution {
  eventAttributionSource: EventAttributionSource;
}

/** Represents user interaction event information sent using `PutEvents`. */
export interface Event {
  eventId?: StringType;
  eventType: StringType;
  eventValue?: FloatType;
  itemId?: ItemId;
  properties?: string;
  sentAt: Date;
  recommendationId?: RecommendationId;
  impression?: Impression;
  metricAttribution?: MetricAttribution;
}

/** A list of event data from the session, 1-10 entries. */
export type EventList = Event[];

/** Request body of `PutEvents`. */
export interface PutEventsRequest {
  trackingId: StringType;
  userId?: UserId;
  sessionId: StringType;
  eventList: EventList;
}

/** Represents item metadata added to an Items dataset using `PutItems`. */
export interface Item {
  itemId: StringType;
  properties?: string;
}

/** A list of item data, 1-10 entries. */
export type ItemList = Item[];

/** Request body of `PutItems`. */
export interface PutItemsRequest {
  datasetArn: Arn;
  items: ItemList;
}

/** Represents user metadata added to a Users dataset using `PutUsers`. */
export interface User {
  userId: StringType;
  properties?: string;
}

/** A list of user data, 1-10 entries. */
export type UserList = User[];

/** Request body of `PutUsers`. */
export interface PutUsersRequest {
  datasetArn: Arn;
  users: UserList;
}

/** AWS SigV4 presign/authorization headers accepted by every operation. */
export interface AmzHeaders {
  "X-Amz-Content-Sha256"?: string;
  "X-Amz-Date"?: string;
  "X-Amz-Algorithm"?: string;
  "X-Amz-Credential"?: string;
  "X-Amz-Security-Token"?: string;
  "X-Amz-Signature"?: string;
  "X-Amz-SignedHeaders"?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/events", operationId: "PutEvents" },
  { method: "POST", path: "/items", operationId: "PutItems" },
  { method: "POST", path: "/users", operationId: "PutUsers" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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

/** Rejects header values containing CRLF sequences (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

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
 * Client for Amazon Personalize Events.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each operation stays a thin, typed wrapper.
 */
export class PersonalizeEventsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PersonalizeEventsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://personalize-events.${region}.amazonaws.com`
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
    path: string,
    operationId: string,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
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
        throw new PersonalizeEventsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          errorCode(parsed, response.status),
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PersonalizeEventsApiError) {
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

  /** Records user interaction event data for a session. */
  putEvents(input: PutEventsRequest, options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", "/events", "PutEvents", input, options);
  }

  /** Adds one or more items to an Items dataset. */
  putItems(input: PutItemsRequest, options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", "/items", "PutItems", input, options);
  }

  /** Adds one or more users to a Users dataset. */
  putUsers(input: PutUsersRequest, options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", "/users", "PutUsers", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: PersonalizeEventsClientConfig = {}
): PersonalizeEventsClient {
  return new PersonalizeEventsClient(config);
}
