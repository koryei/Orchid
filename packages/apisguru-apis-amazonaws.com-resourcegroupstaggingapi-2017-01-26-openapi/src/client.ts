/**
 * Zero-dependency TypeScript SDK for the AWS Resource Groups Tagging API
 * (2017-01-26).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { appendQuery } from "./query";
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

/** Configuration for {@link ResourceGroupsTaggingClient}. */
export interface ResourceGroupsTaggingClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class TaggingApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "TaggingApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_TARGET_PREFIX = "ResourceGroupsTaggingAPI_20170126";
export const DEFAULT_BASE_URL = `https://tagging.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of an AWS resource. */
export type ResourceARN = string;
/** A tag key. */
export type TagKey = string;
/** A tag value. */
export type TagValue = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** AWS region name. */
export type Region = string;
/** Resource type string in `service[:resourceType]` form. */
export type AmazonResourceType = string;
/** Account, organizational unit or root identifier. */
export type TargetId = string;
/** ISO-8601 timestamp. */
export type LastUpdated = string;
/** Name of an Amazon S3 bucket. */
export type S3Bucket = string;
/** Path to the report stored in Amazon S3. */
export type S3Location = string;
/** Human readable error message. */
export type ErrorMessage = string;
/** HTTP status code of a per-resource failure. */
export type StatusCode = number;

/** Error codes the tagging API can return per resource. */
export type ErrorCode = "InternalServiceException" | "InvalidParameterException";

/** Attribute used to group noncompliant resource counts. */
export type GroupByAttribute = "TARGET_ID" | "REGION" | "RESOURCE_TYPE";

/** Whether the summary target is an account, an OU or the organization root. */
export type TargetIdType = "ACCOUNT" | "OU" | "ROOT";

/** Status of an asynchronous report creation. */
export type Status = string;

/** A key-value pair that makes up a tag. */
export interface Tag {
  Key: TagKey;
  Value: TagValue;
}

/** A list of tags. */
export type TagList = Tag[];

/** Map of tag key to tag value. */
export type TagMap = Record<string, TagValue>;

/** Filter used to restrict resources by tag key and optional values. */
export interface TagFilter {
  Key?: TagKey;
  Values?: TagValue[];
}

/** Information about a per-resource tagging failure. */
export interface FailureInfo {
  StatusCode?: StatusCode;
  ErrorCode?: ErrorCode;
  ErrorMessage?: ErrorMessage;
}

/** Map of resource ARN to failure details. */
export type FailedResourcesMap = Record<string, FailureInfo>;

/** Compliance information for one resource. */
export interface ComplianceDetails {
  NoncompliantKeys?: TagKey[];
  KeysWithNoncompliantValues?: TagKey[];
  ComplianceStatus?: boolean;
}

/** A resource ARN together with its tags and compliance details. */
export interface ResourceTagMapping {
  ResourceARN?: ResourceARN;
  Tags?: TagList;
  ComplianceDetails?: ComplianceDetails;
}

/** One row of the compliance summary table. */
export interface Summary {
  LastUpdated?: LastUpdated;
  TargetId?: TargetId;
  TargetIdType?: TargetIdType;
  Region?: Region;
  ResourceType?: AmazonResourceType;
  NonCompliantResources?: number;
}

export interface DescribeReportCreationOutput extends JsonObject {
  Status?: Status;
  S3Location?: S3Location;
  ErrorMessage?: ErrorMessage;
}

export interface DescribeReportCreationInput extends JsonObject {}

export interface GetComplianceSummaryInput extends JsonObject {
  TargetIdFilters?: TargetId[];
  RegionFilters?: Region[];
  ResourceTypeFilters?: AmazonResourceType[];
  TagKeyFilters?: TagKey[];
  GroupBy?: GroupByAttribute[];
  MaxResults?: number;
  PaginationToken?: PaginationToken;
}

export interface GetComplianceSummaryOutput extends JsonObject {
  SummaryList?: Summary[];
  PaginationToken?: PaginationToken;
}

export interface GetResourcesInput extends JsonObject {
  PaginationToken?: PaginationToken;
  TagFilters?: TagFilter[];
  ResourcesPerPage?: number;
  TagsPerPage?: number;
  ResourceTypeFilters?: AmazonResourceType[];
  IncludeComplianceDetails?: boolean;
  ExcludeCompliantResources?: boolean;
  ResourceARNList?: ResourceARN[];
}

export interface GetResourcesOutput extends JsonObject {
  PaginationToken?: PaginationToken;
  ResourceTagMappingList?: ResourceTagMapping[];
}

export interface GetTagKeysInput extends JsonObject {
  PaginationToken?: PaginationToken;
}

export interface GetTagKeysOutput extends JsonObject {
  PaginationToken?: PaginationToken;
  TagKeys?: TagKey[];
}

export interface GetTagValuesInput extends JsonObject {
  PaginationToken?: PaginationToken;
  Key: TagKey;
}

export interface GetTagValuesOutput extends JsonObject {
  PaginationToken?: PaginationToken;
  TagValues?: TagValue[];
}

export interface StartReportCreationInput extends JsonObject {
  S3Bucket: S3Bucket;
}

export interface StartReportCreationOutput extends JsonObject {}

export interface TagResourcesInput extends JsonObject {
  ResourceARNList: ResourceARN[];
  Tags: TagMap;
}

export interface TagResourcesOutput extends JsonObject {
  FailedResourcesMap?: FailedResourcesMap;
}

export interface UntagResourcesInput extends JsonObject {
  ResourceARNList: ResourceARN[];
  TagKeys: TagKey[];
}

export interface UntagResourcesOutput extends JsonObject {
  FailedResourcesMap?: FailedResourcesMap;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "DescribeReportCreation",
  "GetComplianceSummary",
  "GetResources",
  "GetTagKeys",
  "GetTagValues",
  "StartReportCreation",
  "TagResources",
  "UntagResources",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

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
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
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
 * Client for the AWS Resource Groups Tagging API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ResourceGroupsTaggingClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ResourceGroupsTaggingClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://tagging.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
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

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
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
        throw new TaggingApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TaggingApiError || external?.aborted === true) {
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

  /** Describes the status of the most recent StartReportCreation operation. */
  describeReportCreation(
    body: DescribeReportCreationInput = {},
    options?: RequestOptions
  ): Promise<DescribeReportCreationOutput> {
    return this.invoke<DescribeReportCreationOutput>("DescribeReportCreation", body, options);
  }

  /** Returns a table of resources that are noncompliant with their tag policies. */
  getComplianceSummary(
    body: GetComplianceSummaryInput = {},
    options?: RequestOptions
  ): Promise<GetComplianceSummaryOutput> {
    return this.invoke<GetComplianceSummaryOutput>("GetComplianceSummary", body, options, {
      MaxResults: body.MaxResults,
      PaginationToken: body.PaginationToken,
    });
  }

  /** Returns tagged or previously tagged resources in the specified region. */
  getResources(
    body: GetResourcesInput = {},
    options?: RequestOptions
  ): Promise<GetResourcesOutput> {
    return this.invoke<GetResourcesOutput>("GetResources", body, options, {
      ResourcesPerPage: body.ResourcesPerPage,
      PaginationToken: body.PaginationToken,
    });
  }

  /** Returns all tag keys currently in use in the specified region. */
  getTagKeys(body: GetTagKeysInput = {}, options?: RequestOptions): Promise<GetTagKeysOutput> {
    return this.invoke<GetTagKeysOutput>("GetTagKeys", body, options, {
      PaginationToken: body.PaginationToken,
    });
  }

  /** Returns all tag values for the specified key currently in use. */
  getTagValues(body: GetTagValuesInput, options?: RequestOptions): Promise<GetTagValuesOutput> {
    return this.invoke<GetTagValuesOutput>("GetTagValues", body, options, {
      PaginationToken: body.PaginationToken,
    });
  }

  /** Generates a report of all tagged resources in the organization. */
  startReportCreation(
    body: StartReportCreationInput,
    options?: RequestOptions
  ): Promise<StartReportCreationOutput> {
    return this.invoke<StartReportCreationOutput>("StartReportCreation", body, options);
  }

  /** Applies one or more tags to the specified resources. */
  tagResources(body: TagResourcesInput, options?: RequestOptions): Promise<TagResourcesOutput> {
    return this.invoke<TagResourcesOutput>("TagResources", body, options);
  }

  /** Removes the specified tags from the specified resources. */
  untagResources(body: UntagResourcesInput, options?: RequestOptions): Promise<UntagResourcesOutput> {
    return this.invoke<UntagResourcesOutput>("UntagResources", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ResourceGroupsTaggingClientConfig = {}
): ResourceGroupsTaggingClient {
  return new ResourceGroupsTaggingClient(config);
}
