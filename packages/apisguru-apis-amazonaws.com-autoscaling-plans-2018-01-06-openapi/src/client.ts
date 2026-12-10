/**
 * Zero-dependency TypeScript SDK for AWS Auto Scaling Plans (2018-01-06).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-autoscaling-plans-2018-01-06-openapi.json`.
 */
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

/** Configuration for {@link AutoScalingPlansClient}. */
export interface AutoScalingPlansClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AutoScalingPlansApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AutoScalingPlansApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://autoscaling-plans.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "AnyScaleScalingPlannerFrontendService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of a scaling plan. */
export type ScalingPlanName = string;
/** Version number of a scaling plan; currently always 1. */
export type ScalingPlanVersion = number;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results in one page. */
export type MaxResults = number;
/** ISO-8601 timestamp. */
export type TimestampType = string;

/** Namespace of a scalable AWS service. */
export type ServiceNamespace = "autoscaling" | "ecs" | "ec2" | "rds" | "dynamodb";

/** Scalable dimension of a resource. */
export type ScalableDimension =
  | "autoscaling:autoScalingGroup:DesiredCapacity"
  | "ecs:service:DesiredCount"
  | "ec2:spot-fleet-request:TargetCapacity"
  | "rds:cluster:ReadReplicaCount"
  | "dynamodb:table:ReadCapacityUnits"
  | "dynamodb:table:WriteCapacityUnits"
  | "dynamodb:index:ReadCapacityUnits"
  | "dynamodb:index:WriteCapacityUnits";

/** Statistic of a CloudWatch metric. */
export type MetricStatistic = "Average" | "Minimum" | "Maximum" | "SampleCount" | "Sum";

/** Predefined load metric used for predictive scaling. */
export type LoadMetricType =
  | "ASGTotalCPUUtilization"
  | "ASGTotalNetworkIn"
  | "ASGTotalNetworkOut"
  | "ALBTargetGroupRequestCount";

/** Predefined scaling metric used for target tracking. */
export type ScalingMetricType =
  | "ASGAverageCPUUtilization"
  | "ASGAverageNetworkIn"
  | "ASGAverageNetworkOut"
  | "DynamoDBReadCapacityUtilization"
  | "DynamoDBWriteCapacityUtilization"
  | "ECSServiceAverageCPUUtilization"
  | "ECSServiceAverageMemoryUtilization"
  | "ALBRequestCountPerTarget"
  | "RDSReaderAverageCPUUtilization"
  | "RDSReaderAverageDatabaseConnections"
  | "EC2SpotFleetRequestAverageCPUUtilization"
  | "EC2SpotFleetRequestAverageNetworkIn"
  | "EC2SpotFleetRequestAverageNetworkOut";

/** Type of forecast data to retrieve. */
export type ForecastDataType =
  | "CapacityForecast"
  | "LoadForecast"
  | "ScheduledActionMinCapacity"
  | "ScheduledActionMaxCapacity";

/** Status of a scaling plan. */
export type ScalingPlanStatusCode =
  | "Active"
  | "ActiveWithProblems"
  | "CreationInProgress"
  | "CreationFailed"
  | "DeletionInProgress"
  | "DeletionFailed"
  | "UpdateInProgress"
  | "UpdateFailed";

/** Scaling status of a resource. */
export type ScalingStatusCode = "Inactive" | "PartiallyActive" | "Active";

/** Behaviour applied when forecast capacity approaches max capacity. */
export type PredictiveScalingMaxCapacityBehavior =
  | "SetForecastCapacityToMaxCapacity"
  | "SetMaxCapacityToForecastCapacity"
  | "SetMaxCapacityAboveForecastCapacity";

/** Predictive scaling mode. */
export type PredictiveScalingMode = "ForecastAndScale" | "ForecastOnly";

/** Whether externally created scaling policies are kept or replaced. */
export type ScalingPolicyUpdateBehavior = "KeepExternalPolicies" | "ReplaceExternalPolicies";

/** Type of a scaling policy. */
export type PolicyType = "TargetTrackingScaling";

/** One dimension of a customized CloudWatch metric. */
export interface MetricDimension {
  Name: string;
  Value: string;
}

/** A tag filter identifying an application source. */
export interface TagFilter {
  Key?: string;
  Values?: string[];
}

/** A CloudFormation stack or set of tags. */
export interface ApplicationSource {
  CloudFormationStackARN?: string;
  TagFilters?: TagFilter[];
}

