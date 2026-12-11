/**
 * Zero-dependency TypeScript SDK for Amazon EMR (2009-03-31).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Amazon EMR speaks the AWS JSON 1.1 protocol: every
 * operation is a POST to the service root whose URL fragment carries an
 * `X-Amz-Target` selector, with an optional JSON request body.
 */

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

/** Configuration for {@link EmrClient}. */
export interface EmrClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class EmrApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "EmrApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_TARGET_PREFIX = "ElasticMapReduce";
export const DEFAULT_BASE_URL = `https://elasticmapreduce.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AddInstanceFleet",
  "AddInstanceGroups",
  "AddJobFlowSteps",
  "AddTags",
  "CancelSteps",
  "CreateSecurityConfiguration",
  "CreateStudio",
  "CreateStudioSessionMapping",
  "DeleteSecurityConfiguration",
  "DeleteStudio",
  "DeleteStudioSessionMapping",
  "DescribeCluster",
  "DescribeJobFlows",
  "DescribeNotebookExecution",
  "DescribeReleaseLabel",
  "DescribeSecurityConfiguration",
  "DescribeStep",
  "DescribeStudio",
  "GetAutoTerminationPolicy",
  "GetBlockPublicAccessConfiguration",
  "GetClusterSessionCredentials",
  "GetManagedScalingPolicy",
  "GetStudioSessionMapping",
  "ListBootstrapActions",
  "ListClusters",
  "ListInstanceFleets",
  "ListInstanceGroups",
  "ListInstances",
  "ListNotebookExecutions",
  "ListReleaseLabels",
  "ListSecurityConfigurations",
  "ListSteps",
  "ListStudioSessionMappings",
  "ListStudios",
  "ListSupportedInstanceTypes",
  "ModifyCluster",
  "ModifyInstanceFleet",
  "ModifyInstanceGroups",
  "PutAutoScalingPolicy",
  "PutAutoTerminationPolicy",
  "PutBlockPublicAccessConfiguration",
  "PutManagedScalingPolicy",
  "RemoveAutoScalingPolicy",
  "RemoveAutoTerminationPolicy",
  "RemoveManagedScalingPolicy",
  "RemoveTags",
  "RunJobFlow",
  "SetTerminationProtection",
  "SetVisibleToAllUsers",
  "StartNotebookExecution",
  "StopNotebookExecution",
  "TerminateJobFlows",
  "UpdateStudio",
  "UpdateStudioSessionMapping",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/**
 * Query parameters that the OpenAPI document declares for an operation. They
 * travel in the URL while the operation selector stays in the fragment.
 */
export const QUERY_PARAMS: Partial<Record<OperationId, readonly string[]>> = {
  ListBootstrapActions: ["Marker"],
  ListClusters: ["Marker"],
  ListInstanceFleets: ["Marker"],
  ListInstanceGroups: ["Marker"],
  ListInstances: ["Marker"],
  ListNotebookExecutions: ["Marker"],
  ListReleaseLabels: ["MaxResults", "NextToken"],
  ListSecurityConfigurations: ["Marker"],
  ListSteps: ["Marker"],
  ListStudioSessionMappings: ["Marker"],
  ListStudios: ["Marker"],
  ListSupportedInstanceTypes: ["Marker"],
};

/** Keeps the declared query parameters of `body` as URL-ready scalars. */
export function pickQuery(
  body: JsonObject,
  keys: readonly string[]
): Record<string, string | number | undefined> {
  const out: Record<string, string | number | undefined> = {};
  for (const key of keys) {
    const value = body[key];
    if (typeof value === "string" || typeof value === "number") {
      out[key] = value;
    }
  }
  return out;
}

function buildPath(
  operationId: string,
  query: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  const search = entries.length === 0 ? "" : `?${new URLSearchParams(entries).toString()}`;
  return `/${search}#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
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

// ---------------------------------------------------------------------------
// Request shapes (required members mirror the OpenAPI request schemas)
// ---------------------------------------------------------------------------

