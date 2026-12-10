/**
 * Zero-dependency TypeScript SDK for the AWS CodeStar Notifications API
 * (2019-10-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST, matching the OpenAPI
 * document at
 * `specs/valid/apisguru-apis-amazonaws.com-codestar-notifications-2019-10-15-openapi.json`.
 */
import { appendEntries, fillPath, resolveSameOrigin, type QueryValue } from "./url";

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

/** Per-call overrides. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CodeStarNotificationsClient}. */
export interface CodeStarNotificationsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CodeStarNotificationsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CodeStarNotificationsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://codestar-notifications.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** ARN of a notification rule. */
export type NotificationRuleArn = string;
/** Name of a notification rule, unique per account. */
export type NotificationRuleName = string;
/** Identifier of an event type, e.g. `codepipeline-pipeline-pipeline-execution-failed`. */
export type EventTypeId = string;
/** ARN of a Chatbot topic or Chatbot client. */
export type TargetAddress = string;
/** Kind of notification target. */
export type TargetType = string;
/** Level of detail carried by a notification. */
export type DetailType = "BASIC" | "FULL";
/** Whether a notification rule sends notifications. */
export type NotificationRuleStatus = "ENABLED" | "DISABLED";
/** Status of a notification target. */
export type TargetStatus = "PENDING" | "ACTIVE" | "UNREACHABLE" | "INACTIVE" | "DEACTIVATED";
/** Key/value tags attached to a notification rule. */
export type Tags = Record<string, string>;

/** Chatbot topic or client that receives notifications. */
export interface Target {
  TargetType?: TargetType;
  TargetAddress?: TargetAddress;
}

/** Summary of a notification rule target. */
export interface TargetSummary extends Target {
  TargetStatus?: TargetStatus;
}

/** Event type metadata. */
export interface EventTypeSummary {
  EventTypeId?: EventTypeId;
  ServiceName?: string;
  EventTypeName?: string;
  ResourceType?: string;
}

/** Summary of a notification rule. */
export interface NotificationRuleSummary {
  Id?: string;
  Arn?: NotificationRuleArn;
}

/** Filter used by ListEventTypes. */
export interface ListEventTypesFilter {
  Name: "RESOURCE_TYPE" | "SERVICE_NAME";
  Value: string;
}

/** Filter used by ListNotificationRules. */
export interface ListNotificationRulesFilter {
  Name: "EVENT_TYPE_ID" | "CREATED_BY" | "RESOURCE" | "TARGET_ADDRESS";
  Value: string;
}

/** Filter used by ListTargets. */
export interface ListTargetsFilter {
  Name: "TARGET_TYPE" | "TARGET_ADDRESS" | "TARGET_STATUS";
  Value: string;
}

export interface CreateNotificationRuleRequest extends JsonObject {
  Name: NotificationRuleName;
  EventTypeIds: EventTypeId[];
  Resource: string;
  Targets: Target[];
  DetailType: DetailType;
  ClientRequestToken?: string;
  Tags?: Tags;
  Status?: NotificationRuleStatus;
}

export interface CreateNotificationRuleResponse extends JsonObject {
  Arn?: NotificationRuleArn;
}

export interface DeleteNotificationRuleRequest extends JsonObject {
  Arn: NotificationRuleArn;
}

export interface DeleteNotificationRuleResponse extends JsonObject {
  Arn?: NotificationRuleArn;
}

export interface DeleteTargetRequest extends JsonObject {
  TargetAddress: TargetAddress;
  ForceUnsubscribeAll?: boolean;
}

export type DeleteTargetResponse = JsonObject;

export interface DescribeNotificationRuleRequest extends JsonObject {
  Arn: NotificationRuleArn;
}

export interface DescribeNotificationRuleResponse extends JsonObject {
  Arn: NotificationRuleArn;
  Name?: NotificationRuleName;
  EventTypes?: EventTypeSummary[];
  Resource?: string;
  Targets?: TargetSummary[];
  DetailType?: DetailType;
  CreatedBy?: string;
  Status?: NotificationRuleStatus;
  CreatedTimestamp?: string;
  LastModifiedTimestamp?: string;
  Tags?: Tags;
}

