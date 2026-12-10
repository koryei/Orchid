/**
 * Zero-dependency TypeScript SDK for the Amazon EventBridge Scheduler API
 * (2021-06-30).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps to one entry of {@link SDK_ENDPOINTS},
 * mirroring the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-scheduler-2021-06-30-openapi.json`.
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

/** Configuration for {@link SchedulerClient}. */
export interface SchedulerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SchedulerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SchedulerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://scheduler.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of a schedule or schedule group. */
export type Name = string;
/** Amazon Resource Name of a schedule, schedule group or any tagged resource. */
export type ResourceArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** ISO-8601 timestamp. */
export type TimeStamp = string;
/** Whether a schedule is enabled or disabled. */
export type ScheduleState = "ENABLED" | "DISABLED";
/** Lifecycle state of a schedule group. */
export type ScheduleGroupState = "ACTIVE" | "DELETING";
/** Action applied to a schedule once its target has been invoked. */
export type ActionAfterCompletion = "NONE" | "DELETE";
/** Flexible time window mode. */
export type FlexibleTimeWindowMode = "OFF" | "FLEXIBLE";

/** A tag key/value pair. */
export interface Tag {
  Key: string;
  Value: string;
}

/** Time window during which EventBridge Scheduler may invoke the schedule. */
export interface FlexibleTimeWindow {
  MaximumWindowInMinutes?: number;
  Mode?: FlexibleTimeWindowMode;
}

/** Retry policy applied when delivering an event to a target. */
export interface RetryPolicy {
  MaximumEventAgeInSeconds?: number;
  MaximumRetryAttempts?: number;
}

/** Dead-letter queue configuration for a target. */
export interface DeadLetterConfig {
  Arn?: string;
}

/** Amazon ECS RunTask templated target parameters. */
export interface EcsParameters extends JsonObject {
  TaskDefinitionArn: string;
}

/** EventBridge PutEvents templated target parameters. */
export interface EventBridgeParameters extends JsonObject {
  DetailType: string;
  Source: string;
}

/** Kinesis PutRecord templated target parameters. */
export interface KinesisParameters extends JsonObject {
  PartitionKey: string;
}

/** SageMaker StartPipelineExecution templated target parameters. */
export interface SageMakerPipelineParameters extends JsonObject {
  PipelineParameterList?: Array<{ Name: string; Value: string }>;
}

/** SQS SendMessage templated target parameters. */
export interface SqsParameters extends JsonObject {
  MessageGroupId?: string;
}

/** The schedule's target. */
export interface Target extends JsonObject {
  Arn: ResourceArn;
  RoleArn: string;
  DeadLetterConfig?: DeadLetterConfig;
  EcsParameters?: EcsParameters;
  EventBridgeParameters?: EventBridgeParameters;
  Input?: string;
  KinesisParameters?: KinesisParameters;
  RetryPolicy?: RetryPolicy;
  SageMakerPipelineParameters?: SageMakerPipelineParameters;
  SqsParameters?: SqsParameters;
}

/** Summary of a schedule target. */
export interface TargetSummary extends JsonObject {
  Arn: ResourceArn;
}

/** Body shared by CreateSchedule and UpdateSchedule. */
export interface ScheduleInput extends JsonObject {
  FlexibleTimeWindow: FlexibleTimeWindow;
  ScheduleExpression: string;
  Target: Target;
  ActionAfterCompletion?: ActionAfterCompletion;
  ClientToken?: string;
  Description?: string;
  EndDate?: TimeStamp;
  GroupName?: string;
  KmsKeyArn?: string;
  ScheduleExpressionTimezone?: string;
  StartDate?: TimeStamp;
  State?: ScheduleState;
}

export type CreateScheduleRequest = ScheduleInput;
export type UpdateScheduleRequest = ScheduleInput;

export interface CreateScheduleResponse extends JsonObject {
  ScheduleArn: ResourceArn;
}

export interface UpdateScheduleResponse extends JsonObject {
  ScheduleArn: ResourceArn;
}

export type DeleteScheduleResponse = JsonObject;

export interface GetScheduleResponse extends JsonObject {
  ActionAfterCompletion?: ActionAfterCompletion;
  Arn?: ResourceArn;
  CreationDate?: TimeStamp;
  Description?: string;
  EndDate?: TimeStamp;
  FlexibleTimeWindow?: FlexibleTimeWindow;
  GroupName?: string;
  KmsKeyArn?: string;
  LastModificationDate?: TimeStamp;
  Name?: Name;
  ScheduleExpression?: string;
  ScheduleExpressionTimezone?: string;
  StartDate?: TimeStamp;
  State?: ScheduleState;
  Target?: Target;
}