export interface AddInstanceFleetRequest extends JsonObject {
  ClusterId: string;
  InstanceFleet: JsonObject;
}

export interface AddInstanceGroupsRequest extends JsonObject {
  InstanceGroups: JsonObject[];
  JobFlowId: string;
}

export interface AddJobFlowStepsRequest extends JsonObject {
  JobFlowId: string;
  Steps: JsonObject[];
  ExecutionRoleArn?: string;
}

export interface AddTagsRequest extends JsonObject {
  ResourceId: string;
  Tags: Array<{ Key: string; Value?: string }>;
}

export interface CancelStepsRequest extends JsonObject {
  ClusterId: string;
  StepIds: string[];
  StepCancellationOption?: "SEND_INTERRUPT" | "TERMINATE_PROCESS";
}

export interface CreateSecurityConfigurationRequest extends JsonObject {
  Name: string;
  SecurityConfiguration: string;
}

export interface CreateStudioRequest extends JsonObject {
  Name: string;
  AuthMode: "SSO" | "IAM";
  VpcId: string;
  SubnetIds: string[];
  ServiceRole: string;
  WorkspaceSecurityGroupId: string;
  EngineSecurityGroupId: string;
  DefaultS3Location: string;
  Description?: string;
  UserRole?: string;
  IdpAuthUrl?: string;
  IdpRelayStateParameterName?: string;
  Tags?: Array<{ Key: string; Value?: string }>;
}

export interface CreateStudioSessionMappingRequest extends JsonObject {
  StudioId: string;
  IdentityType: "USER" | "GROUP";
  SessionPolicyArn: string;
  IdentityId?: string;
  IdentityName?: string;
}

export interface DeleteSecurityConfigurationRequest extends JsonObject {
  Name: string;
}

export interface DeleteStudioRequest extends JsonObject {
  StudioId: string;
}

export interface DeleteStudioSessionMappingRequest extends JsonObject {
  StudioId: string;
  IdentityType: "USER" | "GROUP";
  IdentityId?: string;
  IdentityName?: string;
}

export interface DescribeClusterRequest extends JsonObject {
  ClusterId: string;
}

export interface DescribeJobFlowsRequest extends JsonObject {
  CreatedAfter?: string;
  CreatedBefore?: string;
  JobFlowIds?: string[];
  JobFlowStates?: string[];
}

export interface DescribeNotebookExecutionRequest extends JsonObject {
  NotebookExecutionId: string;
}

export interface DescribeReleaseLabelRequest extends JsonObject {
  ReleaseLabel?: string;
  NextToken?: string;
  MaxResults?: number;
}

export interface DescribeSecurityConfigurationRequest extends JsonObject {
  Name: string;
}

export interface DescribeStepRequest extends JsonObject {
  ClusterId: string;
  StepId: string;
}

export interface DescribeStudioRequest extends JsonObject {
  StudioId: string;
}

export interface GetAutoTerminationPolicyRequest extends JsonObject {
  ClusterId: string;
}

export interface GetBlockPublicAccessConfigurationRequest extends JsonObject {}

export interface GetClusterSessionCredentialsRequest extends JsonObject {
  ClusterId: string;
  ExecutionRoleArn: string;
}

export interface GetManagedScalingPolicyRequest extends JsonObject {
  ClusterId: string;
}

export interface GetStudioSessionMappingRequest extends JsonObject {
  StudioId: string;
  IdentityType: "USER" | "GROUP";
  IdentityId?: string;
  IdentityName?: string;
}

export interface ListBootstrapActionsRequest extends JsonObject {
  ClusterId: string;
  Marker?: string;
}

export interface ListClustersRequest extends JsonObject {
  CreatedAfter?: string;
  CreatedBefore?: string;
  ClusterStates?: string[];
  Marker?: string;
}

export interface ListInstanceFleetsRequest extends JsonObject {
  ClusterId: string;
  Marker?: string;
}

