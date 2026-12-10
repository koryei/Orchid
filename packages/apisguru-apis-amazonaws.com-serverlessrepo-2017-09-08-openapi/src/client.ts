/**
 * Zero-dependency TypeScript SDK for the AWS Serverless Application Repository
 * (2017-09-08), generated from the public OpenAPI document.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS REST-JSON protocol: the operation
 * input is sent as a JSON body and path parameters are substituted into the
 * URL template.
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

/** Query string values accepted by read operations. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Path parameter values substituted into a URL template. */
export type PathParams = Record<string, string | number | boolean>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  query?: QueryParams;
  signal?: AbortSignal;
}

/** Configuration for {@link ServerlessRepoClient}. */
export interface ServerlessRepoConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ServerlessRepoApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ServerlessRepoApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://serverlessrepo.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Substitutes path parameters into a URL template, percent-encoding each value. */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Serializes query parameters, dropping undefined values. */
export function buildQuery(query?: QueryParams): string {
  if (query === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      search.set(key, String(value));
    }
  }
  const encoded = search.toString();
  return encoded.length === 0 ? "" : `?${encoded}`;
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as JsonObject;
    for (const key of ["code", "errorCode", "message"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) {
        return value;
      }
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

/* ------------------------------------------------------------------ */
/* Request and response types                                          */
/* ------------------------------------------------------------------ */

/** Body of CreateApplication. */
export interface CreateApplicationInput extends JsonObject {
  author: string;
  description: string;
  name: string;
  homePageUrl?: string;
  labels?: string[];
  licenseBody?: string;
  licenseUrl?: string;
  readmeBody?: string;
  readmeUrl?: string;
  semanticVersion?: string;
  sourceCodeArchiveUrl?: string;
  sourceCodeUrl?: string;
  spdxLicenseId?: string;
  templateBody?: string;
  templateUrl?: string;
}

/** Body of CreateApplicationVersion. */
export interface CreateApplicationVersionInput extends JsonObject {
  sourceCodeArchiveUrl?: string;
  sourceCodeUrl?: string;
  templateBody?: string;
  templateUrl?: string;
}

/** Body of CreateCloudFormationChangeSet. */
export interface CreateCloudFormationChangeSetInput extends JsonObject {
  stackName: string;
  capabilities?: string[];
  changeSetName?: string;
  clientToken?: string;
  description?: string;
  notificationArns?: string[];
  parameterOverrides?: Array<{ Name: string; Value: string }>;
  resourceTypes?: string[];
  rollbackConfiguration?: {
    MonitoringTimeInMinutes?: number;
    RollbackTriggers?: Array<{ Arn: string; Type: string }>;
  };
  semanticVersion?: string;
  tags?: Array<{ Key: string; Value: string }>;
  templateId?: string;
}

/** Body of CreateCloudFormationTemplate. */
export interface CreateCloudFormationTemplateInput extends JsonObject {
  semanticVersion?: string;
}

/** Body of UpdateApplication. */
export interface UpdateApplicationInput extends JsonObject {
  author?: string;
  description?: string;
  homePageUrl?: string;
  labels?: string[];
  readmeBody?: string;
  readmeUrl?: string;
}

/** One resource-based policy statement. */
export interface ApplicationPolicyStatement extends JsonObject {
  Principals: string[];
  Actions: string[];
  PrincipalOrgIDs?: string[];
  StatementId?: string;
}

/** Body of PutApplicationPolicy. */
export interface PutApplicationPolicyInput extends JsonObject {
  statements: ApplicationPolicyStatement[];
}

/** Body of UnshareApplication. */
export interface UnshareApplicationInput extends JsonObject {
  organizationId: string;
}

/** Query accepted by ListApplications. */
export interface ListApplicationsQuery {
  maxItems?: number;
  nextToken?: string;
  MaxItems?: string;
  NextToken?: string;
}

/** Query accepted by ListApplicationDependencies. */
export interface ListApplicationDependenciesQuery {
  maxItems?: number;
  nextToken?: string;
  semanticVersion?: string;
  MaxItems?: string;
  NextToken?: string;
}

/** Query accepted by ListApplicationVersions. */
export interface ListApplicationVersionsQuery {
  maxItems?: number;
  nextToken?: string;
  MaxItems?: string;
  NextToken?: string;
}

/** Query accepted by GetApplication. */
export interface GetApplicationQuery {
  semanticVersion?: string;
}

/** Version information about an application. */
export interface Version extends JsonObject {
  ApplicationId?: string;
  CreationTime?: string;
  ParameterDefinitions?: JsonObject[];
  RequiredCapabilities?: string[];
  ResourcesSupported?: boolean;
  SemanticVersion?: string;
  SourceCodeArchiveUrl?: string;
  SourceCodeUrl?: string;
  TemplateUrl?: string;
}

/** Summary of an application. */
export interface ApplicationSummary extends JsonObject {
  ApplicationId?: string;
  Author?: string;
  CreationTime?: string;
  Description?: string;
  HomePageUrl?: string;
  Labels?: string[];
  Name?: string;
  SpdxLicenseId?: string;
}

/** Result of an operation whose response carries no body. */
export type EmptyResult = JsonObject;

/* ------------------------------------------------------------------ */
/* Endpoint manifest                                                   */
/* ------------------------------------------------------------------ */

/** Every (method, path) pair of the OpenAPI document, in specification order. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: "/applications", operationId: "CreateApplication" },
  { method: "GET", path: "/applications", operationId: "ListApplications" },
  {
    method: "PUT",
    path: "/applications/{applicationId}/versions/{semanticVersion}",
    operationId: "CreateApplicationVersion",
  },
  {
    method: "POST",
    path: "/applications/{applicationId}/changesets",
    operationId: "CreateCloudFormationChangeSet",
  },
  {
    method: "POST",
    path: "/applications/{applicationId}/templates",
    operationId: "CreateCloudFormationTemplate",
  },
  {
    method: "DELETE",
    path: "/applications/{applicationId}",
    operationId: "DeleteApplication",
  },
  {
    method: "GET",
    path: "/applications/{applicationId}",
    operationId: "GetApplication",
  },
  {
    method: "PATCH",
    path: "/applications/{applicationId}",
    operationId: "UpdateApplication",
  },
  {
    method: "GET",
    path: "/applications/{applicationId}/policy",
    operationId: "GetApplicationPolicy",
  },
  {
    method: "PUT",
    path: "/applications/{applicationId}/policy",
    operationId: "PutApplicationPolicy",
  },
  {
    method: "GET",
    path: "/applications/{applicationId}/templates/{templateId}",
    operationId: "GetCloudFormationTemplate",
  },
  {
    method: "GET",
    path: "/applications/{applicationId}/dependencies",
    operationId: "ListApplicationDependencies",
  },
  {
    method: "GET",
    path: "/applications/{applicationId}/versions",
    operationId: "ListApplicationVersions",
  },
  {
    method: "POST",
    path: "/applications/{applicationId}/unshare",
    operationId: "UnshareApplication",
  },
];

/* ------------------------------------------------------------------ */
/* Client                                                              */
/* ------------------------------------------------------------------ */

interface SendOptions {
  pathParams?: PathParams;
  query?: QueryParams;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Client for the AWS Serverless Application Repository.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ServerlessRepoClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ServerlessRepoConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://serverlessrepo.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a path template and query into an absolute request URL. */
  buildUrl(pathTemplate: string, params?: PathParams, query?: QueryParams): string {
    return `${this.baseUrl}${fillPath(pathTemplate, params)}${buildQuery(query)}`;
  }

  private async send<T>(method: string, pathTemplate: string, options: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        const retryable = RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries;
        if (retryable && external?.aborted !== true) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ServerlessRepoApiError(
          `HTTP ${response.status} for ${method} ${fillPath(pathTemplate, options.pathParams)}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ServerlessRepoApiError || external?.aborted === true) {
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

  /** Creates an application, optionally with its first version. */
  createApplication(body: CreateApplicationInput, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/applications", {
      body,
      headers: options?.headers,
      query: options?.query,
      signal: options?.signal,
    });
  }

  /** Lists applications owned by the requester. */
  listApplications(
    query: ListApplicationsQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/applications", {
      query: { ...query, ...options?.query },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates an application version. */
  createApplicationVersion(
    applicationId: string,
    semanticVersion: string,
    body: CreateApplicationVersionInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "PUT",
      "/applications/{applicationId}/versions/{semanticVersion}",
      {
        pathParams: { applicationId, semanticVersion },
        body,
        headers: options?.headers,
        query: options?.query,
        signal: options?.signal,
      }
    );
  }

  /** Creates a CloudFormation change set for the given application. */
  createCloudFormationChangeSet(
    applicationId: string,
    body: CreateCloudFormationChangeSetInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/applications/{applicationId}/changesets", {
      pathParams: { applicationId },
      body,
      headers: options?.headers,
      query: options?.query,
      signal: options?.signal,
    });
  }

  /** Creates a CloudFormation template for the given application. */
  createCloudFormationTemplate(
    applicationId: string,
    body: CreateCloudFormationTemplateInput = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/applications/{applicationId}/templates", {
      pathParams: { applicationId },
      body,
      headers: options?.headers,
      query: options?.query,
      signal: options?.signal,
    });
  }

  /** Deletes the specified application. */
  deleteApplication(applicationId: string, options?: RequestOptions): Promise<void> {
    return this.send<void>("DELETE", "/applications/{applicationId}", {
      pathParams: { applicationId },
      headers: options?.headers,
      query: options?.query,
      signal: options?.signal,
    });
  }

  /** Gets the specified application. */
  getApplication(
    applicationId: string,
    query: GetApplicationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/applications/{applicationId}", {
      pathParams: { applicationId },
      query: { ...query, ...options?.query },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates the specified application. */
  updateApplication(
    applicationId: string,
    body: UpdateApplicationInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("PATCH", "/applications/{applicationId}", {
      pathParams: { applicationId },
      body,
      headers: options?.headers,
      query: options?.query,
      signal: options?.signal,
    });
  }

  /** Retrieves the resource policy of the application. */
  getApplicationPolicy(applicationId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/applications/{applicationId}/policy", {
      pathParams: { applicationId },
      headers: options?.headers,
      query: options?.query,
      signal: options?.signal,
    });
  }

  /** Sets the resource policy of the application. */
  putApplicationPolicy(
    applicationId: string,
    body: PutApplicationPolicyInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("PUT", "/applications/{applicationId}/policy", {
      pathParams: { applicationId },
      body,
      headers: options?.headers,
      query: options?.query,
      signal: options?.signal,
    });
  }

  /** Gets the specified CloudFormation template. */
  getCloudFormationTemplate(
    applicationId: string,
    templateId: string,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      "/applications/{applicationId}/templates/{templateId}",
      {
        pathParams: { applicationId, templateId },
        headers: options?.headers,
        query: options?.query,
        signal: options?.signal,
      }
    );
  }

  /** Retrieves the applications nested in the containing application. */
  listApplicationDependencies(
    applicationId: string,
    query: ListApplicationDependenciesQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/applications/{applicationId}/dependencies", {
      pathParams: { applicationId },
      query: { ...query, ...options?.query },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the versions of the specified application. */
  listApplicationVersions(
    applicationId: string,
    query: ListApplicationVersionsQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/applications/{applicationId}/versions", {
      pathParams: { applicationId },
      query: { ...query, ...options?.query },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Unshares an application from an AWS Organization. */
  unshareApplication(
    applicationId: string,
    body: UnshareApplicationInput,
    options?: RequestOptions
  ): Promise<void> {
    return this.send<void>("POST", "/applications/{applicationId}/unshare", {
      pathParams: { applicationId },
      body,
      headers: options?.headers,
      query: options?.query,
      signal: options?.signal,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ServerlessRepoConfig = {}): ServerlessRepoClient {
  return new ServerlessRepoClient(config);
}
