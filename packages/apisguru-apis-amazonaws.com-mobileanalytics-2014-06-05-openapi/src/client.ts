/**
 * Zero-dependency TypeScript SDK for Amazon Mobile Analytics (2014-06-05).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Requests
 * follow the AWS REST-JSON protocol: events are POSTed to
 * `/2014-06-05/events` with the required `x-amz-Client-Context` header and a
 * JSON body carrying the event batch.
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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link MobileAnalyticsClient}. */
export interface MobileAnalyticsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MobileAnalyticsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MobileAnalyticsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mobileanalytics.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "mobileanalytics";

/** A name of at most 50 characters. */
export type String50Chars = string;
/** A name of at most 10 characters. */
export type String10Chars = string;
/** A string of at most 1000 characters. */
export type String0to1000Chars = string;
/** ISO-8601 timestamp, e.g. 2014-06-30T19:07:47.885Z. */
export type ISO8601Timestamp = string;
/** 64-bit signed integer. */
export type Long = number;
/** Double precision number. */
export type Double = number;

/** Describes the session an event occurred within. */
export interface Session {
  id?: String50Chars;
  duration?: Long;
  startTimestamp?: ISO8601Timestamp;
  stopTimestamp?: ISO8601Timestamp;
}

/** Map of developer supplied attribute names to values. */
export type MapOfStringToString = Record<string, String0to1000Chars>;

/** Map of developer supplied metric names to numeric values. */
export type MapOfStringToNumber = Record<string, Double>;

/** A JSON object representing one event occurrence in the app. */
export interface Event {
  eventType: String50Chars;
  timestamp: ISO8601Timestamp;
  session?: Session;
  version?: String10Chars;
  attributes?: MapOfStringToString;
  metrics?: MapOfStringToNumber;
}

/** Batch of events accepted by the PutEvents operation. */
export type EventListDefinition = Event[];

/** Exception object returned when a request fails. */
export interface BadRequestException {
  message?: string;
}

/** Input of {@link MobileAnalyticsClient.putEvents}. */
export interface PutEventsRequest extends JsonObject {
  /** Events to record; up to 40 attributes and metrics per custom event. */
  events: EventListDefinition;
  /** Client context including client ID, app title, version and package name. */
  clientContext: string;
  /** Encoding applied to the client context header value. */
  clientContextEncoding?: string;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = ["PutEvents"] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Path template of the PutEvents operation, including its header selector. */
export const PUT_EVENTS_PATH = "/2014-06-05/events#x-amz-Client-Context";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: PUT_EVENTS_PATH, operationId: "PutEvents" },
];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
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

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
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

function assertNoCrlf(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return value;
}

/**
 * Client for Amazon Mobile Analytics.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class MobileAnalyticsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MobileAnalyticsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://mobileanalytics.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation. */
  operationPath(operationId: OperationId): string {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    return endpoint === undefined ? "/" : endpoint.path;
  }

  private async invoke<T>(
    operationId: OperationId,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          headers.set(key, assertNoCrlf(key, value));
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, assertNoCrlf(key, value));
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MobileAnalyticsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MobileAnalyticsApiError || external?.aborted === true) {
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

  /** Records one or more events for the app identified in the client context. */
  putEvents(input: PutEventsRequest, options?: RequestOptions): Promise<EmptyResult> {
    const headers: Record<string, string> = {
      "x-amz-Client-Context": input.clientContext,
    };
    if (input.clientContextEncoding !== undefined) {
      headers["x-amz-Client-Context-Encoding"] = input.clientContextEncoding;
    }
    return this.invoke<EmptyResult>(
      "PutEvents",
      PUT_EVENTS_PATH,
      { events: input.events },
      options,
      headers
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: MobileAnalyticsClientConfig = {}
): MobileAnalyticsClient {
  return new MobileAnalyticsClient(config);
}
