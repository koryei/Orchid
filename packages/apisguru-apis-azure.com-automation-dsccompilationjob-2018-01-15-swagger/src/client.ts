/**
 * Zero-dependency TypeScript SDK for the Azure Automation DSC compilation job API
 * (`apisguru-apis-azure.com-automation-dsccompilationjob-2018-01-15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";

/** 100% of the operations defined in the DSC compilation job OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/compilationjobs`,
    operationId: "DscCompilationJob_ListByAutomationAccount",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/compilationjobs/{compilationJobName}`,
    operationId: "DscCompilationJob_Get",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/compilationjobs/{compilationJobName}`,
    operationId: "DscCompilationJob_Create",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/compilationjobs/{jobId}/streams`,
    operationId: "DscCompilationJobStream_ListByJob",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/compilationjobs/{jobId}/streams/{jobStreamId}`,
    operationId: "DscCompilationJob_GetStream",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The status of a DSC compilation job. */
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

/** The provisioning state of a resource. */
export type JobProvisioningState = "Failed" | "Succeeded" | "Suspended" | "Processing";

/** The type of a job stream entry. */
export type JobStreamType = "Progress" | "Output" | "Warning" | "Error" | "Debug" | "Verbose" | "Any";

/** The Dsc configuration associated with an entity. */
export interface DscConfigurationAssociationProperty {
  readonly name?: string;
}

/** Core ARM resource properties. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of a DSC compilation job. */
export interface DscCompilationJobProperties {
  readonly configuration?: DscConfigurationAssociationProperty;
  readonly creationTime?: string;
  readonly endTime?: string | null;
  readonly exception?: string;
  readonly jobId?: string;
  readonly lastModifiedTime?: string;
  readonly lastStatusModifiedTime?: string | null;
  readonly parameters?: Readonly<Record<string, string>>;
  readonly provisioningState?: JobProvisioningState;
  readonly runOn?: string;
  readonly startTime?: string | null;
  readonly startedBy?: string;
  readonly status?: JobStatus;
  readonly statusDetails?: string;
}

/** Definition of a DSC compilation job. */
export interface DscCompilationJob extends ArmResource {
  readonly properties?: DscCompilationJobProperties;
}

/** The response model for the list compilation job operation. */
export interface DscCompilationJobListResult {
  readonly nextLink?: string;
  readonly value?: readonly DscCompilationJob[];
}

/** Properties supplied when creating a compilation job. */
export interface DscCompilationJobCreateProperties {
  readonly configuration: DscConfigurationAssociationProperty;
  readonly incrementNodeConfigurationBuild?: boolean;
  readonly parameters?: Readonly<Record<string, string>>;
}

/** The parameters supplied to the create compilation job operation. */
export interface DscCompilationJobCreateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties: DscCompilationJobCreateProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Definition of a job stream. */
export interface JobStreamProperties {
  readonly jobStreamId?: string;
  readonly streamText?: string;
  readonly streamType?: JobStreamType;
  readonly summary?: string;
  readonly time?: string;
  readonly value?: Readonly<Record<string, unknown>>;
}

/** Definition of a job stream resource. */
export interface JobStream {
  readonly id?: string;
  readonly properties?: JobStreamProperties;
}

/** The response model for the list job stream operation. */
export interface JobStreamListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobStream[];
}

/** Parameters accepted by {@link DscCompilationJobClient.listCompilationJobs}. */
export interface ListCompilationJobsParams {
  readonly filter?: string;
}

/** Constructor options for {@link DscCompilationJobClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-01-15`. */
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
const DEFAULT_API_VERSION = "2018-01-15";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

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
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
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
 * Typed client for the Azure Automation DSC compilation job API.
 *
 * @example
 * const client = new DscCompilationJobClient({ token: process.env.AZURE_TOKEN });
 * const jobs = await client.listCompilationJobs("sub", "rg", "account");
 */
export class DscCompilationJobClient {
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

  /** `GET .../compilationjobs` - retrieve a list of DSC compilation jobs. */
  async listCompilationJobs(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    params: ListCompilationJobsParams = {},
    options: RequestOptions = {}
  ): Promise<DscCompilationJobListResult> {
    return this.send<DscCompilationJobListResult>("GET", this.accountPath("compilationjobs", {
      subscriptionId,
      resourceGroupName,
      automationAccountName,
    }), { query: { "$filter": params.filter }, signal: options.signal });
  }

  /** `GET .../compilationjobs/{compilationJobName}` - retrieve one compilation job. */
  async getCompilationJob(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    compilationJobName: string,
    options: RequestOptions = {}
  ): Promise<DscCompilationJob> {
    return this.send<DscCompilationJob>(
      "GET",
      this.accountPath(`compilationjobs/${encodeSegment("compilationJobName", compilationJobName)}`, {
        subscriptionId,
        resourceGroupName,
        automationAccountName,
      }),
      { signal: options.signal }
    );
  }

  /** `PUT .../compilationjobs/{compilationJobName}` - create a compilation job. */
  async createCompilationJob(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    compilationJobName: string,
    body: DscCompilationJobCreateParameters,
    options: RequestOptions = {}
  ): Promise<DscCompilationJob> {
    return this.send<DscCompilationJob>(
      "PUT",
      this.accountPath(`compilationjobs/${encodeSegment("compilationJobName", compilationJobName)}`, {
        subscriptionId,
        resourceGroupName,
        automationAccountName,
      }),
      { body, signal: options.signal }
    );
  }

  /** `GET .../compilationjobs/{jobId}/streams` - retrieve all job streams. */
  async listJobStreams(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    jobId: string,
    options: RequestOptions = {}
  ): Promise<JobStreamListResult> {
    return this.send<JobStreamListResult>(
      "GET",
      this.accountPath(`compilationjobs/${encodeSegment("jobId", jobId)}/streams`, {
        subscriptionId,
        resourceGroupName,
        automationAccountName,
      }),
      { signal: options.signal }
    );
  }

  /** `GET .../compilationjobs/{jobId}/streams/{jobStreamId}` - retrieve one job stream. */
  async getJobStream(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    jobId: string,
    jobStreamId: string,
    options: RequestOptions = {}
  ): Promise<JobStream> {
    return this.send<JobStream>(
      "GET",
      this.accountPath(
        `compilationjobs/${encodeSegment("jobId", jobId)}/streams/${encodeSegment("jobStreamId", jobStreamId)}`,
        { subscriptionId, resourceGroupName, automationAccountName }
      ),
      { signal: options.signal }
    );
  }

  private accountPath(
    suffix: string,
    ids: Readonly<{
      subscriptionId: string;
      resourceGroupName: string;
      automationAccountName: string;
    }>
  ): string {
    const base = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}",
      ids
    );
    return `${base}/${suffix}`;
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

/** Convenience factory mirroring `new DscCompilationJobClient(options)`. */
export function createClient(options: ClientOptions = {}): DscCompilationJobClient {
  return new DscCompilationJobClient(options);
}
