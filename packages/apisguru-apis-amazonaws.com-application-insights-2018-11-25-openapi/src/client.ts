/**
 * Zero-dependency TypeScript SDK for Amazon CloudWatch Application Insights
 * (2018-11-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-application-insights-2018-11-25-openapi.json`.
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

/** Configuration for {@link ApplicationInsightsClient}. */
export interface ApplicationInsightsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ApplicationInsightsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApplicationInsightsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://applicationinsights.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "EC2WindowsBarleyService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Resource group name identifying an application. */
export type ResourceGroupName = string;
/** Component name, either a plain name or a resource ARN. */
export type ComponentName = string;
/** Stack tier of a component or workload. */
export type Tier = string;
/** Escaped JSON configuration document. */
export type ComponentConfiguration = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Amazon Resource Name. */
export type AmazonResourceName = string;
/** List of resource ARNs grouped into a component. */
export type ResourceList = string[];
/** A tag key/value pair. */
export interface Tag {
  Key: string;
  Value: string;
}
/** List of tags. */
export type TagList = Tag[];
/** Workload configuration document. */
export interface WorkloadConfiguration extends JsonObject {
  WorkloadName?: string;
  Tier?: Tier;
  Configuration?: ComponentConfiguration;
}

export interface AddWorkloadRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  WorkloadConfiguration: WorkloadConfiguration;
}

export interface CreateApplicationRequest extends JsonObject {
  ResourceGroupName?: ResourceGroupName;
  OpsCenterEnabled?: boolean;
  CWEMonitorEnabled?: boolean;
  OpsItemSNSTopicArn?: string;
  Tags?: TagList;
  AutoConfigEnabled?: boolean;
  AutoCreate?: boolean;
  GroupingType?: "ACCOUNT_BASED";
}

export interface CreateComponentRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  ResourceList: ResourceList;
}

export interface CreateLogPatternRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  PatternSetName: string;
  PatternName: string;
  Pattern: string;
  Rank: number;
}

export interface DeleteApplicationRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
}

export interface DeleteComponentRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
}

export interface DeleteLogPatternRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  PatternSetName: string;
  PatternName: string;
}

export interface DescribeApplicationRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  AccountId?: string;
}

export interface DescribeComponentRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  AccountId?: string;
}

export interface DescribeComponentConfigurationRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  AccountId?: string;
}

export interface DescribeComponentConfigurationRecommendationRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  Tier: Tier;
  RecommendationType?: "INFRA_ONLY" | "WORKLOAD_ONLY" | "ALL";
}

export interface DescribeLogPatternRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  PatternSetName: string;
  PatternName: string;
  AccountId?: string;
}

export interface DescribeObservationRequest extends JsonObject {
  ObservationId: string;
  AccountId?: string;
}

export interface DescribeProblemRequest extends JsonObject {
  ProblemId: string;
  AccountId?: string;
}

export interface DescribeProblemObservationsRequest extends JsonObject {
  ProblemId: string;
  AccountId?: string;
}

export interface DescribeWorkloadRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  WorkloadId: string;
  AccountId?: string;
}

export interface ListApplicationsRequest extends JsonObject {
  MaxResults?: number;
  NextToken?: PaginationToken;
  AccountId?: string;
}

export interface ListComponentsRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  MaxResults?: number;
  NextToken?: PaginationToken;
  AccountId?: string;
}

export interface ListConfigurationHistoryRequest extends JsonObject {
  ResourceGroupName?: ResourceGroupName;
  StartTime?: string;
  EndTime?: string;
  EventStatus?: "INFO" | "WARN" | "ERROR";
  MaxResults?: number;
  NextToken?: PaginationToken;
  AccountId?: string;
}

export interface ListLogPatternSetsRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  MaxResults?: number;
  NextToken?: PaginationToken;
  AccountId?: string;
}

export interface ListLogPatternsRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  PatternSetName?: string;
  MaxResults?: number;
  NextToken?: PaginationToken;
  AccountId?: string;
}

