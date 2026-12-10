/**
 * Zero-dependency TypeScript SDK for the Pub/Sub Lite API
 * (`apisguru-apis-googleapis.com-pubsublite-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { encodeSegment } from "./path";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/admin/{name}", operationId: "pubsublite.admin.projects.locations.topics.delete" },
  { method: "GET", path: "/v1/admin/{name}", operationId: "pubsublite.admin.projects.locations.topics.get" },
  { method: "PATCH", path: "/v1/admin/{name}", operationId: "pubsublite.admin.projects.locations.topics.patch" },
  { method: "GET", path: "/v1/admin/{name}/operations", operationId: "pubsublite.admin.projects.locations.operations.list" },
  { method: "GET", path: "/v1/admin/{name}/partitions", operationId: "pubsublite.admin.projects.locations.topics.getPartitions" },
  { method: "GET", path: "/v1/admin/{name}/subscriptions", operationId: "pubsublite.admin.projects.locations.topics.subscriptions.list" },
  { method: "GET", path: "/v1/admin/{name}/topics", operationId: "pubsublite.admin.projects.locations.reservations.topics.list" },
  { method: "POST", path: "/v1/admin/{name}:cancel", operationId: "pubsublite.admin.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/admin/{name}:seek", operationId: "pubsublite.admin.projects.locations.subscriptions.seek" },
  { method: "GET", path: "/v1/admin/{parent}/reservations", operationId: "pubsublite.admin.projects.locations.reservations.list" },
  { method: "POST", path: "/v1/admin/{parent}/reservations", operationId: "pubsublite.admin.projects.locations.reservations.create" },
  { method: "GET", path: "/v1/admin/{parent}/subscriptions", operationId: "pubsublite.admin.projects.locations.subscriptions.list" },
  { method: "POST", path: "/v1/admin/{parent}/subscriptions", operationId: "pubsublite.admin.projects.locations.subscriptions.create" },
  { method: "GET", path: "/v1/admin/{parent}/topics", operationId: "pubsublite.admin.projects.locations.topics.list" },
  { method: "POST", path: "/v1/admin/{parent}/topics", operationId: "pubsublite.admin.projects.locations.topics.create" },
  { method: "GET", path: "/v1/cursor/{parent}/cursors", operationId: "pubsublite.cursor.projects.locations.subscriptions.cursors.list" },
  { method: "POST", path: "/v1/cursor/{subscription}:commitCursor", operationId: "pubsublite.cursor.projects.locations.subscriptions.commitCursor" },
  { method: "POST", path: "/v1/topicStats/{topic}:computeHeadCursor", operationId: "pubsublite.topicStats.projects.locations.topics.computeHeadCursor" },
  { method: "POST", path: "/v1/topicStats/{topic}:computeMessageStats", operationId: "pubsublite.topicStats.projects.locations.topics.computeMessageStats" },
  { method: "POST", path: "/v1/topicStats/{topic}:computeTimeCursor", operationId: "pubsublite.topicStats.projects.locations.topics.computeTimeCursor" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A cursor describing a message position within a topic partition. */
export interface Cursor {
  readonly offset?: string;
}

/** A pair of a cursor and the partition it belongs to. */
export interface PartitionCursor {
  readonly cursor?: Cursor;
  readonly partition?: string;
}

/** Throughput capacity configuration for each partition. */
export interface Capacity {
  readonly publishMibPerSec?: number;
  readonly subscribeMibPerSec?: number;
}

/** The settings for a topic's partitions. */
export interface PartitionConfig {
  readonly capacity?: Capacity;
  readonly count?: string;
  readonly scale?: number;
}

/** The settings for a topic's Reservation usage. */
export interface ReservationConfig {
  readonly throughputReservation?: string;
}

/** The settings for a topic's message retention. */
export interface RetentionConfig {
  readonly perPartitionBytes?: string;
  readonly period?: string;
}

/** Metadata about a topic resource. */
export interface Topic {
  readonly name?: string;
  readonly partitionConfig?: PartitionConfig;
  readonly reservationConfig?: ReservationConfig;
  readonly retentionConfig?: RetentionConfig;
}

