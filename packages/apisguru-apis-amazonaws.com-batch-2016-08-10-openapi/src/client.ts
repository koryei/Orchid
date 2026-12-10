/**
 * Zero-dependency TypeScript SDK for the AWS Batch API (2016-08-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors a (METHOD, path) pair of
 * `specs/valid/apisguru-apis-amazonaws.com-batch-2016-08-10-openapi.json`.
 */

/** Free-form JSON object used for open-ended request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link BatchClient}. */
export interface BatchClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class BatchApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BatchApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default regional endpoint used when no base URL is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default base URL for the AWS Batch API. */
export const DEFAULT_BASE_URL = `https://batch.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Request body for CancelJob. */
export interface CancelJobInput extends JsonObject {
  jobId: string;
  reason: string;
}

/** Request body for CreateComputeEnvironment. */
export interface CreateComputeEnvironmentInput extends JsonObject {
  computeEnvironmentName: string;
  type: "MANAGED" | "UNMANAGED";
}

/** Request body for CreateJobQueue. */
export interface CreateJobQueueInput extends JsonObject {
  jobQueueName: string;
  priority: number;
  computeEnvironmentOrder: JsonObject[];
}

/** Request body for CreateSchedulingPolicy. */
export interface CreateSchedulingPolicyInput extends JsonObject {
  name: string;
}

/** Request body for DeleteComputeEnvironment. */
export interface DeleteComputeEnvironmentInput extends JsonObject {
  computeEnvironment: string;
}

/** Request body for DeleteJobQueue. */
export interface DeleteJobQueueInput extends JsonObject {
  jobQueue: string;
}

/** Request body for DeleteSchedulingPolicy. */
export interface DeleteSchedulingPolicyInput extends JsonObject {
  arn: string;
}

/** Request body for DeregisterJobDefinition. */
export interface DeregisterJobDefinitionInput extends JsonObject {
  jobDefinition: string;
}

/** Request body for DescribeComputeEnvironments. */
export interface DescribeComputeEnvironmentsInput extends JsonObject {
  maxResults?: number;
  nextToken?: string;
}

/** Request body for DescribeJobDefinitions. */
export interface DescribeJobDefinitionsInput extends JsonObject {
  maxResults?: number;
  nextToken?: string;
}

/** Request body for DescribeJobQueues. */
export interface DescribeJobQueuesInput extends JsonObject {
  maxResults?: number;
  nextToken?: string;
}

/** Request body for DescribeJobs. */
export interface DescribeJobsInput extends JsonObject {
  jobs: string[];
}

/** Request body for DescribeSchedulingPolicies. */
export interface DescribeSchedulingPoliciesInput extends JsonObject {
  arns: string[];
}

/** Request body for ListJobs. */
export interface ListJobsInput extends JsonObject {
  maxResults?: number;
  nextToken?: string;
}

/** Request body for ListSchedulingPolicies. */
export interface ListSchedulingPoliciesInput extends JsonObject {
  maxResults?: number;
  nextToken?: string;
}

/** Request body for TagResource. */
export interface TagResourceInput extends JsonObject {
  tags: Record<string, string>;
}

/** Request body for RegisterJobDefinition. */
export interface RegisterJobDefinitionInput extends JsonObject {
  jobDefinitionName: string;
  type: "container" | "multinode";
}

/** Request body for SubmitJob. */
export interface SubmitJobInput extends JsonObject {
  jobName: string;
  jobQueue: string;
  jobDefinition: string;
}

/** Request body for TerminateJob. */
export interface TerminateJobInput extends JsonObject {
  jobId: string;
  reason: string;
}

/** Request body for UpdateComputeEnvironment. */
export interface UpdateComputeEnvironmentInput extends JsonObject {
  computeEnvironment: string;
}

/** Request body for UpdateJobQueue. */
export interface UpdateJobQueueInput extends JsonObject {
  jobQueue: string;
}

/** Request body for UpdateSchedulingPolicy. */
export interface UpdateSchedulingPolicyInput extends JsonObject {
  arn: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/canceljob", operationId: "CancelJob" },
  { method: "POST", path: "/v1/createcomputeenvironment", operationId: "CreateComputeEnvironment" },
  { method: "POST", path: "/v1/createjobqueue", operationId: "CreateJobQueue" },
  { method: "POST", path: "/v1/createschedulingpolicy", operationId: "CreateSchedulingPolicy" },
  {
    method: "POST",
    path: "/v1/deletecomputeenvironment",
    operationId: "DeleteComputeEnvironment",
  },
  { method: "POST", path: "/v1/deletejobqueue", operationId: "DeleteJobQueue" },
  { method: "POST", path: "/v1/deleteschedulingpolicy", operationId: "DeleteSchedulingPolicy" },
  { method: "POST", path: "/v1/deregisterjobdefinition", operationId: "DeregisterJobDefinition" },
  {
    method: "POST",
    path: "/v1/describecomputeenvironments",
    operationId: "DescribeComputeEnvironments",
  },
  { method: "POST", path: "/v1/describejobdefinitions", operationId: "DescribeJobDefinitions" },
  { method: "POST", path: "/v1/describejobqueues", operationId: "DescribeJobQueues" },
  { method: "POST", path: "/v1/describejobs", operationId: "DescribeJobs" },
  {
    method: "POST",
    path: "/v1/describeschedulingpolicies",
    operationId: "DescribeSchedulingPolicies",
  },
  { method: "POST", path: "/v1/listjobs", operationId: "ListJobs" },
  { method: "POST", path: "/v1/listschedulingpolicies", operationId: "ListSchedulingPolicies" },
  { method: "GET", path: "/v1/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/v1/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/v1/registerjobdefinition", operationId: "RegisterJobDefinition" },
  { method: "POST", path: "/v1/submitjob", operationId: "SubmitJob" },
  { method: "POST", path: "/v1/terminatejob", operationId: "TerminateJob" },
  { method: "DELETE", path: "/v1/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/v1/updatecomputeenvironment", operationId: "UpdateComputeEnvironment" },
  { method: "POST", path: "/v1/updatejobqueue", operationId: "UpdateJobQueue" },
  { method: "POST", path: "/v1/updateschedulingpolicy", operationId: "UpdateSchedulingPolicy" },
];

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
 * Percent-encodes one path parameter.
 *
 * Traversal sequences, backslashes and control characters are rejected so a
 * hostile value can never escape the configured endpoint path.
 */
function encodeSegment(value: string): string {
  if (/\.\.|\\|[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Client for the AWS Batch API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class BatchClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: BatchClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://batch.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves an endpoint path (with `{param}` placeholders) against the base URL. */
  buildUrl(
    pathTemplate: string,
    pathParams?: Record<string, string>,
    query?: Record<string, unknown>
  ): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value);
    });
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async call<T>(
    operationId: string,
    method: string,
    pathTemplate: string,
    body?: JsonObject,
    options?: RequestOptions & {
      pathParams?: Record<string, string>;
      query?: Record<string, unknown>;
    }
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, options?.pathParams, options?.query);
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new BatchApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof BatchApiError) {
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

  /** Cancels a job in a job queue. */
  cancelJob(body: CancelJobInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CancelJob", "POST", "/v1/canceljob", body, options);
  }

  /** Creates a Batch compute environment. */
  createComputeEnvironment(
    body: CreateComputeEnvironmentInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateComputeEnvironment", "POST", "/v1/createcomputeenvironment", body, options);
  }

  /** Creates a Batch job queue. */
  createJobQueue(body: CreateJobQueueInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateJobQueue", "POST", "/v1/createjobqueue", body, options);
  }

  /** Creates a Batch scheduling policy. */
  createSchedulingPolicy(
    body: CreateSchedulingPolicyInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateSchedulingPolicy", "POST", "/v1/createschedulingpolicy", body, options);
  }

  /** Deletes a Batch compute environment. */
  deleteComputeEnvironment(
    body: DeleteComputeEnvironmentInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DeleteComputeEnvironment", "POST", "/v1/deletecomputeenvironment", body, options);
  }

  /** Deletes the specified job queue. */
  deleteJobQueue(body: DeleteJobQueueInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteJobQueue", "POST", "/v1/deletejobqueue", body, options);
  }

  /** Deletes the specified scheduling policy. */
  deleteSchedulingPolicy(
    body: DeleteSchedulingPolicyInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DeleteSchedulingPolicy", "POST", "/v1/deleteschedulingpolicy", body, options);
  }

  /** Deregisters a Batch job definition. */
  deregisterJobDefinition(
    body: DeregisterJobDefinitionInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DeregisterJobDefinition", "POST", "/v1/deregisterjobdefinition", body, options);
  }

  /** Describes one or more compute environments. */
  describeComputeEnvironments(
    body: DescribeComputeEnvironmentsInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeComputeEnvironments", "POST", "/v1/describecomputeenvironments", body, {
      ...options,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Describes a list of job definitions. */
  describeJobDefinitions(
    body: DescribeJobDefinitionsInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeJobDefinitions", "POST", "/v1/describejobdefinitions", body, {
      ...options,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Describes one or more job queues. */
  describeJobQueues(body: DescribeJobQueuesInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeJobQueues", "POST", "/v1/describejobqueues", body, {
      ...options,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Describes a list of Batch jobs. */
  describeJobs(body: DescribeJobsInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeJobs", "POST", "/v1/describejobs", body, options);
  }

  /** Describes one or more scheduling policies. */
  describeSchedulingPolicies(
    body: DescribeSchedulingPoliciesInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeSchedulingPolicies", "POST", "/v1/describeschedulingpolicies", body, options);
  }

  /** Returns a list of Batch jobs. */
  listJobs(body: ListJobsInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListJobs", "POST", "/v1/listjobs", body, {
      ...options,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Returns a list of Batch scheduling policies. */
  listSchedulingPolicies(
    body: ListSchedulingPoliciesInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("ListSchedulingPolicies", "POST", "/v1/listschedulingpolicies", body, {
      ...options,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Lists the tags for a Batch resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTagsForResource", "GET", "/v1/tags/{resourceArn}", undefined, {
      ...options,
      pathParams: { resourceArn },
    });
  }

  /** Associates the specified tags with a Batch resource. */
  tagResource(
    resourceArn: string,
    body: TagResourceInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("TagResource", "POST", "/v1/tags/{resourceArn}", body, {
      ...options,
      pathParams: { resourceArn },
    });
  }

  /** Registers a Batch job definition. */
  registerJobDefinition(
    body: RegisterJobDefinitionInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("RegisterJobDefinition", "POST", "/v1/registerjobdefinition", body, options);
  }

  /** Submits a Batch job from a job definition. */
  submitJob(body: SubmitJobInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("SubmitJob", "POST", "/v1/submitjob", body, options);
  }

  /** Terminates a job in a job queue. */
  terminateJob(body: TerminateJobInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TerminateJob", "POST", "/v1/terminatejob", body, options);
  }

  /** Deletes the specified tags from a Batch resource. */
  untagResource(
    resourceArn: string,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UntagResource", "DELETE", "/v1/tags/{resourceArn}#tagKeys", undefined, {
      ...options,
      pathParams: { resourceArn },
      query: { tagKeys },
    });
  }

  /** Updates a Batch compute environment. */
  updateComputeEnvironment(
    body: UpdateComputeEnvironmentInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateComputeEnvironment", "POST", "/v1/updatecomputeenvironment", body, options);
  }

  /** Updates a job queue. */
  updateJobQueue(body: UpdateJobQueueInput, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateJobQueue", "POST", "/v1/updatejobqueue", body, options);
  }

  /** Updates a scheduling policy. */
  updateSchedulingPolicy(
    body: UpdateSchedulingPolicyInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateSchedulingPolicy", "POST", "/v1/updateschedulingpolicy", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: BatchClientConfig = {}): BatchClient {
  return new BatchClient(config);
}