export interface CreateScheduleGroupRequest extends JsonObject {
  ClientToken?: string;
  Tags?: Tag[];
}

export interface CreateScheduleGroupResponse extends JsonObject {
  ScheduleGroupArn: ResourceArn;
}

export type DeleteScheduleGroupResponse = JsonObject;

export interface GetScheduleGroupResponse extends JsonObject {
  Arn?: ResourceArn;
  CreationDate?: TimeStamp;
  LastModificationDate?: TimeStamp;
  Name?: Name;
  State?: ScheduleGroupState;
}

/** Summary of a schedule group. */
export interface ScheduleGroupSummary extends JsonObject {
  Arn?: ResourceArn;
  CreationDate?: TimeStamp;
  LastModificationDate?: TimeStamp;
  Name?: Name;
  State?: ScheduleGroupState;
}

/** Summary of a schedule. */
export interface ScheduleSummary extends JsonObject {
  Arn?: ResourceArn;
  CreationDate?: TimeStamp;
  GroupName?: string;
  LastModificationDate?: TimeStamp;
  Name?: Name;
  State?: ScheduleState;
  Target?: TargetSummary;
}

export interface ListScheduleGroupsRequest extends JsonObject {
  MaxResults?: number;
  NamePrefix?: string;
  NextToken?: NextToken;
}

export interface ListScheduleGroupsResponse extends JsonObject {
  ScheduleGroups: ScheduleGroupSummary[];
  NextToken?: NextToken;
}

export interface ListSchedulesRequest extends JsonObject {
  ScheduleGroup?: string;
  MaxResults?: number;
  NamePrefix?: string;
  NextToken?: NextToken;
  State?: ScheduleState;
}

