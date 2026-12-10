/**
 * Zero-dependency TypeScript SDK for the AWS IoT Data Plane (2015-05-28).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a REST call against the regional
 * `data-ats.iot.{region}.amazonaws.com` endpoint; AWS Signature Version 4
 * authorization is supplied by the caller through {@link IotDataClientConfig.headers}.
 */
import { encodePathSegment } from "./path";

export { encodePathSegment };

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

/** Configuration for {@link IotDataClient}. */
export interface IotDataClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class IotDataApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "IotDataApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://data-ats.iot.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** The name of a thing. */
export type ThingName = string;
/** The name of a named shadow. */
export type ShadowName = string;
/** An MQTT topic name. */
export type Topic = string;
/** A JSON document describing thing state. */
export type JsonDocument = string;
/** Base64-encoded message payload. */
export type Payload = string;
/** Quality of service level: 0 (at most once) or 1 (at least once). */
export type Qos = 0 | 1;
/** Epoch milliseconds timestamp. */
export type Timestamp = number;
/** Opaque pagination token. */
export type NextToken = string;
/** Number of shadows returned per page (1-100). */
export type PageSize = number;
/** Number of retained messages returned per page (1-200). */
export type MaxResults = number;
/** Base64-encoded JSON array of MQTT5 user properties. */
export type UserPropertiesBlob = string;
/** Payload format indicator of an MQTT5 publish. */
export type PayloadFormatIndicator = "UNSPECIFIED_BYTES" | "UTF8_DATA";

/** Response of DeleteThingShadow / UpdateThingShadow / GetThingShadow. */
export interface ThingShadowResponse extends JsonObject {
  payload?: JsonDocument;
}

/** Response of GetRetainedMessage. */
export interface GetRetainedMessageResponse extends JsonObject {
  topic?: Topic;
  payload?: Payload;
  qos?: Qos;
  lastModifiedTime?: Timestamp;
  userProperties?: UserPropertiesBlob;
}

/** Response of ListNamedShadowsForThing. */
export interface ListNamedShadowsForThingResponse extends JsonObject {
  results?: ShadowName[];
  nextToken?: NextToken;
  timestamp?: Timestamp;
}

/** Summary of one retained message. */
export interface RetainedMessageSummary extends JsonObject {
  topic?: Topic;
  payloadSize?: number;
  qos?: Qos;
  lastModifiedTime?: Timestamp;
}

/** Response of ListRetainedMessages. */
export interface ListRetainedMessagesResponse extends JsonObject {
  retainedTopics?: RetainedMessageSummary[];
  nextToken?: NextToken;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

export interface GetThingShadowParams {
  thingName: ThingName;
  name?: ShadowName;
}

export interface DeleteThingShadowParams {
  thingName: ThingName;
  name?: ShadowName;
}

export interface UpdateThingShadowParams {
  thingName: ThingName;
  name?: ShadowName;
  payload: JsonDocument;
}

export interface ListNamedShadowsForThingParams {
  thingName: ThingName;
  nextToken?: NextToken;
  pageSize?: PageSize;
}

export interface ListRetainedMessagesParams {
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface PublishParams {
  topic: Topic;
  payload?: Payload;
  qos?: Qos;
  retain?: boolean;
  contentType?: string;
  responseTopic?: string;
  messageExpiry?: number;
  userProperties?: string;
  payloadFormatIndicator?: PayloadFormatIndicator;
  correlationData?: string;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "DeleteThingShadow",
  "GetThingShadow",
  "UpdateThingShadow",
  "GetRetainedMessage",
  "ListNamedShadowsForThing",
  "ListRetainedMessages",
  "Publish",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK, with its OpenAPI path template. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "DELETE", path: "/things/{thingName}/shadow", operationId: "DeleteThingShadow" },
  { method: "GET", path: "/things/{thingName}/shadow", operationId: "GetThingShadow" },
  { method: "POST", path: "/things/{thingName}/shadow", operationId: "UpdateThingShadow" },
  { method: "GET", path: "/retainedMessage/{topic}", operationId: "GetRetainedMessage" },
  {
    method: "GET",
    path: "/api/things/shadow/ListNamedShadowsForThing/{thingName}",
    operationId: "ListNamedShadowsForThing",
  },
  { method: "GET", path: "/retainedMessage", operationId: "ListRetainedMessages" },
  { method: "POST", path: "/topics/{topic}", operationId: "Publish" },
];

/** Rejects header values containing CR or LF (header injection guard). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Renders `pathTemplate`, substituting `{param}` placeholders from `pathParams`. */
export function expandPath(
  pathTemplate: string,
  pathParams: Record<string, string | number> = {}
): string {
  return pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathSegment(value);
  });
}

