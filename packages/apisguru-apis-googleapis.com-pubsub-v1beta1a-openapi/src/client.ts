/**
 * Zero-dependency TypeScript SDK for the Google Cloud Pub/Sub API
 * (`apisguru-apis-googleapis.com-pubsub-v1beta1a-openapi`, OpenAPI 3.0.0).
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
  { method: "GET", path: "/v1beta1a/subscriptions", operationId: "pubsub.subscriptions.list" },
  { method: "POST", path: "/v1beta1a/subscriptions", operationId: "pubsub.subscriptions.create" },
  { method: "POST", path: "/v1beta1a/subscriptions/acknowledge", operationId: "pubsub.subscriptions.acknowledge" },
  { method: "POST", path: "/v1beta1a/subscriptions/modifyAckDeadline", operationId: "pubsub.subscriptions.modifyAckDeadline" },
  { method: "POST", path: "/v1beta1a/subscriptions/modifyPushConfig", operationId: "pubsub.subscriptions.modifyPushConfig" },
  { method: "POST", path: "/v1beta1a/subscriptions/pull", operationId: "pubsub.subscriptions.pull" },
  { method: "POST", path: "/v1beta1a/subscriptions/pullBatch", operationId: "pubsub.subscriptions.pullBatch" },
  { method: "DELETE", path: "/v1beta1a/subscriptions/{subscription}", operationId: "pubsub.subscriptions.delete" },
  { method: "GET", path: "/v1beta1a/subscriptions/{subscription}", operationId: "pubsub.subscriptions.get" },
  { method: "GET", path: "/v1beta1a/topics", operationId: "pubsub.topics.list" },
  { method: "POST", path: "/v1beta1a/topics", operationId: "pubsub.topics.create" },
  { method: "POST", path: "/v1beta1a/topics/publish", operationId: "pubsub.topics.publish" },
  { method: "POST", path: "/v1beta1a/topics/publishBatch", operationId: "pubsub.topics.publishBatch" },
  { method: "DELETE", path: "/v1beta1a/topics/{topic}", operationId: "pubsub.topics.delete" },
  { method: "GET", path: "/v1beta1a/topics/{topic}", operationId: "pubsub.topics.get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An empty Google API response payload. */
export type Empty = Record<string, unknown>;

/** A key-value pair applied to a given object. */
export interface Label {
  key?: string;
  numValue?: string;
  strValue?: string;
}

/** A message data and its labels. */
export interface PubsubMessage {
  data?: string;
  label?: Label[];
  messageId?: string;
  publishTime?: string;
}

/** Configuration for a push delivery endpoint. */
export interface PushConfig {
  pushEndpoint?: string;
}

/** A subscription resource. */
export interface Subscription {
  ackDeadlineSeconds?: number;
  name?: string;
  pushConfig?: PushConfig;
  topic?: string;
}

/** A topic resource. */
export interface Topic {
  name?: string;
}

/** An event indicating a received message or truncation event. */
export interface PubsubEvent {
  deleted?: boolean;
  message?: PubsubMessage;
  subscription?: string;
  truncated?: boolean;
}

/** Either a message or a truncation event. */
export interface PullResponse {
  ackId?: string;
  pubsubEvent?: PubsubEvent;
}

/** Response for the subscriptions.list method. */
export interface ListSubscriptionsResponse {
  nextPageToken?: string;
  subscription?: Subscription[];
}

/** Response for the topics.list method. */
export interface ListTopicsResponse {
  nextPageToken?: string;
  topic?: Topic[];
}

/** Request for the acknowledge method. */
export interface AcknowledgeRequest {
  ackId?: string[];
  subscription?: string;
}

/** Request for the modifyAckDeadline method. */
export interface ModifyAckDeadlineRequest {
  ackDeadlineSeconds?: number;
  ackId?: string;
  ackIds?: string[];
  subscription?: string;
}

/** Request for the modifyPushConfig method. */
export interface ModifyPushConfigRequest {
  pushConfig?: PushConfig;
  subscription?: string;
}

/** Request for the pull method. */
export interface PullRequest {
  returnImmediately?: boolean;
  subscription?: string;
}

/** Request for the pullBatch method. */
export interface PullBatchRequest {
  maxEvents?: number;
  returnImmediately?: boolean;
  subscription?: string;
}

/** Response for the pullBatch method. */
export interface PullBatchResponse {
  pullResponses?: PullResponse[];
}

/** Request for the publish method. */
export interface PublishRequest {
  message?: PubsubMessage;
  topic?: string;
}

/** Request for the publishBatch method. */
export interface PublishBatchRequest {
  messages?: PubsubMessage[];
  topic?: string;
}

/** Response for the publishBatch method. */
export interface PublishBatchResponse {
  messageIds?: string[];
}

