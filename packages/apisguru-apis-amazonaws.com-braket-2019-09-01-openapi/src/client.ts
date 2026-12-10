/**
 * Zero-dependency TypeScript SDK for the Amazon Braket API (2019-09-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-braket-2019-09-01-openapi.json`
 * is exposed as one typed method.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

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

/** Configuration for {@link BraketClient}. */
export interface BraketClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class BraketApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BraketApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://braket.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a Braket resource. */
export type Arn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Client-side idempotency token, 1-64 characters. */
export type ClientToken = string;
/** Status of a cancellation request. */
export type CancellationStatus = "CANCELLING" | "CANCELLED";
/** Status of a Braket job. */
export type JobPrimaryStatus =
  | "QUEUED"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLING"
  | "CANCELLED";
/** Status of a quantum task. */
export type QuantumTaskStatus =
  | "CREATED"
  | "QUEUED"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLING"
  | "CANCELLED";
/** Status of a device. */
export type DeviceStatus = "ONLINE" | "OFFLINE" | "RETIRED";
/** Kind of device. */
export type DeviceType = "QPU" | "SIMULATOR";
/** Map of tag keys to tag values. */
export type TagsMap = Record<string, string>;

/** Filter used when searching devices. */
export interface SearchDevicesFilter {
  name: string;
  values: string[];
}

/** Filter used when searching jobs. */
export interface SearchJobsFilter {
  name: string;
  operator: "LT" | "LTE" | "EQUAL" | "GT" | "GTE" | "BETWEEN" | "CONTAINS";
  values: string[];
}

/** Filter used when searching quantum tasks. */
export interface SearchQuantumTasksFilter {
  name: string;
  operator: "LT" | "LTE" | "EQUAL" | "GT" | "GTE" | "BETWEEN";
  values: string[];
}

/** Summary of one device. */
export interface DeviceSummary {
  deviceArn: Arn;
  deviceName: string;
  deviceStatus: DeviceStatus;
  deviceType: DeviceType;
  providerName: string;
}

/** Summary of one Braket job. */
export interface JobSummary {
  createdAt: string;
  device: string;
  jobArn: Arn;
  jobName: string;
  status: JobPrimaryStatus;
  endedAt?: string;
  startedAt?: string;
  tags?: TagsMap;
}

/** Summary of one quantum task. */
export interface QuantumTaskSummary {
  createdAt: string;
  deviceArn: Arn;
  outputS3Bucket: string;
  outputS3Directory: string;
  quantumTaskArn: Arn;
  shots: number;
  status: QuantumTaskStatus;
  endedAt?: string;
  tags?: TagsMap;
}

/** Request body of {@link BraketClient.cancelQuantumTask}. */
export interface CancelQuantumTaskRequest extends JsonObject {
  clientToken: ClientToken;
}

/** Request body of {@link BraketClient.createJob}. */
export interface CreateJobRequest extends JsonObject {
  algorithmSpecification: JsonObject;
  clientToken: ClientToken;
  deviceConfig: JsonObject;
  instanceConfig: JsonObject;
  jobName: string;
  outputDataConfig: JsonObject;
  roleArn: string;
}

/** Request body of {@link BraketClient.createQuantumTask}. */
export interface CreateQuantumTaskRequest extends JsonObject {
  action: string;
  clientToken: ClientToken;
  deviceArn: Arn;
  outputS3Bucket: string;
  outputS3KeyPrefix: string;
  shots: number;
}

/** Request body of {@link BraketClient.tagResource}. */
export interface TagResourceRequest extends JsonObject {
  tags: TagsMap;
}

