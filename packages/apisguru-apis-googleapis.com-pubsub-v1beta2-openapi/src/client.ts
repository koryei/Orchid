/**
 * Zero-dependency TypeScript SDK for the Google Cloud Pub/Sub API (v1beta2).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Primitive query string values accepted by the Google discovery parameters. */
export type QueryValue = string | number | boolean | undefined;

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
  query?: Record<string, QueryValue>;
}

/** Configuration for {@link PubSubClient}. */
export interface PubSubClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class PubSubApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PubSubApiError";
    this.status = status;
    this.body = body;
  }
}

/** The documented Pub/Sub v1beta2 service root. */
export const DEFAULT_BASE_URL = "https://pubsub.googleapis.com";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** A topic resource. */
export interface Topic extends JsonObject {
  name?: string;
  labels?: Record<string, string>;
}

/** Contains information needed for generating an OpenID Connect token. */
export interface OidcToken extends JsonObject {
  serviceAccountEmail?: string;
  audience?: string;
}

/** Configuration for a push delivery endpoint. */
export interface PushConfig extends JsonObject {
  pushEndpoint?: string;
  attributes?: Record<string, string>;
  oidcToken?: OidcToken;
}

/** A subscription resource. */
export interface Subscription extends JsonObject {
  name?: string;
  topic?: string;
  pushConfig?: PushConfig;
  ackDeadlineSeconds?: number;
}

/** A message data and its attributes. */
export interface PubsubMessage extends JsonObject {
  data?: string;
  attributes?: Record<string, string>;
  messageId?: string;
  publishTime?: string;
}

/** A message and its corresponding acknowledgment ID. */
export interface ReceivedMessage extends JsonObject {
  ackId?: string;
  message?: PubsubMessage;
}

/** Request for the Acknowledge method. */
export interface AcknowledgeRequest extends JsonObject {
  ackIds?: string[];
}

/** Request for the ModifyAckDeadline method. */
export interface ModifyAckDeadlineRequest extends JsonObject {
  ackIds?: string[];
  ackId?: string;
  ackDeadlineSeconds?: number;
}

/** Request for the ModifyPushConfig method. */
export interface ModifyPushConfigRequest extends JsonObject {
  pushConfig?: PushConfig;
}

/** Request for the Pull method. */
export interface PullRequest extends JsonObject {
  maxMessages?: number;
  returnImmediately?: boolean;
}

/** Response for the Pull method. */
export interface PullResponse extends JsonObject {
  receivedMessages?: ReceivedMessage[];
}

/** Request for the Publish method. */
export interface PublishRequest extends JsonObject {
  messages?: PubsubMessage[];
}

/** Response for the Publish method. */
export interface PublishResponse extends JsonObject {
  messageIds?: string[];
}

/** Response for the ListTopics method. */
export interface ListTopicsResponse extends JsonObject {
  topics?: Topic[];
  nextPageToken?: string;
}

/** Response for the ListSubscriptions method. */
export interface ListSubscriptionsResponse extends JsonObject {
  subscriptions?: Subscription[];
  nextPageToken?: string;
}

/** Response for the ListTopicSubscriptions method. */
export interface ListTopicSubscriptionsResponse extends JsonObject {
  subscriptions?: string[];
  nextPageToken?: string;
}

