/**
 * Zero-dependency TypeScript SDK for the AWS Amplify API (2017-07-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a plain REST call against
 * `https://amplify.{region}.amazonaws.com`, signed with AWS Signature V4
 * (the `Authorization` header is supplied by the caller).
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

/** Configuration for {@link AmplifyClient}. */
export interface AmplifyClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AmplifyApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AmplifyApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Base URL for the default region. */
export const DEFAULT_BASE_URL = `https://amplify.${DEFAULT_REGION}.amazonaws.com`;

/** Hosting platform of an Amplify app. */
export type Platform = "WEB" | "WEB_DYNAMIC" | "WEB_COMPUTE";

/** Deployment stage of a branch. */
export type Stage =
  | "PRODUCTION"
  | "BETA"
  | "DEVELOPMENT"
  | "EXPERIMENTAL"
  | "PULL_REQUEST";

/** Type of a branch job. */
export type JobType = "RELEASE" | "RETRY" | "MANUAL" | "WEB_HOOK";

/** Lifecycle status of a branch job. */
export type JobStatus =
  | "PENDING"
  | "PROVISIONING"
  | "RUNNING"
  | "FAILED"
  | "SUCCEED"
  | "CANCELLING"
  | "CANCELLED";

/** Lifecycle status of a domain association. */
export type DomainStatus =
  | "PENDING_VERIFICATION"
  | "IN_PROGRESS"
  | "AVAILABLE"
  | "PENDING_DEPLOYMENT"
  | "FAILED"
  | "CREATING"
  | "REQUESTING_CERTIFICATE"
  | "UPDATING";

/** Map of environment variable name to value. */
export type EnvironmentVariables = Record<string, string>;

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** A rewrite or redirect rule. */
export type CustomRule = {
  source: string;
  target: string;
  status?: string;
  condition?: string;
};

/** Automated branch creation configuration. */
export type AutoBranchCreationConfig = {
  stage?: Stage;
  framework?: string;
  enableAutoBuild?: boolean;
  environmentVariables?: EnvironmentVariables;
  basicAuthCredentials?: string;
  enableBasicAuth?: boolean;
  enablePerformanceMode?: boolean;
  buildSpec?: string;
  enablePullRequestPreview?: boolean;
  pullRequestEnvironmentName?: string;
};

/** Subdomain prefix bound to a branch. */
export type SubDomainSetting = { prefix: string; branchName: string };

/** An Amplify app. */
export type App = {
  appId?: string;
  appArn?: string;
  name?: string;
  tags?: TagMap;
  description?: string;
  repository?: string;
  platform?: Platform;
  createTime?: string;
  updateTime?: string;
  iamServiceRoleArn?: string;
  environmentVariables?: EnvironmentVariables;
  defaultDomain?: string;
  enableBranchAutoBuild?: boolean;
  enableBranchAutoDeletion?: boolean;
  enableBasicAuth?: boolean;
  basicAuthCredentials?: string;
  customRules?: CustomRule[];
  productionBranch?: JsonObject;
  buildSpec?: string;
  customHeaders?: string;
  enableAutoBranchCreation?: boolean;
  autoBranchCreationPatterns?: string[];
  autoBranchCreationConfig?: AutoBranchCreationConfig;
  repositoryCloneMethod?: "SSH" | "TOKEN" | "SIGV4";
};

/** A backend environment of an Amplify app. */
export type BackendEnvironment = {
  backendEnvironmentArn?: string;
  environmentName?: string;
  stackName?: string;
  deploymentArtifacts?: string;
  createTime?: string;
  updateTime?: string;
};