export interface ListEventTypesRequest extends JsonObject {
  Filters?: ListEventTypesFilter[];
  NextToken?: string;
  MaxResults?: number;
}

export interface ListEventTypesResponse extends JsonObject {
  EventTypes?: EventTypeSummary[];
  NextToken?: string;
}

export interface ListNotificationRulesRequest extends JsonObject {
  Filters?: ListNotificationRulesFilter[];
  NextToken?: string;
  MaxResults?: number;
}

export interface ListNotificationRulesResponse extends JsonObject {
  NextToken?: string;
  NotificationRules?: NotificationRuleSummary[];
}

export interface ListTagsForResourceRequest extends JsonObject {
  Arn: NotificationRuleArn;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tags;
}

export interface ListTargetsRequest extends JsonObject {
  Filters?: ListTargetsFilter[];
  NextToken?: string;
  MaxResults?: number;
}

export interface ListTargetsResponse extends JsonObject {
  Targets?: TargetSummary[];
  NextToken?: string;
}

export interface SubscribeRequest extends JsonObject {
  Arn: NotificationRuleArn;
  Target: Target;
  ClientRequestToken?: string;
}

export interface SubscribeResponse extends JsonObject {
  Arn?: NotificationRuleArn;
}

export interface TagResourceRequest extends JsonObject {
  Arn: NotificationRuleArn;
  Tags: Tags;
}

export interface TagResourceResponse extends JsonObject {
  Tags?: Tags;
}

export interface UnsubscribeRequest extends JsonObject {
  Arn: NotificationRuleArn;
  TargetAddress: TargetAddress;
}

export interface UnsubscribeResponse extends JsonObject {
  Arn: NotificationRuleArn;
}

export interface UntagResourceRequest extends JsonObject {
  resourceArn: string;
  tagKeys: string[];
}

export type UntagResourceResponse = JsonObject;

export interface UpdateNotificationRuleRequest extends JsonObject {
  Arn: NotificationRuleArn;
  Name?: NotificationRuleName;
  Status?: NotificationRuleStatus;
  EventTypeIds?: EventTypeId[];
  Targets?: Target[];
  DetailType?: DetailType;
}

export type UpdateNotificationRuleResponse = JsonObject;

/**
 * Path template of the UntagResource operation, exactly as written in the
 * OpenAPI document: the `#tagKeys` fragment marks the query parameters that
 * accompany the `{resourceArn}` path segment.
 */
export const UNTAG_RESOURCE_PATH = "/untagResource/{resourceArn}#tagKeys";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/createNotificationRule", operationId: "CreateNotificationRule" },
  { method: "POST", path: "/deleteNotificationRule", operationId: "DeleteNotificationRule" },
  { method: "POST", path: "/deleteTarget", operationId: "DeleteTarget" },
  {
    method: "POST",
    path: "/describeNotificationRule",
    operationId: "DescribeNotificationRule",
  },
  { method: "POST", path: "/listEventTypes", operationId: "ListEventTypes" },
  { method: "POST", path: "/listNotificationRules", operationId: "ListNotificationRules" },
  { method: "POST", path: "/listTagsForResource", operationId: "ListTagsForResource" },
  { method: "POST", path: "/listTargets", operationId: "ListTargets" },
  { method: "POST", path: "/subscribe", operationId: "Subscribe" },
  { method: "POST", path: "/tagResource", operationId: "TagResource" },
  { method: "POST", path: "/unsubscribe", operationId: "Unsubscribe" },
  { method: "POST", path: UNTAG_RESOURCE_PATH, operationId: "UntagResource" },
  { method: "POST", path: "/updateNotificationRule", operationId: "UpdateNotificationRule" },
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
 * Client for the AWS CodeStar Notifications API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin typed wrapper.
 */