/** Represents a textual expression in the Common Expression Language. */
export interface Expr extends JsonObject {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates members, or principals, with a role. */
export interface Binding extends JsonObject {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** An Identity and Access Management policy. */
export interface Policy extends JsonObject {
  version?: number;
  bindings?: Binding[];
  etag?: string;
}

/** Request message for SetIamPolicy. */
export interface SetIamPolicyRequest extends JsonObject {
  policy?: Policy;
}

/** Request message for TestIamPermissions. */
export interface TestIamPermissionsRequest extends JsonObject {
  permissions?: string[];
}

/** Response message for TestIamPermissions. */
export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: string[];
}

/** A generic empty message. */
export type Empty = JsonObject;

/** Paging parameters shared by the list operations. */
export interface PageOptions {
  pageSize?: number;
  pageToken?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: "/v1beta2/{name}", operationId: "pubsub.projects.topics.create" },
  {
    method: "GET",
    path: "/v1beta2/{project}/subscriptions",
    operationId: "pubsub.projects.subscriptions.list",
  },
  { method: "GET", path: "/v1beta2/{project}/topics", operationId: "pubsub.projects.topics.list" },
  {
    method: "GET",
    path: "/v1beta2/{resource}:getIamPolicy",
    operationId: "pubsub.projects.topics.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta2/{resource}:setIamPolicy",
    operationId: "pubsub.projects.topics.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta2/{resource}:testIamPermissions",
    operationId: "pubsub.projects.topics.testIamPermissions",
  },
  {
    method: "DELETE",
    path: "/v1beta2/{subscription}",
    operationId: "pubsub.projects.subscriptions.delete",
  },
  {
    method: "GET",
    path: "/v1beta2/{subscription}",
    operationId: "pubsub.projects.subscriptions.get",
  },
  {
    method: "POST",
    path: "/v1beta2/{subscription}:acknowledge",
    operationId: "pubsub.projects.subscriptions.acknowledge",
  },
  {
    method: "POST",
    path: "/v1beta2/{subscription}:modifyAckDeadline",
    operationId: "pubsub.projects.subscriptions.modifyAckDeadline",
  },
  {
    method: "POST",
    path: "/v1beta2/{subscription}:modifyPushConfig",
    operationId: "pubsub.projects.subscriptions.modifyPushConfig",
  },
  {
    method: "POST",
    path: "/v1beta2/{subscription}:pull",
    operationId: "pubsub.projects.subscriptions.pull",
  },
  { method: "DELETE", path: "/v1beta2/{topic}", operationId: "pubsub.projects.topics.delete" },
  { method: "GET", path: "/v1beta2/{topic}", operationId: "pubsub.projects.topics.get" },
  {
    method: "GET",
    path: "/v1beta2/{topic}/subscriptions",
    operationId: "pubsub.projects.topics.subscriptions.list",
  },
  { method: "POST", path: "/v1beta2/{topic}:publish", operationId: "pubsub.projects.topics.publish" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Encodes one path template value.
 *
 * Slashes are preserved because Pub/Sub resource names are hierarchical
 * (`projects/{project}/topics/{topic}`), while dot segments are escaped so a
 * caller-supplied value can never traverse out of the documented path.
 */
export function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === ".") return "%2E";
      if (segment === "..") return "%2E%2E";
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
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
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * 2 ** attempt;
}

/**
 * Client for the Cloud Pub/Sub API v1beta2.
 *
 * All transport concerns (URL building, query encoding, timeouts, abort
 * signals, retry with backoff) live here so endpoint methods stay one-liners.
 */
