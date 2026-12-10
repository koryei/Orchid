/**
 * Zero-dependency TypeScript SDK for Amazon Elastic Inference (2017-07-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The AWS JSON 1.1 protocol is spoken over plain REST paths:
 * request payloads are JSON bodies and list parameters travel as query
 * strings.
 */
import { appendQuery, expandPath, type QueryValue } from "./query";
import { resolveSameOrigin } from "./url";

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

/** Configuration for {@link ElasticInferenceClient}. */
export interface ElasticInferenceClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ElasticInferenceApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ElasticInferenceApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://api.elastic-inference.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** AWS region name. */
export type Region = string;
/** Name of an Elastic Inference accelerator type. */
export type AcceleratorTypeName = string;
/** Identifier of an Elastic Inference accelerator, e.g. `eia-1234abcd`. */
export type AcceleratorId = string;
/** ARN of an Elastic Inference accelerator. */
export type ResourceArn = string;
/** Key of a tag. */
export type TagKey = string;
/** Value of a tag. */
export type TagValue = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results returned by a paginated call. */
export type MaxResults = number;
/** Health status of an accelerator. */
export type AcceleratorHealthStatus = string;

/** Location granularity of an accelerator type offering. */
export type LocationType = "region" | "availability-zone" | "availability-zone-id";

/** A region, availability zone or availability zone id. */
export type Location = string;

/** Availability zone name. */
export type AvailabilityZone = string;

/** Throughput value of an accelerator type. */
export type Integer = number;

/** Filter name accepted by DescribeAccelerators. */
export type FilterName = string;

/** One string value of a filter. */
export type String_ = string;

/** Memory information of an accelerator type. */
export interface MemoryInfo {
  sizeInMiB?: Integer;
}

/** One throughput entry of an accelerator type. */
export interface KeyValuePair {
  key?: string;
  value?: Integer;
}

/** Details of an accelerator type. */
export interface AcceleratorType {
  acceleratorTypeName?: AcceleratorTypeName;
  memoryInfo?: MemoryInfo;
  throughputInfo?: KeyValuePair[];
}

/** One offering of an accelerator type in a location. */
export interface AcceleratorTypeOffering {
  acceleratorType?: AcceleratorTypeName;
  locationType?: LocationType;
  location?: Location;
}

/** Health details of an accelerator. */
export interface ElasticInferenceAcceleratorHealth {
  status?: AcceleratorHealthStatus;
}

/** Details of an Elastic Inference accelerator. */
export interface ElasticInferenceAccelerator {
  acceleratorHealth?: ElasticInferenceAcceleratorHealth;
  acceleratorType?: AcceleratorTypeName;
  acceleratorId?: AcceleratorId;
  availabilityZone?: AvailabilityZone;
  attachedResource?: ResourceArn;
}

/** A filter expression for the accelerator list. */
export interface Filter {
  name?: FilterName;
  values?: String_[];
}

/** Map of tag keys to tag values. */
export type TagMap = Record<string, TagValue>;

export interface DescribeAcceleratorOfferingsRequest extends JsonObject {
  locationType: LocationType;
  acceleratorTypes?: AcceleratorTypeName[];
}

export interface DescribeAcceleratorOfferingsResponse extends JsonObject {
  acceleratorTypeOfferings?: AcceleratorTypeOffering[];
}

export interface DescribeAcceleratorTypesResponse extends JsonObject {
  acceleratorTypes?: AcceleratorType[];
}