export interface ListInstanceGroupsRequest extends JsonObject {
  ClusterId: string;
  Marker?: string;
}

export interface ListInstancesRequest extends JsonObject {
  ClusterId: string;
  InstanceGroupId?: string;
  InstanceGroupTypes?: string[];
  InstanceFleetId?: string;
  InstanceFleetType?: "MASTER" | "CORE" | "TASK";
  InstanceStates?: string[];
  Marker?: string;
}

export interface ListNotebookExecutionsRequest extends JsonObject {
  EditorId?: string;
  Status?: string;
  From?: string;
  To?: string;
  Marker?: string;
  ExecutionEngineId?: string;
}

export interface ListReleaseLabelsRequest extends JsonObject {
  Filters?: { Prefix?: string; Application?: string };
  NextToken?: string;
  MaxResults?: number;
}

export interface ListSecurityConfigurationsRequest extends JsonObject {
  Marker?: string;
}

export interface ListStepsRequest extends JsonObject {
  ClusterId: string;
  StepStates?: string[];
  StepIds?: string[];
  Marker?: string;
}

export interface ListStudioSessionMappingsRequest extends JsonObject {
  StudioId?: string;
  IdentityType?: "USER" | "GROUP";
  Marker?: string;
}

export interface ListStudiosRequest extends JsonObject {
  Marker?: string;
}

export interface ListSupportedInstanceTypesRequest extends JsonObject {
  ReleaseLabel: string;
  Marker?: string;
}

export interface ModifyClusterRequest extends JsonObject {
  ClusterId: string;
  StepConcurrencyLevel?: number;
}

export interface ModifyInstanceFleetRequest extends JsonObject {
  ClusterId: string;
  InstanceFleet: JsonObject;
}

export interface ModifyInstanceGroupsRequest extends JsonObject {
  ClusterId?: string;
  InstanceGroups?: JsonObject[];
}

export interface PutAutoScalingPolicyRequest extends JsonObject {
  ClusterId: string;
  InstanceGroupId: string;
  AutoScalingPolicy: JsonObject;
}

export interface PutAutoTerminationPolicyRequest extends JsonObject {
  ClusterId: string;
  AutoTerminationPolicy?: JsonObject;
}

export interface PutBlockPublicAccessConfigurationRequest extends JsonObject {
  BlockPublicAccessConfiguration: JsonObject;
}

export interface PutManagedScalingPolicyRequest extends JsonObject {
  ClusterId: string;
  ManagedScalingPolicy: JsonObject;
}

export interface RemoveAutoScalingPolicyRequest extends JsonObject {
  ClusterId: string;
  InstanceGroupId: string;
}

export interface RemoveAutoTerminationPolicyRequest extends JsonObject {
  ClusterId: string;
}

export interface RemoveManagedScalingPolicyRequest extends JsonObject {
  ClusterId: string;
}

export interface RemoveTagsRequest extends JsonObject {
  ResourceId: string;
  TagKeys: string[];
}

export interface RunJobFlowRequest extends JsonObject {
  Name: string;
  Instances: JsonObject;
  LogUri?: string;
  ReleaseLabel?: string;
  Steps?: JsonObject[];
  Applications?: JsonObject[];
  Tags?: Array<{ Key: string; Value?: string }>;
  ServiceRole?: string;
  JobFlowRole?: string;
  VisibleToAllUsers?: boolean;
}

export interface SetTerminationProtectionRequest extends JsonObject {
  JobFlowIds: string[];
  TerminationProtected: boolean;
}

export interface SetVisibleToAllUsersRequest extends JsonObject {
  JobFlowIds: string[];
  VisibleToAllUsers: boolean;
}

export interface StartNotebookExecutionRequest extends JsonObject {
  ExecutionEngine: JsonObject;
  ServiceRole: string;
  EditorId?: string;
  RelativePath?: string;
  NotebookExecutionName?: string;
  NotebookParams?: string;
  NotebookInstanceSecurityGroupId?: string;
  Tags?: Array<{ Key: string; Value?: string }>;
  NotebookS3Location?: JsonObject;
  OutputNotebookS3Location?: JsonObject;
  OutputNotebookFormat?: "HTML";
  EnvironmentVariables?: Record<string, string>;
}

