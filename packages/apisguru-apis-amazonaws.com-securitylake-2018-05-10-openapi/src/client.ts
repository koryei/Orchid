/**
 * Zero-dependency TypeScript SDK for the Amazon Security Lake API
 * (2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-securitylake-2018-05-10-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

export type { QueryParams, QueryValue } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export type JsonObject = Record<string, unknown>;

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

/** Configuration for {@link SecurityLakeClient}. */
export interface SecurityLakeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SecurityLakeApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SecurityLakeApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://securitylake.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Natively supported Amazon Web Services log source names. */
export type AwsLogSourceName =
  | "ROUTE53"
  | "VPC_FLOW"
  | "SH_FINDINGS"
  | "CLOUD_TRAIL_MGMT"
  | "LAMBDA_EXECUTION"
  | "S3_DATA";

/** Subscriber access type: S3 or Lake Formation. */
export type AccessType = "LAKEFORMATION" | "S3";

/** Subscriber lifecycle status. */
export type SubscriberStatus = "ACTIVE" | "DEACTIVATED" | "PENDING" | "READY";

/** Data lake configuration status. */
export type DataLakeStatus = "INITIALIZED" | "PENDING" | "COMPLETED" | "FAILED";

/** HTTPS notification method. */
export type HttpMethod = "POST" | "PUT";

/** One key/value tag. */
export interface Tag {
  key: string;
  value: string;
}

/** Identity used to establish trust with a subscriber or log provider. */
export interface AwsIdentity {
  externalId: string;
  principal: string;
}

/** Natively supported Amazon Web Services source configuration. */
export interface AwsLogSourceConfiguration {
  accounts?: string[];
  regions: string[];
  sourceName: AwsLogSourceName;
  sourceVersion?: string;
}

/** Natively supported Amazon Web Services log source resource. */
export interface AwsLogSourceResource {
  sourceName?: AwsLogSourceName;
  sourceVersion?: string;
}

/** Glue crawler configuration for a custom source. */
export interface CustomLogSourceCrawlerConfiguration {
  roleArn: string;
}

/** Third-party custom source resource. */
export interface CustomLogSourceResource {
  attributes?: { crawlerArn?: string; databaseArn?: string; tableArn?: string };
  provider?: { location?: string; roleArn?: string };
  sourceName?: string;
  sourceVersion?: string;
}

/** Source type from which logs and events are collected. */
export interface LogSourceResource {
  awsLogSource?: AwsLogSourceResource;
  customLogSource?: CustomLogSourceResource;
}

/** Encryption settings of a data lake. */
export interface DataLakeEncryptionConfiguration {
  kmsKeyId?: string;
}

/** Lifecycle settings of a data lake. */
export interface DataLakeLifecycleConfiguration {
  expiration?: { days?: number };
  transitions?: Array<{ days?: number; storageClass?: string }>;
}

/** Replication settings of a data lake. */
export interface DataLakeReplicationConfiguration {
  regions?: string[];
  roleArn?: string;
}

/** One region's data lake configuration. */
export interface DataLakeConfiguration {
  encryptionConfiguration?: DataLakeEncryptionConfiguration;
  lifecycleConfiguration?: DataLakeLifecycleConfiguration;
  region: string;
  replicationConfiguration?: DataLakeReplicationConfiguration;
}

/** Automatic enablement settings for new organization accounts. */
export interface DataLakeAutoEnableNewAccountConfiguration {
  region: string;
  sources: AwsLogSourceResource[];
}

/** Notification configuration of a subscriber. */
export interface NotificationConfiguration {
  httpsNotificationConfiguration?: {
    authorizationApiKeyName?: string;
    authorizationApiKeyValue?: string;
    endpoint: string;
    httpMethod?: HttpMethod;
    targetRoleArn: string;
  };
  sqsNotificationConfiguration?: JsonObject;
}

