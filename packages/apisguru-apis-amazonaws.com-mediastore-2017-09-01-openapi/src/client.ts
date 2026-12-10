/**
 * Zero-dependency TypeScript SDK for the AWS Elemental MediaStore API
 * (2017-09-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-mediastore-2017-09-01-openapi.json`,
 * which is an AWS JSON 1.1 protocol service: all operations are `POST` on
 * `/#X-Amz-Target=MediaStore_20170901.<Operation>`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Configuration for {@link MediaStoreClient}. */
export interface MediaStoreClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MediaStoreApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MediaStoreApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mediastore.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "MediaStore_20170901";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Container name: 1-255 characters of letters, digits, hyphens, underscores and periods. */
export type ContainerName = string;
/** Amazon Resource Name of a container. */
export type ContainerArn = string;
/** Access policy document stored on a container. */
export type ContainerPolicy = string;
/** Object lifecycle policy document stored on a container. */
export type LifecyclePolicy = string;
/** CORS policy: a list of CORS rules. */
export type CorsPolicy = CorsRule[];
/** Metric policy stored on a container. */
export type MetricPolicy = {
  ContainerLevelMetrics: ContainerLevelMetrics;
  MetricPolicyRules?: MetricPolicyRule[];
};
/** Enable/disable switch for container-level CloudWatch metrics. */
export type ContainerLevelMetrics = "ENABLED" | "DISABLED";
/** HTTP method allowed by a CORS rule. */
export type MethodName = "PUT" | "GET" | "DELETE" | "HEAD";
/** Lifecycle status of a container. */
export type ContainerStatus = "ACTIVE" | "CREATING" | "DELETING";

/** Metadata describing a container. */
export interface Container {
  Endpoint?: string;
  CreationTime?: string;
  ARN?: ContainerArn;
  Name?: ContainerName;
  Status?: ContainerStatus;
  AccessLoggingEnabled?: boolean;
}

/** One CORS rule inside a CORS policy. */
export interface CorsRule {
  AllowedOrigins: string[];
  AllowedHeaders: string[];
  AllowedMethods?: MethodName[];
  MaxAgeSeconds?: number;
  ExposeHeaders?: string[];
}

/** One object-group rule inside a metric policy. */
export interface MetricPolicyRule {
  ObjectGroup: string;
  ObjectGroupName: string;
}

/** A key/value tag attached to a container. */
export interface Tag {
  Key: string;
  Value?: string;
}

/** Input for CreateContainer. */
export interface CreateContainerInput {
  ContainerName: ContainerName;
  Tags?: Tag[];
}

/** Output of CreateContainer. */
export interface CreateContainerOutput extends JsonObject {
  Container?: Container;
}

/** Input naming a single container. */
export interface ContainerInput {
  ContainerName: ContainerName;
}

/** Input of DescribeContainer (ContainerName is optional per the spec). */
export interface DescribeContainerInput {
  ContainerName?: ContainerName;
}

/** Output of DescribeContainer. */
export interface DescribeContainerOutput extends JsonObject {
  Container?: Container;
}

/** Output of ListContainers. */
export interface ListContainersOutput extends JsonObject {
  Containers?: Container[];
  NextToken?: string;
}

/** Input of ListContainers, including pagination. */
export interface ListContainersInput {
  NextToken?: string;
  MaxResults?: number;
}

/** Output of GetContainerPolicy. */
export interface GetContainerPolicyOutput extends JsonObject {
  Policy?: ContainerPolicy;
}

/** Input of PutContainerPolicy. */
export interface PutContainerPolicyInput extends ContainerInput {
  Policy: ContainerPolicy;
}

/** Output of GetCorsPolicy. */
export interface GetCorsPolicyOutput extends JsonObject {
  CorsPolicy?: CorsPolicy;
}

/** Input of PutCorsPolicy. */
export interface PutCorsPolicyInput extends ContainerInput {
  CorsPolicy: CorsPolicy;
}

