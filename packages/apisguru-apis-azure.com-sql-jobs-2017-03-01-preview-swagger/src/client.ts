/**
 * Zero-dependency TypeScript SDK for the Azure SQL elastic jobs management API
 * (`apisguru-apis-azure.com-sql-jobs-2017-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const AGENT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/jobAgents/{jobAgentName}";
const JOB_PATH = `${AGENT_PATH}/jobs/{jobName}`;
const EXECUTION_PATH = `${JOB_PATH}/executions/{jobExecutionId}`;
const STEP_EXECUTION_PATH = `${EXECUTION_PATH}/steps/{stepName}`;

/** 100% of the operations defined in the Azure SQL jobs OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/jobAgents",
    operationId: "JobAgents_ListByServer",
  },
  { method: "DELETE", path: AGENT_PATH, operationId: "JobAgents_Delete" },
  { method: "GET", path: AGENT_PATH, operationId: "JobAgents_Get" },
  { method: "PATCH", path: AGENT_PATH, operationId: "JobAgents_Update" },
  { method: "PUT", path: AGENT_PATH, operationId: "JobAgents_CreateOrUpdate" },
  { method: "GET", path: `${AGENT_PATH}/credentials`, operationId: "JobCredentials_ListByAgent" },
  {
    method: "DELETE",
    path: `${AGENT_PATH}/credentials/{credentialName}`,
    operationId: "JobCredentials_Delete",
  },
  { method: "GET", path: `${AGENT_PATH}/credentials/{credentialName}`, operationId: "JobCredentials_Get" },
  {
    method: "PUT",
    path: `${AGENT_PATH}/credentials/{credentialName}`,
    operationId: "JobCredentials_CreateOrUpdate",
  },
  { method: "GET", path: `${AGENT_PATH}/executions`, operationId: "JobExecutions_ListByAgent" },
  { method: "GET", path: `${AGENT_PATH}/jobs`, operationId: "Jobs_ListByAgent" },
  { method: "DELETE", path: JOB_PATH, operationId: "Jobs_Delete" },
  { method: "GET", path: JOB_PATH, operationId: "Jobs_Get" },
  { method: "PUT", path: JOB_PATH, operationId: "Jobs_CreateOrUpdate" },
  { method: "GET", path: `${JOB_PATH}/executions`, operationId: "JobExecutions_ListByJob" },
  { method: "GET", path: EXECUTION_PATH, operationId: "JobExecutions_Get" },
  { method: "PUT", path: EXECUTION_PATH, operationId: "JobExecutions_CreateOrUpdate" },
  { method: "POST", path: `${EXECUTION_PATH}/cancel`, operationId: "JobExecutions_Cancel" },
  { method: "GET", path: `${EXECUTION_PATH}/steps`, operationId: "JobStepExecutions_ListByJobExecution" },
  { method: "GET", path: STEP_EXECUTION_PATH, operationId: "JobStepExecutions_Get" },
  { method: "GET", path: `${STEP_EXECUTION_PATH}/targets`, operationId: "JobTargetExecutions_ListByStep" },
  {
    method: "GET",
    path: `${STEP_EXECUTION_PATH}/targets/{targetId}`,
    operationId: "JobTargetExecutions_Get",
  },
  { method: "GET", path: `${EXECUTION_PATH}/targets`, operationId: "JobTargetExecutions_ListByJobExecution" },
  { method: "POST", path: `${JOB_PATH}/start`, operationId: "JobExecutions_Create" },
  { method: "GET", path: `${JOB_PATH}/steps`, operationId: "JobSteps_ListByJob" },
  { method: "DELETE", path: `${JOB_PATH}/steps/{stepName}`, operationId: "JobSteps_Delete" },
  { method: "GET", path: `${JOB_PATH}/steps/{stepName}`, operationId: "JobSteps_Get" },
  { method: "PUT", path: `${JOB_PATH}/steps/{stepName}`, operationId: "JobSteps_CreateOrUpdate" },
  { method: "GET", path: `${JOB_PATH}/versions`, operationId: "JobVersions_ListByJob" },
  { method: "GET", path: `${JOB_PATH}/versions/{jobVersion}`, operationId: "JobVersions_Get" },
  { method: "GET", path: `${JOB_PATH}/versions/{jobVersion}/steps`, operationId: "JobSteps_ListByVersion" },
  {
    method: "GET",
    path: `${JOB_PATH}/versions/{jobVersion}/steps/{stepName}`,
    operationId: "JobSteps_GetByVersion",
  },
  { method: "GET", path: `${AGENT_PATH}/targetGroups`, operationId: "JobTargetGroups_ListByAgent" },
  { method: "DELETE", path: `${AGENT_PATH}/targetGroups/{targetGroupName}`, operationId: "JobTargetGroups_Delete" },
  { method: "GET", path: `${AGENT_PATH}/targetGroups/{targetGroupName}`, operationId: "JobTargetGroups_Get" },
  {
    method: "PUT",
    path: `${AGENT_PATH}/targetGroups/{targetGroupName}`,
    operationId: "JobTargetGroups_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common ARM resource envelope. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An ARM Resource SKU. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Properties of a job agent. */