/** A customized load metric for predictive scaling. */
export interface CustomizedLoadMetricSpecification {
  MetricName: string;
  Namespace: string;
  Dimensions?: MetricDimension[];
  Statistic: MetricStatistic;
  Unit?: string;
}

/** A customized scaling metric for target tracking. */
export interface CustomizedScalingMetricSpecification {
  MetricName: string;
  Namespace: string;
  Dimensions?: MetricDimension[];
  Statistic: MetricStatistic;
  Unit?: string;
}

/** A predefined load metric for predictive scaling. */
export interface PredefinedLoadMetricSpecification {
  PredefinedLoadMetricType: LoadMetricType;
  ResourceLabel?: string;
}

/** A predefined scaling metric for target tracking. */
export interface PredefinedScalingMetricSpecification {
  PredefinedScalingMetricType: ScalingMetricType;
  ResourceLabel?: string;
}

/** A target tracking configuration. */
export interface TargetTrackingConfiguration {
  PredefinedScalingMetricSpecification?: PredefinedScalingMetricSpecification;
  CustomizedScalingMetricSpecification?: CustomizedScalingMetricSpecification;
  TargetValue: number;
  DisableScaleIn?: boolean;
  ScaleOutCooldown?: number;
  ScaleInCooldown?: number;
  EstimatedInstanceWarmup?: number;
}

/** A scaling instruction for one scalable resource. */
export interface ScalingInstruction {
  ServiceNamespace: ServiceNamespace;
  ResourceId: string;
  ScalableDimension: ScalableDimension;
  MinCapacity: number;
  MaxCapacity: number;
  TargetTrackingConfigurations: TargetTrackingConfiguration[];
  PredefinedLoadMetricSpecification?: PredefinedLoadMetricSpecification;
  CustomizedLoadMetricSpecification?: CustomizedLoadMetricSpecification;
  ScheduledActionBufferTime?: number;
  PredictiveScalingMaxCapacityBehavior?: PredictiveScalingMaxCapacityBehavior;
  PredictiveScalingMaxCapacityBuffer?: number;
  PredictiveScalingMode?: PredictiveScalingMode;
  ScalingPolicyUpdateBehavior?: ScalingPolicyUpdateBehavior;
  DisableDynamicScaling?: boolean;
}

/** A scaling policy attached to a scalable resource. */
export interface ScalingPolicy {
  PolicyName: string;
  PolicyType: PolicyType;
  TargetTrackingConfiguration?: TargetTrackingConfiguration;
}

/** A scalable resource covered by a scaling plan. */
export interface ScalingPlanResource {
  ScalingPlanName: ScalingPlanName;
  ScalingPlanVersion: ScalingPlanVersion;
  ServiceNamespace: ServiceNamespace;
  ResourceId: string;
  ScalableDimension: ScalableDimension;
  ScalingPolicies?: ScalingPolicy[];
  ScalingStatusCode: ScalingStatusCode;
  ScalingStatusMessage?: string;
}

/** A scaling plan. */
export interface ScalingPlan {
  ScalingPlanName: ScalingPlanName;
  ScalingPlanVersion: ScalingPlanVersion;
  ApplicationSource: ApplicationSource;
  ScalingInstructions: ScalingInstruction[];
  StatusCode: ScalingPlanStatusCode;
  StatusMessage?: string;
  StatusStartTime?: TimestampType;
  CreationTime?: TimestampType;
}

/** One forecast data point. */
export interface Datapoint {
  Timestamp?: TimestampType;
  Value?: number;
}

export interface CreateScalingPlanRequest extends JsonObject {
  ScalingPlanName: ScalingPlanName;
  ApplicationSource: ApplicationSource;
  ScalingInstructions: ScalingInstruction[];
}

export interface CreateScalingPlanResponse extends JsonObject {
  ScalingPlanVersion: ScalingPlanVersion;
}

export interface DeleteScalingPlanRequest extends JsonObject {
  ScalingPlanName: ScalingPlanName;
  ScalingPlanVersion: ScalingPlanVersion;
}

export type DeleteScalingPlanResponse = JsonObject;