export class CodeStarNotificationsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CodeStarNotificationsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://codestar-notifications.${region}.amazonaws.com`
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

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", operationId);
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeStarNotificationsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CodeStarNotificationsApiError) {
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

  /** Creates a notification rule for a resource. */
  createNotificationRule(
    body: CreateNotificationRuleRequest,
    options?: RequestOptions
  ): Promise<CreateNotificationRuleResponse> {
    return this.request("CreateNotificationRule", "/createNotificationRule", body, options);
  }

  /** Deletes a notification rule. */
  deleteNotificationRule(
    body: DeleteNotificationRuleRequest,
    options?: RequestOptions
  ): Promise<DeleteNotificationRuleResponse> {
    return this.request("DeleteNotificationRule", "/deleteNotificationRule", body, options);
  }

  /** Deletes a specified target for notifications. */
  deleteTarget(
    body: DeleteTargetRequest,
    options?: RequestOptions
  ): Promise<DeleteTargetResponse> {
    return this.request("DeleteTarget", "/deleteTarget", body, options);
  }

  /** Returns information about a specified notification rule. */
  describeNotificationRule(
    body: DescribeNotificationRuleRequest,
    options?: RequestOptions
  ): Promise<DescribeNotificationRuleResponse> {
    return this.request(
      "DescribeNotificationRule",
      "/describeNotificationRule",
      body,
      options
    );
  }

  /** Returns the event types available for configuring notifications. */
  listEventTypes(
    body: ListEventTypesRequest = {},
    options?: RequestOptions
  ): Promise<ListEventTypesResponse> {
    return this.request("ListEventTypes", paged("/listEventTypes", body), body, options);
  }

  /** Returns the notification rules for the account. */
  listNotificationRules(
    body: ListNotificationRulesRequest = {},
    options?: RequestOptions
  ): Promise<ListNotificationRulesResponse> {
    return this.request(
      "ListNotificationRules",
      paged("/listNotificationRules", body),
      body,
      options
    );
  }

  /** Returns the tags associated with a notification rule. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request("ListTagsForResource", "/listTagsForResource", body, options);
  }

  /** Returns the notification rule targets for the account. */
  listTargets(
    body: ListTargetsRequest = {},
    options?: RequestOptions
  ): Promise<ListTargetsResponse> {
    return this.request("ListTargets", paged("/listTargets", body), body, options);
  }

  /** Associates a target with a notification rule. */
  subscribe(body: SubscribeRequest, options?: RequestOptions): Promise<SubscribeResponse> {
    return this.request("Subscribe", "/subscribe", body, options);
  }

  /** Associates tags with a notification rule. */
  tagResource(
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request("TagResource", "/tagResource", body, options);
  }

  /** Removes a target from a notification rule. */
  unsubscribe(
    body: UnsubscribeRequest,
    options?: RequestOptions
  ): Promise<UnsubscribeResponse> {
    return this.request("Unsubscribe", "/unsubscribe", body, options);
  }

  /** Removes tags from a notification rule. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request(
      "UntagResource",
      untagPath(body.resourceArn, body.tagKeys),
      body,
      options
    );
  }

  /** Updates a notification rule. */
  updateNotificationRule(
    body: UpdateNotificationRuleRequest,
    options?: RequestOptions
  ): Promise<UpdateNotificationRuleResponse> {
    return this.request("UpdateNotificationRule", "/updateNotificationRule", body, options);
  }
}

const PAGING_KEYS = ["MaxResults", "NextToken"] as const;

/** Mirrors the spec: paging parameters are also accepted in the query string. */
function paged(path: string, body: JsonObject): string {
  const entries: Array<[string, string]> = [];
  for (const key of PAGING_KEYS) {
    const value = body[key];
    if (value === undefined || value === null) {
      continue;
    }
    entries.push([key, String(value as QueryValue)]);
  }
  return appendEntries(path, entries);
}

/** Builds `/untagResource/{resourceArn}?tagKeys=a&tagKeys=b` for a request. */
export function untagPath(resourceArn: string, tagKeys: readonly string[]): string {
  const path = fillPath("/untagResource/{resourceArn}", { resourceArn });
  return appendEntries(
    path,
    tagKeys.map((key): [string, string] => ["tagKeys", key])
  );
}

/** Creates a client with the given configuration. */
export function createClient(
  config: CodeStarNotificationsClientConfig = {}
): CodeStarNotificationsClient {
  return new CodeStarNotificationsClient(config);
}