export interface JobAgentProperties {
  readonly databaseId?: string;
  readonly state?: string;
}

/** An Azure SQL job agent. */
export interface JobAgent extends ArmResource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku?: Sku;
  readonly properties?: JobAgentProperties;
}

/** An update to an Azure SQL job agent. */
export interface JobAgentUpdate {
  readonly tags?: Readonly<Record<string, string>>;
}

/** A list of Azure SQL job agents. */
export interface JobAgentListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobAgent[];
}

/** Properties of a job credential. */
export interface JobCredentialProperties {
  readonly username?: string;
  readonly password?: string;
}

/** A stored credential used by a job to connect to target databases. */
export interface JobCredential extends ArmResource {
  readonly properties?: JobCredentialProperties;
}

/** A list of job credentials. */
export interface JobCredentialListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobCredential[];
}

/** Scheduling properties of a job. */
export interface JobSchedule {
  readonly enabled?: boolean;
  readonly endTime?: string;
  readonly interval?: string;
  readonly startTime?: string;
  readonly type?: string;
}

/** Properties of a job. */
export interface JobProperties {
  readonly description?: string;
  readonly schedule?: JobSchedule;
  readonly version?: number;
}

/** A job. */
export interface Job extends ArmResource {
  readonly properties?: JobProperties;
}

/** A list of jobs. */
export interface JobListResult {
  readonly nextLink?: string;
  readonly value?: readonly Job[];
}

/** The target that a job execution is executed on. */
export interface JobExecutionTarget {
  readonly databaseName?: string;
  readonly serverName?: string;
  readonly type?: string;
}

/** Properties for an elastic job execution. */
export interface JobExecutionProperties {
  readonly createTime?: string;
  readonly currentAttemptStartTime?: string;
  readonly currentAttempts?: number;
  readonly endTime?: string;
  readonly jobExecutionId?: string;
  readonly jobVersion?: number;
  readonly lastMessage?: string;
  readonly lifecycle?: string;
  readonly provisioningState?: string;
  readonly startTime?: string;
  readonly stepId?: number;
  readonly stepName?: string;
  readonly target?: JobExecutionTarget;
}

/** An execution of a job. */
export interface JobExecution extends ArmResource {
  readonly properties?: JobExecutionProperties;
}

/** A list of job executions. */
export interface JobExecutionListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobExecution[];
}

/** The action to be executed by a job step. */
export interface JobStepAction {
  readonly source?: string;
  readonly type?: string;
  readonly value?: string;
}

/** The execution options of a job step. */
export interface JobStepExecutionOptions {
  readonly initialRetryIntervalSeconds?: number;
  readonly maximumRetryIntervalSeconds?: number;
  readonly retryAttempts?: number;
  readonly retryIntervalBackoffMultiplier?: number;
  readonly timeoutSeconds?: number;
}