/** Output of GetLifecyclePolicy. */
export interface GetLifecyclePolicyOutput extends JsonObject {
  LifecyclePolicy?: LifecyclePolicy;
}

/** Input of PutLifecyclePolicy. */
export interface PutLifecyclePolicyInput extends ContainerInput {
  LifecyclePolicy: LifecyclePolicy;
}

/** Output of GetMetricPolicy. */
export interface GetMetricPolicyOutput extends JsonObject {
  MetricPolicy?: MetricPolicy;
}

/** Input of PutMetricPolicy. */
export interface PutMetricPolicyInput extends ContainerInput {
  MetricPolicy: MetricPolicy;
}

/** Input of ListTagsForResource. */
export interface ListTagsForResourceInput {
  Resource: ContainerArn;
}

/** Output of ListTagsForResource. */
export interface ListTagsForResourceOutput extends JsonObject {
  Tags?: Tag[];
}

/** Input of TagResource. */
export interface TagResourceInput {
  Resource: ContainerArn;
  Tags: Tag[];
}

/** Input of UntagResource. */
export interface UntagResourceInput {
  Resource: ContainerArn;
  TagKeys: string[];
}

/** Output of every operation whose response body is empty. */
export interface EmptyResponse extends JsonObject {}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.CreateContainer",
    operationId: "CreateContainer",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DeleteContainer",
    operationId: "DeleteContainer",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DeleteContainerPolicy",
    operationId: "DeleteContainerPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DeleteCorsPolicy",
    operationId: "DeleteCorsPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DeleteLifecyclePolicy",
    operationId: "DeleteLifecyclePolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DeleteMetricPolicy",
    operationId: "DeleteMetricPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DescribeContainer",
    operationId: "DescribeContainer",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.GetContainerPolicy",
    operationId: "GetContainerPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.GetCorsPolicy",
    operationId: "GetCorsPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.GetLifecyclePolicy",
    operationId: "GetLifecyclePolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.GetMetricPolicy",
    operationId: "GetMetricPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.ListContainers",
    operationId: "ListContainers",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.ListTagsForResource",
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.PutContainerPolicy",
    operationId: "PutContainerPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.PutCorsPolicy",
    operationId: "PutCorsPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.PutLifecyclePolicy",
    operationId: "PutLifecyclePolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.PutMetricPolicy",
    operationId: "PutMetricPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.StartAccessLogging",
    operationId: "StartAccessLogging",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.StopAccessLogging",
    operationId: "StopAccessLogging",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.TagResource",
    operationId: "TagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.UntagResource",
    operationId: "UntagResource",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** The operation path for an AWS JSON protocol operation. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Copies the defined keys of `source` into a fresh JSON request body. */
