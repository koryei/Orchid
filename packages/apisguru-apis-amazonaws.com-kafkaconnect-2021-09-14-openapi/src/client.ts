/**
 * Zero-dependency TypeScript SDK for the AWS Managed Streaming for Kafka Connect
 * API (2021-09-14).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-kafkaconnect-2021-09-14-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { buildUrl, type PathParams, type QueryParams } from "./url";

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

/** Per-request overrides. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link KafkaConnectClient}. */
export interface KafkaConnectClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class KafkaConnectApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "KafkaConnectApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://kafkaconnect.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a Kafka Connect resource. */
export type ResourceArn = string;
/** Connector lifecycle state. */
export type ConnectorState = "RUNNING" | "CREATING" | "UPDATING" | "DELETING" | "FAILED";
/** Custom plugin lifecycle state. */
export type CustomPluginState =
  | "CREATING"
  | "CREATE_FAILED"
  | "ACTIVE"
  | "UPDATING"
  | "UPDATE_FAILED"
  | "DELETING";
/** Client authentication mode against the Apache Kafka cluster. */
export type KafkaClusterClientAuthenticationType = "NONE" | "IAM";
/** Encryption in transit mode against the Apache Kafka cluster. */
export type KafkaClusterEncryptionInTransitType = "PLAINTEXT" | "TLS";
/** File format of a custom plugin. */
export type CustomPluginContentType = "JAR" | "ZIP";

/** Connector capacity, either auto scaled or provisioned. */
export interface Capacity extends JsonObject {
  autoScaling?: JsonObject;
  provisionedCapacity?: JsonObject;
}

/** Summary of one connector. */
export interface ConnectorSummary extends JsonObject {
  connectorArn?: ResourceArn;
  connectorName?: string;
  connectorState?: ConnectorState;
  currentVersion?: string;
}

/** Summary of one custom plugin. */
export interface CustomPluginSummary extends JsonObject {
  customPluginArn?: ResourceArn;
  customPluginState?: CustomPluginState;
  name?: string;
}

/** Summary of one worker configuration. */
export interface WorkerConfigurationSummary extends JsonObject {
  name?: string;
  workerConfigurationArn?: ResourceArn;
}

export interface CreateConnectorRequest extends JsonObject {
  capacity: Capacity;
  connectorConfiguration: Record<string, string>;
  connectorDescription?: string;
  connectorName: string;
  kafkaCluster: JsonObject;
  kafkaClusterClientAuthentication: JsonObject;
  kafkaClusterEncryptionInTransit: JsonObject;
  kafkaConnectVersion: string;
  logDelivery?: JsonObject;
  plugins: JsonObject[];
  serviceExecutionRoleArn: string;
  workerConfiguration?: JsonObject;
}

export interface CreateConnectorResponse extends JsonObject {
  connectorArn?: ResourceArn;
  connectorName?: string;
  connectorState?: ConnectorState;
}

export interface ListConnectorsQuery {
  connectorNamePrefix?: string;
  maxResults?: number;
  nextToken?: string;
}

export interface ListConnectorsResponse extends JsonObject {
  connectors?: ConnectorSummary[];
  nextToken?: string;
}

export interface CreateCustomPluginRequest extends JsonObject {
  contentType: CustomPluginContentType;
  description?: string;
  location: JsonObject;
  name: string;
}

export interface CreateCustomPluginResponse extends JsonObject {
  customPluginArn?: ResourceArn;
  customPluginState?: CustomPluginState;
  name?: string;
  revision?: number;
}

export interface ListCustomPluginsQuery {
  maxResults?: number;
  nextToken?: string;
}

export interface ListCustomPluginsResponse extends JsonObject {
  customPlugins?: CustomPluginSummary[];
  nextToken?: string;
}

export interface CreateWorkerConfigurationRequest extends JsonObject {
  description?: string;
  name: string;
  propertiesFileContent: string;
}

export interface CreateWorkerConfigurationResponse extends JsonObject {
  creationTime?: string;
  latestRevision?: JsonObject;
  name?: string;
  workerConfigurationArn?: ResourceArn;
}

export interface ListWorkerConfigurationsQuery {
  maxResults?: number;
  nextToken?: string;
}

export interface ListWorkerConfigurationsResponse extends JsonObject {
  nextToken?: string;
  workerConfigurations?: WorkerConfigurationSummary[];
}

export interface DeleteConnectorParams {
  connectorArn: ResourceArn;
  currentVersion?: string;
}