export interface DescribeScalingPlanResourcesRequest extends JsonObject {
  ScalingPlanName: ScalingPlanName;
  ScalingPlanVersion: ScalingPlanVersion;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface DescribeScalingPlanResourcesResponse extends JsonObject {
  ScalingPlanResources?: ScalingPlanResource[];
  NextToken?: NextToken;
}

export interface DescribeScalingPlansRequest extends JsonObject {
  ScalingPlanNames?: ScalingPlanName[];
  ScalingPlanVersion?: ScalingPlanVersion;
  ApplicationSources?: ApplicationSource[];
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface DescribeScalingPlansResponse extends JsonObject {
  ScalingPlans?: ScalingPlan[];
  NextToken?: NextToken;
}

export interface GetScalingPlanResourceForecastDataRequest extends JsonObject {
  ScalingPlanName: ScalingPlanName;
  ScalingPlanVersion: ScalingPlanVersion;
  ServiceNamespace: ServiceNamespace;
  ResourceId: string;
  ScalableDimension: ScalableDimension;
  ForecastDataType: ForecastDataType;
  StartTime: TimestampType;
  EndTime: TimestampType;
}

export interface GetScalingPlanResourceForecastDataResponse extends JsonObject {
  Datapoints: Datapoint[];
}

export interface UpdateScalingPlanRequest extends JsonObject {
  ScalingPlanName: ScalingPlanName;
  ScalingPlanVersion: ScalingPlanVersion;
  ApplicationSource?: ApplicationSource;
  ScalingInstructions?: ScalingInstruction[];
}

export type UpdateScalingPlanResponse = JsonObject;

const TARGET_PATH = (operationId: string): string =>
  `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.CreateScalingPlan",
    operationId: "CreateScalingPlan",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.DeleteScalingPlan",
    operationId: "DeleteScalingPlan",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.DescribeScalingPlanResources",
    operationId: "DescribeScalingPlanResources",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.DescribeScalingPlans",
    operationId: "DescribeScalingPlans",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.GetScalingPlanResourceForecastData",
    operationId: "GetScalingPlanResourceForecastData",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AnyScaleScalingPlannerFrontendService.UpdateScalingPlan",
    operationId: "UpdateScalingPlan",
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
 * Client for AWS Auto Scaling Plans.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AutoScalingPlansClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AutoScalingPlansClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://autoscaling-plans.${region}.amazonaws.com`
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

  private request<T>(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    return this.send<T>(operationId, TARGET_PATH(operationId), body, options);
  }

  private async send<T>(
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
        throw new AutoScalingPlansApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AutoScalingPlansApiError) {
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

  /** Creates a scaling plan. */
  createScalingPlan(
    body: CreateScalingPlanRequest,
    options?: RequestOptions
  ): Promise<CreateScalingPlanResponse> {
    return this.request<CreateScalingPlanResponse>("CreateScalingPlan", body, options);
  }

  /** Deletes the specified scaling plan. */
  deleteScalingPlan(
    body: DeleteScalingPlanRequest,
    options?: RequestOptions
  ): Promise<DeleteScalingPlanResponse> {
    return this.request<DeleteScalingPlanResponse>("DeleteScalingPlan", body, options);
  }

  /** Describes the scalable resources in the specified scaling plan. */
  describeScalingPlanResources(
    body: DescribeScalingPlanResourcesRequest,
    options?: RequestOptions
  ): Promise<DescribeScalingPlanResourcesResponse> {
    return this.request<DescribeScalingPlanResourcesResponse>(
      "DescribeScalingPlanResources",
      body,
      options
    );
  }

  /** Describes one or more of your scaling plans. */
  describeScalingPlans(
    body: DescribeScalingPlansRequest = {},
    options?: RequestOptions
  ): Promise<DescribeScalingPlansResponse> {
    return this.request<DescribeScalingPlansResponse>("DescribeScalingPlans", body, options);
  }

  /** Retrieves the forecast data for a scalable resource. */
  getScalingPlanResourceForecastData(
    body: GetScalingPlanResourceForecastDataRequest,
    options?: RequestOptions
  ): Promise<GetScalingPlanResourceForecastDataResponse> {
    return this.request<GetScalingPlanResourceForecastDataResponse>(
      "GetScalingPlanResourceForecastData",
      body,
      options
    );
  }

  /** Updates the specified scaling plan. */
  updateScalingPlan(
    body: UpdateScalingPlanRequest,
    options?: RequestOptions
  ): Promise<UpdateScalingPlanResponse> {
    return this.request<UpdateScalingPlanResponse>("UpdateScalingPlan", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: AutoScalingPlansClientConfig = {}
): AutoScalingPlansClient {
  return new AutoScalingPlansClient(config);
}