export interface ListSchedulesResponse extends JsonObject {
  Schedules: ScheduleSummary[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
}

export interface TagResourceRequest extends JsonObject {
  Tags: Tag[];
}

export type TagResourceResponse = JsonObject;
export type UntagResourceResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK, exactly as the OpenAPI spec declares them. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/schedules/{Name}", operationId: "CreateSchedule" },
  { method: "DELETE", path: "/schedules/{Name}", operationId: "DeleteSchedule" },
  { method: "GET", path: "/schedules/{Name}", operationId: "GetSchedule" },
  { method: "PUT", path: "/schedules/{Name}", operationId: "UpdateSchedule" },
  { method: "POST", path: "/schedule-groups/{Name}", operationId: "CreateScheduleGroup" },
  { method: "DELETE", path: "/schedule-groups/{Name}", operationId: "DeleteScheduleGroup" },
  { method: "GET", path: "/schedule-groups/{Name}", operationId: "GetScheduleGroup" },
  { method: "GET", path: "/schedule-groups", operationId: "ListScheduleGroups" },
  { method: "GET", path: "/schedules", operationId: "ListSchedules" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{ResourceArn}#TagKeys", operationId: "UntagResource" },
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

interface RequestInit_ {
  method: string;
  path: string;
  body?: JsonObject;
}

/**
 * Client for the Amazon EventBridge Scheduler API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SchedulerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Headers;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SchedulerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://scheduler.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    const headers = new Headers({
      "Content-Type": "application/json",
      Accept: "application/json",
    });
    if (config.headers !== undefined) {
      for (const [key, value] of Object.entries(config.headers)) {
        headers.set(key, value);
      }
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const hashAt = path.indexOf("#");
    const requestPath = hashAt < 0 ? path : path.slice(0, hashAt);
    return resolveSameOrigin(this.baseUrl, requestPath);
  }

  private async request<T>(init: RequestInit_, options?: RequestOptions): Promise<T> {
    const url = this.buildUrl(init.path);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = options?.signal ?? this.signal;
    const extraHeaders = options?.headers;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers =
          extraHeaders === undefined ? this.defaultHeaders : new Headers(this.defaultHeaders);
        if (extraHeaders !== undefined) {
          for (const [key, value] of Object.entries(extraHeaders)) {
            headers.set(key, value);
          }
        }
        const fetchInit: RequestInit = {
          method: init.method,
          headers,
          signal: controller.signal,
        };
        if (payload !== undefined) {
          fetchInit.body = payload;
        }
        const response = await this.fetchImpl(url, fetchInit);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SchedulerApiError(
          `HTTP ${response.status} for ${init.method} ${init.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SchedulerApiError) {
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

  /** Creates the specified schedule. */
  createSchedule(
    name: Name,
    body: CreateScheduleRequest,
    options?: RequestOptions
  ): Promise<CreateScheduleResponse> {
    return this.request<CreateScheduleResponse>(
      { method: "POST", path: fillPath("/schedules/{Name}", { Name: name }), body },
      options
    );
  }

  /** Deletes the specified schedule. */
  deleteSchedule(
    name: Name,
    params: { clientToken?: string; groupName?: string } = {},
    options?: RequestOptions
  ): Promise<DeleteScheduleResponse> {
    const path = appendQuery(fillPath("/schedules/{Name}", { Name: name }), {
      clientToken: params.clientToken,
      groupName: params.groupName,
    });
    return this.request<DeleteScheduleResponse>({ method: "DELETE", path }, options);
  }

  /** Retrieves the specified schedule. */
  getSchedule(
    name: Name,
    params: { groupName?: string } = {},
    options?: RequestOptions
  ): Promise<GetScheduleResponse> {
    const path = appendQuery(fillPath("/schedules/{Name}", { Name: name }), {
      groupName: params.groupName,
    });
    return this.request<GetScheduleResponse>({ method: "GET", path }, options);
  }

  /** Updates the specified schedule. */
  updateSchedule(
    name: Name,
    body: UpdateScheduleRequest,
    options?: RequestOptions
  ): Promise<UpdateScheduleResponse> {
    return this.request<UpdateScheduleResponse>(
      { method: "PUT", path: fillPath("/schedules/{Name}", { Name: name }), body },
      options
    );
  }

  /** Creates the specified schedule group. */
  createScheduleGroup(
    name: Name,
    body: CreateScheduleGroupRequest = {},
    options?: RequestOptions
  ): Promise<CreateScheduleGroupResponse> {
    return this.request<CreateScheduleGroupResponse>(
      { method: "POST", path: fillPath("/schedule-groups/{Name}", { Name: name }), body },
      options
    );
  }

  /** Deletes the specified schedule group. */
  deleteScheduleGroup(
    name: Name,
    params: { clientToken?: string } = {},
    options?: RequestOptions
  ): Promise<DeleteScheduleGroupResponse> {
    const path = appendQuery(fillPath("/schedule-groups/{Name}", { Name: name }), {
      clientToken: params.clientToken,
    });
    return this.request<DeleteScheduleGroupResponse>({ method: "DELETE", path }, options);
  }

  /** Retrieves the specified schedule group. */
  getScheduleGroup(name: Name, options?: RequestOptions): Promise<GetScheduleGroupResponse> {
    return this.request<GetScheduleGroupResponse>(
      { method: "GET", path: fillPath("/schedule-groups/{Name}", { Name: name }) },
      options
    );
  }

  /** Returns a paginated list of your schedule groups. */
  listScheduleGroups(
    params: ListScheduleGroupsRequest = {},
    options?: RequestOptions
  ): Promise<ListScheduleGroupsResponse> {
    const path = appendQuery("/schedule-groups", {
      MaxResults: params.MaxResults,
      NamePrefix: params.NamePrefix,
      NextToken: params.NextToken,
    });
    return this.request<ListScheduleGroupsResponse>({ method: "GET", path }, options);
  }

  /** Returns a paginated list of your EventBridge Scheduler schedules. */
  listSchedules(
    params: ListSchedulesRequest = {},
    options?: RequestOptions
  ): Promise<ListSchedulesResponse> {
    const path = appendQuery("/schedules", {
      ScheduleGroup: params.ScheduleGroup,
      MaxResults: params.MaxResults,
      NamePrefix: params.NamePrefix,
      NextToken: params.NextToken,
      State: params.State,
    });
    return this.request<ListSchedulesResponse>({ method: "GET", path }, options);
  }

  /** Lists the tags associated with the Scheduler resource. */
  listTagsForResource(
    resourceArn: ResourceArn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      { method: "GET", path: fillPath("/tags/{ResourceArn}", { ResourceArn: resourceArn }) },
      options
    );
  }

  /** Assigns one or more tags (key-value pairs) to the specified resource. */
  tagResource(
    resourceArn: ResourceArn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      { method: "POST", path: fillPath("/tags/{ResourceArn}", { ResourceArn: resourceArn }), body },
      options
    );
  }

  /** Removes one or more tags from the specified schedule group. */
  untagResource(
    resourceArn: ResourceArn,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    const base = fillPath("/tags/{ResourceArn}", { ResourceArn: resourceArn });
    const path = appendQuery(`${base}#TagKeys`, { TagKeys: tagKeys });
    return this.request<UntagResourceResponse>({ method: "DELETE", path }, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SchedulerClientConfig = {}): SchedulerClient {
  return new SchedulerClient(config);
}