export interface DeleteConnectorResponse extends JsonObject {
  connectorArn?: ResourceArn;
  connectorState?: ConnectorState;
}

export interface DescribeConnectorParams {
  connectorArn: ResourceArn;
}

export interface DescribeConnectorResponse extends JsonObject {
  capacity?: JsonObject;
  connectorArn?: ResourceArn;
  connectorConfiguration?: Record<string, string>;
  connectorName?: string;
  connectorState?: ConnectorState;
  currentVersion?: string;
}

export interface DeleteCustomPluginParams {
  customPluginArn: ResourceArn;
}

export interface DeleteCustomPluginResponse extends JsonObject {
  customPluginArn?: ResourceArn;
  customPluginState?: CustomPluginState;
}

export interface DescribeCustomPluginParams {
  customPluginArn: ResourceArn;
}

export interface DescribeCustomPluginResponse extends JsonObject {
  customPluginArn?: ResourceArn;
  customPluginState?: CustomPluginState;
  name?: string;
}

export interface DescribeWorkerConfigurationParams {
  workerConfigurationArn: ResourceArn;
}

export interface DescribeWorkerConfigurationResponse extends JsonObject {
  name?: string;
  workerConfigurationArn?: ResourceArn;
}

export interface UpdateConnectorParams {
  connectorArn: ResourceArn;
  currentVersion: string;
}

export interface UpdateConnectorRequest extends JsonObject {
  capacity: Capacity;
}

export interface UpdateConnectorResponse extends JsonObject {
  connectorArn?: ResourceArn;
  connectorState?: ConnectorState;
}

/**
 * Every (method, path) pair of the OpenAPI document, verbatim, so the manifest
 * and the spec can be compared key by key.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/connectors", operationId: "CreateConnector" },
  { method: "GET", path: "/v1/connectors", operationId: "ListConnectors" },
  { method: "POST", path: "/v1/custom-plugins", operationId: "CreateCustomPlugin" },
  { method: "GET", path: "/v1/custom-plugins", operationId: "ListCustomPlugins" },
  { method: "POST", path: "/v1/worker-configurations", operationId: "CreateWorkerConfiguration" },
  { method: "GET", path: "/v1/worker-configurations", operationId: "ListWorkerConfigurations" },
  { method: "DELETE", path: "/v1/connectors/{connectorArn}", operationId: "DeleteConnector" },
  { method: "GET", path: "/v1/connectors/{connectorArn}", operationId: "DescribeConnector" },
  { method: "DELETE", path: "/v1/custom-plugins/{customPluginArn}", operationId: "DeleteCustomPlugin" },
  { method: "GET", path: "/v1/custom-plugins/{customPluginArn}", operationId: "DescribeCustomPlugin" },
  {
    method: "GET",
    path: "/v1/worker-configurations/{workerConfigurationArn}",
    operationId: "DescribeWorkerConfiguration",
  },
  {
    method: "PUT",
    path: "/v1/connectors/{connectorArn}#currentVersion",
    operationId: "UpdateConnector",
  },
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

/** Options accepted by the private transport helper. */
interface CallOptions {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: JsonObject;
  options?: RequestOptions;
}

