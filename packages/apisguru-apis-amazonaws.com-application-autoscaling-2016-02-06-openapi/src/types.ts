/**
 * Public types of the AWS Application Auto Scaling SDK.
 *
 * These are compile-time only declarations: they are erased from the bundle.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/** Constructor options for the client. */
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