function pick<T extends object>(source: T, keys: readonly (keyof T & string)[]): JsonObject {
  const out: JsonObject = {};
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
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
 * Client for the AWS Elemental MediaStore API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class MediaStoreClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MediaStoreClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://mediastore.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | boolean | undefined>
  ): Promise<T> {
    const basePath = operationPath(operationId);
    const path = query === undefined ? basePath : appendQuery(basePath, query);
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
        headers.set("Content-Type", "application/x-amz-json-1.1");
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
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
        throw new MediaStoreApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MediaStoreApiError) {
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

  /** Creates a storage container to hold objects. */
  createContainer(
    input: CreateContainerInput,
    options?: RequestOptions
  ): Promise<CreateContainerOutput> {
    return this.request<CreateContainerOutput>(
      "CreateContainer",
      pick(input, ["ContainerName", "Tags"]),
      options
    );
  }

  /** Deletes the specified (empty) container. */
  deleteContainer(input: ContainerInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "DeleteContainer",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Deletes the access policy associated with the specified container. */
  deleteContainerPolicy(input: ContainerInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "DeleteContainerPolicy",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Deletes the CORS configuration of the container. */
  deleteCorsPolicy(input: ContainerInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "DeleteCorsPolicy",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Removes the object lifecycle policy from a container. */
  deleteLifecyclePolicy(input: ContainerInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "DeleteLifecyclePolicy",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Deletes the metric policy associated with the specified container. */
  deleteMetricPolicy(input: ContainerInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "DeleteMetricPolicy",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Retrieves the properties of the requested container. */
  describeContainer(
    input: DescribeContainerInput = {},
    options?: RequestOptions
  ): Promise<DescribeContainerOutput> {
    return this.request<DescribeContainerOutput>(
      "DescribeContainer",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Retrieves the access policy for the specified container. */
  getContainerPolicy(
    input: ContainerInput,
    options?: RequestOptions
  ): Promise<GetContainerPolicyOutput> {
    return this.request<GetContainerPolicyOutput>(
      "GetContainerPolicy",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Returns the CORS configuration set for the container. */
  getCorsPolicy(input: ContainerInput, options?: RequestOptions): Promise<GetCorsPolicyOutput> {
    return this.request<GetCorsPolicyOutput>(
      "GetCorsPolicy",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Retrieves the object lifecycle policy assigned to a container. */
  getLifecyclePolicy(
    input: ContainerInput,
    options?: RequestOptions
  ): Promise<GetLifecyclePolicyOutput> {
    return this.request<GetLifecyclePolicyOutput>(
      "GetLifecyclePolicy",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Returns the metric policy for the specified container. */
  getMetricPolicy(
    input: ContainerInput,
    options?: RequestOptions
  ): Promise<GetMetricPolicyOutput> {
    return this.request<GetMetricPolicyOutput>(
      "GetMetricPolicy",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Lists the properties of all containers in MediaStore. */
  listContainers(
    input: ListContainersInput = {},
    options?: RequestOptions
  ): Promise<ListContainersOutput> {
    return this.request<ListContainersOutput>(
      "ListContainers",
      pick(input, ["NextToken", "MaxResults"]),
      options,
      { MaxResults: input.MaxResults, NextToken: input.NextToken }
    );
  }

  /** Returns the tags assigned to the specified container. */
  listTagsForResource(
    input: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.request<ListTagsForResourceOutput>(
      "ListTagsForResource",
      pick(input, ["Resource"]),
      options
    );
  }

  /** Creates (or replaces) the access policy for a container. */
  putContainerPolicy(
    input: PutContainerPolicyInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "PutContainerPolicy",
      pick(input, ["ContainerName", "Policy"]),
      options
    );
  }

  /** Sets the CORS configuration on a container. */
  putCorsPolicy(input: PutCorsPolicyInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "PutCorsPolicy",
      pick(input, ["ContainerName", "CorsPolicy"]),
      options
    );
  }

  /** Writes an object lifecycle policy to a container. */
  putLifecyclePolicy(
    input: PutLifecyclePolicyInput,
    options?: RequestOptions
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "PutLifecyclePolicy",
      pick(input, ["ContainerName", "LifecyclePolicy"]),
      options
    );
  }

  /** Adds a metric policy to a container. */
  putMetricPolicy(input: PutMetricPolicyInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "PutMetricPolicy",
      pick(input, ["ContainerName", "MetricPolicy"]),
      options
    );
  }

  /** Starts access logging on the specified container. */
  startAccessLogging(input: ContainerInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "StartAccessLogging",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Stops access logging on the specified container. */
  stopAccessLogging(input: ContainerInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "StopAccessLogging",
      pick(input, ["ContainerName"]),
      options
    );
  }

  /** Adds tags to the specified container. */
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "TagResource",
      pick(input, ["Resource", "Tags"]),
      options
    );
  }

  /** Removes tags from the specified container. */
  untagResource(input: UntagResourceInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.request<EmptyResponse>(
      "UntagResource",
      pick(input, ["Resource", "TagKeys"]),
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MediaStoreClientConfig = {}): MediaStoreClient {
  return new MediaStoreClient(config);
}

export { appendQuery, resolveSameOrigin };
