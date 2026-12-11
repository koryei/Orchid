/**
 * Zero-dependency TypeScript SDK for the AWS Amplify API (2017-07-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a plain REST call against
 * `https://amplify.{region}.amazonaws.com`, signed with AWS Signature V4
 * (the `Authorization` header is supplied by the caller).
 *
 * Untrusted input is hardened at the edges: path parameters are checked for
 * traversal, headers for CRLF injection, bodies for prototype pollution and
 * oversize, and error messages for credential leakage.
 */
import {
  assertSafeHeader,
  assertSafePathValue,
  collectSecrets,
  redactSecrets,
  sanitizePayload,
  scrubSecrets,
  TokenRefresher,
} from "./security";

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
  /** Exchanges a credential for a fresh token; shared single-flight. */
  tokenExchange?: () => Promise<string>;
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

/**
 * Compact route table: one tuple per operation, in the order
 * `[method, operationId, path]`. {@link SDK_ENDPOINTS} expands it into the
 * public manifest shape.
 */
const ROUTES: ReadonlyArray<readonly [string, string, string]> = [
  ["POST", "CreateApp", "/apps"],
  ["GET", "ListApps", "/apps"],
  ["POST", "CreateBackendEnvironment", "/apps/{appId}/backendenvironments"],
  ["GET", "ListBackendEnvironments", "/apps/{appId}/backendenvironments"],
  ["POST", "CreateBranch", "/apps/{appId}/branches"],
  ["GET", "ListBranches", "/apps/{appId}/branches"],
  ["POST", "CreateDeployment", "/apps/{appId}/branches/{branchName}/deployments"],
  ["POST", "CreateDomainAssociation", "/apps/{appId}/domains"],
  ["GET", "ListDomainAssociations", "/apps/{appId}/domains"],
  ["POST", "CreateWebhook", "/apps/{appId}/webhooks"],
  ["GET", "ListWebhooks", "/apps/{appId}/webhooks"],
  ["DELETE", "DeleteApp", "/apps/{appId}"],
  ["GET", "GetApp", "/apps/{appId}"],
  ["POST", "UpdateApp", "/apps/{appId}"],
  ["DELETE", "DeleteBackendEnvironment", "/apps/{appId}/backendenvironments/{environmentName}"],
  ["GET", "GetBackendEnvironment", "/apps/{appId}/backendenvironments/{environmentName}"],
  ["DELETE", "DeleteBranch", "/apps/{appId}/branches/{branchName}"],
  ["GET", "GetBranch", "/apps/{appId}/branches/{branchName}"],
  ["POST", "UpdateBranch", "/apps/{appId}/branches/{branchName}"],
  ["DELETE", "DeleteDomainAssociation", "/apps/{appId}/domains/{domainName}"],
  ["GET", "GetDomainAssociation", "/apps/{appId}/domains/{domainName}"],
  ["POST", "UpdateDomainAssociation", "/apps/{appId}/domains/{domainName}"],
  ["DELETE", "DeleteJob", "/apps/{appId}/branches/{branchName}/jobs/{jobId}"],
  ["GET", "GetJob", "/apps/{appId}/branches/{branchName}/jobs/{jobId}"],
  ["DELETE", "DeleteWebhook", "/webhooks/{webhookId}"],
  ["GET", "GetWebhook", "/webhooks/{webhookId}"],
  ["POST", "UpdateWebhook", "/webhooks/{webhookId}"],
  ["POST", "GenerateAccessLogs", "/apps/{appId}/accesslogs"],
  ["GET", "GetArtifactUrl", "/artifacts/{artifactId}"],
  ["GET", "ListArtifacts", "/apps/{appId}/branches/{branchName}/jobs/{jobId}/artifacts"],
  ["GET", "ListJobs", "/apps/{appId}/branches/{branchName}/jobs"],
  ["POST", "StartJob", "/apps/{appId}/branches/{branchName}/jobs"],
  ["GET", "ListTagsForResource", "/tags/{resourceArn}"],
  ["POST", "TagResource", "/tags/{resourceArn}"],
  ["POST", "StartDeployment", "/apps/{appId}/branches/{branchName}/deployments/start"],
  ["DELETE", "StopJob", "/apps/{appId}/branches/{branchName}/jobs/{jobId}/stop"],
  ["DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys"],
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = ROUTES.map(
  ([method, operationId, path]): EndpointSpec => ({ method, path, operationId })
);

export type SdkEndpoint = (typeof ROUTES)[number];

/** Query parameters accepted by {@link appendQuery}. */
export type QueryParams = Record<string, string | number | readonly string[] | undefined>;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * Values are refused when they would escape their path segment (traversal,
 * encoded dot segments, control characters) once decoded.
 *
 * @throws Error when a placeholder has no matching value or is unsafe.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    assertSafePathValue(key, value);
    return encodeURIComponent(value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped so callers can pass optional fields directly.
 */
export function appendQuery(path: string, params: QueryParams = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        query.append(key, item);
      }
      continue;
    }
    query.append(key, String(value));
  }
  const qs = query.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing absolute, protocol-relative or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const url = new URL(path, base);
  if (
    path.includes("\\") ||
    url.origin !== base.origin ||
    url.username !== "" ||
    url.password !== ""
  ) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Builds a `Headers` instance, refusing CRLF / control characters in names and
 * values so a header cannot be split into an injected response.
 *
 * @throws Error when any header is unsafe.
 */