/** The output configuration of a job step. */
export interface JobStepOutput {
  readonly credential?: string;
  readonly databaseName?: string;
  readonly resourceGroupName?: string;
  readonly schemaName?: string;
  readonly serverName?: string;
  readonly subscriptionId?: string;
  readonly tableName?: string;
  readonly type?: string;
}

/** Properties of a job step. */
export interface JobStepProperties {
  readonly action?: JobStepAction;
  readonly credential?: string;
  readonly executionOptions?: JobStepExecutionOptions;
  readonly output?: JobStepOutput;
  readonly stepId?: number;
  readonly targetGroup?: string;
}

/** A job step. */
export interface JobStep extends ArmResource {
  readonly properties?: JobStepProperties;
}

/** A list of job steps. */
export interface JobStepListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobStep[];
}

/** A job version. */
export type JobVersion = ArmResource;

/** A list of job versions. */
export interface JobVersionListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobVersion[];
}

/** A job target, for example a specific database or a container of databases. */
export interface JobTarget {
  readonly databaseName?: string;
  readonly elasticPoolName?: string;
  readonly membershipType?: string;
  readonly refreshCredential?: string;
  readonly serverName?: string;
  readonly shardMapName?: string;
  readonly type?: string;
}

/** Properties of a job target group. */
export interface JobTargetGroupProperties {
  readonly members?: readonly JobTarget[];
}

/** A group of job targets. */
export interface JobTargetGroup extends ArmResource {
  readonly properties?: JobTargetGroupProperties;
}

/** A list of target groups. */
export interface JobTargetGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobTargetGroup[];
}

/** Path parameters identifying a job agent. */
export interface AgentPath {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
  readonly jobAgentName: string;
}

/** Path parameters identifying a credential inside a job agent. */
export interface CredentialPath extends AgentPath {
  readonly credentialName: string;
}

/** Path parameters identifying a job inside a job agent. */
export interface JobPath extends AgentPath {
  readonly jobName: string;
}

/** Path parameters identifying a job execution. */
export interface ExecutionPath extends JobPath {
  readonly jobExecutionId: string;
}

/** Path parameters identifying a step execution. */
export interface StepExecutionPath extends ExecutionPath {
  readonly stepName: string;
}

/** Path parameters identifying a target execution. */
export interface TargetExecutionPath extends StepExecutionPath {
  readonly targetId: string;
}

/** Path parameters identifying a job step of the current version. */
export interface StepPath extends JobPath {
  readonly stepName: string;
}

/** Path parameters identifying a job version. */
export interface VersionPath extends JobPath {
  readonly jobVersion: number;
}

/** Path parameters identifying a step of a job version. */
export interface VersionStepPath extends VersionPath {
  readonly stepName: string;
}

/** Path parameters identifying a target group. */
export interface TargetGroupPath extends AgentPath {
  readonly targetGroupName: string;
}

/** Optional filters accepted by the job execution listing operations. */
export interface ListExecutionsParams {
  readonly createTimeMin?: string;
  readonly createTimeMax?: string;
  readonly endTimeMin?: string;
  readonly endTimeMax?: string;
  readonly isActive?: boolean;
  readonly skip?: number;
  readonly top?: number;
}

/** Constructor options for {@link SqlJobsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-03-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | number | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, String(value));
  });
}

function executionQuery(params: ListExecutionsParams = {}): Record<string, QueryValue> {
  return {
    createTimeMin: params.createTimeMin,
    createTimeMax: params.createTimeMax,
    endTimeMin: params.endTimeMin,
    endTimeMax: params.endTimeMax,
    isActive: params.isActive,
    "$skip": params.skip,
    "$top": params.top,
  };
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure SQL elastic jobs management API.
 *
 * @example
 * const client = new SqlJobsClient({ token: process.env.AZURE_TOKEN });
 * const agents = await client.listJobAgents({ subscriptionId, resourceGroupName, serverName });
 */