/** A branch of an Amplify app. */
export type Branch = {
  branchArn?: string;
  branchName?: string;
  description?: string;
  tags?: TagMap;
  stage?: Stage;
  displayName?: string;
  enableNotification?: boolean;
  createTime?: string;
  updateTime?: string;
  environmentVariables?: EnvironmentVariables;
  enableAutoBuild?: boolean;
  customDomains?: string[];
  framework?: string;
  activeJobId?: string;
  totalNumberOfJobs?: string;
  enableBasicAuth?: boolean;
  enablePerformanceMode?: boolean;
  thumbnailUrl?: string;
  basicAuthCredentials?: string;
  buildSpec?: string;
  ttl?: string;
  associatedResources?: string[];
  enablePullRequestPreview?: boolean;
  pullRequestEnvironmentName?: string;
  destinationBranch?: string;
  sourceBranch?: string;
  backendEnvironmentArn?: string;
};

/** A custom domain associated with an Amplify app. */
export type DomainAssociation = {
  domainAssociationArn?: string;
  domainName?: string;
  enableAutoSubDomain?: boolean;
  autoSubDomainCreationPatterns?: string[];
  autoSubDomainIAMRole?: string;
  domainStatus?: DomainStatus;
  statusReason?: string;
  certificateVerificationDNSRecord?: string;
  subDomains?: Array<{ subDomainSetting?: SubDomainSetting; verified?: boolean; dnsRecord?: string }>;
};

/** A webhook that connects repository events to an Amplify app. */
export type Webhook = {
  webhookArn?: string;
  webhookId?: string;
  webhookUrl?: string;
  branchName?: string;
  description?: string;
  createTime?: string;
  updateTime?: string;
};

/** Summary of a branch job. */
export type JobSummary = {
  jobArn?: string;
  jobId?: string;
  commitId?: string;
  commitMessage?: string;
  commitTime?: string;
  startTime?: string;
  status?: JobStatus;
  endTime?: string;
  jobType?: JobType;
};

/** A branch job with its execution steps. */
export type Job = { summary?: JobSummary; steps?: JsonObject[] };

/** An artifact produced by a job. */
export type Artifact = { artifactFileName?: string; artifactId?: string };

/** Query parameters shared by the paginated list operations. */
export type PageQuery = { nextToken?: string; maxResults?: number };

export type CreateAppRequest = {
  name: string;
  description?: string;
  repository?: string;
  platform?: Platform;
  iamServiceRoleArn?: string;
  oauthToken?: string;
  accessToken?: string;
  environmentVariables?: EnvironmentVariables;
  enableBranchAutoBuild?: boolean;
  enableBranchAutoDeletion?: boolean;
  enableBasicAuth?: boolean;
  basicAuthCredentials?: string;
  customRules?: CustomRule[];
  tags?: TagMap;
  buildSpec?: string;
  customHeaders?: string;
  enableAutoBranchCreation?: boolean;
  autoBranchCreationPatterns?: string[];
  autoBranchCreationConfig?: AutoBranchCreationConfig;
};

export type CreateBackendEnvironmentRequest = {
  environmentName: string;
  stackName?: string;
  deploymentArtifacts?: string;
};

export type CreateBranchRequest = {
  branchName: string;
  description?: string;
  stage?: Stage;
  framework?: string;
  enableNotification?: boolean;
  enableAutoBuild?: boolean;
  environmentVariables?: EnvironmentVariables;
  basicAuthCredentials?: string;
  enableBasicAuth?: boolean;
  enablePerformanceMode?: boolean;
  tags?: TagMap;
  buildSpec?: string;
  ttl?: string;
  displayName?: string;
  enablePullRequestPreview?: boolean;
  pullRequestEnvironmentName?: string;
  backendEnvironmentArn?: string;
};

export type CreateDeploymentRequest = { fileMap?: Record<string, string> };

export type CreateDomainAssociationRequest = {
  domainName: string;
  subDomainSettings: SubDomainSetting[];
  enableAutoSubDomain?: boolean;
  autoSubDomainCreationPatterns?: string[];
  autoSubDomainIAMRole?: string;
};

export type CreateWebhookRequest = { branchName: string; description?: string };