/** Subscriber record returned by the service. */
export interface SubscriberResource {
  accessTypes?: AccessType[];
  createdAt?: string;
  resourceShareArn?: string;
  resourceShareName?: string;
  roleArn?: string;
  s3BucketArn?: string;
  sources: LogSourceResource[];
  subscriberArn: string;
  subscriberDescription?: string;
  subscriberEndpoint?: string;
  subscriberId: string;
  subscriberIdentity: AwsIdentity;
  subscriberName: string;
  subscriberStatus?: SubscriberStatus;
  updatedAt?: string;
}

/** One data lake exception. */
export interface DataLakeException {
  exception?: string;
  region?: string;
  remediation?: string;
  timestamp?: string;
}

/** Data lake resource returned by the service. */
export interface DataLakeResource {
  createStatus?: DataLakeStatus;
  dataLakeArn: string;
  encryptionConfiguration?: DataLakeEncryptionConfiguration;
  lifecycleConfiguration?: DataLakeLifecycleConfiguration;
  region: string;
  replicationConfiguration?: DataLakeReplicationConfiguration;
  s3BucketArn?: string;
  updateStatus?: { exception?: { code?: string; reason?: string }; requestId?: string; status?: DataLakeStatus };
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/datalake/logsources/aws", operationId: "CreateAwsLogSource" },
  { method: "POST", path: "/v1/datalake/logsources/custom", operationId: "CreateCustomLogSource" },
  { method: "POST", path: "/v1/datalake", operationId: "CreateDataLake" },
  { method: "PUT", path: "/v1/datalake", operationId: "UpdateDataLake" },
  { method: "POST", path: "/v1/datalake/exceptions/subscription", operationId: "CreateDataLakeExceptionSubscription" },
  { method: "DELETE", path: "/v1/datalake/exceptions/subscription", operationId: "DeleteDataLakeExceptionSubscription" },
  { method: "GET", path: "/v1/datalake/exceptions/subscription", operationId: "GetDataLakeExceptionSubscription" },
  { method: "PUT", path: "/v1/datalake/exceptions/subscription", operationId: "UpdateDataLakeExceptionSubscription" },
  {
    method: "POST",
    path: "/v1/datalake/organization/configuration",
    operationId: "CreateDataLakeOrganizationConfiguration",
  },
  { method: "GET", path: "/v1/datalake/organization/configuration", operationId: "GetDataLakeOrganizationConfiguration" },
  { method: "POST", path: "/v1/subscribers", operationId: "CreateSubscriber" },
  { method: "GET", path: "/v1/subscribers", operationId: "ListSubscribers" },
  { method: "POST", path: "/v1/subscribers/{subscriberId}/notification", operationId: "CreateSubscriberNotification" },
  { method: "DELETE", path: "/v1/subscribers/{subscriberId}/notification", operationId: "DeleteSubscriberNotification" },
  { method: "PUT", path: "/v1/subscribers/{subscriberId}/notification", operationId: "UpdateSubscriberNotification" },
  { method: "POST", path: "/v1/datalake/logsources/aws/delete", operationId: "DeleteAwsLogSource" },
  { method: "DELETE", path: "/v1/datalake/logsources/custom/{sourceName}", operationId: "DeleteCustomLogSource" },
  { method: "POST", path: "/v1/datalake/delete", operationId: "DeleteDataLake" },
  {
    method: "POST",
    path: "/v1/datalake/organization/configuration/delete",
    operationId: "DeleteDataLakeOrganizationConfiguration",
  },
  { method: "DELETE", path: "/v1/subscribers/{subscriberId}", operationId: "DeleteSubscriber" },
  { method: "GET", path: "/v1/subscribers/{subscriberId}", operationId: "GetSubscriber" },
  { method: "PUT", path: "/v1/subscribers/{subscriberId}", operationId: "UpdateSubscriber" },
  { method: "DELETE", path: "/v1/datalake/delegate", operationId: "DeregisterDataLakeDelegatedAdministrator" },
  { method: "POST", path: "/v1/datalake/delegate", operationId: "RegisterDataLakeDelegatedAdministrator" },
  { method: "POST", path: "/v1/datalake/sources", operationId: "GetDataLakeSources" },
  { method: "POST", path: "/v1/datalake/exceptions", operationId: "ListDataLakeExceptions" },
  { method: "GET", path: "/v1/datalakes", operationId: "ListDataLakes" },
  { method: "POST", path: "/v1/datalake/logsources/list", operationId: "ListLogSources" },
  { method: "GET", path: "/v1/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/v1/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/v1/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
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

/**
 * Client for the Amazon Security Lake API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class SecurityLakeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SecurityLakeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://securitylake.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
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
        throw new SecurityLakeApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof SecurityLakeApiError) {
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

  /** Adds a natively supported Amazon Web Service as a Security Lake source. */
  createAwsLogSource(
    input: { sources: AwsLogSourceConfiguration[] },
    options?: RequestOptions
  ): Promise<{ failed?: string[] }> {
    return this.request("POST", "CreateAwsLogSource", "/v1/datalake/logsources/aws", { body: input, ...options });
  }

  /** Adds a third-party custom source in Security Lake. */
  createCustomLogSource(
    input: {
      configuration?: { crawlerConfiguration: CustomLogSourceCrawlerConfiguration; providerIdentity: AwsIdentity };
      eventClasses?: string[];
      sourceName: string;
      sourceVersion?: string;
    },
    options?: RequestOptions
  ): Promise<{ source?: CustomLogSourceResource }> {
    return this.request("POST", "CreateCustomLogSource", "/v1/datalake/logsources/custom", {
      body: input,
      ...options,
    });
  }

  /** Initializes a Security Lake instance with the provided configuration. */
  createDataLake(
    input: { configurations: DataLakeConfiguration[]; metaStoreManagerRoleArn: string; tags?: Tag[] },
    options?: RequestOptions
  ): Promise<{ dataLakes?: DataLakeResource[] }> {
    return this.request("POST", "CreateDataLake", "/v1/datalake", { body: input, ...options });
  }

  /** Specifies where to store security data and for how long. */
  updateDataLake(
    input: { configurations: DataLakeConfiguration[] },
    options?: RequestOptions
  ): Promise<{ dataLakes?: DataLakeResource[] }> {
    return this.request("PUT", "UpdateDataLake", "/v1/datalake", { body: input, ...options });
  }

  /** Creates the notification subscription for data lake exceptions. */
  createDataLakeExceptionSubscription(
    input: { exceptionTimeToLive?: number; notificationEndpoint: string; subscriptionProtocol: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "CreateDataLakeExceptionSubscription", "/v1/datalake/exceptions/subscription", {
      body: input,
      ...options,
    });
  }

  /** Deletes the notification subscription for data lake exceptions. */
  deleteDataLakeExceptionSubscription(options?: RequestOptions): Promise<JsonObject> {
    return this.request("DELETE", "DeleteDataLakeExceptionSubscription", "/v1/datalake/exceptions/subscription", {
      ...options,
    });
  }

  /** Retrieves the details of exception notifications for the account. */
  getDataLakeExceptionSubscription(options?: RequestOptions): Promise<{
    exceptionTimeToLive?: number;
    notificationEndpoint?: string;
    subscriptionProtocol?: string;
  }> {
    return this.request("GET", "GetDataLakeExceptionSubscription", "/v1/datalake/exceptions/subscription", {
      ...options,
    });
  }

  /** Updates the notification subscription for data lake exceptions. */
  updateDataLakeExceptionSubscription(
    input: { exceptionTimeToLive?: number; notificationEndpoint: string; subscriptionProtocol: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PUT", "UpdateDataLakeExceptionSubscription", "/v1/datalake/exceptions/subscription", {
      body: input,
      ...options,
    });
  }

