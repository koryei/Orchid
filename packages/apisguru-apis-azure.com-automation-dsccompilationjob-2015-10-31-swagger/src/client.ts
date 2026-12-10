/**
 * Zero-dependency TypeScript SDK for the Azure Automation DSC Compilation Job
 * API (`apisguru-apis-azure.com-automation-dsccompilationjob-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs",
    operationId: "DscCompilationJob_ListByAutomationAccount",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs/{compilationJobId}",
    operationId: "DscCompilationJob_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs/{compilationJobId}",
    operationId: "DscCompilationJob_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs/{jobId}/streams/",
    operationId: "DscCompilationJobStream_ListByJob",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/compilationjobs/{jobId}/streams/{jobStreamId}",
    operationId: "DscCompilationJob_GetStream",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Provisioning state of a DSC compilation job resource. */
export type JobProvisioningState = "Failed" | "Succeeded" | "Suspended" | "Processing";

/** Status of a DSC compilation job. */
export type JobStatus =
  | "New"
  | "Activating"
  | "Running"
  | "Completed"
  | "Failed"
  | "Stopped"
  | "Blocked"
  | "Suspended"
  | "Disconnected"
  | "Suspending"
  | "Stopping"
  | "Resuming"
  | "Removing";

/** Type of a job stream record. */
export type JobStreamType = "Progress" | "Output" | "Warning" | "Error" | "Debug" | "Verbose" | "Any";

/** The Dsc configuration property associated with the entity. */
export interface DscConfigurationAssociationProperty {
  readonly name?: string;
}

/** Definition of Dsc Compilation job properties. */
export interface DscCompilationJobProperties {
  readonly configuration?: DscConfigurationAssociationProperty;
  readonly creationTime?: string;
  readonly endTime?: string | null;
  readonly exception?: string;
  readonly jobId?: string;
  readonly lastModifiedTime?: string;
  readonly lastStatusModifiedTime?: string | null;
  readonly parameters?: Record<string, string>;
  readonly provisioningState?: JobProvisioningState;
  readonly runOn?: string;
  readonly startTime?: string | null;
  readonly startedBy?: string;
  readonly status?: JobStatus;
  readonly statusDetails?: string;
}

/** Definition of the Dsc Compilation job. */
export interface DscCompilationJob {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: DscCompilationJobProperties;
}

/** The response model for the list job operation. */
export interface DscCompilationJobListResult {
  readonly nextLink?: string;
  readonly value?: readonly DscCompilationJob[];
}

/** The parameters supplied to the create compilation job operation. */
export interface DscCompilationJobCreateProperties {
  readonly configuration: DscConfigurationAssociationProperty;
  readonly incrementNodeConfigurationBuild?: boolean;
  readonly parameters?: Record<string, string>;
}

/** The parameters supplied to the create compilation job operation. */
export interface DscCompilationJobCreateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties: DscCompilationJobCreateProperties;
  readonly tags?: Record<string, string>;
}

/** Definition of a job stream. */
export interface JobStreamProperties {
  readonly jobStreamId?: string;
  readonly streamText?: string;
  readonly streamType?: JobStreamType;
  readonly summary?: string;
  readonly time?: string;
  readonly value?: Record<string, unknown>;
}

/** Definition of the job stream. */
export interface JobStream {
  readonly id?: string;
  readonly properties?: JobStreamProperties;
}

/** The response model for the list job stream operation. */
export interface JobStreamListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobStream[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription identifier used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Scope of every operation: one automation account in one resource group. */
export interface AutomationAccountParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly automationAccountName: string;
}

/** Parameters identifying one DSC compilation job by its compilation job id. */
export interface CompilationJobParams extends AutomationAccountParams {
  readonly compilationJobId: string;
}

/** Parameters identifying one DSC compilation job by its job id. */
export interface JobParams extends AutomationAccountParams {
  readonly jobId: string;
}

/** Parameters identifying one job stream. */
export interface JobStreamParams extends JobParams {
  readonly jobStreamId: string;
}

/** Optional filters for the compilation job listing operation. */
export interface ListJobsOptions extends RequestOptions {
  readonly filter?: string;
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
const DEFAULT_API_VERSION = "2015-10-31";
const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";
const JOBS_PATH = `${ACCOUNT_PATH}/compilationjobs`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Automation DSC Compilation Job API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const jobs = await client.listByAutomationAccount({ resourceGroupName: "rg", automationAccountName: "acct" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const supplied = pathParams[key];
      const value = key === "subscriptionId" && supplied === undefined ? this.subscriptionId : supplied;
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../compilationjobs` — retrieve a list of dsc compilation jobs. */
  async listByAutomationAccount(
    params: AutomationAccountParams,
    options: ListJobsOptions = {}
  ): Promise<DscCompilationJobListResult> {
    return this.request<DscCompilationJobListResult>("GET", JOBS_PATH, this.scope(params), undefined, {
      ...options,
      filter: options.filter,
    });
  }

  /** `GET .../compilationjobs/{compilationJobId}` — retrieve one compilation job. */
  async get(params: CompilationJobParams, options: RequestOptions = {}): Promise<DscCompilationJob> {
    return this.request<DscCompilationJob>(
      "GET",
      `${JOBS_PATH}/{compilationJobId}`,
      { ...this.scope(params), compilationJobId: params.compilationJobId },
      undefined,
      options
    );
  }

  /** `PUT .../compilationjobs/{compilationJobId}` — create the compilation job of the configuration. */
  async create(
    params: CompilationJobParams,
    body: DscCompilationJobCreateParameters,
    options: RequestOptions = {}
  ): Promise<DscCompilationJob> {
    return this.request<DscCompilationJob>(
      "PUT",
      `${JOBS_PATH}/{compilationJobId}`,
      { ...this.scope(params), compilationJobId: params.compilationJobId },
      body,
      options
    );
  }

  /** `GET .../compilationjobs/{jobId}/streams/` — retrieve all job streams for the compilation job. */
  async listStreamsByJob(params: JobParams, options: RequestOptions = {}): Promise<JobStreamListResult> {
    return this.request<JobStreamListResult>(
      "GET",
      `${JOBS_PATH}/{jobId}/streams/`,
      { ...this.scope(params), jobId: params.jobId },
      undefined,
      options
    );
  }

  /** `GET .../compilationjobs/{jobId}/streams/{jobStreamId}` — retrieve one job stream. */
  async getStream(params: JobStreamParams, options: RequestOptions = {}): Promise<JobStream> {
    return this.request<JobStream>(
      "GET",
      `${JOBS_PATH}/{jobId}/streams/{jobStreamId}`,
      { ...this.scope(params), jobId: params.jobId, jobStreamId: params.jobStreamId },
      undefined,
      options
    );
  }

  private scope(params: AutomationAccountParams): Record<string, PathValue> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    const scope: Record<string, PathValue> = {
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
    };
    if (subscriptionId !== "") {
      scope["subscriptionId"] = subscriptionId;
    }
    return scope;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions & { filter?: string }
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "$filter": options.filter,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