export type UpdateAppRequest = {
  name?: string;
  description?: string;
  platform?: Platform;
  iamServiceRoleArn?: string;
  environmentVariables?: EnvironmentVariables;
  enableBranchAutoBuild?: boolean;
  enableBranchAutoDeletion?: boolean;
  enableBasicAuth?: boolean;
  basicAuthCredentials?: string;
  customRules?: CustomRule[];
  buildSpec?: string;
  customHeaders?: string;
  enableAutoBranchCreation?: boolean;
  autoBranchCreationPatterns?: string[];
  autoBranchCreationConfig?: AutoBranchCreationConfig;
  repository?: string;
  oauthToken?: string;
  accessToken?: string;
};

export type UpdateBranchRequest = {
  description?: string;
  framework?: string;
  stage?: Stage;
  enableNotification?: boolean;
  enableAutoBuild?: boolean;
  environmentVariables?: EnvironmentVariables;
  basicAuthCredentials?: string;
  enableBasicAuth?: boolean;
  enablePerformanceMode?: boolean;
  buildSpec?: string;
  ttl?: string;
  displayName?: string;
  enablePullRequestPreview?: boolean;
  pullRequestEnvironmentName?: string;
  backendEnvironmentArn?: string;
};

export type UpdateDomainAssociationRequest = {
  enableAutoSubDomain?: boolean;
  subDomainSettings?: SubDomainSetting[];
  autoSubDomainCreationPatterns?: string[];
  autoSubDomainIAMRole?: string;
};

export type UpdateWebhookRequest = { branchName?: string; description?: string };

export type GenerateAccessLogsRequest = {
  domainName: string;
  startTime?: string;
  endTime?: string;
};

export type StartJobRequest = {
  jobType: JobType;
  jobId?: string;
  jobReason?: string;
  commitId?: string;
  commitMessage?: string;
  commitTime?: string;
};

export type StartDeploymentRequest = { jobId?: string; sourceUrl?: string };

export type TagResourceRequest = { tags: TagMap };

