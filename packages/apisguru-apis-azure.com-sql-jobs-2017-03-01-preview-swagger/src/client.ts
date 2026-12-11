/**
 * Zero-dependency TypeScript SDK for the Azure SQL elastic jobs management API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const A = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/jobAgents";
const G = `${A}/{jobAgentName}`;
const J = `${G}/jobs/{jobName}`;
const E = `${J}/executions/{jobExecutionId}`;
const S = `${E}/steps/{stepName}`;
const C = `${G}/credentials/{credentialName}`;
const T = `${G}/targetGroups/{targetGroupName}`;

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", A, "JobAgents_ListByServer"],
  ["DELETE", G, "JobAgents_Delete"],
  ["GET", G, "JobAgents_Get"],
  ["PATCH", G, "JobAgents_Update"],
  ["PUT", G, "JobAgents_CreateOrUpdate"],
  ["GET", `${G}/credentials`, "JobCredentials_ListByAgent"],
  ["DELETE", C, "JobCredentials_Delete"],
  ["GET", C, "JobCredentials_Get"],
  ["PUT", C, "JobCredentials_CreateOrUpdate"],
  ["GET", `${G}/executions`, "JobExecutions_ListByAgent"],
  ["GET", `${G}/jobs`, "Jobs_ListByAgent"],
  ["DELETE", J, "Jobs_Delete"],
  ["GET", J, "Jobs_Get"],
  ["PUT", J, "Jobs_CreateOrUpdate"],
  ["GET", `${J}/executions`, "JobExecutions_ListByJob"],
  ["GET", E, "JobExecutions_Get"],
  ["PUT", E, "JobExecutions_CreateOrUpdate"],
  ["POST", `${E}/cancel`, "JobExecutions_Cancel"],
  ["GET", `${E}/steps`, "JobStepExecutions_ListByJobExecution"],
  ["GET", S, "JobStepExecutions_Get"],
  ["GET", `${S}/targets`, "JobTargetExecutions_ListByStep"],
  ["GET", `${S}/targets/{targetId}`, "JobTargetExecutions_Get"],
  ["GET", `${E}/targets`, "JobTargetExecutions_ListByJobExecution"],
  ["POST", `${J}/start`, "JobExecutions_Create"],
  ["GET", `${J}/steps`, "JobSteps_ListByJob"],
  ["DELETE", `${J}/steps/{stepName}`, "JobSteps_Delete"],
  ["GET", `${J}/steps/{stepName}`, "JobSteps_Get"],
  ["PUT", `${J}/steps/{stepName}`, "JobSteps_CreateOrUpdate"],
  ["GET", `${J}/versions`, "JobVersions_ListByJob"],
  ["GET", `${J}/versions/{jobVersion}`, "JobVersions_Get"],
  ["GET", `${J}/versions/{jobVersion}/steps`, "JobSteps_ListByVersion"],
  ["GET", `${J}/versions/{jobVersion}/steps/{stepName}`, "JobSteps_GetByVersion"],
  ["GET", `${G}/targetGroups`, "JobTargetGroups_ListByAgent"],
  ["DELETE", T, "JobTargetGroups_Delete"],
  ["GET", T, "JobTargetGroups_Get"],
  ["PUT", T, "JobTargetGroups_CreateOrUpdate"],
];

/** 100% of the operations defined in the Azure SQL jobs OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

function clean(value: string): string {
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

function fillPath(template: string, params: object): string {
  const values = params as Record<string, string | number | undefined>;
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === "." || value === "..") {
      throw new Error("Path traversal segment rejected");
    }
    const encoded = encodeURIComponent(value ?? "");
    if (encoded.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encoded;
  });
}

function executionQuery(p: ListExecutionsParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = { ...p, $skip: p.skip, $top: p.top };
  delete query.skip;
  delete query.top;
  return query;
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
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2017-03-01-preview";
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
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
  listJobAgents(
    path: Pick<AgentPath, "subscriptionId" | "resourceGroupName" | "serverName">,
    options: RequestOptions = {}
  ): Promise<JobAgentListResult> {
    return this.call("GET", A, path, options);
  }

  /** `GET .../jobAgents/{jobAgentName}` - gets a job agent. */
  getJobAgent(path: AgentPath, options: RequestOptions = {}): Promise<JobAgent> {
    return this.call("GET", G, path, options);
  }

  /** `PUT .../jobAgents/{jobAgentName}` - creates or updates a job agent. */
  createOrUpdateJobAgent(path: AgentPath, body: JobAgent, options: RequestOptions = {}): Promise<JobAgent> {
    return this.call("PUT", G, path, options, body);
  }

  /** `PATCH .../jobAgents/{jobAgentName}` - updates a job agent. */
  updateJobAgent(path: AgentPath, body: JobAgentUpdate, options: RequestOptions = {}): Promise<JobAgent> {
    return this.call("PATCH", G, path, options, body);
  }

  /** `DELETE .../jobAgents/{jobAgentName}` - deletes a job agent. */
  deleteJobAgent(path: AgentPath, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", G, path, options);
  }

  /** `GET .../jobAgents/{jobAgentName}/credentials` - gets a list of job credentials. */
  listCredentials(path: AgentPath, options: RequestOptions = {}): Promise<JobCredentialListResult> {
    return this.call("GET", `${G}/credentials`, path, options);
  }

  /** `GET .../credentials/{credentialName}` - gets a job credential. */
  getCredential(path: CredentialPath, options: RequestOptions = {}): Promise<JobCredential> {
    return this.call("GET", C, path, options);
  }

  /** `PUT .../credentials/{credentialName}` - creates or updates a job credential. */
  createOrUpdateCredential(
    path: CredentialPath,
    body: JobCredential,
    options: RequestOptions = {}
  ): Promise<JobCredential> {
    return this.call("PUT", C, path, options, body);
  }

  /** `DELETE .../credentials/{credentialName}` - deletes a job credential. */
  deleteCredential(path: CredentialPath, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", C, path, options);
  }

  /** `GET .../jobAgents/{jobAgentName}/executions` - lists all executions in a job agent. */
  listAgentExecutions(
    path: AgentPath,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<JobExecutionListResult> {
    return this.call("GET", `${G}/executions`, path, options, undefined, executionQuery(params));
  }

  /** `GET .../jobAgents/{jobAgentName}/jobs` - gets a list of jobs. */
  listJobs(path: AgentPath, options: RequestOptions = {}): Promise<JobListResult> {
    return this.call("GET", `${G}/jobs`, path, options);
  }

  /** `GET .../jobs/{jobName}` - gets a job. */
  getJob(path: JobPath, options: RequestOptions = {}): Promise<Job> {
    return this.call("GET", J, path, options);
  }

  /** `PUT .../jobs/{jobName}` - creates or updates a job. */
  createOrUpdateJob(path: JobPath, body: Job, options: RequestOptions = {}): Promise<Job> {
    return this.call("PUT", J, path, options, body);
  }

  /** `DELETE .../jobs/{jobName}` - deletes a job. */
  deleteJob(path: JobPath, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", J, path, options);
  }

  /** `GET .../jobs/{jobName}/executions` - lists a job's executions. */
  listJobExecutions(
    path: JobPath,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<JobExecutionListResult> {
    return this.call("GET", `${J}/executions`, path, options, undefined, executionQuery(params));
  }

  /** `GET .../executions/{jobExecutionId}` - gets a job execution. */
  getExecution(path: ExecutionPath, options: RequestOptions = {}): Promise<JobExecution> {
    return this.call("GET", E, path, options);
  }

  /** `PUT .../executions/{jobExecutionId}` - creates or updates a job execution. */
  createOrUpdateExecution(path: ExecutionPath, options: RequestOptions = {}): Promise<JobExecution> {
    return this.call("PUT", E, path, options);
  }

  /** `POST .../executions/{jobExecutionId}/cancel` - requests cancellation of a job execution. */
  cancelExecution(path: ExecutionPath, options: RequestOptions = {}): Promise<void> {
    return this.call("POST", `${E}/cancel`, path, options);
  }

  /** `GET .../executions/{jobExecutionId}/steps` - lists the step executions of a job execution. */
  listStepExecutions(
    path: ExecutionPath,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<JobExecutionListResult> {
    return this.call("GET", `${E}/steps`, path, options, undefined, executionQuery(params));
  }

  /** `GET .../steps/{stepName}` - gets a step execution of a job execution. */
  getStepExecution(path: StepExecutionPath, options: RequestOptions = {}): Promise<JobExecution> {
    return this.call("GET", S, path, options);
  }

  /** `GET .../steps/{stepName}/targets` - lists the target executions of a job step execution. */
  listTargetExecutionsByStep(
    path: StepExecutionPath,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<JobExecutionListResult> {
    return this.call("GET", `${S}/targets`, path, options, undefined, executionQuery(params));
  }

  /** `GET .../steps/{stepName}/targets/{targetId}` - gets a target execution. */
  getTargetExecution(path: TargetExecutionPath, options: RequestOptions = {}): Promise<JobExecution> {
    return this.call("GET", `${S}/targets/{targetId}`, path, options);
  }

  /** `GET .../executions/{jobExecutionId}/targets` - lists target executions for all steps. */
  listTargetExecutionsByJobExecution(
    path: ExecutionPath,
    params: ListExecutionsParams = {},
    options: RequestOptions = {}
  ): Promise<JobExecutionListResult> {
    return this.call("GET", `${E}/targets`, path, options, undefined, executionQuery(params));
  }

  /** `POST .../jobs/{jobName}/start` - starts an elastic job execution. */
  startJobExecution(path: JobPath, options: RequestOptions = {}): Promise<JobExecution> {
    return this.call("POST", `${J}/start`, path, options);
  }

  /** `GET .../jobs/{jobName}/steps` - gets all job steps for a job's current version. */
  listJobSteps(path: JobPath, options: RequestOptions = {}): Promise<JobStepListResult> {
    return this.call("GET", `${J}/steps`, path, options);
  }

  /** `GET .../jobs/{jobName}/steps/{stepName}` - gets a job step in a job's current version. */
  getJobStep(path: StepPath, options: RequestOptions = {}): Promise<JobStep> {
    return this.call("GET", `${J}/steps/{stepName}`, path, options);
  }

  /** `PUT .../jobs/{jobName}/steps/{stepName}` - creates or updates a job step. */
  createOrUpdateJobStep(path: StepPath, body: JobStep, options: RequestOptions = {}): Promise<JobStep> {
    return this.call("PUT", `${J}/steps/{stepName}`, path, options, body);
  }

  /** `DELETE .../jobs/{jobName}/steps/{stepName}` - deletes a job step. */
  deleteJobStep(path: StepPath, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", `${J}/steps/{stepName}`, path, options);
  }

  /** `GET .../jobs/{jobName}/versions` - gets all versions of a job. */
  listJobVersions(path: JobPath, options: RequestOptions = {}): Promise<JobVersionListResult> {
    return this.call("GET", `${J}/versions`, path, options);
  }

  /** `GET .../jobs/{jobName}/versions/{jobVersion}` - gets a job version. */
  getJobVersion(path: VersionPath, options: RequestOptions = {}): Promise<JobVersion> {
    return this.call("GET", `${J}/versions/{jobVersion}`, path, options);
  }

  /** `GET .../versions/{jobVersion}/steps` - gets all job steps in the specified job version. */
  listJobStepsByVersion(path: VersionPath, options: RequestOptions = {}): Promise<JobStepListResult> {
    return this.call("GET", `${J}/versions/{jobVersion}/steps`, path, options);
  }

  /** `GET .../versions/{jobVersion}/steps/{stepName}` - gets the specified version of a job step. */
  getJobStepByVersion(path: VersionStepPath, options: RequestOptions = {}): Promise<JobStep> {
    return this.call("GET", `${J}/versions/{jobVersion}/steps/{stepName}`, path, options);
  }

  /** `GET .../targetGroups` - gets all target groups in an agent. */
  listTargetGroups(path: AgentPath, options: RequestOptions = {}): Promise<JobTargetGroupListResult> {
    return this.call("GET", `${G}/targetGroups`, path, options);
  }

  /** `GET .../targetGroups/{targetGroupName}` - gets a target group. */
  getTargetGroup(path: TargetGroupPath, options: RequestOptions = {}): Promise<JobTargetGroup> {
    return this.call("GET", T, path, options);
  }

  /** `PUT .../targetGroups/{targetGroupName}` - creates or updates a target group. */
  createOrUpdateTargetGroup(
    path: TargetGroupPath,
    body: JobTargetGroup,
    options: RequestOptions = {}
  ): Promise<JobTargetGroup> {
    return this.call("PUT", T, path, options, body);
  }

  /** `DELETE .../targetGroups/{targetGroupName}` - deletes a target group. */
  deleteTargetGroup(path: TargetGroupPath, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", T, path, options);
  }

  private async call<T>(
    method: string,
    template: string,
    params: object,
    options: RequestOptions,
    body?: unknown,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const bodyText = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, clean(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${clean(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const data = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return data as T;
        }
        if ([429, 502, 503, 504].includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, data);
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

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new SqlJobsClient(options)`. */
export function createClient(options: ClientOptions = {}): SqlJobsClient {
  return new SqlJobsClient(options);
}