export class PubSubClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PubSubClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path (plus query) against the configured base URL. */
  buildUrl(path: string, query?: Record<string, QueryValue>): string {
    if (path.startsWith("//")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, options?.query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 25, response.headers.get("Retry-After")));
          continue;
        }
        throw new PubSubApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PubSubApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 25, null));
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

  /** Creates the given topic with the given name. */
  createTopic(name: string, body: Topic = {}, options?: RequestOptions): Promise<Topic> {
    return this.request<Topic>("PUT", "/v1beta2/{name}", { name }, body, options);
  }

  /** Lists matching subscriptions in a project. */
  listSubscriptions(
    project: string,
    page: PageOptions = {},
    options?: RequestOptions
  ): Promise<ListSubscriptionsResponse> {
    return this.request<ListSubscriptionsResponse>(
      "GET",
      "/v1beta2/{project}/subscriptions",
      { project },
      undefined,
      { ...options, query: { ...page, ...options?.query } }
    );
  }

  /** Lists matching topics in a project. */
  listTopics(
    project: string,
    page: PageOptions = {},
    options?: RequestOptions
  ): Promise<ListTopicsResponse> {
    return this.request<ListTopicsResponse>(
      "GET",
      "/v1beta2/{project}/topics",
      { project },
      undefined,
      { ...options, query: { ...page, ...options?.query } }
    );
  }

  /** Gets the access control policy for a resource. */
  getIamPolicy(
    resource: string,
    requestedPolicyVersion?: number,
    options?: RequestOptions
  ): Promise<Policy> {
    return this.request<Policy>("GET", "/v1beta2/{resource}:getIamPolicy", { resource }, undefined, {
      ...options,
      query: { "options.requestedPolicyVersion": requestedPolicyVersion, ...options?.query },
    });
  }

  /** Sets the access control policy on the specified resource. */
  setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options?: RequestOptions
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1beta2/{resource}:setIamPolicy",
      { resource },
      body,
      options
    );
  }

  /** Returns permissions that a caller has on the specified resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options?: RequestOptions
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1beta2/{resource}:testIamPermissions",
      { resource },
      body,
      options
    );
  }

  /** Deletes an existing subscription. */
  deleteSubscription(subscription: string, options?: RequestOptions): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      "/v1beta2/{subscription}",
      { subscription },
      undefined,
      options
    );
  }

  /** Gets the configuration details of a subscription. */
  getSubscription(subscription: string, options?: RequestOptions): Promise<Subscription> {
    return this.request<Subscription>(
      "GET",
      "/v1beta2/{subscription}",
      { subscription },
      undefined,
      options
    );
  }

  /** Acknowledges the messages associated with the ack IDs in the request. */
  acknowledge(
    subscription: string,
    body: AcknowledgeRequest,
    options?: RequestOptions
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      "/v1beta2/{subscription}:acknowledge",
      { subscription },
      body,
      options
    );
  }

  /** Modifies the ack deadline for specific messages. */
  modifyAckDeadline(
    subscription: string,
    body: ModifyAckDeadlineRequest,
    options?: RequestOptions
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      "/v1beta2/{subscription}:modifyAckDeadline",
      { subscription },
      body,
      options
    );
  }

  /** Modifies the push configuration for a specified subscription. */
  modifyPushConfig(
    subscription: string,
    body: ModifyPushConfigRequest,
    options?: RequestOptions
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      "/v1beta2/{subscription}:modifyPushConfig",
      { subscription },
      body,
      options
    );
  }

  /** Pulls messages from the server. */
  pull(
    subscription: string,
    body: PullRequest = {},
    options?: RequestOptions
  ): Promise<PullResponse> {
    return this.request<PullResponse>(
      "POST",
      "/v1beta2/{subscription}:pull",
      { subscription },
      body,
      options
    );
  }

  /** Deletes the topic with the given name. */
  deleteTopic(topic: string, options?: RequestOptions): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta2/{topic}", { topic }, undefined, options);
  }

  /** Gets the configuration of a topic. */
  getTopic(topic: string, options?: RequestOptions): Promise<Topic> {
    return this.request<Topic>("GET", "/v1beta2/{topic}", { topic }, undefined, options);
  }

  /** Lists the names of the subscriptions on this topic. */
  listTopicSubscriptions(
    topic: string,
    page: PageOptions = {},
    options?: RequestOptions
  ): Promise<ListTopicSubscriptionsResponse> {
    return this.request<ListTopicSubscriptionsResponse>(
      "GET",
      "/v1beta2/{topic}/subscriptions",
      { topic },
      undefined,
      { ...options, query: { ...page, ...options?.query } }
    );
  }

  /** Adds one or more messages to the topic. */
  publish(topic: string, body: PublishRequest, options?: RequestOptions): Promise<PublishResponse> {
    return this.request<PublishResponse>(
      "POST",
      "/v1beta2/{topic}:publish",
      { topic },
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: PubSubClientConfig = {}): PubSubClient {
  return new PubSubClient(config);
}