  /** Automatically enables Security Lake for new member accounts. */
  createDataLakeOrganizationConfiguration(
    input: { autoEnableNewAccount: DataLakeAutoEnableNewAccountConfiguration[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "CreateDataLakeOrganizationConfiguration",
      "/v1/datalake/organization/configuration",
      { body: input, ...options }
    );
  }

  /** Retrieves the configuration applied to accounts added to the organization. */
  getDataLakeOrganizationConfiguration(options?: RequestOptions): Promise<{
    autoEnableNewAccount?: DataLakeAutoEnableNewAccountConfiguration[];
  }> {
    return this.request("GET", "GetDataLakeOrganizationConfiguration", "/v1/datalake/organization/configuration", {
      ...options,
    });
  }

  /** Creates a subscription permission for accounts enabled in Security Lake. */
  createSubscriber(
    input: {
      accessTypes?: AccessType[];
      sources: LogSourceResource[];
      subscriberDescription?: string;
      subscriberIdentity: AwsIdentity;
      subscriberName: string;
      tags?: Tag[];
    },
    options?: RequestOptions
  ): Promise<{ subscriber?: SubscriberResource }> {
    return this.request("POST", "CreateSubscriber", "/v1/subscribers", { body: input, ...options });
  }

  /** Lists all subscribers for the Security Lake account. */
  listSubscribers(
    input: { maxResults?: number; nextToken?: string } = {},
    options?: RequestOptions
  ): Promise<{ nextToken?: string; subscribers?: SubscriberResource[] }> {
    return this.request("GET", "ListSubscribers", "/v1/subscribers", { query: input, ...options });
  }

  /** Creates the notification configuration for one subscriber. */
  createSubscriberNotification(
    input: { subscriberId: string; configuration: NotificationConfiguration },
    options?: RequestOptions
  ): Promise<{ subscriberEndpoint?: string }> {
    const { subscriberId, ...body } = input;
    return this.request("POST", "CreateSubscriberNotification", "/v1/subscribers/{subscriberId}/notification", {
      pathParams: { subscriberId },
      body,
      ...options,
    });
  }

  /** Deletes the notification configuration of one subscriber. */
  deleteSubscriberNotification(
    input: { subscriberId: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteSubscriberNotification", "/v1/subscribers/{subscriberId}/notification", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates the notification method of one subscriber. */
  updateSubscriberNotification(
    input: { subscriberId: string; configuration: NotificationConfiguration },
    options?: RequestOptions
  ): Promise<{ subscriberEndpoint?: string }> {
    const { subscriberId, ...body } = input;
    return this.request("PUT", "UpdateSubscriberNotification", "/v1/subscribers/{subscriberId}/notification", {
      pathParams: { subscriberId },
      body,
      ...options,
    });
  }

  /** Removes a natively supported Amazon Web Service as a Security Lake source. */
  deleteAwsLogSource(
    input: { sources: AwsLogSourceConfiguration[] },
    options?: RequestOptions
  ): Promise<{ failed?: string[] }> {
    return this.request("POST", "DeleteAwsLogSource", "/v1/datalake/logsources/aws/delete", {
      body: input,
      ...options,
    });
  }

  /** Removes a custom log source from Security Lake. */
  deleteCustomLogSource(
    input: { sourceName: string; sourceVersion?: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { sourceName, ...query } = input;
    return this.request("DELETE", "DeleteCustomLogSource", "/v1/datalake/logsources/custom/{sourceName}", {
      pathParams: { sourceName },
      query,
      ...options,
    });
  }

  /** Disables Security Lake in the specified regions. */
  deleteDataLake(input: { regions: string[] }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "DeleteDataLake", "/v1/datalake/delete", { body: input, ...options });
  }

  /** Turns off automatic enablement of Security Lake for member accounts. */
  deleteDataLakeOrganizationConfiguration(
    input: { autoEnableNewAccount: DataLakeAutoEnableNewAccountConfiguration[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "DeleteDataLakeOrganizationConfiguration",
      "/v1/datalake/organization/configuration/delete",
      { body: input, ...options }
    );
  }

  /** Deletes a subscriber and all of its notification settings. */
  deleteSubscriber(input: { subscriberId: string }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DELETE", "DeleteSubscriber", "/v1/subscribers/{subscriberId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Retrieves the subscription information for one subscriber. */
  getSubscriber(
    input: { subscriberId: string },
    options?: RequestOptions
  ): Promise<{ subscriber?: SubscriberResource }> {
    return this.request("GET", "GetSubscriber", "/v1/subscribers/{subscriberId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates an existing subscriber. */
  updateSubscriber(
    input: {
      subscriberId: string;
      sources?: LogSourceResource[];
      subscriberDescription?: string;
      subscriberIdentity?: AwsIdentity;
      subscriberName?: string;
    },
    options?: RequestOptions
  ): Promise<{ subscriber?: SubscriberResource }> {
    const { subscriberId, ...body } = input;
    return this.request("PUT", "UpdateSubscriber", "/v1/subscribers/{subscriberId}", {
      pathParams: { subscriberId },
      body,
      ...options,
    });
  }

  /** Deletes the delegated administrator account for the organization. */
  deregisterDataLakeDelegatedAdministrator(options?: RequestOptions): Promise<JsonObject> {
    return this.request("DELETE", "DeregisterDataLakeDelegatedAdministrator", "/v1/datalake/delegate", {
      ...options,
    });
  }

  /** Designates the delegated administrator account for the organization. */
  registerDataLakeDelegatedAdministrator(
    input: { accountId: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "RegisterDataLakeDelegatedAdministrator", "/v1/datalake/delegate", {
      body: input,
      ...options,
    });
  }

  /** Retrieves a snapshot of the region with enabled accounts and sources. */
  getDataLakeSources(
    input: { accounts?: string[]; maxResults?: number; nextToken?: string } = {},
    options?: RequestOptions
  ): Promise<{ dataLakeArn?: string; dataLakeSources?: JsonObject[]; nextToken?: string }> {
    return this.request("POST", "GetDataLakeSources", "/v1/datalake/sources", { body: input, ...options });
  }

  /** Lists the Security Lake exceptions for the account. */
  listDataLakeExceptions(
    input: { maxResults?: number; nextToken?: string; regions?: string[] } = {},
    options?: RequestOptions
  ): Promise<{ exceptions?: DataLakeException[]; nextToken?: string }> {
    return this.request("POST", "ListDataLakeExceptions", "/v1/datalake/exceptions", { body: input, ...options });
  }

  /** Retrieves the Security Lake configuration for the given regions. */
  listDataLakes(
    input: { regions?: string[] } = {},
    options?: RequestOptions
  ): Promise<{ dataLakes?: DataLakeResource[] }> {
    return this.request("GET", "ListDataLakes", "/v1/datalakes", { query: input, ...options });
  }

  /** Retrieves the log sources in the current region. */
  listLogSources(
    input: { accounts?: string[]; maxResults?: number; nextToken?: string; regions?: string[]; sources?: LogSourceResource[] } = {},
    options?: RequestOptions
  ): Promise<{ nextToken?: string; sources?: JsonObject[] }> {
    return this.request("POST", "ListLogSources", "/v1/datalake/logsources/list", { body: input, ...options });
  }

  /** Lists the tags associated with a Security Lake resource. */
  listTagsForResource(
    input: { resourceArn: string },
    options?: RequestOptions
  ): Promise<{ tags?: Tag[] }> {
    return this.request("GET", "ListTagsForResource", "/v1/tags/{resourceArn}", {
      pathParams: input,
      ...options,
    });
  }

  /** Adds or updates tags on a Security Lake resource. */
  tagResource(
    input: { resourceArn: string; tags: Tag[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { resourceArn, ...body } = input;
    return this.request("POST", "TagResource", "/v1/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      ...options,
    });
  }

  /** Removes one or more tags from a Security Lake resource. */
  untagResource(
    input: { resourceArn: string; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "UntagResource", "/v1/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SecurityLakeClientConfig = {}): SecurityLakeClient {
  return new SecurityLakeClient(config);
}