export interface ListProblemsRequest extends JsonObject {
  AccountId?: string;
  ResourceGroupName?: ResourceGroupName;
  StartTime?: string;
  EndTime?: string;
  MaxResults?: number;
  NextToken?: PaginationToken;
  ComponentName?: ComponentName;
  Visibility?: "IGNORED" | "VISIBLE";
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
}

export interface ListWorkloadsRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  MaxResults?: number;
  NextToken?: PaginationToken;
  AccountId?: string;
}

export interface RemoveWorkloadRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  WorkloadId: string;
}

export interface TagResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
  Tags: TagList;
}

export interface UntagResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
  TagKeys: string[];
}

export interface UpdateApplicationRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  OpsCenterEnabled?: boolean;
  CWEMonitorEnabled?: boolean;
  OpsItemSNSTopicArn?: string;
  RemoveSNSTopic?: boolean;
  AutoConfigEnabled?: boolean;
}

export interface UpdateComponentRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  NewComponentName?: ComponentName;
  ResourceList?: ResourceList;
}

export interface UpdateComponentConfigurationRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  Monitor?: boolean;
  Tier?: Tier;
  ComponentConfiguration?: ComponentConfiguration;
  AutoConfigEnabled?: boolean;
}

export interface UpdateLogPatternRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  PatternSetName: string;
  PatternName: string;
  Pattern?: string;
  Rank?: number;
}

export interface UpdateProblemRequest extends JsonObject {
  ProblemId: string;
  UpdateStatus?: "RESOLVED";
  Visibility?: "IGNORED" | "VISIBLE";
}