/** Response for GetTopicPartitions. */
export interface TopicPartitions {
  readonly partitionCount?: string;
}

/** The settings for a subscription's message delivery. */
export interface DeliveryConfig {
  readonly deliveryRequirement?: "DELIVERY_REQUIREMENT_UNSPECIFIED" | "DELIVER_IMMEDIATELY" | "DELIVER_AFTER_STORED";
}

/** Configuration for exporting to a Pub/Sub topic. */
export interface PubSubConfig {
  readonly topic?: string;
}

/** Configuration for a subscription that writes messages to a destination. */
export interface ExportConfig {
  readonly currentState?: string;
  readonly deadLetterTopic?: string;
  readonly desiredState?: string;
  readonly pubsubConfig?: PubSubConfig;
}

/** Metadata about a subscription resource. */
export interface Subscription {
  readonly deliveryConfig?: DeliveryConfig;
  readonly exportConfig?: ExportConfig;
  readonly name?: string;
  readonly topic?: string;
}

/** Metadata about a reservation resource. */
export interface Reservation {
  readonly name?: string;
  readonly throughputCapacity?: string;
}

/** A logical error model (google.rpc.Status). */
export interface Status {
  readonly code?: number;
  readonly details?: readonly Record<string, unknown>[];
  readonly message?: string;
}

/** A long-running operation returned by the API. */
export interface Operation {
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly name?: string;
  readonly response?: Record<string, unknown>;
}

/** The response message for Operations.ListOperations. */
export interface ListOperationsResponse {
  readonly nextPageToken?: string;
  readonly operations?: readonly Operation[];
}

/** Response for ListPartitionCursors. */
export interface ListPartitionCursorsResponse {
  readonly nextPageToken?: string;
  readonly partitionCursors?: readonly PartitionCursor[];
}

/** Response for ListReservationTopics. */
export interface ListReservationTopicsResponse {
  readonly nextPageToken?: string;
  readonly topics?: readonly string[];
}

/** Response for ListReservations. */
export interface ListReservationsResponse {
  readonly nextPageToken?: string;
  readonly reservations?: readonly Reservation[];
}

/** Response for ListSubscriptions. */
export interface ListSubscriptionsResponse {
  readonly nextPageToken?: string;
  readonly subscriptions?: readonly Subscription[];
}

/** Response for ListTopicSubscriptions. */
export interface ListTopicSubscriptionsResponse {
  readonly nextPageToken?: string;
  readonly subscriptions?: readonly string[];
}

/** Response for ListTopics. */
export interface ListTopicsResponse {
  readonly nextPageToken?: string;
  readonly topics?: readonly Topic[];
}

/** The request message for Operations.CancelOperation. */
export interface CancelOperationRequest {
  readonly [key: string]: never;
}

/** A target publish or event time. */
export interface TimeTarget {
  readonly eventTime?: string;
  readonly publishTime?: string;
}

/** Request for SeekSubscription. */
export interface SeekSubscriptionRequest {
  readonly namedTarget?: "NAMED_TARGET_UNSPECIFIED" | "TAIL" | "HEAD";
  readonly timeTarget?: TimeTarget;
}

/** Request for CommitCursor. */
export interface CommitCursorRequest {
  readonly cursor?: Cursor;
  readonly partition?: string;
}

/** Response for CommitCursor. */
export interface CommitCursorResponse {
  readonly [key: string]: never;
}

/** Compute the current head cursor for a partition. */
export interface ComputeHeadCursorRequest {
  readonly partition?: string;
}

/** Response containing the head cursor for the requested partition. */
export interface ComputeHeadCursorResponse {
  readonly headCursor?: Cursor;
}

/** Compute statistics about a range of messages. */
export interface ComputeMessageStatsRequest {
  readonly endCursor?: Cursor;
  readonly partition?: string;
  readonly startCursor?: Cursor;
}

/** Response containing stats for messages in the requested topic partition. */
export interface ComputeMessageStatsResponse {
  readonly messageBytes?: string;
  readonly messageCount?: string;
  readonly minimumEventTime?: string;
  readonly minimumPublishTime?: string;
}

