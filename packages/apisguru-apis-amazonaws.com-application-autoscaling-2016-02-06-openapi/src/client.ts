/**
 * Zero-dependency TypeScript SDK for AWS Application Auto Scaling
 * (`apisguru-apis-amazonaws.com-application-autoscaling-2016-02-06-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * The service speaks the AWS JSON protocol: every operation is an HTTP `POST`
 * to `/#X-Amz-Target=AnyScaleFrontendService.<Operation>` with an
 * `X-Amz-Target` header and a JSON request body.
 *
 * Every request is hardened: origin-pinned URLs (SSRF), traversal-free paths
 * and query values, CRLF-free headers, bounded payload inspection and
 * credential redaction in error messages. See `./hardening`.
 */

import {
  MAX_PAYLOAD_LENGTH,
  assertHeaderName,
  assertSameOrigin,
  assertSafePayload,
  encodePath,
  encodeQueryValue,
  redactSecrets,
  safeJsonParse,
  sanitizeHeaderValue,
} from "./hardening";

export * from "./hardening";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Prefix of the `X-Amz-Target` header used by every operation. */
export const TARGET_PREFIX = "AnyScaleFrontendService";

/** Content type of the AWS JSON 1.1 wire protocol. */
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";

/**
 * Path template for an operation. The whole API is one JSON-RPC style
 * endpoint per operation, so the operation id is part of the path.
 */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: targetPath("DeleteScalingPolicy"), operationId: "DeleteScalingPolicy" },
  { method: "POST", path: targetPath("DeleteScheduledAction"), operationId: "DeleteScheduledAction" },
  { method: "POST", path: targetPath("DeregisterScalableTarget"), operationId: "DeregisterScalableTarget" },
  { method: "POST", path: targetPath("DescribeScalableTargets"), operationId: "DescribeScalableTargets" },
  { method: "POST", path: targetPath("DescribeScalingActivities"), operationId: "DescribeScalingActivities" },
  { method: "POST", path: targetPath("DescribeScalingPolicies"), operationId: "DescribeScalingPolicies" },
  { method: "POST", path: targetPath("DescribeScheduledActions"), operationId: "DescribeScheduledActions" },
  { method: "POST", path: targetPath("ListTagsForResource"), operationId: "ListTagsForResource" },
  { method: "POST", path: targetPath("PutScalingPolicy"), operationId: "PutScalingPolicy" },
  { method: "POST", path: targetPath("PutScheduledAction"), operationId: "PutScheduledAction" },
  { method: "POST", path: targetPath("RegisterScalableTarget"), operationId: "RegisterScalableTarget" },
  { method: "POST", path: targetPath("TagResource"), operationId: "TagResource" },
  { method: "POST", path: targetPath("UntagResource"), operationId: "UntagResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object used as a request or response body. */
export type JsonObject = Record<string, unknown>;

/** Namespace of the AWS service that provides a scalable resource. */
export type ServiceNamespace =
  | "ecs"
  | "elasticmapreduce"
  | "ec2"
  | "appstream"
  | "dynamodb"
  | "rds"
  | "sagemaker"
  | "custom-resource"
  | "comprehend"
  | "lambda"
  | "cassandra"
  | "kafka"
  | "elasticache"
  | "neptune";

/** Type of a scaling policy. */
export type PolicyType = "StepScaling" | "TargetTrackingScaling";

/** Status of a scaling activity. */
export type ScalingActivityStatusCode =
  | "Pending"
  | "InProgress"
  | "Successful"
  | "Overridden"
  | "Unfulfilled"
  | "Failed";

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Suspension flags for a scalable target. */
export interface SuspendedState {
  readonly DynamicScalingInSuspended?: boolean;
  readonly DynamicScalingOutSuspended?: boolean;
  readonly ScheduledScalingSuspended?: boolean;
}

/** A CloudWatch alarm attached to a scaling policy. */
export interface Alarm {
  readonly AlarmName: string;
  readonly AlarmARN: string;
}

/** A registered scalable target. */
export interface ScalableTarget {
  readonly ServiceNamespace: ServiceNamespace;
  readonly ResourceId: string;
  readonly ScalableDimension: string;
  readonly MinCapacity: number;
  readonly MaxCapacity: number;
  readonly RoleARN: string;
  readonly CreationTime: string;
  readonly SuspendedState?: SuspendedState;
  readonly ScalableTargetARN?: string;
}

/** A scaling activity record. */
export interface ScalingActivity {
  readonly ActivityId: string;
  readonly ServiceNamespace: ServiceNamespace;
  readonly ResourceId: string;
  readonly ScalableDimension: string;
  readonly Description: string;
  readonly Cause: string;
  readonly StartTime: string;
  readonly EndTime?: string;
  readonly StatusCode: ScalingActivityStatusCode;
  readonly StatusMessage?: string;
  readonly Details?: string;
}

/** A scaling policy attached to a scalable target. */
export interface ScalingPolicy {
  readonly PolicyARN: string;
  readonly PolicyName: string;
  readonly ServiceNamespace: ServiceNamespace;
  readonly ResourceId: string;
  readonly ScalableDimension: string;
  readonly PolicyType: PolicyType;
  readonly CreationTime: string;
  readonly Alarms?: readonly Alarm[];
  readonly StepScalingPolicyConfiguration?: JsonObject;
  readonly TargetTrackingScalingPolicyConfiguration?: JsonObject;
}

/** A scheduled action attached to a scalable target. */
export interface ScheduledAction {
  readonly ScheduledActionName: string;
  readonly ScheduledActionARN: string;
  readonly ServiceNamespace: ServiceNamespace;
  readonly Schedule: string;
  readonly ResourceId: string;
  readonly CreationTime: string;
  readonly Timezone?: string;
  readonly StartTime?: string;
  readonly EndTime?: string;
  readonly ScalableTargetAction?: { readonly MinCapacity?: number; readonly MaxCapacity?: number };
}

/** Response of `DescribeScalableTargets`. */
export interface DescribeScalableTargetsResponse {
  readonly ScalableTargets?: readonly ScalableTarget[];
  readonly NextToken?: string;
}

/** Response of `DescribeScalingActivities`. */
export interface DescribeScalingActivitiesResponse {
  readonly ScalingActivities?: readonly ScalingActivity[];
  readonly NextToken?: string;
}

/** Response of `DescribeScalingPolicies`. */
export interface DescribeScalingPoliciesResponse {
  readonly ScalingPolicies?: readonly ScalingPolicy[];
  readonly NextToken?: string;
}

/** Response of `DescribeScheduledActions`. */
export interface DescribeScheduledActionsResponse {
  readonly ScheduledActions?: readonly ScheduledAction[];
  readonly NextToken?: string;
}

/** Response of `PutScalingPolicy`. */
export interface PutScalingPolicyResponse {
  readonly PolicyARN: string;
  readonly Alarms?: readonly Alarm[];
}

/** Response of `RegisterScalableTarget`. */
export interface RegisterScalableTargetResponse {
  readonly ScalableTargetARN?: string;
}

/** Response of `ListTagsForResource`. */
export interface ListTagsForResourceResponse {
  readonly Tags?: TagMap;
}

/** Shared per-call fields for every operation. */
export interface CallOptions {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller-owned abort signal. */
  readonly signal?: AbortSignal;
}

/** Pagination fields shared by the describe operations. */
export interface PageOptions {
  readonly MaxResults?: number;
  readonly NextToken?: string;
}

/** Parameters of `DeleteScalingPolicy`. */
export interface DeleteScalingPolicyParams extends CallOptions {
  readonly PolicyName: string;
  readonly ServiceNamespace: ServiceNamespace;
  readonly ResourceId: string;
  readonly ScalableDimension: string;
}

/** Parameters of `DeleteScheduledAction`. */
export interface DeleteScheduledActionParams extends CallOptions {
  readonly ServiceNamespace: ServiceNamespace;
  readonly ScheduledActionName: string;
  readonly ResourceId: string;
  readonly ScalableDimension: string;
}

/** Parameters of `DeregisterScalableTarget`. */
export interface DeregisterScalableTargetParams extends CallOptions {
  readonly ServiceNamespace: ServiceNamespace;
  readonly ResourceId: string;
  readonly ScalableDimension: string;
}

/** Parameters of `DescribeScalableTargets`. */
export interface DescribeScalableTargetsParams extends CallOptions, PageOptions {
  readonly ServiceNamespace: ServiceNamespace;
  readonly ResourceIds?: readonly string[];
  readonly ScalableDimension?: string;
}

/** Parameters of `DescribeScalingActivities`. */
export interface DescribeScalingActivitiesParams extends CallOptions, PageOptions {
  readonly ServiceNamespace: ServiceNamespace;
  readonly ResourceId?: string;
  readonly ScalableDimension?: string;
  readonly IncludeNotScaledActivities?: boolean;
}

/** Parameters of `DescribeScalingPolicies`. */
export interface DescribeScalingPoliciesParams extends CallOptions, PageOptions {
  readonly ServiceNamespace: ServiceNamespace;
  readonly PolicyNames?: readonly string[];
  readonly ResourceId?: string;
  readonly ScalableDimension?: string;
}

/** Parameters of `DescribeScheduledActions`. */
export interface DescribeScheduledActionsParams extends CallOptions, PageOptions {
  readonly ServiceNamespace: ServiceNamespace;
  readonly ScheduledActionNames?: readonly string[];
  readonly ResourceId?: string;
  readonly ScalableDimension?: string;
}

/** Parameters of `ListTagsForResource`. */
export interface ListTagsForResourceParams extends CallOptions {
  readonly ResourceARN: string;
}

/** Parameters of `PutScalingPolicy`. */
export interface PutScalingPolicyParams extends CallOptions {
  readonly PolicyName: string;
  readonly ServiceNamespace: ServiceNamespace;
  readonly ResourceId: string;
  readonly ScalableDimension: string;
  readonly PolicyType?: PolicyType;
  readonly StepScalingPolicyConfiguration?: JsonObject;
  readonly TargetTrackingScalingPolicyConfiguration?: JsonObject;
}

/** Parameters of `PutScheduledAction`. */
export interface PutScheduledActionParams extends CallOptions {
  readonly ServiceNamespace: ServiceNamespace;
  readonly ScheduledActionName: string;
  readonly ResourceId: string;
  readonly ScalableDimension: string;
  readonly Schedule?: string;
  readonly Timezone?: string;
  readonly StartTime?: string;
  readonly EndTime?: string;
  readonly ScalableTargetAction?: { readonly MinCapacity?: number; readonly MaxCapacity?: number };
}

/** Parameters of `RegisterScalableTarget`. */
export interface RegisterScalableTargetParams extends CallOptions {
  readonly ServiceNamespace: ServiceNamespace;
  readonly ResourceId: string;
  readonly ScalableDimension: string;
  readonly MinCapacity?: number;
  readonly MaxCapacity?: number;
  readonly RoleARN?: string;
  readonly SuspendedState?: SuspendedState;
  readonly Tags?: TagMap;
}

/** Parameters of `TagResource`. */
export interface TagResourceParams extends CallOptions {
  readonly ResourceARN: string;
  readonly Tags: TagMap;
}

/** Parameters of `UntagResource`. */
export interface UntagResourceParams extends CallOptions {
  readonly ResourceARN: string;
  readonly TagKeys: readonly string[];
}

/** Constructor options for {@link ApplicationAutoScalingClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional Application Auto Scaling endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

interface RequestInit_2 {
  readonly body?: JsonObject;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_RESULTS_LIMIT = 50;
const MAX_POLICY_NAME = 256;
const MAX_RESOURCE_ID = 1600;
const MAX_TAG_KEY = 128;
const MAX_TAG_VALUE = 256;
const MAX_QUERY_VALUE_LENGTH = 4096;
const RESOURCE_ARN_PATTERN = /^arn:.+:application-autoscaling:.+:[0-9]+:scalable-target\/[a-zA-Z0-9-]+$/;
const SECRET_HEADER_PATTERN = /token|secret|password|credential|authorization|signature|key|session/i;

function defaultBaseUrl(region: string): string {
  return `https://application-autoscaling.${region}.amazonaws.com`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Values of credential-bearing headers, used to scrub error messages. */
function collectSecretValues(headers: Readonly<Record<string, string>>): readonly string[] {
  const secrets: string[] = [];
  for (const [key, value] of Object.entries(headers)) {
    if (SECRET_HEADER_PATTERN.test(key) && value.length >= 4) {
      secrets.push(value);
    }
  }
  return secrets;
}

/** Removes every known credential value from a message. */
function redactKnownSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    out = out.split(secret).join("[REDACTED]");
  }
  return out;
}