export interface StopNotebookExecutionRequest extends JsonObject {
  NotebookExecutionId: string;
}

export interface TerminateJobFlowsRequest extends JsonObject {
  JobFlowIds: string[];
}

export interface UpdateStudioRequest extends JsonObject {
  StudioId: string;
  Name?: string;
  Description?: string;
  SubnetIds?: string[];
  DefaultS3Location?: string;
}

export interface UpdateStudioSessionMappingRequest extends JsonObject {
  StudioId: string;
  IdentityType: "USER" | "GROUP";
  SessionPolicyArn: string;
  IdentityId?: string;
  IdentityName?: string;
}

/** Response of RunJobFlow. */
export interface RunJobFlowResponse extends JsonObject {
  JobFlowId?: string;
  ClusterArn?: string;
}

/** Response of DescribeCluster. */
export interface DescribeClusterResponse extends JsonObject {
  Cluster?: JsonObject;
}

/** Response of ListClusters. */
export interface ListClustersResponse extends JsonObject {
  Clusters?: JsonObject[];
  Marker?: string;
}

/**
 * Client for Amazon EMR.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class EmrClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EmrClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://elasticmapreduce.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return operationPath(operationId);
  }

  /**
   * Sends one operation and returns its parsed JSON response.
   *
   * Retries idempotent-safe transport failures (429/5xx and network errors)
   * with exponential backoff, honouring `Retry-After` when present.
   */
  async invoke<T = JsonObject>(
    operationId: OperationId,
    body?: JsonObject,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const url = this.buildUrl(buildPath(operationId, query ?? {}));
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
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new EmrApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof EmrApiError || external?.aborted === true) {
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

  /** Adds an instance fleet to a running cluster. */
  addInstanceFleet(body: AddInstanceFleetRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("AddInstanceFleet", body, options);
  }

  /** Adds one or more instance groups to a running cluster. */
  addInstanceGroups(
    body: AddInstanceGroupsRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("AddInstanceGroups", body, options);
  }

  /** Adds new steps to a running cluster. */
  addJobFlowSteps(body: AddJobFlowStepsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("AddJobFlowSteps", body, options);
  }

  /** Adds tags to an Amazon EMR resource. */
  addTags(body: AddTagsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("AddTags", body, options);
  }

  /** Cancels pending steps in a running cluster. */
  cancelSteps(body: CancelStepsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CancelSteps", body, options);
  }

  /** Creates a security configuration. */
  createSecurityConfiguration(
    body: CreateSecurityConfigurationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("CreateSecurityConfiguration", body, options);
  }

  /** Creates a new Amazon EMR Studio. */
  createStudio(body: CreateStudioRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("CreateStudio", body, options);
  }

  /** Maps a user or group to a Studio with a session policy. */
  createStudioSessionMapping(
    body: CreateStudioSessionMappingRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("CreateStudioSessionMapping", body, options);
  }

  /** Deletes a security configuration. */
  deleteSecurityConfiguration(
    body: DeleteSecurityConfigurationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DeleteSecurityConfiguration", body, options);
  }

  /** Removes a Studio from the metadata store. */
  deleteStudio(body: DeleteStudioRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DeleteStudio", body, options);
  }

  /** Removes a user or group from a Studio. */
  deleteStudioSessionMapping(
    body: DeleteStudioSessionMappingRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DeleteStudioSessionMapping", body, options);
  }

  /** Provides cluster-level details. */
  describeCluster(
    body: DescribeClusterRequest,
    options?: RequestOptions
  ): Promise<DescribeClusterResponse> {
    return this.invoke<DescribeClusterResponse>("DescribeCluster", body, options);
  }

  /** Lists job flows matching the supplied filters (deprecated API). */
  describeJobFlows(
    body: DescribeJobFlowsRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeJobFlows", body, options);
  }

  /** Provides details of a notebook execution. */
  describeNotebookExecution(
    body: DescribeNotebookExecutionRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeNotebookExecution", body, options);
  }

  /** Provides Amazon EMR release label details. */
  describeReleaseLabel(
    body: DescribeReleaseLabelRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeReleaseLabel", body, options);
  }

  /** Returns the configuration JSON of a security configuration. */
  describeSecurityConfiguration(
    body: DescribeSecurityConfigurationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("DescribeSecurityConfiguration", body, options);
  }

  /** Provides more detail about a cluster step. */
  describeStep(body: DescribeStepRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeStep", body, options);
  }

  /** Returns details for the specified Studio. */
  describeStudio(body: DescribeStudioRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("DescribeStudio", body, options);
  }

  /** Returns the auto-termination policy of a cluster. */
  getAutoTerminationPolicy(
    body: GetAutoTerminationPolicyRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetAutoTerminationPolicy", body, options);
  }

  /** Returns the account-wide block public access configuration. */
  getBlockPublicAccessConfiguration(
    body: GetBlockPublicAccessConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetBlockPublicAccessConfiguration", body, options);
  }

  /** Returns temporary credentials for cluster endpoints. */
  getClusterSessionCredentials(
    body: GetClusterSessionCredentialsRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetClusterSessionCredentials", body, options);
  }

  /** Fetches the managed scaling policy of a cluster. */
  getManagedScalingPolicy(
    body: GetManagedScalingPolicyRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetManagedScalingPolicy", body, options);
  }

  /** Fetches a Studio session mapping. */
  getStudioSessionMapping(
    body: GetStudioSessionMappingRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("GetStudioSessionMapping", body, options);
  }

  /** Lists bootstrap actions of a cluster. */
  listBootstrapActions(
    body: ListBootstrapActionsRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListBootstrapActions", body, options, pickQuery(body, ["Marker"]));
  }

  /** Lists clusters visible to the account. */
  listClusters(
    body: ListClustersRequest = {},
    options?: RequestOptions
  ): Promise<ListClustersResponse> {
    return this.invoke<ListClustersResponse>("ListClusters", body, options, pickQuery(body, ["Marker"]));
  }

  /** Lists instance fleets of a cluster. */
  listInstanceFleets(
    body: ListInstanceFleetsRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListInstanceFleets", body, options, pickQuery(body, ["Marker"]));
  }

  /** Lists instance groups of a cluster. */
  listInstanceGroups(
    body: ListInstanceGroupsRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListInstanceGroups", body, options, pickQuery(body, ["Marker"]));
  }

  /** Lists instances of a cluster. */
  listInstances(body: ListInstancesRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListInstances", body, options, pickQuery(body, ["Marker"]));
  }

  /** Lists notebook executions. */
  listNotebookExecutions(
    body: ListNotebookExecutionsRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ListNotebookExecutions", body, options, pickQuery(body, ["Marker"]));
  }

  /** Lists release labels of Amazon EMR services. */
  listReleaseLabels(
    body: ListReleaseLabelsRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke(
      "ListReleaseLabels",
      body,
      options,
      pickQuery(body, ["MaxResults", "NextToken"])
    );
  }

  /** Lists security configurations visible to the account. */
  listSecurityConfigurations(
    body: ListSecurityConfigurationsRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke(
      "ListSecurityConfigurations",
      body,
      options,
      pickQuery(body, ["Marker"])
    );
  }

  /** Lists steps of a cluster. */
  listSteps(body: ListStepsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListSteps", body, options, pickQuery(body, ["Marker"]));
  }

  /** Lists Studio session mappings. */
  listStudioSessionMappings(
    body: ListStudioSessionMappingsRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke(
      "ListStudioSessionMappings",
      body,
      options,
      pickQuery(body, ["Marker"])
    );
  }

  /** Lists Studios associated with the account. */
  listStudios(body: ListStudiosRequest = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ListStudios", body, options, pickQuery(body, ["Marker"]));
  }

  /** Lists instance types supported by a release label. */
  listSupportedInstanceTypes(
    body: ListSupportedInstanceTypesRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke(
      "ListSupportedInstanceTypes",
      body,
      options,
      pickQuery(body, ["Marker"])
    );
  }

  /** Modifies the step concurrency level of a cluster. */
  modifyCluster(body: ModifyClusterRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("ModifyCluster", body, options);
  }

  /** Modifies target capacities of an instance fleet. */
  modifyInstanceFleet(
    body: ModifyInstanceFleetRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ModifyInstanceFleet", body, options);
  }

  /** Modifies node counts and settings of instance groups. */
  modifyInstanceGroups(
    body: ModifyInstanceGroupsRequest = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("ModifyInstanceGroups", body, options);
  }

  /** Creates or updates an automatic scaling policy. */
  putAutoScalingPolicy(
    body: PutAutoScalingPolicyRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("PutAutoScalingPolicy", body, options);
  }

  /** Creates or updates an auto-termination policy. */
  putAutoTerminationPolicy(
    body: PutAutoTerminationPolicyRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("PutAutoTerminationPolicy", body, options);
  }

  /** Creates or updates the block public access configuration. */
  putBlockPublicAccessConfiguration(
    body: PutBlockPublicAccessConfigurationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("PutBlockPublicAccessConfiguration", body, options);
  }

  /** Creates or updates a managed scaling policy. */
  putManagedScalingPolicy(
    body: PutManagedScalingPolicyRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("PutManagedScalingPolicy", body, options);
  }

  /** Removes an automatic scaling policy. */
  removeAutoScalingPolicy(
    body: RemoveAutoScalingPolicyRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("RemoveAutoScalingPolicy", body, options);
  }

  /** Removes an auto-termination policy. */
  removeAutoTerminationPolicy(
    body: RemoveAutoTerminationPolicyRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("RemoveAutoTerminationPolicy", body, options);
  }

  /** Removes a managed scaling policy. */
  removeManagedScalingPolicy(
    body: RemoveManagedScalingPolicyRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("RemoveManagedScalingPolicy", body, options);
  }

  /** Removes tags from an Amazon EMR resource. */
  removeTags(body: RemoveTagsRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("RemoveTags", body, options);
  }

  /** Creates and starts a new cluster (job flow). */
  runJobFlow(body: RunJobFlowRequest, options?: RequestOptions): Promise<RunJobFlowResponse> {
    return this.invoke<RunJobFlowResponse>("RunJobFlow", body, options);
  }

  /** Locks or unlocks cluster termination. */
  setTerminationProtection(
    body: SetTerminationProtectionRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("SetTerminationProtection", body, options);
  }

  /** Sets the VisibleToAllUsers value of a cluster. */
  setVisibleToAllUsers(
    body: SetVisibleToAllUsersRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("SetVisibleToAllUsers", body, options);
  }

  /** Starts a notebook execution. */
  startNotebookExecution(
    body: StartNotebookExecutionRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("StartNotebookExecution", body, options);
  }

  /** Stops a notebook execution. */
  stopNotebookExecution(
    body: StopNotebookExecutionRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("StopNotebookExecution", body, options);
  }

  /** Shuts down clusters (job flows). */
  terminateJobFlows(
    body: TerminateJobFlowsRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("TerminateJobFlows", body, options);
  }

  /** Updates a Studio configuration. */
  updateStudio(body: UpdateStudioRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.invoke("UpdateStudio", body, options);
  }

  /** Updates a Studio session mapping. */
  updateStudioSessionMapping(
    body: UpdateStudioSessionMappingRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.invoke("UpdateStudioSessionMapping", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EmrClientConfig = {}): EmrClient {
  return new EmrClient(config);
}
