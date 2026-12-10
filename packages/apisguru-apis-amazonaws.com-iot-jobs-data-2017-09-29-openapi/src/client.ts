/**
 * Zero-dependency TypeScript SDK for the AWS IoT Jobs Data Plane API
 * (2017-09-29).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-iot-jobs-data-2017-09-29-openapi.json`.
 */
import { appendQuery, expandPath, resolveSameOrigin } from "./url";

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

/** Configuration for {@link IotJobsDataClient}. */
export interface IotJobsDataClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class IotJobsDataApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "IotJobsDataApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://data.jobs.iot.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of the thing executing the job. */
export type ThingName = string;
/** Identifier assigned to a job when it was created. */
export type JobId = string;
/** Lifecycle status of a job execution. */
export type JobExecutionStatus =
  | "QUEUED"
  | "IN_PROGRESS"
  | "SUCCEEDED"
  | "FAILED"
  | "TIMED_OUT"
  | "REJECTED"
  | "REMOVED"
  | "CANCELED";
/** Free-form job document contents. */
export type JobDocument = string;
/** Map of arbitrary details attached to an execution status. */
export type DetailsMap = Record<string, string>;

/** Contains a subset of information about a job execution. */
export interface JobExecutionSummary {
  jobId?: JobId;
  queuedAt?: number;
  startedAt?: number;
  lastUpdatedAt?: number;
  versionNumber?: number;
  executionNumber?: number;
}

/** Contains data about the state of a job execution. */
export interface JobExecutionState {
  status?: JobExecutionStatus;
  statusDetails?: DetailsMap;
  versionNumber?: number;
}

/** Contains data about a job execution. */
export interface JobExecution {
  jobId?: JobId;
  thingName?: ThingName;
  status?: JobExecutionStatus;
  statusDetails?: DetailsMap;
  queuedAt?: number;
  startedAt?: number;
  lastUpdatedAt?: number;
  approximateSecondsBeforeTimedOut?: number;
  versionNumber?: number;
  executionNumber?: number;
  jobDocument?: JobDocument;
}

export interface DescribeJobExecutionRequest {
  thingName: ThingName;
  jobId: JobId;
  includeJobDocument?: boolean;
  executionNumber?: number;
}

export interface DescribeJobExecutionResponse extends JsonObject {
  execution?: JobExecution;
}

export interface UpdateJobExecutionRequest {
  thingName: ThingName;
  jobId: JobId;
  status: JobExecutionStatus;
  statusDetails?: DetailsMap;
  stepTimeoutInMinutes?: number;
  expectedVersion?: number;
  includeJobExecutionState?: boolean;
  includeJobDocument?: boolean;
  executionNumber?: number;
}

export interface UpdateJobExecutionResponse extends JsonObject {
  executionState?: JobExecutionState;
  jobDocument?: JobDocument;
}

export interface GetPendingJobExecutionsRequest {
  thingName: ThingName;
}

export interface GetPendingJobExecutionsResponse extends JsonObject {
  inProgressJobs?: JobExecutionSummary[];
  queuedJobs?: JobExecutionSummary[];
}

export interface StartNextPendingJobExecutionRequest {
  thingName: ThingName;
  statusDetails?: DetailsMap;
  stepTimeoutInMinutes?: number;
}

export interface StartNextPendingJobExecutionResponse extends JsonObject {
  execution?: JobExecution;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "GET",
    path: "/things/{thingName}/jobs/{jobId}",
    operationId: "DescribeJobExecution",
  },
  {
    method: "POST",
    path: "/things/{thingName}/jobs/{jobId}",
    operationId: "UpdateJobExecution",
  },
  {
    method: "GET",
    path: "/things/{thingName}/jobs",
    operationId: "GetPendingJobExecutions",
  },
  {
    method: "PUT",
    path: "/things/{thingName}/jobs/$next",
    operationId: "StartNextPendingJobExecution",
  },
] as const;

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
 * Client for the AWS IoT Jobs Data Plane API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class IotJobsDataClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: IotJobsDataClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://data.jobs.iot.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new IotJobsDataApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof IotJobsDataApiError) {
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

  /** Gets details of a job execution. */
  describeJobExecution(
    input: DescribeJobExecutionRequest,
    options?: RequestOptions
  ): Promise<DescribeJobExecutionResponse> {
    const path = appendQuery(
      expandPath("/things/{thingName}/jobs/{jobId}", {
        thingName: input.thingName,
        jobId: input.jobId,
      }),
      { includeJobDocument: input.includeJobDocument, executionNumber: input.executionNumber }
    );
    return this.request<DescribeJobExecutionResponse>(
      "DescribeJobExecution",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Updates the status of a job execution. */
  updateJobExecution(
    input: UpdateJobExecutionRequest,
    options?: RequestOptions
  ): Promise<UpdateJobExecutionResponse> {
    const path = expandPath("/things/{thingName}/jobs/{jobId}", {
      thingName: input.thingName,
      jobId: input.jobId,
    });
    const body: JsonObject = { status: input.status };
    if (input.statusDetails !== undefined) body.statusDetails = input.statusDetails;
    if (input.stepTimeoutInMinutes !== undefined) body.stepTimeoutInMinutes = input.stepTimeoutInMinutes;
    if (input.expectedVersion !== undefined) body.expectedVersion = input.expectedVersion;
    if (input.includeJobExecutionState !== undefined) {
      body.includeJobExecutionState = input.includeJobExecutionState;
    }
    if (input.includeJobDocument !== undefined) body.includeJobDocument = input.includeJobDocument;
    if (input.executionNumber !== undefined) body.executionNumber = input.executionNumber;
    return this.request<UpdateJobExecutionResponse>(
      "UpdateJobExecution",
      "POST",
      path,
      body,
      options
    );
  }

  /** Gets the list of all jobs for a thing that are not in a terminal status. */
  getPendingJobExecutions(
    input: GetPendingJobExecutionsRequest,
    options?: RequestOptions
  ): Promise<GetPendingJobExecutionsResponse> {
    const path = expandPath("/things/{thingName}/jobs", { thingName: input.thingName });
    return this.request<GetPendingJobExecutionsResponse>(
      "GetPendingJobExecutions",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Gets and starts the next pending job execution for a thing. */
  startNextPendingJobExecution(
    input: StartNextPendingJobExecutionRequest,
    options?: RequestOptions
  ): Promise<StartNextPendingJobExecutionResponse> {
    const path = expandPath("/things/{thingName}/jobs/$next", { thingName: input.thingName });
    const body: JsonObject = {};
    if (input.statusDetails !== undefined) body.statusDetails = input.statusDetails;
    if (input.stepTimeoutInMinutes !== undefined) body.stepTimeoutInMinutes = input.stepTimeoutInMinutes;
    return this.request<StartNextPendingJobExecutionResponse>(
      "StartNextPendingJobExecution",
      "PUT",
      path,
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: IotJobsDataClientConfig = {}): IotJobsDataClient {
  return new IotJobsDataClient(config);
}