export class SqlJobsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../jobAgents` - gets a list of job agents in a server. */
  async listJobAgents(
    path: Pick<AgentPath, "subscriptionId" | "resourceGroupName" | "serverName">,
    options: RequestOptions = {}
  ): Promise<JobAgentListResult> {
    const filled = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/jobAgents",
      { ...path }
    );
    return this.send<JobAgentListResult>("GET", filled, { signal: options.signal });
  }

  /** `GET .../jobAgents/{jobAgentName}` - gets a job agent. */
  async getJobAgent(path: AgentPath, options: RequestOptions = {}): Promise<JobAgent> {
    return this.send<JobAgent>("GET", fillPath(AGENT_PATH, { ...path }), { signal: options.signal });
  }

  /** `PUT .../jobAgents/{jobAgentName}` - creates or updates a job agent. */
  async createOrUpdateJobAgent(path: AgentPath, body: JobAgent, options: RequestOptions = {}): Promise<JobAgent> {
    return this.send<JobAgent>("PUT", fillPath(AGENT_PATH, { ...path }), { body, signal: options.signal });
  }

  /** `PATCH .../jobAgents/{jobAgentName}` - updates a job agent. */
  async updateJobAgent(
    path: AgentPath,
    body: JobAgentUpdate,
    options: RequestOptions = {}
  ): Promise<JobAgent> {
    return this.send<JobAgent>("PATCH", fillPath(AGENT_PATH, { ...path }), { body, signal: options.signal });
  }

  /** `DELETE .../jobAgents/{jobAgentName}` - deletes a job agent. */
  async deleteJobAgent(path: AgentPath, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(AGENT_PATH, { ...path }), { signal: options.signal });
  }

  /** `GET .../jobAgents/{jobAgentName}/credentials` - gets a list of job credentials. */
  async listCredentials(path: AgentPath, options: RequestOptions = {}): Promise<JobCredentialListResult> {
    return this.send<JobCredentialListResult>("GET", fillPath(`${AGENT_PATH}/credentials`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../credentials/{credentialName}` - gets a job credential. */
  async getCredential(path: CredentialPath, options: RequestOptions = {}): Promise<JobCredential> {
    return this.send<JobCredential>("GET", fillPath(`${AGENT_PATH}/credentials/{credentialName}`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `PUT .../credentials/{credentialName}` - creates or updates a job credential. */
  async createOrUpdateCredential(
    path: CredentialPath,
    body: JobCredential,
    options: RequestOptions = {}
  ): Promise<JobCredential> {
    return this.send<JobCredential>("PUT", fillPath(`${AGENT_PATH}/credentials/{credentialName}`, { ...path }), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE .../credentials/{credentialName}` - deletes a job credential. */
  async deleteCredential(path: CredentialPath, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(`${AGENT_PATH}/credentials/{credentialName}`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../jobAgents/{jobAgentName}/executions` - lists all executions in a job agent. */
  async listAgentExecutions(
    path: AgentPath,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<JobExecutionListResult> {
    return this.send<JobExecutionListResult>("GET", fillPath(`${AGENT_PATH}/executions`, { ...path }), {
      query: executionQuery(params),
      signal: options.signal,
    });
  }

  /** `GET .../jobAgents/{jobAgentName}/jobs` - gets a list of jobs. */
  async listJobs(path: AgentPath, options: RequestOptions = {}): Promise<JobListResult> {
    return this.send<JobListResult>("GET", fillPath(`${AGENT_PATH}/jobs`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../jobs/{jobName}` - gets a job. */
  async getJob(path: JobPath, options: RequestOptions = {}): Promise<Job> {
    return this.send<Job>("GET", fillPath(JOB_PATH, { ...path }), { signal: options.signal });
  }

  /** `PUT .../jobs/{jobName}` - creates or updates a job. */
  async createOrUpdateJob(path: JobPath, body: Job, options: RequestOptions = {}): Promise<Job> {
    return this.send<Job>("PUT", fillPath(JOB_PATH, { ...path }), { body, signal: options.signal });
  }

  /** `DELETE .../jobs/{jobName}` - deletes a job. */
  async deleteJob(path: JobPath, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(JOB_PATH, { ...path }), { signal: options.signal });
  }

  /** `GET .../jobs/{jobName}/executions` - lists a job's executions. */
  async listJobExecutions(
    path: JobPath,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<JobExecutionListResult> {
    return this.send<JobExecutionListResult>("GET", fillPath(`${JOB_PATH}/executions`, { ...path }), {
      query: executionQuery(params),
      signal: options.signal,
    });
  }

  /** `GET .../executions/{jobExecutionId}` - gets a job execution. */
  async getExecution(path: ExecutionPath, options: RequestOptions = {}): Promise<JobExecution> {
    return this.send<JobExecution>("GET", fillPath(EXECUTION_PATH, { ...path }), { signal: options.signal });
  }

  /** `PUT .../executions/{jobExecutionId}` - creates or updates a job execution. */
  async createOrUpdateExecution(path: ExecutionPath, options: RequestOptions = {}): Promise<JobExecution> {
    return this.send<JobExecution>("PUT", fillPath(EXECUTION_PATH, { ...path }), { signal: options.signal });
  }

  /** `POST .../executions/{jobExecutionId}/cancel` - requests cancellation of a job execution. */
  async cancelExecution(path: ExecutionPath, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("POST", fillPath(`${EXECUTION_PATH}/cancel`, { ...path }), { signal: options.signal });
  }

  /** `GET .../executions/{jobExecutionId}/steps` - lists the step executions of a job execution. */
  async listStepExecutions(
    path: ExecutionPath,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<JobExecutionListResult> {
    return this.send<JobExecutionListResult>("GET", fillPath(`${EXECUTION_PATH}/steps`, { ...path }), {
      query: executionQuery(params),
      signal: options.signal,
    });
  }

  /** `GET .../steps/{stepName}` - gets a step execution of a job execution. */
  async getStepExecution(path: StepExecutionPath, options: RequestOptions = {}): Promise<JobExecution> {
    return this.send<JobExecution>("GET", fillPath(STEP_EXECUTION_PATH, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../steps/{stepName}/targets` - lists the target executions of a job step execution. */
  async listTargetExecutionsByStep(
    path: StepExecutionPath,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<JobExecutionListResult> {
    return this.send<JobExecutionListResult>("GET", fillPath(`${STEP_EXECUTION_PATH}/targets`, { ...path }), {
      query: executionQuery(params),
      signal: options.signal,
    });
  }

  /** `GET .../steps/{stepName}/targets/{targetId}` - gets a target execution. */
  async getTargetExecution(path: TargetExecutionPath, options: RequestOptions = {}): Promise<JobExecution> {
    return this.send<JobExecution>("GET", fillPath(`${STEP_EXECUTION_PATH}/targets/{targetId}`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../executions/{jobExecutionId}/targets` - lists target executions for all steps. */
  async listTargetExecutionsByJobExecution(
    path: ExecutionPath,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<JobExecutionListResult> {
    return this.send<JobExecutionListResult>("GET", fillPath(`${EXECUTION_PATH}/targets`, { ...path }), {
      query: executionQuery(params),
      signal: options.signal,
    });
  }

  /** `POST .../jobs/{jobName}/start` - starts an elastic job execution. */
  async startJobExecution(path: JobPath, options: RequestOptions = {}): Promise<JobExecution> {
    return this.send<JobExecution>("POST", fillPath(`${JOB_PATH}/start`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../jobs/{jobName}/steps` - gets all job steps for a job's current version. */
  async listJobSteps(path: JobPath, options: RequestOptions = {}): Promise<JobStepListResult> {
    return this.send<JobStepListResult>("GET", fillPath(`${JOB_PATH}/steps`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../jobs/{jobName}/steps/{stepName}` - gets a job step in a job's current version. */
  async getJobStep(path: StepPath, options: RequestOptions = {}): Promise<JobStep> {
    return this.send<JobStep>("GET", fillPath(`${JOB_PATH}/steps/{stepName}`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `PUT .../jobs/{jobName}/steps/{stepName}` - creates or updates a job step. */
  async createOrUpdateJobStep(path: StepPath, body: JobStep, options: RequestOptions = {}): Promise<JobStep> {
    return this.send<JobStep>("PUT", fillPath(`${JOB_PATH}/steps/{stepName}`, { ...path }), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE .../jobs/{jobName}/steps/{stepName}` - deletes a job step. */
  async deleteJobStep(path: StepPath, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(`${JOB_PATH}/steps/{stepName}`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../jobs/{jobName}/versions` - gets all versions of a job. */
  async listJobVersions(path: JobPath, options: RequestOptions = {}): Promise<JobVersionListResult> {
    return this.send<JobVersionListResult>("GET", fillPath(`${JOB_PATH}/versions`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../jobs/{jobName}/versions/{jobVersion}` - gets a job version. */
  async getJobVersion(path: VersionPath, options: RequestOptions = {}): Promise<JobVersion> {
    return this.send<JobVersion>("GET", fillPath(`${JOB_PATH}/versions/{jobVersion}`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../versions/{jobVersion}/steps` - gets all job steps in the specified job version. */
  async listJobStepsByVersion(path: VersionPath, options: RequestOptions = {}): Promise<JobStepListResult> {
    return this.send<JobStepListResult>("GET", fillPath(`${JOB_PATH}/versions/{jobVersion}/steps`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../versions/{jobVersion}/steps/{stepName}` - gets the specified version of a job step. */
  async getJobStepByVersion(path: VersionStepPath, options: RequestOptions = {}): Promise<JobStep> {
    return this.send<JobStep>(
      "GET",
      fillPath(`${JOB_PATH}/versions/{jobVersion}/steps/{stepName}`, { ...path }),
      { signal: options.signal }
    );
  }

  /** `GET .../targetGroups` - gets all target groups in an agent. */
  async listTargetGroups(path: AgentPath, options: RequestOptions = {}): Promise<JobTargetGroupListResult> {
    return this.send<JobTargetGroupListResult>("GET", fillPath(`${AGENT_PATH}/targetGroups`, { ...path }), {
      signal: options.signal,
    });
  }

  /** `GET .../targetGroups/{targetGroupName}` - gets a target group. */
  async getTargetGroup(path: TargetGroupPath, options: RequestOptions = {}): Promise<JobTargetGroup> {
    return this.send<JobTargetGroup>(
      "GET",
      fillPath(`${AGENT_PATH}/targetGroups/{targetGroupName}`, { ...path }),
      { signal: options.signal }
    );
  }

  /** `PUT .../targetGroups/{targetGroupName}` - creates or updates a target group. */
  async createOrUpdateTargetGroup(
    path: TargetGroupPath,
    body: JobTargetGroup,
    options: RequestOptions = {}
  ): Promise<JobTargetGroup> {
    return this.send<JobTargetGroup>(
      "PUT",
      fillPath(`${AGENT_PATH}/targetGroups/{targetGroupName}`, { ...path }),
      { body, signal: options.signal }
    );
  }

  /** `DELETE .../targetGroups/{targetGroupName}` - deletes a target group. */
  async deleteTargetGroup(path: TargetGroupPath, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(`${AGENT_PATH}/targetGroups/{targetGroupName}`, { ...path }), {
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SqlJobsClient(options)`. */
export function createClient(options: ClientOptions = {}): SqlJobsClient {
  return new SqlJobsClient(options);
}