/**
 * Client for the Kafka Connect API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class KafkaConnectClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: KafkaConnectClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://kafkaconnect.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Builds a request URL for a path template, locked to the configured origin. */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: QueryParams): string {
    return buildUrl(this.baseUrl, pathTemplate, pathParams, query);
  }

  private async request<T>(
    operationId: string,
    method: string,
    pathTemplate: string,
    call: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, call.pathParams, call.query);
    const payload = call.body === undefined ? undefined : JSON.stringify(call.body);
    const external = call.options?.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(call.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new KafkaConnectApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof KafkaConnectApiError) {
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

  /** Creates a connector using the specified properties. */
  createConnector(
    body: CreateConnectorRequest,
    options?: RequestOptions
  ): Promise<CreateConnectorResponse> {
    return this.request<CreateConnectorResponse>("CreateConnector", "POST", "/v1/connectors", {
      body,
      options,
    });
  }

  /** Returns a list of all the connectors in this account and Region. */
  listConnectors(
    query: ListConnectorsQuery = {},
    options?: RequestOptions
  ): Promise<ListConnectorsResponse> {
    return this.request<ListConnectorsResponse>("ListConnectors", "GET", "/v1/connectors", {
      query: {
        connectorNamePrefix: query.connectorNamePrefix,
        maxResults: query.maxResults,
        nextToken: query.nextToken,
      },
      options,
    });
  }

  /** Creates a custom plugin using the specified properties. */
  createCustomPlugin(
    body: CreateCustomPluginRequest,
    options?: RequestOptions
  ): Promise<CreateCustomPluginResponse> {
    return this.request<CreateCustomPluginResponse>(
      "CreateCustomPlugin",
      "POST",
      "/v1/custom-plugins",
      { body, options }
    );
  }

  /** Returns a list of all of the custom plugins in this account and Region. */
  listCustomPlugins(
    query: ListCustomPluginsQuery = {},
    options?: RequestOptions
  ): Promise<ListCustomPluginsResponse> {
    return this.request<ListCustomPluginsResponse>("ListCustomPlugins", "GET", "/v1/custom-plugins", {
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      options,
    });
  }

  /** Creates a worker configuration using the specified properties. */
  createWorkerConfiguration(
    body: CreateWorkerConfigurationRequest,
    options?: RequestOptions
  ): Promise<CreateWorkerConfigurationResponse> {
    return this.request<CreateWorkerConfigurationResponse>(
      "CreateWorkerConfiguration",
      "POST",
      "/v1/worker-configurations",
      { body, options }
    );
  }

  /** Returns a list of all of the worker configurations in this account and Region. */
  listWorkerConfigurations(
    query: ListWorkerConfigurationsQuery = {},
    options?: RequestOptions
  ): Promise<ListWorkerConfigurationsResponse> {
    return this.request<ListWorkerConfigurationsResponse>(
      "ListWorkerConfigurations",
      "GET",
      "/v1/worker-configurations",
      { query: { maxResults: query.maxResults, nextToken: query.nextToken }, options }
    );
  }

  /** Deletes the specified connector. */
  deleteConnector(
    params: DeleteConnectorParams,
    options?: RequestOptions
  ): Promise<DeleteConnectorResponse> {
    return this.request<DeleteConnectorResponse>(
      "DeleteConnector",
      "DELETE",
      "/v1/connectors/{connectorArn}",
      {
        pathParams: { connectorArn: params.connectorArn },
        query: { currentVersion: params.currentVersion },
        options,
      }
    );
  }

  /** Returns summary information about the connector. */
  describeConnector(
    params: DescribeConnectorParams,
    options?: RequestOptions
  ): Promise<DescribeConnectorResponse> {
    return this.request<DescribeConnectorResponse>(
      "DescribeConnector",
      "GET",
      "/v1/connectors/{connectorArn}",
      { pathParams: { connectorArn: params.connectorArn }, options }
    );
  }

  /** Deletes a custom plugin. */
  deleteCustomPlugin(
    params: DeleteCustomPluginParams,
    options?: RequestOptions
  ): Promise<DeleteCustomPluginResponse> {
    return this.request<DeleteCustomPluginResponse>(
      "DeleteCustomPlugin",
      "DELETE",
      "/v1/custom-plugins/{customPluginArn}",
      { pathParams: { customPluginArn: params.customPluginArn }, options }
    );
  }

  /** Returns a summary description of the custom plugin. */
  describeCustomPlugin(
    params: DescribeCustomPluginParams,
    options?: RequestOptions
  ): Promise<DescribeCustomPluginResponse> {
    return this.request<DescribeCustomPluginResponse>(
      "DescribeCustomPlugin",
      "GET",
      "/v1/custom-plugins/{customPluginArn}",
      { pathParams: { customPluginArn: params.customPluginArn }, options }
    );
  }

  /** Returns information about a worker configuration. */
  describeWorkerConfiguration(
    params: DescribeWorkerConfigurationParams,
    options?: RequestOptions
  ): Promise<DescribeWorkerConfigurationResponse> {
    return this.request<DescribeWorkerConfigurationResponse>(
      "DescribeWorkerConfiguration",
      "GET",
      "/v1/worker-configurations/{workerConfigurationArn}",
      { pathParams: { workerConfigurationArn: params.workerConfigurationArn }, options }
    );
  }

  /** Updates the specified connector. */
  updateConnector(
    params: UpdateConnectorParams,
    body: UpdateConnectorRequest,
    options?: RequestOptions
  ): Promise<UpdateConnectorResponse> {
    return this.request<UpdateConnectorResponse>(
      "UpdateConnector",
      "PUT",
      "/v1/connectors/{connectorArn}",
      {
        pathParams: { connectorArn: params.connectorArn },
        query: { currentVersion: params.currentVersion },
        body,
        options,
      }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: KafkaConnectClientConfig = {}): KafkaConnectClient {
  return new KafkaConnectClient(config);
}