/** Appends defined query parameters to `path`, dropping `undefined` values. */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {}
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  return path.includes("?") ? `${path}&${qs}` : `${path}?${qs}`;
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape the base origin.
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

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "message" in body) {
    const message = (body as Record<string, unknown>)["message"];
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return undefined;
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

/**
 * Client for the AWS IoT Data Plane.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in {@link IotDataClient.request} so each endpoint method stays a
 * thin, typed wrapper.
 */
export class IotDataClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: IotDataClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://data-ats.iot.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Issues one HTTP request against the IoT Data Plane, retrying transient failures. */
  async request<T>(
    method: string,
    pathTemplate: string,
    options: {
      pathParams?: Record<string, string | number>;
      query?: Record<string, string | number | boolean | undefined>;
      headers?: Record<string, string>;
      body?: unknown;
      request?: RequestOptions;
    } = {}
  ): Promise<T> {
    const path = appendQuery(expandPath(pathTemplate, options.pathParams), options.query);
    const url = this.buildUrl(path);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.request?.signal ?? this.signal;
    const headerEntries = { ...(options.headers ?? {}), ...(options.request?.headers ?? {}) };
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(headerEntries)) {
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
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new IotDataApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof IotDataApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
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

  /** Deletes the shadow for the specified thing. */
  deleteThingShadow(
    params: DeleteThingShadowParams,
    request?: RequestOptions
  ): Promise<ThingShadowResponse> {
    return this.request<ThingShadowResponse>("DELETE", "/things/{thingName}/shadow", {
      pathParams: { thingName: params.thingName },
      query: { name: params.name },
      request,
    });
  }

  /** Gets the shadow for the specified thing. */
  getThingShadow(
    params: GetThingShadowParams,
    request?: RequestOptions
  ): Promise<ThingShadowResponse> {
    return this.request<ThingShadowResponse>("GET", "/things/{thingName}/shadow", {
      pathParams: { thingName: params.thingName },
      query: { name: params.name },
      request,
    });
  }

  /** Updates the shadow for the specified thing. */
  updateThingShadow(
    params: UpdateThingShadowParams,
    request?: RequestOptions
  ): Promise<ThingShadowResponse> {
    return this.request<ThingShadowResponse>("POST", "/things/{thingName}/shadow", {
      pathParams: { thingName: params.thingName },
      query: { name: params.name },
      body: { payload: params.payload },
      request,
    });
  }

  /** Gets the details of a single retained message for the specified topic. */
  getRetainedMessage(
    params: { topic: Topic },
    request?: RequestOptions
  ): Promise<GetRetainedMessageResponse> {
    return this.request<GetRetainedMessageResponse>("GET", "/retainedMessage/{topic}", {
      pathParams: { topic: params.topic },
      request,
    });
  }

  /** Lists the shadows for the specified thing. */
  listNamedShadowsForThing(
    params: ListNamedShadowsForThingParams,
    request?: RequestOptions
  ): Promise<ListNamedShadowsForThingResponse> {
    return this.request<ListNamedShadowsForThingResponse>(
      "GET",
      "/api/things/shadow/ListNamedShadowsForThing/{thingName}",
      {
        pathParams: { thingName: params.thingName },
        query: { nextToken: params.nextToken, pageSize: params.pageSize },
        request,
      }
    );
  }

  /** Lists summary information about the retained messages stored for the account. */
  listRetainedMessages(
    params: ListRetainedMessagesParams = {},
    request?: RequestOptions
  ): Promise<ListRetainedMessagesResponse> {
    return this.request<ListRetainedMessagesResponse>("GET", "/retainedMessage", {
      query: { nextToken: params.nextToken, maxResults: params.maxResults },
      request,
    });
  }

  /** Publishes an MQTT message to a topic. */
  publish(params: PublishParams, request?: RequestOptions): Promise<EmptyResult> {
    const headers: Record<string, string> = {};
    if (params.userProperties !== undefined) {
      headers["x-amz-mqtt5-user-properties"] = params.userProperties;
    }
    if (params.payloadFormatIndicator !== undefined) {
      headers["x-amz-mqtt5-payload-format-indicator"] = params.payloadFormatIndicator;
    }
    if (params.correlationData !== undefined) {
      headers["x-amz-mqtt5-correlation-data"] = params.correlationData;
    }
    const body = params.payload === undefined ? {} : { payload: params.payload };
    return this.request<EmptyResult>("POST", "/topics/{topic}", {
      pathParams: { topic: params.topic },
      query: {
        qos: params.qos,
        retain: params.retain,
        contentType: params.contentType,
        responseTopic: params.responseTopic,
        messageExpiry: params.messageExpiry,
      },
      headers,
      body,
      request,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: IotDataClientConfig = {}): IotDataClient {
  return new IotDataClient(config);
}