/** Compute the corresponding cursor for a publish or event time. */
export interface ComputeTimeCursorRequest {
  readonly partition?: string;
  readonly target?: TimeTarget;
}

/** Response containing the cursor corresponding to a publish or event time. */
export interface ComputeTimeCursorResponse {
  readonly cursor?: Cursor;
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** Query parameters shared by every Google API operation. */
export interface GoogleQueryParams {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://pubsublite.googleapis.com";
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

/** Merge the shared Google query parameters with per-call ones. */
function withCommon(
  params: GoogleQueryParams | undefined,
  query: Record<string, QueryValue>
): Record<string, QueryValue> {
  const merged: Record<string, QueryValue> = {};
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      merged[key] = value as QueryValue;
    }
  }
  for (const [key, value] of Object.entries(query)) {
    merged[key] = value;
  }
  return merged;
}

/**
 * Typed client for the Pub/Sub Lite API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const topics = await client.listTopics("projects/1/locations/us-central1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** `DELETE /v1/admin/{name}` — deletes the specified topic. */
  async deleteTopic(name: string, params: GoogleQueryParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", `/v1/admin/${encodeSegment(name)}`, withCommon(params, {}), undefined, options);
  }

  /** `GET /v1/admin/{name}` — returns the topic configuration. */
  async getTopic(name: string, params: GoogleQueryParams = {}, options: RequestOptions = {}): Promise<Topic> {
    return this.request<Topic>("GET", `/v1/admin/${encodeSegment(name)}`, withCommon(params, {}), undefined, options);
  }

  /** `PATCH /v1/admin/{name}` — updates properties of the specified topic. */
  async updateTopic(
    name: string,
    body: Topic,
    query: { updateMask?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.request<Topic>("PATCH", `/v1/admin/${encodeSegment(name)}`, withCommon(params, query), body, options);
  }

  /** `GET /v1/admin/{name}/operations` — lists operations matching the filter. */
  async listOperations(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      `/v1/admin/${encodeSegment(name)}/operations`,
      withCommon(params, query),
      undefined,
      options
    );
  }

  /** `GET /v1/admin/{name}/partitions` — returns partition information for a topic. */
  async getTopicPartitions(
    name: string,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<TopicPartitions> {
    return this.request<TopicPartitions>(
      "GET",
      `/v1/admin/${encodeSegment(name)}/partitions`,
      withCommon(params, {}),
      undefined,
      options
    );
  }

  /** `GET /v1/admin/{name}/subscriptions` — lists subscriptions attached to a topic. */
  async listTopicSubscriptions(
    name: string,
    query: { pageSize?: number; pageToken?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListTopicSubscriptionsResponse> {
    return this.request<ListTopicSubscriptionsResponse>(
      "GET",
      `/v1/admin/${encodeSegment(name)}/subscriptions`,
      withCommon(params, query),
      undefined,
      options
    );
  }

  /** `GET /v1/admin/{name}/topics` — lists topics attached to a reservation. */
  async listReservationTopics(
    name: string,
    query: { pageSize?: number; pageToken?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListReservationTopicsResponse> {
    return this.request<ListReservationTopicsResponse>(
      "GET",
      `/v1/admin/${encodeSegment(name)}/topics`,
      withCommon(params, query),
      undefined,
      options
    );
  }

  /** `POST /v1/admin/{name}:cancel` — cancels a long-running operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", `/v1/admin/${encodeSegment(name)}:cancel`, withCommon(params, {}), body, options);
  }

  /** `POST /v1/admin/{name}:seek` — seeks a subscription to a target position. */
  async seekSubscription(
    name: string,
    body: SeekSubscriptionRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", `/v1/admin/${encodeSegment(name)}:seek`, withCommon(params, {}), body, options);
  }

  /** `GET /v1/admin/{parent}/reservations` — lists reservations for a project. */
  async listReservations(
    parent: string,
    query: { pageSize?: number; pageToken?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListReservationsResponse> {
    return this.request<ListReservationsResponse>(
      "GET",
      `/v1/admin/${encodeSegment(parent)}/reservations`,
      withCommon(params, query),
      undefined,
      options
    );
  }

  /** `POST /v1/admin/{parent}/reservations` — creates a reservation. */
  async createReservation(
    parent: string,
    body: Reservation,
    query: { reservationId?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Reservation> {
    return this.request<Reservation>(
      "POST",
      `/v1/admin/${encodeSegment(parent)}/reservations`,
      withCommon(params, query),
      body,
      options
    );
  }

  /** `GET /v1/admin/{parent}/subscriptions` — lists subscriptions for a project. */
  async listSubscriptions(
    parent: string,
    query: { pageSize?: number; pageToken?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListSubscriptionsResponse> {
    return this.request<ListSubscriptionsResponse>(
      "GET",
      `/v1/admin/${encodeSegment(parent)}/subscriptions`,
      withCommon(params, query),
      undefined,
      options
    );
  }

  /** `POST /v1/admin/{parent}/subscriptions` — creates a subscription. */
  async createSubscription(
    parent: string,
    body: Subscription,
    query: { skipBacklog?: boolean; subscriptionId?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Subscription> {
    return this.request<Subscription>(
      "POST",
      `/v1/admin/${encodeSegment(parent)}/subscriptions`,
      withCommon(params, query),
      body,
      options
    );
  }

  /** `GET /v1/admin/{parent}/topics` — lists topics for a project. */
  async listTopics(
    parent: string,
    query: { pageSize?: number; pageToken?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListTopicsResponse> {
    return this.request<ListTopicsResponse>(
      "GET",
      `/v1/admin/${encodeSegment(parent)}/topics`,
      withCommon(params, query),
      undefined,
      options
    );
  }

  /** `POST /v1/admin/{parent}/topics` — creates a topic. */
  async createTopic(
    parent: string,
    body: Topic,
    query: { topicId?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Topic> {
    return this.request<Topic>(
      "POST",
      `/v1/admin/${encodeSegment(parent)}/topics`,
      withCommon(params, query),
      body,
      options
    );
  }

  /** `GET /v1/cursor/{parent}/cursors` — lists committed cursor information. */
  async listPartitionCursors(
    parent: string,
    query: { pageSize?: number; pageToken?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListPartitionCursorsResponse> {
    return this.request<ListPartitionCursorsResponse>(
      "GET",
      `/v1/cursor/${encodeSegment(parent)}/cursors`,
      withCommon(params, query),
      undefined,
      options
    );
  }

  /** `POST /v1/cursor/{subscription}:commitCursor` — updates the committed cursor. */
  async commitCursor(
    subscription: string,
    body: CommitCursorRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<CommitCursorResponse> {
    return this.request<CommitCursorResponse>(
      "POST",
      `/v1/cursor/${encodeSegment(subscription)}:commitCursor`,
      withCommon(params, {}),
      body,
      options
    );
  }

  /** `POST /v1/topicStats/{topic}:computeHeadCursor` — computes the head cursor. */
  async computeHeadCursor(
    topic: string,
    body: ComputeHeadCursorRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ComputeHeadCursorResponse> {
    return this.request<ComputeHeadCursorResponse>(
      "POST",
      `/v1/topicStats/${encodeSegment(topic)}:computeHeadCursor`,
      withCommon(params, {}),
      body,
      options
    );
  }

  /** `POST /v1/topicStats/{topic}:computeMessageStats` — computes message statistics. */
  async computeMessageStats(
    topic: string,
    body: ComputeMessageStatsRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ComputeMessageStatsResponse> {
    return this.request<ComputeMessageStatsResponse>(
      "POST",
      `/v1/topicStats/${encodeSegment(topic)}:computeMessageStats`,
      withCommon(params, {}),
      body,
      options
    );
  }

  /** `POST /v1/topicStats/{topic}:computeTimeCursor` — computes a cursor for a time. */
  async computeTimeCursor(
    topic: string,
    body: ComputeTimeCursorRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ComputeTimeCursorResponse> {
    return this.request<ComputeTimeCursorResponse>(
      "POST",
      `/v1/topicStats/${encodeSegment(topic)}:computeTimeCursor`,
      withCommon(params, {}),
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = JSON.stringify(body);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