export interface UpdateWorkloadRequest extends JsonObject {
  ResourceGroupName: ResourceGroupName;
  ComponentName: ComponentName;
  WorkloadId?: string;
  WorkloadConfiguration: WorkloadConfiguration;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.AddWorkload", operationId: "AddWorkload" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.CreateApplication", operationId: "CreateApplication" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.CreateComponent", operationId: "CreateComponent" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.CreateLogPattern", operationId: "CreateLogPattern" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DeleteApplication", operationId: "DeleteApplication" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DeleteComponent", operationId: "DeleteComponent" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DeleteLogPattern", operationId: "DeleteLogPattern" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DescribeApplication", operationId: "DescribeApplication" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DescribeComponent", operationId: "DescribeComponent" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DescribeComponentConfiguration", operationId: "DescribeComponentConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DescribeComponentConfigurationRecommendation", operationId: "DescribeComponentConfigurationRecommendation" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DescribeLogPattern", operationId: "DescribeLogPattern" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DescribeObservation", operationId: "DescribeObservation" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DescribeProblem", operationId: "DescribeProblem" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DescribeProblemObservations", operationId: "DescribeProblemObservations" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.DescribeWorkload", operationId: "DescribeWorkload" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.ListApplications", operationId: "ListApplications" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.ListComponents", operationId: "ListComponents" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.ListConfigurationHistory", operationId: "ListConfigurationHistory" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.ListLogPatternSets", operationId: "ListLogPatternSets" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.ListLogPatterns", operationId: "ListLogPatterns" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.ListProblems", operationId: "ListProblems" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.ListTagsForResource", operationId: "ListTagsForResource" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.ListWorkloads", operationId: "ListWorkloads" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.RemoveWorkload", operationId: "RemoveWorkload" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.TagResource", operationId: "TagResource" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.UntagResource", operationId: "UntagResource" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.UpdateApplication", operationId: "UpdateApplication" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.UpdateComponent", operationId: "UpdateComponent" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.UpdateComponentConfiguration", operationId: "UpdateComponentConfiguration" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.UpdateLogPattern", operationId: "UpdateLogPattern" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.UpdateProblem", operationId: "UpdateProblem" },
  { method: "POST", path: "/#X-Amz-Target=EC2WindowsBarleyService.UpdateWorkload", operationId: "UpdateWorkload" },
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
 * Client for Amazon CloudWatch Application Insights.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ApplicationInsightsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ApplicationInsightsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://applicationinsights.${region}.amazonaws.com`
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
        throw new ApplicationInsightsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ApplicationInsightsApiError) {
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

  /** Adds a workload to a component. Each component can have at most five workloads. */
  addWorkload(body: AddWorkloadRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("AddWorkload", `/#X-Amz-Target=${TARGET_PREFIX}.AddWorkload`, body, options);
  }

  /** Adds an application that is created from a resource group. */
  createApplication(body: CreateApplicationRequest = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateApplication", `/#X-Amz-Target=${TARGET_PREFIX}.CreateApplication`, body, options);
  }

  /** Creates a custom component by grouping similar standalone instances to monitor. */
  createComponent(body: CreateComponentRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateComponent", `/#X-Amz-Target=${TARGET_PREFIX}.CreateComponent`, body, options);
  }

  /** Adds a log pattern to a LogPatternSet. */
  createLogPattern(body: CreateLogPatternRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("CreateLogPattern", `/#X-Amz-Target=${TARGET_PREFIX}.CreateLogPattern`, body, options);
  }

  /** Removes the specified application from monitoring. Does not delete the application. */
  deleteApplication(body: DeleteApplicationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteApplication", `/#X-Amz-Target=${TARGET_PREFIX}.DeleteApplication`, body, options);
  }

  /** Ungroups a custom component, removing its monitors and reverting instances to standalone. */
  deleteComponent(body: DeleteComponentRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteComponent", `/#X-Amz-Target=${TARGET_PREFIX}.DeleteComponent`, body, options);
  }

  /** Removes the specified log pattern from a LogPatternSet. */
  deleteLogPattern(body: DeleteLogPatternRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DeleteLogPattern", `/#X-Amz-Target=${TARGET_PREFIX}.DeleteLogPattern`, body, options);
  }

  /** Describes the application. */
  describeApplication(body: DescribeApplicationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeApplication", `/#X-Amz-Target=${TARGET_PREFIX}.DescribeApplication`, body, options);
  }

  /** Describes a component and lists the resources grouped together in it. */
  describeComponent(body: DescribeComponentRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeComponent", `/#X-Amz-Target=${TARGET_PREFIX}.DescribeComponent`, body, options);
  }

  /** Describes the monitoring configuration of the component. */
  describeComponentConfiguration(
    body: DescribeComponentConfigurationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "DescribeComponentConfiguration",
      `/#X-Amz-Target=${TARGET_PREFIX}.DescribeComponentConfiguration`,
      body,
      options
    );
  }

  /** Describes the recommended monitoring configuration of the component. */
  describeComponentConfigurationRecommendation(
    body: DescribeComponentConfigurationRecommendationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "DescribeComponentConfigurationRecommendation",
      `/#X-Amz-Target=${TARGET_PREFIX}.DescribeComponentConfigurationRecommendation`,
      body,
      options
    );
  }

  /** Describes a specific log pattern from a LogPatternSet. */
  describeLogPattern(body: DescribeLogPatternRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeLogPattern", `/#X-Amz-Target=${TARGET_PREFIX}.DescribeLogPattern`, body, options);
  }

  /** Describes an anomaly or error with the application. */
  describeObservation(body: DescribeObservationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeObservation", `/#X-Amz-Target=${TARGET_PREFIX}.DescribeObservation`, body, options);
  }

  /** Describes an application problem. */
  describeProblem(body: DescribeProblemRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeProblem", `/#X-Amz-Target=${TARGET_PREFIX}.DescribeProblem`, body, options);
  }

  /** Describes the anomalies or errors associated with the problem. */
  describeProblemObservations(
    body: DescribeProblemObservationsRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "DescribeProblemObservations",
      `/#X-Amz-Target=${TARGET_PREFIX}.DescribeProblemObservations`,
      body,
      options
    );
  }

  /** Describes a workload and its configuration. */
  describeWorkload(body: DescribeWorkloadRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DescribeWorkload", `/#X-Amz-Target=${TARGET_PREFIX}.DescribeWorkload`, body, options);
  }

  /** Lists the IDs of the applications that you are monitoring. */
  listApplications(body: ListApplicationsRequest = {}, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(`/#X-Amz-Target=${TARGET_PREFIX}.ListApplications`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListApplications", path, body, options);
  }

  /** Lists the auto-grouped, standalone, and custom components of the application. */
  listComponents(body: ListComponentsRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(`/#X-Amz-Target=${TARGET_PREFIX}.ListComponents`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListComponents", path, body, options);
  }

  /** Lists the INFO, WARN, and ERROR events for periodic configuration updates. */
  listConfigurationHistory(
    body: ListConfigurationHistoryRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(`/#X-Amz-Target=${TARGET_PREFIX}.ListConfigurationHistory`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListConfigurationHistory", path, body, options);
  }

  /** Lists the log pattern sets in the specific application. */
  listLogPatternSets(body: ListLogPatternSetsRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(`/#X-Amz-Target=${TARGET_PREFIX}.ListLogPatternSets`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListLogPatternSets", path, body, options);
  }

  /** Lists the log patterns in the specific LogPatternSet. */
  listLogPatterns(body: ListLogPatternsRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(`/#X-Amz-Target=${TARGET_PREFIX}.ListLogPatterns`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListLogPatterns", path, body, options);
  }

  /** Lists the problems with your application. */
  listProblems(body: ListProblemsRequest = {}, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(`/#X-Amz-Target=${TARGET_PREFIX}.ListProblems`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListProblems", path, body, options);
  }

  /** Retrieves the tags associated with a specified application. */
  listTagsForResource(body: ListTagsForResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("ListTagsForResource", `/#X-Amz-Target=${TARGET_PREFIX}.ListTagsForResource`, body, options);
  }

  /** Lists the workloads that are configured on a given component. */
  listWorkloads(body: ListWorkloadsRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(`/#X-Amz-Target=${TARGET_PREFIX}.ListWorkloads`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("ListWorkloads", path, body, options);
  }

  /** Remove workload from a component. */
  removeWorkload(body: RemoveWorkloadRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("RemoveWorkload", `/#X-Amz-Target=${TARGET_PREFIX}.RemoveWorkload`, body, options);
  }

  /** Adds one or more tags (keys and values) to a specified application. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("TagResource", `/#X-Amz-Target=${TARGET_PREFIX}.TagResource`, body, options);
  }

  /** Removes one or more tags (keys and values) from a specified application. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UntagResource", `/#X-Amz-Target=${TARGET_PREFIX}.UntagResource`, body, options);
  }

  /** Updates the application. */
  updateApplication(body: UpdateApplicationRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateApplication", `/#X-Amz-Target=${TARGET_PREFIX}.UpdateApplication`, body, options);
  }

  /** Updates the custom component name and/or the list of resources that make up the component. */
  updateComponent(body: UpdateComponentRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateComponent", `/#X-Amz-Target=${TARGET_PREFIX}.UpdateComponent`, body, options);
  }

  /** Updates the monitoring configurations for the component. */
  updateComponentConfiguration(
    body: UpdateComponentConfigurationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "UpdateComponentConfiguration",
      `/#X-Amz-Target=${TARGET_PREFIX}.UpdateComponentConfiguration`,
      body,
      options
    );
  }

  /** Adds a log pattern to a LogPatternSet. */
  updateLogPattern(body: UpdateLogPatternRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateLogPattern", `/#X-Amz-Target=${TARGET_PREFIX}.UpdateLogPattern`, body, options);
  }

  /** Updates the visibility of the problem or specifies the problem as RESOLVED. */
  updateProblem(body: UpdateProblemRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateProblem", `/#X-Amz-Target=${TARGET_PREFIX}.UpdateProblem`, body, options);
  }

  /** Adds a workload to a component. Each component can have at most five workloads. */
  updateWorkload(body: UpdateWorkloadRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request("UpdateWorkload", `/#X-Amz-Target=${TARGET_PREFIX}.UpdateWorkload`, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ApplicationInsightsClientConfig = {}
): ApplicationInsightsClient {
  return new ApplicationInsightsClient(config);
}