function abortError(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  return reason instanceof Error ? reason : new Error("Request aborted");
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return safeJsonParse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function errorMessage(body: unknown, fallback: string, secrets: readonly string[]): string {
  const raw = (() => {
    if (body && typeof body === "object") {
      const record = body as Record<string, unknown>;
      const message = record.message ?? record.Message;
      if (typeof message === "string" && message.length > 0) {
        return message;
      }
    }
    return fallback;
  })();
  return redactKnownSecrets(redactSecrets(raw), secrets);
}

function assertNonEmpty(value: string, field: string, max: number): void {
  if (value.length < 1) {
    throw new RangeError(`${field} is required`);
  }
  if (value.length > max) {
    throw new RangeError(`${field} must be at most ${max} characters`);
  }
}

function assertResourceArn(value: string): void {
  if (!RESOURCE_ARN_PATTERN.test(value)) {
    throw new TypeError("ResourceARN must match ^arn:.+:application-autoscaling:.+:[0-9]+:scalable-target/[a-zA-Z0-9-]+$");
  }
}

function assertMaxResults(value: number | undefined): void {
  if (value === undefined) {
    return;
  }
  if (!Number.isInteger(value) || value < 1 || value > MAX_RESULTS_LIMIT) {
    throw new RangeError(`MaxResults must be an integer between 1 and ${MAX_RESULTS_LIMIT}`);
  }
}

function assertTagMap(tags: TagMap): void {
  for (const [key, value] of Object.entries(tags)) {
    assertNonEmpty(key, "tag key", MAX_TAG_KEY);
    if (value.length > MAX_TAG_VALUE) {
      throw new RangeError(`tag value must be at most ${MAX_TAG_VALUE} characters`);
    }
  }
}

function stripCall<T extends CallOptions>(params: T): { headers?: Readonly<Record<string, string>>; signal?: AbortSignal } {
  return { headers: params.headers, signal: params.signal };
}

/**
 * Typed client for AWS Application Auto Scaling.
 *
 * @example
 * const client = new ApplicationAutoScalingClient({ region: "eu-west-1" });
 * const targets = await client.describeScalableTargets({ ServiceNamespace: "ecs" });
 */
export class ApplicationAutoScalingClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const relative = encodePath(pathTemplate.startsWith("/") ? pathTemplate : `/${pathTemplate}`);
    const url = new URL(`${base}${relative}`);
    assertSameOrigin(origin, url);
    for (const [key, raw] of Object.entries(query)) {
      if (raw === undefined || raw === null || raw === "") {
        continue;
      }
      const value = encodeQueryValue(key, String(raw));
      if (value.length > MAX_QUERY_VALUE_LENGTH) {
        throw new RangeError(`Query parameter ${key} must be at most ${MAX_QUERY_VALUE_LENGTH} characters`);
      }
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** Invoke any operation by its OpenAPI operation id. */
  async call<T>(operationId: string, body: JsonObject = {}, options: CallOptions = {}): Promise<T> {
    const known = SDK_ENDPOINTS.some((entry) => entry.operationId === operationId);
    if (!known) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(operationId, { body, headers: options.headers, signal: options.signal });
  }

  /** `DeleteScalingPolicy` - deletes a scaling policy for a scalable target. */
  async deleteScalingPolicy(params: DeleteScalingPolicyParams): Promise<JsonObject> {
    assertNonEmpty(params.PolicyName, "PolicyName", MAX_POLICY_NAME);
    assertNonEmpty(params.ResourceId, "ResourceId", MAX_RESOURCE_ID);
    const call = stripCall(params);
    return this.request<JsonObject>("DeleteScalingPolicy", {
      body: {
        PolicyName: params.PolicyName,
        ServiceNamespace: params.ServiceNamespace,
        ResourceId: params.ResourceId,
        ScalableDimension: params.ScalableDimension,
      },
      ...call,
    });
  }

  /** `DeleteScheduledAction` - deletes a scheduled action for a scalable target. */
  async deleteScheduledAction(params: DeleteScheduledActionParams): Promise<JsonObject> {
    assertNonEmpty(params.ScheduledActionName, "ScheduledActionName", MAX_POLICY_NAME);
    assertNonEmpty(params.ResourceId, "ResourceId", MAX_RESOURCE_ID);
    const call = stripCall(params);
    return this.request<JsonObject>("DeleteScheduledAction", {
      body: {
        ServiceNamespace: params.ServiceNamespace,
        ScheduledActionName: params.ScheduledActionName,
        ResourceId: params.ResourceId,
        ScalableDimension: params.ScalableDimension,
      },
      ...call,
    });
  }

  /** `DeregisterScalableTarget` - deregisters a scalable target. */
  async deregisterScalableTarget(params: DeregisterScalableTargetParams): Promise<JsonObject> {
    assertNonEmpty(params.ResourceId, "ResourceId", MAX_RESOURCE_ID);
    const call = stripCall(params);
    return this.request<JsonObject>("DeregisterScalableTarget", {
      body: {
        ServiceNamespace: params.ServiceNamespace,
        ResourceId: params.ResourceId,
        ScalableDimension: params.ScalableDimension,
      },
      ...call,
    });
  }

  /** `DescribeScalableTargets` - lists scalable targets in a namespace. */
  async describeScalableTargets(
    params: DescribeScalableTargetsParams
  ): Promise<DescribeScalableTargetsResponse> {
    assertMaxResults(params.MaxResults);
    const body: JsonObject = { ServiceNamespace: params.ServiceNamespace };
    if (params.ResourceIds !== undefined) body.ResourceIds = params.ResourceIds;
    if (params.ScalableDimension !== undefined) body.ScalableDimension = params.ScalableDimension;
    if (params.MaxResults !== undefined) body.MaxResults = params.MaxResults;
    if (params.NextToken !== undefined) body.NextToken = params.NextToken;
    const call = stripCall(params);
    return this.request<DescribeScalableTargetsResponse>("DescribeScalableTargets", {
      body,
      query: { MaxResults: params.MaxResults, NextToken: params.NextToken },
      ...call,
    });
  }

  /** `DescribeScalingActivities` - lists scaling activities in a namespace. */
  async describeScalingActivities(
    params: DescribeScalingActivitiesParams
  ): Promise<DescribeScalingActivitiesResponse> {
    assertMaxResults(params.MaxResults);
    assertOptionalResourceId(params.ResourceId);
    const body: JsonObject = { ServiceNamespace: params.ServiceNamespace };
    if (params.ResourceId !== undefined) body.ResourceId = params.ResourceId;
    if (params.ScalableDimension !== undefined) body.ScalableDimension = params.ScalableDimension;
    if (params.IncludeNotScaledActivities !== undefined) {
      body.IncludeNotScaledActivities = params.IncludeNotScaledActivities;
    }
    if (params.MaxResults !== undefined) body.MaxResults = params.MaxResults;
    if (params.NextToken !== undefined) body.NextToken = params.NextToken;
    const call = stripCall(params);
    return this.request<DescribeScalingActivitiesResponse>("DescribeScalingActivities", {
      body,
      query: { MaxResults: params.MaxResults, NextToken: params.NextToken },
      ...call,
    });
  }

  /** `DescribeScalingPolicies` - lists scaling policies in a namespace. */
  async describeScalingPolicies(
    params: DescribeScalingPoliciesParams
  ): Promise<DescribeScalingPoliciesResponse> {
    assertMaxResults(params.MaxResults);
    assertOptionalResourceId(params.ResourceId);
    const body: JsonObject = { ServiceNamespace: params.ServiceNamespace };
    if (params.PolicyNames !== undefined) body.PolicyNames = params.PolicyNames;
    if (params.ResourceId !== undefined) body.ResourceId = params.ResourceId;
    if (params.ScalableDimension !== undefined) body.ScalableDimension = params.ScalableDimension;
    if (params.MaxResults !== undefined) body.MaxResults = params.MaxResults;
    if (params.NextToken !== undefined) body.NextToken = params.NextToken;
    const call = stripCall(params);
    return this.request<DescribeScalingPoliciesResponse>("DescribeScalingPolicies", {
      body,
      query: { MaxResults: params.MaxResults, NextToken: params.NextToken },
      ...call,
    });
  }

  /** `DescribeScheduledActions` - lists scheduled actions in a namespace. */
  async describeScheduledActions(
    params: DescribeScheduledActionsParams
  ): Promise<DescribeScheduledActionsResponse> {
    assertMaxResults(params.MaxResults);
    assertOptionalResourceId(params.ResourceId);
    const body: JsonObject = { ServiceNamespace: params.ServiceNamespace };
    if (params.ScheduledActionNames !== undefined) body.ScheduledActionNames = params.ScheduledActionNames;
    if (params.ResourceId !== undefined) body.ResourceId = params.ResourceId;
    if (params.ScalableDimension !== undefined) body.ScalableDimension = params.ScalableDimension;
    if (params.MaxResults !== undefined) body.MaxResults = params.MaxResults;
    if (params.NextToken !== undefined) body.NextToken = params.NextToken;
    const call = stripCall(params);
    return this.request<DescribeScheduledActionsResponse>("DescribeScheduledActions", {
      body,
      query: { MaxResults: params.MaxResults, NextToken: params.NextToken },
      ...call,
    });
  }

  /** `ListTagsForResource` - returns the tags of a scalable target. */
  async listTagsForResource(params: ListTagsForResourceParams): Promise<ListTagsForResourceResponse> {
    assertResourceArn(params.ResourceARN);
    const call = stripCall(params);
    return this.request<ListTagsForResourceResponse>("ListTagsForResource", {
      body: { ResourceARN: params.ResourceARN },
      ...call,
    });
  }

  /** `PutScalingPolicy` - creates or updates a scaling policy. */
  async putScalingPolicy(params: PutScalingPolicyParams): Promise<PutScalingPolicyResponse> {
    assertNonEmpty(params.PolicyName, "PolicyName", MAX_POLICY_NAME);
    assertNonEmpty(params.ResourceId, "ResourceId", MAX_RESOURCE_ID);
    const body: JsonObject = {
      PolicyName: params.PolicyName,
      ServiceNamespace: params.ServiceNamespace,
      ResourceId: params.ResourceId,
      ScalableDimension: params.ScalableDimension,
    };
    if (params.PolicyType !== undefined) body.PolicyType = params.PolicyType;
    if (params.StepScalingPolicyConfiguration !== undefined) {
      body.StepScalingPolicyConfiguration = params.StepScalingPolicyConfiguration;
    }
    if (params.TargetTrackingScalingPolicyConfiguration !== undefined) {
      body.TargetTrackingScalingPolicyConfiguration = params.TargetTrackingScalingPolicyConfiguration;
    }
    const call = stripCall(params);
    return this.request<PutScalingPolicyResponse>("PutScalingPolicy", { body, ...call });
  }

  /** `PutScheduledAction` - creates or updates a scheduled action. */
  async putScheduledAction(params: PutScheduledActionParams): Promise<JsonObject> {
    assertNonEmpty(params.ScheduledActionName, "ScheduledActionName", MAX_POLICY_NAME);
    assertNonEmpty(params.ResourceId, "ResourceId", MAX_RESOURCE_ID);
    const body: JsonObject = {
      ServiceNamespace: params.ServiceNamespace,
      ScheduledActionName: params.ScheduledActionName,
      ResourceId: params.ResourceId,
      ScalableDimension: params.ScalableDimension,
    };
    if (params.Schedule !== undefined) body.Schedule = params.Schedule;
    if (params.Timezone !== undefined) body.Timezone = params.Timezone;
    if (params.StartTime !== undefined) body.StartTime = params.StartTime;
    if (params.EndTime !== undefined) body.EndTime = params.EndTime;
    if (params.ScalableTargetAction !== undefined) {
      body.ScalableTargetAction = params.ScalableTargetAction;
    }
    const call = stripCall(params);
    return this.request<JsonObject>("PutScheduledAction", { body, ...call });
  }

  /** `RegisterScalableTarget` - registers or updates a scalable target. */
  async registerScalableTarget(
    params: RegisterScalableTargetParams
  ): Promise<RegisterScalableTargetResponse> {
    assertNonEmpty(params.ResourceId, "ResourceId", MAX_RESOURCE_ID);
    assertOptionalCapacity(params.MinCapacity, "MinCapacity");
    assertOptionalCapacity(params.MaxCapacity, "MaxCapacity");
    const body: JsonObject = {
      ServiceNamespace: params.ServiceNamespace,
      ResourceId: params.ResourceId,
      ScalableDimension: params.ScalableDimension,
    };
    if (params.MinCapacity !== undefined) body.MinCapacity = params.MinCapacity;
    if (params.MaxCapacity !== undefined) body.MaxCapacity = params.MaxCapacity;
    if (params.RoleARN !== undefined) body.RoleARN = params.RoleARN;
    if (params.SuspendedState !== undefined) body.SuspendedState = params.SuspendedState;
    if (params.Tags !== undefined) {
      assertTagMap(params.Tags);
      body.Tags = params.Tags;
    }
    const call = stripCall(params);
    return this.request<RegisterScalableTargetResponse>("RegisterScalableTarget", { body, ...call });
  }

  /** `TagResource` - tags a scalable target. */
  async tagResource(params: TagResourceParams): Promise<JsonObject> {
    assertResourceArn(params.ResourceARN);
    assertTagMap(params.Tags);
    const call = stripCall(params);
    return this.request<JsonObject>("TagResource", {
      body: { ResourceARN: params.ResourceARN, Tags: params.Tags },
      ...call,
    });
  }

  /** `UntagResource` - removes tags from a scalable target. */
  async untagResource(params: UntagResourceParams): Promise<JsonObject> {
    assertResourceArn(params.ResourceARN);
    if (params.TagKeys.length === 0) {
      throw new RangeError("TagKeys must contain at least one tag key");
    }
    for (const key of params.TagKeys) {
      assertNonEmpty(key, "tag key", MAX_TAG_KEY);
    }
    const call = stripCall(params);
    return this.request<JsonObject>("UntagResource", {
      body: { ResourceARN: params.ResourceARN, TagKeys: params.TagKeys },
      ...call,
    });
  }

  private async request<T>(operationId: string, init: RequestInit_2 = {}): Promise<T> {
    const path = targetPath(operationId);
    assertSafePayload(init.body ?? {});
    const url = this.buildUrl(path, init.query);
    const payload = JSON.stringify(init.body ?? {});
    if (payload.length > MAX_PAYLOAD_LENGTH) {
      throw new RangeError(`Request payload must be at most ${MAX_PAYLOAD_LENGTH} characters`);
    }
    const mergedHeaders: Record<string, string> = { ...this.headers, ...(init.headers ?? {}) };
    for (const [name, value] of Object.entries(mergedHeaders)) {
      assertHeaderName(name);
      sanitizeHeaderValue(value);
    }
    const secrets = collectSecretValues(mergedHeaders);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (init.signal?.aborted) {
        throw abortError(init.signal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(mergedHeaders)) {
          headers.set(key, value);
        }
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return (parsed === undefined ? {} : parsed) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          errorMessage(parsed, `HTTP ${response.status} for POST ${path}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: POST ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function assertOptionalResourceId(value: string | undefined): void {
  if (value !== undefined) {
    assertNonEmpty(value, "ResourceId", MAX_RESOURCE_ID);
  }
}

function assertOptionalCapacity(value: number | undefined, field: string): void {
  if (value === undefined) {
    return;
  }
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${field} must be a non-negative integer`);
  }
}

/** Convenience factory mirroring `new ApplicationAutoScalingClient(options)`. */
export function createClient(options: ClientOptions = {}): ApplicationAutoScalingClient {
  return new ApplicationAutoScalingClient(options);
}