/** Request body shared by the search operations. */
export interface SearchRequest extends JsonObject {
  filters: ReadonlyArray<JsonObject>;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface CancelJobResponse extends JsonObject {
  cancellationStatus: CancellationStatus;
  jobArn: Arn;
}

export interface CancelQuantumTaskResponse extends JsonObject {
  cancellationStatus: CancellationStatus;
  quantumTaskArn: Arn;
}

export interface CreateJobResponse extends JsonObject {
  jobArn: Arn;
}

export interface CreateQuantumTaskResponse extends JsonObject {
  quantumTaskArn: Arn;
}

export interface GetDeviceResponse extends JsonObject {
  deviceArn: Arn;
  deviceCapabilities: string;
  deviceName: string;
  deviceStatus: DeviceStatus;
  deviceType: DeviceType;
  providerName: string;
}

export interface GetJobResponse extends JsonObject {
  jobArn: Arn;
  jobName: string;
  status: JobPrimaryStatus;
  createdAt: string;
}

export interface GetQuantumTaskResponse extends JsonObject {
  quantumTaskArn: Arn;
  status: QuantumTaskStatus;
  shots: number;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagsMap;
}

export interface SearchDevicesResponse extends JsonObject {
  devices: DeviceSummary[];
  nextToken?: NextToken;
}

export interface SearchJobsResponse extends JsonObject {
  jobs: JobSummary[];
  nextToken?: NextToken;
}

export interface SearchQuantumTasksResponse extends JsonObject {
  quantumTasks: QuantumTaskSummary[];
  nextToken?: NextToken;
}

export type TagResourceResponse = JsonObject;
export type UntagResourceResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: "/job/{jobArn}/cancel", operationId: "CancelJob" },
  { method: "PUT", path: "/quantum-task/{quantumTaskArn}/cancel", operationId: "CancelQuantumTask" },
  { method: "POST", path: "/job", operationId: "CreateJob" },
  { method: "POST", path: "/quantum-task", operationId: "CreateQuantumTask" },
  { method: "GET", path: "/device/{deviceArn}", operationId: "GetDevice" },
  { method: "GET", path: "/job/{jobArn}", operationId: "GetJob" },
  { method: "GET", path: "/quantum-task/{quantumTaskArn}", operationId: "GetQuantumTask" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/devices", operationId: "SearchDevices" },
  { method: "POST", path: "/jobs", operationId: "SearchJobs" },
  { method: "POST", path: "/quantum-tasks", operationId: "SearchQuantumTasks" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface RequestSpec {
  method: string;
  path: string;
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | readonly string[] | undefined>;
  body?: JsonObject;
  options?: RequestOptions;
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

/**
 * Client for the Amazon Braket API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class BraketClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: BraketClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://braket.${region}.amazonaws.com`).replace(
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

  /** Builds the final request URL for a path template, path params and query. */
  buildRequestUrl(spec: {
    path: string;
    pathParams?: Record<string, string | number | boolean>;
    query?: Record<string, string | number | readonly string[] | undefined>;
  }): string {
    const filled = spec.pathParams === undefined ? spec.path : fillPath(spec.path, spec.pathParams);
    const withQuery = spec.query === undefined ? filled : appendQuery(filled, spec.query);
    return this.buildUrl(withQuery);
  }

  private async request<T>(operationId: string, spec: RequestSpec): Promise<T> {
    const url = this.buildRequestUrl(spec);
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    const external = spec.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(spec.options?.headers ?? {})) {
          headers.set(key, value);
        }
        if (payload === undefined) {
          headers.delete("Content-Type");
        }
        const response = await this.fetchImpl(url, {
          method: spec.method,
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
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new BraketApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BraketApiError) {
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

  /** Cancels an Amazon Braket job. */
  cancelJob(jobArn: Arn, options?: RequestOptions): Promise<CancelJobResponse> {
    return this.request<CancelJobResponse>("CancelJob", {
      method: "PUT",
      path: "/job/{jobArn}/cancel",
      pathParams: { jobArn },
      options,
    });
  }

  /** Cancels the specified quantum task. */
  cancelQuantumTask(
    quantumTaskArn: Arn,
    body: CancelQuantumTaskRequest,
    options?: RequestOptions
  ): Promise<CancelQuantumTaskResponse> {
    return this.request<CancelQuantumTaskResponse>("CancelQuantumTask", {
      method: "PUT",
      path: "/quantum-task/{quantumTaskArn}/cancel",
      pathParams: { quantumTaskArn },
      body,
      options,
    });
  }

  /** Creates an Amazon Braket job. */
  createJob(body: CreateJobRequest, options?: RequestOptions): Promise<CreateJobResponse> {
    return this.request<CreateJobResponse>("CreateJob", {
      method: "POST",
      path: "/job",
      body,
      options,
    });
  }

  /** Creates a quantum task. */
  createQuantumTask(
    body: CreateQuantumTaskRequest,
    options?: RequestOptions
  ): Promise<CreateQuantumTaskResponse> {
    return this.request<CreateQuantumTaskResponse>("CreateQuantumTask", {
      method: "POST",
      path: "/quantum-task",
      body,
      options,
    });
  }

  /** Retrieves the devices available in Amazon Braket. */
  getDevice(deviceArn: Arn, options?: RequestOptions): Promise<GetDeviceResponse> {
    return this.request<GetDeviceResponse>("GetDevice", {
      method: "GET",
      path: "/device/{deviceArn}",
      pathParams: { deviceArn },
      options,
    });
  }

  /** Retrieves the specified Amazon Braket job. */
  getJob(jobArn: Arn, options?: RequestOptions): Promise<GetJobResponse> {
    return this.request<GetJobResponse>("GetJob", {
      method: "GET",
      path: "/job/{jobArn}",
      pathParams: { jobArn },
      options,
    });
  }

  /** Retrieves the specified quantum task. */
  getQuantumTask(quantumTaskArn: Arn, options?: RequestOptions): Promise<GetQuantumTaskResponse> {
    return this.request<GetQuantumTaskResponse>("GetQuantumTask", {
      method: "GET",
      path: "/quantum-task/{quantumTaskArn}",
      pathParams: { quantumTaskArn },
      options,
    });
  }

  /** Shows the tags associated with a resource. */
  listTagsForResource(
    resourceArn: Arn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>("ListTagsForResource", {
      method: "GET",
      path: "/tags/{resourceArn}",
      pathParams: { resourceArn },
      options,
    });
  }

  /** Adds a tag to the specified resource. */
  tagResource(
    resourceArn: Arn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>("TagResource", {
      method: "POST",
      path: "/tags/{resourceArn}",
      pathParams: { resourceArn },
      body,
      options,
    });
  }

  /** Searches for devices using the specified filters. */
  searchDevices(
    body: SearchRequest,
    query: { maxResults?: string; nextToken?: string } = {},
    options?: RequestOptions
  ): Promise<SearchDevicesResponse> {
    return this.request<SearchDevicesResponse>("SearchDevices", {
      method: "POST",
      path: "/devices",
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      body,
      options,
    });
  }

  /** Searches for Amazon Braket jobs that match the specified filter values. */
  searchJobs(
    body: SearchRequest,
    query: { maxResults?: string; nextToken?: string } = {},
    options?: RequestOptions
  ): Promise<SearchJobsResponse> {
    return this.request<SearchJobsResponse>("SearchJobs", {
      method: "POST",
      path: "/jobs",
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      body,
      options,
    });
  }

  /** Searches for tasks that match the specified filter values. */
  searchQuantumTasks(
    body: SearchRequest,
    query: { maxResults?: string; nextToken?: string } = {},
    options?: RequestOptions
  ): Promise<SearchQuantumTasksResponse> {
    return this.request<SearchQuantumTasksResponse>("SearchQuantumTasks", {
      method: "POST",
      path: "/quantum-tasks",
      query: { maxResults: query.maxResults, nextToken: query.nextToken },
      body,
      options,
    });
  }

  /** Removes tags from a resource. */
  untagResource(
    resourceArn: Arn,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>("UntagResource", {
      method: "DELETE",
      path: "/tags/{resourceArn}#tagKeys",
      pathParams: { resourceArn },
      query: { tagKeys },
      options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: BraketClientConfig = {}): BraketClient {
  return new BraketClient(config);
}