export interface DescribeAcceleratorsRequest extends JsonObject {
  acceleratorIds?: AcceleratorId[];
  filters?: Filter[];
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export interface DescribeAcceleratorsResponse extends JsonObject {
  acceleratorSet?: ElasticInferenceAccelerator[];
  nextToken?: NextToken;
}

export interface ListTagsForResourceResult extends JsonObject {
  tags?: TagMap;
}

export interface TagResourceRequest extends JsonObject {
  tags: TagMap;
}

export interface TagResourceResult extends JsonObject {
  [key: string]: unknown;
}

export interface UntagResourceResult extends JsonObject {
  [key: string]: unknown;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "DescribeAcceleratorOfferings",
  "DescribeAcceleratorTypes",
  "DescribeAccelerators",
  "ListTagsForResource",
  "TagResource",
  "UntagResource",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  {
    method: "POST",
    path: "/describe-accelerator-offerings",
    operationId: "DescribeAcceleratorOfferings",
  },
  {
    method: "GET",
    path: "/describe-accelerator-types",
    operationId: "DescribeAcceleratorTypes",
  },
  {
    method: "POST",
    path: "/describe-accelerators",
    operationId: "DescribeAccelerators",
  },
  {
    method: "GET",
    path: "/tags/{resourceArn}",
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: "/tags/{resourceArn}",
    operationId: "TagResource",
  },
  {
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    operationId: "UntagResource",
  },
];

function endpointFor(operationId: OperationId): EndpointSpec {
  const found = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
  if (found === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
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
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record["__type"] ?? record["code"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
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
 * Client for Amazon Elastic Inference.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ElasticInferenceClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ElasticInferenceClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://api.elastic-inference.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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

  /** Path of one operation with its path parameters expanded. */
  operationPath(
    operationId: OperationId,
    pathParams: Record<string, string | number | undefined> = {}
  ): string {
    return expandPath(endpointFor(operationId).path, pathParams);
  }

  private async invoke<T>(
    operationId: OperationId,
    options?: RequestOptions,
    request?: {
      body?: JsonObject;
      pathParams?: Record<string, string | number | undefined>;
      query?: Record<string, QueryValue>;
    }
  ): Promise<T> {
    const spec = endpointFor(operationId);
    const path = appendQuery(
      expandPath(spec.path, request?.pathParams ?? {}),
      request?.query ?? {}
    );
    const url = this.buildUrl(path);
    const payload = request?.body === undefined ? undefined : JSON.stringify(request.body);
    const external = options?.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: spec.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (external?.aborted !== true && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ElasticInferenceApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ElasticInferenceApiError || external?.aborted === true) {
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

  /** Describes the locations where accelerator types are offered. */
  describeAcceleratorOfferings(
    body: DescribeAcceleratorOfferingsRequest,
    options?: RequestOptions
  ): Promise<DescribeAcceleratorOfferingsResponse> {
    return this.invoke<DescribeAcceleratorOfferingsResponse>(
      "DescribeAcceleratorOfferings",
      options,
      { body }
    );
  }

  /** Describes the accelerator types available in a region. */
  describeAcceleratorTypes(options?: RequestOptions): Promise<DescribeAcceleratorTypesResponse> {
    return this.invoke<DescribeAcceleratorTypesResponse>("DescribeAcceleratorTypes", options);
  }

  /** Describes a set of accelerators belonging to an account. */
  describeAccelerators(
    body: DescribeAcceleratorsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeAcceleratorsResponse> {
    return this.invoke<DescribeAcceleratorsResponse>("DescribeAccelerators", options, {
      body,
      query: { maxResults: body.maxResults, nextToken: body.nextToken },
    });
  }

  /** Returns all tags of an Elastic Inference accelerator. */
  listTagsForResource(
    resourceArn: ResourceArn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResult> {
    return this.invoke<ListTagsForResourceResult>("ListTagsForResource", options, {
      pathParams: { resourceArn },
    });
  }

  /** Adds the specified tags to an Elastic Inference accelerator. */
  tagResource(
    resourceArn: ResourceArn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResult> {
    return this.invoke<TagResourceResult>("TagResource", options, {
      pathParams: { resourceArn },
      body,
    });
  }

  /** Removes the specified tags from an Elastic Inference accelerator. */
  untagResource(
    resourceArn: ResourceArn,
    tagKeys: TagKey[],
    options?: RequestOptions
  ): Promise<UntagResourceResult> {
    return this.invoke<UntagResourceResult>("UntagResource", options, {
      pathParams: { resourceArn },
      query: { tagKeys },
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ElasticInferenceClientConfig = {}
): ElasticInferenceClient {
  return new ElasticInferenceClient(config);
}