export function buildHeaders(entries: Iterable<[string, string]>): Headers {
  const headers = new Headers();
  for (const [name, value] of entries) {
    assertSafeHeader(name, value);
    headers.set(name, value);
  }
  return headers;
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

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

function backoffMs(attempt: number, retryAfter?: string | null): number {
  const seconds = Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, 2000)
    : 50 * (attempt + 1);
}

/** Validates a header map, returning it as ordered pairs. */
function assertHeaderMap(headers: Record<string, string> | undefined): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  for (const [name, value] of Object.entries(headers ?? {})) {
    assertSafeHeader(name, value);
    pairs.push([name, value]);
  }
  return pairs;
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
  private readonly refresher: TokenRefresher | null;

  constructor(config: AmplifyClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://amplify.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    assertHeaderMap(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.refresher = config.tokenExchange ? new TokenRefresher(config.tokenExchange) : null;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** True while a shared token exchange is in flight. */
  get refreshing(): boolean {
    return this.refresher !== null && this.refresher.inFlight;
  }

  /**
   * Exchanges the configured credential for a fresh token. Concurrent callers
   * share one exchange, so a burst of expired-token responses cannot race.
   */
  refreshToken(): Promise<string> {
    if (this.refresher === null) {
      throw new Error("No token exchange configured");
    }
    return this.refresher.refresh();
  }

  private async dispatch(
    method: string,
    path: string,
    payload: string | undefined,
    extraHeaders: Record<string, string>,
    controller: AbortController
  ): Promise<Response> {
    const headers = buildHeaders([
      ...Object.entries(this.defaultHeaders),
      ...(payload === undefined ? [] : [["Content-Type", "application/json"] as [string, string]]),
      ...Object.entries(extraHeaders),
    ]);
    return this.fetchImpl(this.buildUrl(path), {
      method,
      headers,
      signal: controller.signal,
      body: payload,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    const extraHeaders = assertHeaderMap(options?.headers);
    const secrets = collectSecrets([
      ...Object.entries(this.defaultHeaders),
      ...extraHeaders,
    ]);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const response = await this.dispatch(method, path, payload, options?.headers ?? {}, controller);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new AmplifyApiError(
          scrubSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          redactSecrets(parsed, secrets)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AmplifyApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt));
          continue;
        }
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(scrubSecrets(`${method} ${path} failed: ${message}`, secrets));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  private async call<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    options?: RequestOptions,
    body?: JsonObject,
    query?: QueryParams
  ): Promise<T> {
    return this.request<T>(method, appendQuery(fillPath(template, params), query), body, options);
  }

  /** Creates a new Amplify app. */
  createApp(body: CreateAppRequest, options?: RequestOptions): Promise<AppResult> {
    return this.call<AppResult>("POST", "/apps", {}, options, body);
  }

  /** Returns a list of the existing Amplify apps. */
  listApps(query: PageQuery = {}, options?: RequestOptions): Promise<AppsResult> {
    return this.call<AppsResult>("GET", "/apps", {}, options, undefined, query);
  }

  /** Creates a new backend environment for an Amplify app. */
  createBackendEnvironment(
    appId: string,
    body: CreateBackendEnvironmentRequest,
    options?: RequestOptions
  ): Promise<BackendEnvironmentResult> {
    return this.call<BackendEnvironmentResult>("POST", "/apps/{appId}/backendenvironments", { appId }, options, body);
  }

  /** Lists the backend environments for an Amplify app. */
  listBackendEnvironments(
    appId: string,
    query: PageQuery & { environmentName?: string } = {},
    options?: RequestOptions
  ): Promise<BackendEnvironmentsResult> {
    return this.call<BackendEnvironmentsResult>("GET", "/apps/{appId}/backendenvironments", { appId }, options, undefined, query);
  }

  /** Creates a new branch for an Amplify app. */
  createBranch(appId: string, body: CreateBranchRequest, options?: RequestOptions): Promise<BranchResult> {
    return this.call<BranchResult>("POST", "/apps/{appId}/branches", { appId }, options, body);
  }

  /** Lists the branches of an Amplify app. */
  listBranches(appId: string, query: PageQuery = {}, options?: RequestOptions): Promise<BranchesResult> {
    return this.call<BranchesResult>("GET", "/apps/{appId}/branches", { appId }, options, undefined, query);
  }

  /** Creates a deployment for a manually deployed Amplify app. */
  createDeployment(
    appId: string,
    branchName: string,
    body: CreateDeploymentRequest = {},
    options?: RequestOptions
  ): Promise<DeploymentResult> {
    return this.call<DeploymentResult>("POST", "/apps/{appId}/branches/{branchName}/deployments", { appId, branchName }, options, body);
  }

  /** Creates a new domain association for an Amplify app. */
  createDomainAssociation(
    appId: string,
    body: CreateDomainAssociationRequest,
    options?: RequestOptions
  ): Promise<DomainAssociationResult> {
    return this.call<DomainAssociationResult>("POST", "/apps/{appId}/domains", { appId }, options, body);
  }

  /** Returns the domain associations for an Amplify app. */
  listDomainAssociations(
    appId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<DomainAssociationsResult> {
    return this.call<DomainAssociationsResult>("GET", "/apps/{appId}/domains", { appId }, options, undefined, query);
  }

  /** Creates a new webhook on an Amplify app. */
  createWebhook(appId: string, body: CreateWebhookRequest, options?: RequestOptions): Promise<WebhookResult> {
    return this.call<WebhookResult>("POST", "/apps/{appId}/webhooks", { appId }, options, body);
  }

  /** Returns a list of webhooks for an Amplify app. */
  listWebhooks(appId: string, query: PageQuery = {}, options?: RequestOptions): Promise<WebhooksResult> {
    return this.call<WebhooksResult>("GET", "/apps/{appId}/webhooks", { appId }, options, undefined, query);
  }

  /** Deletes an existing Amplify app specified by an app ID. */
  deleteApp(appId: string, options?: RequestOptions): Promise<AppResult> {
    return this.call<AppResult>("DELETE", "/apps/{appId}", { appId }, options);
  }

  /** Returns an existing Amplify app by app ID. */
  getApp(appId: string, options?: RequestOptions): Promise<AppResult> {
    return this.call<AppResult>("GET", "/apps/{appId}", { appId }, options);
  }

  /** Updates an existing Amplify app. */
  updateApp(appId: string, body: UpdateAppRequest, options?: RequestOptions): Promise<AppResult> {
    return this.call<AppResult>("POST", "/apps/{appId}", { appId }, options, body);
  }

  /** Deletes a backend environment for an Amplify app. */
  deleteBackendEnvironment(
    appId: string,
    environmentName: string,
    options?: RequestOptions
  ): Promise<BackendEnvironmentResult> {
    return this.call<BackendEnvironmentResult>("DELETE", "/apps/{appId}/backendenvironments/{environmentName}", { appId, environmentName }, options);
  }

  /** Returns a backend environment for an Amplify app. */
  getBackendEnvironment(
    appId: string,
    environmentName: string,
    options?: RequestOptions
  ): Promise<BackendEnvironmentResult> {
    return this.call<BackendEnvironmentResult>("GET", "/apps/{appId}/backendenvironments/{environmentName}", { appId, environmentName }, options);
  }

  /** Deletes a branch for an Amplify app. */
  deleteBranch(appId: string, branchName: string, options?: RequestOptions): Promise<BranchResult> {
    return this.call<BranchResult>("DELETE", "/apps/{appId}/branches/{branchName}", { appId, branchName }, options);
  }

  /** Returns a branch for an Amplify app. */
  getBranch(appId: string, branchName: string, options?: RequestOptions): Promise<BranchResult> {
    return this.call<BranchResult>("GET", "/apps/{appId}/branches/{branchName}", { appId, branchName }, options);
  }

  /** Updates a branch for an Amplify app. */
  updateBranch(
    appId: string,
    branchName: string,
    body: UpdateBranchRequest,
    options?: RequestOptions
  ): Promise<BranchResult> {
    return this.call<BranchResult>("POST", "/apps/{appId}/branches/{branchName}", { appId, branchName }, options, body);
  }

  /** Deletes a domain association for an Amplify app. */
  deleteDomainAssociation(
    appId: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<DomainAssociationResult> {
    return this.call<DomainAssociationResult>("DELETE", "/apps/{appId}/domains/{domainName}", { appId, domainName }, options);
  }

  /** Returns the domain information for an Amplify app. */
  getDomainAssociation(
    appId: string,
    domainName: string,
    options?: RequestOptions
  ): Promise<DomainAssociationResult> {
    return this.call<DomainAssociationResult>("GET", "/apps/{appId}/domains/{domainName}", { appId, domainName }, options);
  }

  /** Updates a domain association for an Amplify app. */
  updateDomainAssociation(
    appId: string,
    domainName: string,
    body: UpdateDomainAssociationRequest,
    options?: RequestOptions
  ): Promise<DomainAssociationResult> {
    return this.call<DomainAssociationResult>("POST", "/apps/{appId}/domains/{domainName}", { appId, domainName }, options, body);
  }

  /** Deletes a job for a branch of an Amplify app. */
  deleteJob(appId: string, branchName: string, jobId: string, options?: RequestOptions): Promise<JobSummaryResult> {
    return this.call<JobSummaryResult>("DELETE", "/apps/{appId}/branches/{branchName}/jobs/{jobId}", { appId, branchName, jobId }, options);
  }

  /** Returns a job for a branch of an Amplify app. */
  getJob(appId: string, branchName: string, jobId: string, options?: RequestOptions): Promise<JobResult> {
    return this.call<JobResult>("GET", "/apps/{appId}/branches/{branchName}/jobs/{jobId}", { appId, branchName, jobId }, options);
  }

  /** Deletes a webhook. */
  deleteWebhook(webhookId: string, options?: RequestOptions): Promise<WebhookResult> {
    return this.call<WebhookResult>("DELETE", "/webhooks/{webhookId}", { webhookId }, options);
  }

  /** Returns the webhook information for a specified webhook ID. */
  getWebhook(webhookId: string, options?: RequestOptions): Promise<WebhookResult> {
    return this.call<WebhookResult>("GET", "/webhooks/{webhookId}", { webhookId }, options);
  }

  /** Updates a webhook. */
  updateWebhook(webhookId: string, body: UpdateWebhookRequest, options?: RequestOptions): Promise<WebhookResult> {
    return this.call<WebhookResult>("POST", "/webhooks/{webhookId}", { webhookId }, options, body);
  }

  /** Returns the website access logs for a specific time range using a presigned URL. */
  generateAccessLogs(
    appId: string,
    body: GenerateAccessLogsRequest,
    options?: RequestOptions
  ): Promise<AccessLogsResult> {
    return this.call<AccessLogsResult>("POST", "/apps/{appId}/accesslogs", { appId }, options, body);
  }

  /** Returns the artifact info that corresponds to an artifact id. */
  getArtifactUrl(artifactId: string, options?: RequestOptions): Promise<ArtifactUrlResult> {
    return this.call<ArtifactUrlResult>("GET", "/artifacts/{artifactId}", { artifactId }, options);
  }

  /** Returns a list of artifacts for a specified app, branch, and job. */
  listArtifacts(
    appId: string,
    branchName: string,
    jobId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<ArtifactsResult> {
    return this.call<ArtifactsResult>("GET", "/apps/{appId}/branches/{branchName}/jobs/{jobId}/artifacts", { appId, branchName, jobId }, options, undefined, query);
  }

  /** Lists the jobs for a branch of an Amplify app. */
  listJobs(
    appId: string,
    branchName: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JobSummariesResult> {
    return this.call<JobSummariesResult>("GET", "/apps/{appId}/branches/{branchName}/jobs", { appId, branchName }, options, undefined, query);
  }

  /** Starts a new job for a branch of an Amplify app. */
  startJob(
    appId: string,
    branchName: string,
    body: StartJobRequest,
    options?: RequestOptions
  ): Promise<JobSummaryResult> {
    return this.call<JobSummaryResult>("POST", "/apps/{appId}/branches/{branchName}/jobs", { appId, branchName }, options, body);
  }

  /** Returns a list of tags for a specified Amazon Resource Name (ARN). */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<TagsResult> {
    return this.call<TagsResult>("GET", "/tags/{resourceArn}", { resourceArn }, options);
  }

  /** Tags the resource with a tag key and value. */
  tagResource(resourceArn: string, body: TagResourceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.call<EmptyResult>("POST", "/tags/{resourceArn}", { resourceArn }, options, body);
  }

  /** Starts a deployment for a manually deployed app. */
  startDeployment(
    appId: string,
    branchName: string,
    body: StartDeploymentRequest = {},
    options?: RequestOptions
  ): Promise<JobSummaryResult> {
    return this.call<JobSummaryResult>("POST", "/apps/{appId}/branches/{branchName}/deployments/start", { appId, branchName }, options, body);
  }

  /** Stops a job that is in progress for a branch of an Amplify app. */
  stopJob(appId: string, branchName: string, jobId: string, options?: RequestOptions): Promise<JobSummaryResult> {
    return this.call<JobSummaryResult>("DELETE", "/apps/{appId}/branches/{branchName}/jobs/{jobId}/stop", { appId, branchName, jobId }, options);
  }

  /** Untags a resource with a specified Amazon Resource Name (ARN). */
  untagResource(resourceArn: string, tagKeys: readonly string[], options?: RequestOptions): Promise<EmptyResult> {
    return this.call<EmptyResult>("DELETE", "/tags/{resourceArn}#tagKeys", { resourceArn }, options, undefined, { tagKeys });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AmplifyClientConfig = {}): AmplifyClient {
  return new AmplifyClient(config);
}