export type AppResult = { app?: App };
export type AppsResult = { apps?: App[]; nextToken?: string };
export type BackendEnvironmentResult = { backendEnvironment?: BackendEnvironment };
export type BackendEnvironmentsResult = {
  backendEnvironments?: BackendEnvironment[];
  nextToken?: string;
};
export type BranchResult = { branch?: Branch };
export type BranchesResult = { branches?: Branch[]; nextToken?: string };
export type DomainAssociationResult = { domainAssociation?: DomainAssociation };
export type DomainAssociationsResult = {
  domainAssociations?: DomainAssociation[];
  nextToken?: string;
};
export type WebhookResult = { webhook?: Webhook };
export type WebhooksResult = { webhooks?: Webhook[]; nextToken?: string };
export type JobResult = { job?: Job };
export type JobSummaryResult = { jobSummary?: JobSummary };
export type JobSummariesResult = { jobSummaries?: JobSummary[]; nextToken?: string };
export type ArtifactUrlResult = { artifactId?: string; artifactUrl?: string };
export type ArtifactsResult = { artifacts?: Artifact[]; nextToken?: string };
export type DeploymentResult = {
  jobId?: string;
  fileUploadUrls?: Record<string, string>;
  zipUploadUrl?: string;
};
export type AccessLogsResult = { logUrl?: string };
export type TagsResult = { tags?: TagMap };
export type EmptyResult = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/apps", operationId: "CreateApp" },
  { method: "GET", path: "/apps", operationId: "ListApps" },
  {
    method: "POST",
    path: "/apps/{appId}/backendenvironments",
    operationId: "CreateBackendEnvironment",
  },
  {
    method: "GET",
    path: "/apps/{appId}/backendenvironments",
    operationId: "ListBackendEnvironments",
  },
  { method: "POST", path: "/apps/{appId}/branches", operationId: "CreateBranch" },
  { method: "GET", path: "/apps/{appId}/branches", operationId: "ListBranches" },
  {
    method: "POST",
    path: "/apps/{appId}/branches/{branchName}/deployments",
    operationId: "CreateDeployment",
  },
  { method: "POST", path: "/apps/{appId}/domains", operationId: "CreateDomainAssociation" },
  { method: "GET", path: "/apps/{appId}/domains", operationId: "ListDomainAssociations" },
  { method: "POST", path: "/apps/{appId}/webhooks", operationId: "CreateWebhook" },
  { method: "GET", path: "/apps/{appId}/webhooks", operationId: "ListWebhooks" },
  { method: "DELETE", path: "/apps/{appId}", operationId: "DeleteApp" },
  { method: "GET", path: "/apps/{appId}", operationId: "GetApp" },
  { method: "POST", path: "/apps/{appId}", operationId: "UpdateApp" },
  {
    method: "DELETE",
    path: "/apps/{appId}/backendenvironments/{environmentName}",
    operationId: "DeleteBackendEnvironment",
  },
  {
    method: "GET",
    path: "/apps/{appId}/backendenvironments/{environmentName}",
    operationId: "GetBackendEnvironment",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/branches/{branchName}",
    operationId: "DeleteBranch",
  },
  { method: "GET", path: "/apps/{appId}/branches/{branchName}", operationId: "GetBranch" },
  { method: "POST", path: "/apps/{appId}/branches/{branchName}", operationId: "UpdateBranch" },
  {
    method: "DELETE",
    path: "/apps/{appId}/domains/{domainName}",
    operationId: "DeleteDomainAssociation",
  },
  { method: "GET", path: "/apps/{appId}/domains/{domainName}", operationId: "GetDomainAssociation" },
  {
    method: "POST",
    path: "/apps/{appId}/domains/{domainName}",
    operationId: "UpdateDomainAssociation",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/branches/{branchName}/jobs/{jobId}",
    operationId: "DeleteJob",
  },
  {
    method: "GET",
    path: "/apps/{appId}/branches/{branchName}/jobs/{jobId}",
    operationId: "GetJob",
  },
  { method: "DELETE", path: "/webhooks/{webhookId}", operationId: "DeleteWebhook" },
  { method: "GET", path: "/webhooks/{webhookId}", operationId: "GetWebhook" },
  { method: "POST", path: "/webhooks/{webhookId}", operationId: "UpdateWebhook" },
  { method: "POST", path: "/apps/{appId}/accesslogs", operationId: "GenerateAccessLogs" },
  { method: "GET", path: "/artifacts/{artifactId}", operationId: "GetArtifactUrl" },
  {
    method: "GET",
    path: "/apps/{appId}/branches/{branchName}/jobs/{jobId}/artifacts",
    operationId: "ListArtifacts",
  },
  { method: "GET", path: "/apps/{appId}/branches/{branchName}/jobs", operationId: "ListJobs" },
  { method: "POST", path: "/apps/{appId}/branches/{branchName}/jobs", operationId: "StartJob" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/apps/{appId}/branches/{branchName}/deployments/start",
    operationId: "StartDeployment",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/branches/{branchName}/jobs/{jobId}/stop",
    operationId: "StopJob",
  },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * @throws Error when a placeholder has no matching value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped so callers can pass optional fields directly.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | readonly string[] | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        entries.push([key, item]);
      }
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS Amplify API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AmplifyClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AmplifyClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://amplify.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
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
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AmplifyApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof AmplifyApiError) {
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

  private send<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    body: JsonObject | undefined,
    query: Record<string, string | number | readonly string[] | undefined> = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, appendQuery(fillPath(template, params), query), body, options);
  }

  /** Creates a new Amplify app. */
  createApp(body: CreateAppRequest, options?: RequestOptions): Promise<AppResult> {
    return this.send<AppResult>("POST", "/apps", {}, body, {}, options);
  }

  /** Returns a list of the existing Amplify apps. */
  listApps(query: PageQuery = {}, options?: RequestOptions): Promise<AppsResult> {
    return this.send<AppsResult>("GET", "/apps", {}, undefined, query, options);
  }

  /** Creates a new backend environment for an Amplify app. */
  createBackendEnvironment(
    appId: string,
    body: CreateBackendEnvironmentRequest,
    options?: RequestOptions
  ): Promise<BackendEnvironmentResult> {
    return this.send<BackendEnvironmentResult>(
      "POST",
      "/apps/{appId}/backendenvironments",
      { appId },
      body,
      {},
      options
    );
  }

  /** Lists the backend environments for an Amplify app. */
  listBackendEnvironments(
    appId: string,
    query: PageQuery & { environmentName?: string } = {},
    options?: RequestOptions
  ): Promise<BackendEnvironmentsResult> {
    return this.send<BackendEnvironmentsResult>(
      "GET",
      "/apps/{appId}/backendenvironments",
      { appId },
      undefined,
      query,
      options
    );
  }

  /** Creates a new branch for an Amplify app. */
  createBranch(
    appId: string,
    body: CreateBranchRequest,
    options?: RequestOptions
  ): Promise<BranchResult> {
    return this.send<BranchResult>("POST", "/apps/{appId}/branches", { appId }, body, {}, options);
  }

  /** Lists the branches of an Amplify app. */
  listBranches(appId: string, query: PageQuery = {}, options?: RequestOptions): Promise<BranchesResult> {
    return this.send<BranchesResult>("GET", "/apps/{appId}/branches", { appId }, undefined, query, options);
  }

  /** Creates a deployment for a manually deployed Amplify app. */
  createDeployment(
    appId: string,
    branchName: string,
    body: CreateDeploymentRequest = {},
    options?: RequestOptions
  ): Promise<DeploymentResult> {
    return this.send<DeploymentResult>(
      "POST",
      "/apps/{appId}/branches/{branchName}/deployments",
      { appId, branchName },
      body,
      {},
      options
    );
  }

  /** Creates a new domain association for an Amplify app. */
  createDomainAssociation(
    appId: string,
    body: CreateDomainAssociationRequest,
    options?: RequestOptions
  ): Promise<DomainAssociationResult> {
    return this.send<DomainAssociationResult>(
      "POST",
      "/apps/{appId}/domains",
      { appId },
      body,
      {},
      options
    );
  }

  /** Returns the domain associations for an Amplify app. */
  listDomainAssociations(
    appId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<DomainAssociationsResult> {
    return this.send<DomainAssociationsResult>(
      "GET",
      "/apps/{appId}/domains",
      { appId },
      undefined,
      query,
      options
    );
  }

  /** Creates a new webhook on an Amplify app. */
  createWebhook(
    appId: string,
    body: CreateWebhookRequest,
    options?: RequestOptions
  ): Promise<WebhookResult> {
    return this.send<WebhookResult>("POST", "/apps/{appId}/webhooks", { appId }, body, {}, options);
  }

  /** Returns a list of webhooks for an Amplify app. */
  listWebhooks(
    appId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<WebhooksResult> {
    return this.send<WebhooksResult>("GET", "/apps/{appId}/webhooks", { appId }, undefined, query, options);
  }

  /** Deletes an existing Amplify app specified by an app ID. */
  deleteApp(appId: string, options?: RequestOptions): Promise<AppResult> {
    return this.send<AppResult>("DELETE", "/apps/{appId}", { appId }, undefined, {}, options);
  }

  /** Returns an existing Amplify app by app ID. */
  getApp(appId: string, options?: RequestOptions): Promise<AppResult> {
    return this.send<AppResult>("GET", "/apps/{appId}", { appId }, undefined, {}, options);
  }

  /** Updates an existing Amplify app. */
  updateApp(appId: string, body: UpdateAppRequest, options?: RequestOptions): Promise<AppResult> {
    return this.send<AppResult>("POST", "/apps/{appId}", { appId }, body, {}, options);
  }

  /** Deletes a backend environment for an Amplify app. */
  deleteBackendEnvironment(
    appId: string,
    environmentName: string,
    options?: RequestOptions
  ): Promise<BackendEnvironmentResult> {
    return this.send<BackendEnvironmentResult>(
      "DELETE",
      "/apps/{appId}/backendenvironments/{environmentName}",
      { appId, environmentName },
      undefined,
      {},
      options
    );
  }

  /** Returns a backend environment for an Amplify app. */
  getBackendEnvironment(
    appId: string,
    environmentName: string,
    options?: RequestOptions
  ): Promise<BackendEnvironmentResult> {
    return this.send<BackendEnvironmentResult>(
      "GET",
      "/apps/{appId}/backendenvironments/{environmentName}",
      { appId, environmentName },
      undefined,
      {},
      options
    );
  }

  /** Deletes a branch for an Amplify app. */
  deleteBranch(appId: string, branchName: string, options?: RequestOptions): Promise<BranchResult> {
    return this.send<BranchResult>(
      "DELETE",
      "/apps/{appId}/branches/{branchName}",
      { appId, branchName },
      undefined,
      {},
      options
    );
  }

  /** Returns a branch for an Amplify app. */
  getBranch(appId: string, branchName: string, options?: RequestOptions): Promise<BranchResult> {
    return this.send<BranchResult>(
      "GET",
      "/apps/{appId}/branches/{branchName}",
      { appId, branchName },
      undefined,
      {},
      options
    );
  }

  /** Updates a branch for an Amplify app. */
  updateBranch(
    appId: string,
    branchName: string,
    body: UpdateBranchRequest,
    options?: RequestOptions
  ): Promise<BranchResult> {
    return this.send<BranchResult>(
      "POST",
      "/apps/{appId}/branches/{branchName}",
      { appId, branchName },
      body,
      {},
      options
    );
  }

  /** Deletes a domain association for an Amplify app. */
  deleteDomainAssociation(
    appId: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<DomainAssociationResult> {
    return this.send<DomainAssociationResult>(
      "DELETE",
      "/apps/{appId}/domains/{domainName}",
      { appId, domainName },
      undefined,
      {},
      options
    );
  }

  /** Returns the domain information for an Amplify app. */
  getDomainAssociation(
    appId: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<DomainAssociationResult> {
    return this.send<DomainAssociationResult>(
      "GET",
      "/apps/{appId}/domains/{domainName}",
      { appId, domainName },
      undefined,
      {},
      options
    );
  }

  /** Updates a domain association for an Amplify app. */
  updateDomainAssociation(
    appId: string,
    domainName: string,
    body: UpdateDomainAssociationRequest,
    options?: RequestOptions
  ): Promise<DomainAssociationResult> {
    return this.send<DomainAssociationResult>(
      "POST",
      "/apps/{appId}/domains/{domainName}",
      { appId, domainName },
      body,
      {},
      options
    );
  }

  /** Deletes a job for a branch of an Amplify app. */
  deleteJob(
    appId: string,
    branchName: string,
    jobId: string,
    options?: RequestOptions
  ): Promise<JobSummaryResult> {
    return this.send<JobSummaryResult>(
      "DELETE",
      "/apps/{appId}/branches/{branchName}/jobs/{jobId}",
      { appId, branchName, jobId },
      undefined,
      {},
      options
    );
  }

  /** Returns a job for a branch of an Amplify app. */
  getJob(
    appId: string,
    branchName: string,
    jobId: string,
    options?: RequestOptions
  ): Promise<JobResult> {
    return this.send<JobResult>(
      "GET",
      "/apps/{appId}/branches/{branchName}/jobs/{jobId}",
      { appId, branchName, jobId },
      undefined,
      {},
      options
    );
  }

  /** Deletes a webhook. */
  deleteWebhook(webhookId: string, options?: RequestOptions): Promise<WebhookResult> {
    return this.send<WebhookResult>("DELETE", "/webhooks/{webhookId}", { webhookId }, undefined, {}, options);
  }

  /** Returns the webhook information for a specified webhook ID. */
  getWebhook(webhookId: string, options?: RequestOptions): Promise<WebhookResult> {
    return this.send<WebhookResult>("GET", "/webhooks/{webhookId}", { webhookId }, undefined, {}, options);
  }

  /** Updates a webhook. */
  updateWebhook(
    webhookId: string,
    body: UpdateWebhookRequest,
    options?: RequestOptions
  ): Promise<WebhookResult> {
    return this.send<WebhookResult>("POST", "/webhooks/{webhookId}", { webhookId }, body, {}, options);
  }

  /** Returns the website access logs for a specific time range using a presigned URL. */
  generateAccessLogs(
    appId: string,
    body: GenerateAccessLogsRequest,
    options?: RequestOptions
  ): Promise<AccessLogsResult> {
    return this.send<AccessLogsResult>(
      "POST",
      "/apps/{appId}/accesslogs",
      { appId },
      body,
      {},
      options
    );
  }

  /** Returns the artifact info that corresponds to an artifact id. */
  getArtifactUrl(artifactId: string, options?: RequestOptions): Promise<ArtifactUrlResult> {
    return this.send<ArtifactUrlResult>(
      "GET",
      "/artifacts/{artifactId}",
      { artifactId },
      undefined,
      {},
      options
    );
  }

  /** Returns a list of artifacts for a specified app, branch, and job. */
  listArtifacts(
    appId: string,
    branchName: string,
    jobId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<ArtifactsResult> {
    return this.send<ArtifactsResult>(
      "GET",
      "/apps/{appId}/branches/{branchName}/jobs/{jobId}/artifacts",
      { appId, branchName, jobId },
      undefined,
      query,
      options
    );
  }

  /** Lists the jobs for a branch of an Amplify app. */
  listJobs(
    appId: string,
    branchName: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JobSummariesResult> {
    return this.send<JobSummariesResult>(
      "GET",
      "/apps/{appId}/branches/{branchName}/jobs",
      { appId, branchName },
      undefined,
      query,
      options
    );
  }

  /** Starts a new job for a branch of an Amplify app. */
  startJob(
    appId: string,
    branchName: string,
    body: StartJobRequest,
    options?: RequestOptions
  ): Promise<JobSummaryResult> {
    return this.send<JobSummaryResult>(
      "POST",
      "/apps/{appId}/branches/{branchName}/jobs",
      { appId, branchName },
      body,
      {},
      options
    );
  }

  /** Returns a list of tags for a specified Amazon Resource Name (ARN). */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<TagsResult> {
    return this.send<TagsResult>("GET", "/tags/{resourceArn}", { resourceArn }, undefined, {}, options);
  }

  /** Tags the resource with a tag key and value. */
  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.send<EmptyResult>("POST", "/tags/{resourceArn}", { resourceArn }, body, {}, options);
  }

  /** Starts a deployment for a manually deployed app. */
  startDeployment(
    appId: string,
    branchName: string,
    body: StartDeploymentRequest = {},
    options?: RequestOptions
  ): Promise<JobSummaryResult> {
    return this.send<JobSummaryResult>(
      "POST",
      "/apps/{appId}/branches/{branchName}/deployments/start",
      { appId, branchName },
      body,
      {},
      options
    );
  }

  /** Stops a job that is in progress for a branch of an Amplify app. */
  stopJob(
    appId: string,
    branchName: string,
    jobId: string,
    options?: RequestOptions
  ): Promise<JobSummaryResult> {
    return this.send<JobSummaryResult>(
      "DELETE",
      "/apps/{appId}/branches/{branchName}/jobs/{jobId}/stop",
      { appId, branchName, jobId },
      undefined,
      {},
      options
    );
  }

  /** Untags a resource with a specified Amazon Resource Name (ARN). */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.send<EmptyResult>(
      "DELETE",
      "/tags/{resourceArn}#tagKeys",
      { resourceArn },
      undefined,
      { tagKeys },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AmplifyClientConfig = {}): AmplifyClient {
  return new AmplifyClient(config);
}