/** Google common query parameters shared by every operation. */
export interface CommonParams {
  dollarXgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Parameters for the subscriptions.list operation. */
export interface SubscriptionsListParams extends CommonParams {
  maxResults?: number;
  pageToken?: string;
  query?: string;
}

/** Parameters for the topics.list operation. */
export interface TopicsListParams extends CommonParams {
  maxResults?: number;
  pageToken?: string;
  query?: string;
}

/** Constructor options for {@link PubsubClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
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

const DEFAULT_BASE_URL = "https://pubsub.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function encodePathValue(value: string): string {
  const segments = value.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal is not allowed in path parameters");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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
    return ok ? {} : undefined;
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

function commonQuery(params: CommonParams, apiKey?: string): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key ?? apiKey,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Cloud Pub/Sub v1beta1a API.
 *
 * @example
 * const client = new PubsubClient({ accessToken });
 * const topics = await client.topicsList();
 */
export class PubsubClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** `GET /v1beta1a/subscriptions` — lists matching subscriptions. */
  async subscriptionsList(
    params: SubscriptionsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListSubscriptionsResponse> {
    return this.request(
      "GET",
      "/v1beta1a/subscriptions",
      { ...commonQuery(params, this.apiKey), maxResults: params.maxResults, pageToken: params.pageToken, query: params.query },
      undefined,
      options
    );
  }

  /** `POST /v1beta1a/subscriptions` — creates a subscription on a topic. */
  async subscriptionsCreate(
    body: Subscription,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Subscription> {
    return this.request("POST", "/v1beta1a/subscriptions", commonQuery(params, this.apiKey), body, options);
  }

  /** `POST /v1beta1a/subscriptions/acknowledge` — acknowledges a received message. */
  async subscriptionsAcknowledge(
    body: AcknowledgeRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request("POST", "/v1beta1a/subscriptions/acknowledge", commonQuery(params, this.apiKey), body, options);
  }

  /** `POST /v1beta1a/subscriptions/modifyAckDeadline` — modifies the ack deadline. */
  async subscriptionsModifyAckDeadline(
    body: ModifyAckDeadlineRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request(
      "POST",
      "/v1beta1a/subscriptions/modifyAckDeadline",
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1beta1a/subscriptions/modifyPushConfig` — modifies the push config. */
  async subscriptionsModifyPushConfig(
    body: ModifyPushConfigRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request(
      "POST",
      "/v1beta1a/subscriptions/modifyPushConfig",
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1beta1a/subscriptions/pull` — pulls a single message. */
  async subscriptionsPull(
    body: PullRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<PullResponse> {
    return this.request("POST", "/v1beta1a/subscriptions/pull", commonQuery(params, this.apiKey), body, options);
  }

  /** `POST /v1beta1a/subscriptions/pullBatch` — pulls messages. */
  async subscriptionsPullBatch(
    body: PullBatchRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<PullBatchResponse> {
    return this.request("POST", "/v1beta1a/subscriptions/pullBatch", commonQuery(params, this.apiKey), body, options);
  }

  /** `DELETE /v1beta1a/subscriptions/{subscription}` — deletes a subscription. */
  async subscriptionsDelete(
    subscription: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request(
      "DELETE",
      `/v1beta1a/subscriptions/${encodePathValue(subscription)}`,
      commonQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `GET /v1beta1a/subscriptions/{subscription}` — gets subscription details. */
  async subscriptionsGet(
    subscription: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Subscription> {
    return this.request(
      "GET",
      `/v1beta1a/subscriptions/${encodePathValue(subscription)}`,
      commonQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `GET /v1beta1a/topics` — lists matching topics. */
  async topicsList(params: TopicsListParams = {}, options: RequestOptions = {}): Promise<ListTopicsResponse> {
    return this.request(
      "GET",
      "/v1beta1a/topics",
      { ...commonQuery(params, this.apiKey), maxResults: params.maxResults, pageToken: params.pageToken, query: params.query },
      undefined,
      options
    );
  }

  /** `POST /v1beta1a/topics` — creates a topic with the given name. */
  async topicsCreate(body: Topic, params: CommonParams = {}, options: RequestOptions = {}): Promise<Topic> {
    return this.request("POST", "/v1beta1a/topics", commonQuery(params, this.apiKey), body, options);
  }

  /** `POST /v1beta1a/topics/publish` — adds a message to the topic. */
  async topicsPublish(
    body: PublishRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request("POST", "/v1beta1a/topics/publish", commonQuery(params, this.apiKey), body, options);
  }

  /** `POST /v1beta1a/topics/publishBatch` — adds one or more messages to the topic. */
  async topicsPublishBatch(
    body: PublishBatchRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<PublishBatchResponse> {
    return this.request("POST", "/v1beta1a/topics/publishBatch", commonQuery(params, this.apiKey), body, options);
  }

  /** `DELETE /v1beta1a/topics/{topic}` — deletes a topic. */
  async topicsDelete(topic: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request(
      "DELETE",
      `/v1beta1a/topics/${encodePathValue(topic)}`,
      commonQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `GET /v1beta1a/topics/{topic}` — gets the configuration of a topic. */
  async topicsGet(topic: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Topic> {
    return this.request(
      "GET",
      `/v1beta1a/topics/${encodePathValue(topic)}`,
      commonQuery(params, this.apiKey),
      undefined,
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
    const hasBody = body !== undefined;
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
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

/** Convenience factory mirroring `new PubsubClient(options)`. */
export function createClient(options: ClientOptions = {}): PubsubClient {
  return new PubsubClient(options);
}
