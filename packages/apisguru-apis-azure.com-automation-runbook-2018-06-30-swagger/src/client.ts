/**
 * Zero-dependency TypeScript SDK for the Azure Automation Runbook Resource
 * Provider (`apisguru-apis-azure.com-automation-runbook-2018-06-30-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RUNBOOKS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation" +
  "/automationAccounts/{automationAccountName}/runbooks";
const RUNBOOK_PATH = `${RUNBOOKS_PATH}/{runbookName}`;
const DRAFT_PATH = `${RUNBOOK_PATH}/draft`;
const TEST_JOB_PATH = `${DRAFT_PATH}/testJob`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: RUNBOOKS_PATH, operationId: "Runbook_ListByAutomationAccount" },
  { method: "DELETE", path: RUNBOOK_PATH, operationId: "Runbook_Delete" },
  { method: "GET", path: RUNBOOK_PATH, operationId: "Runbook_Get" },
  { method: "PATCH", path: RUNBOOK_PATH, operationId: "Runbook_Update" },
  { method: "PUT", path: RUNBOOK_PATH, operationId: "Runbook_CreateOrUpdate" },
  { method: "GET", path: `${RUNBOOK_PATH}/content`, operationId: "Runbook_GetContent" },
  { method: "GET", path: DRAFT_PATH, operationId: "RunbookDraft_Get" },
  { method: "GET", path: `${DRAFT_PATH}/content`, operationId: "RunbookDraft_GetContent" },
  { method: "PUT", path: `${DRAFT_PATH}/content`, operationId: "RunbookDraft_ReplaceContent" },
  { method: "GET", path: TEST_JOB_PATH, operationId: "TestJob_Get" },
  { method: "PUT", path: TEST_JOB_PATH, operationId: "TestJob_Create" },
  { method: "POST", path: `${TEST_JOB_PATH}/resume`, operationId: "TestJob_Resume" },
  { method: "POST", path: `${TEST_JOB_PATH}/stop`, operationId: "TestJob_Stop" },
  { method: "GET", path: `${TEST_JOB_PATH}/streams`, operationId: "TestJobStreams_ListByTestJob" },
  { method: "GET", path: `${TEST_JOB_PATH}/streams/{jobStreamId}`, operationId: "TestJobStreams_Get" },
  { method: "POST", path: `${TEST_JOB_PATH}/suspend`, operationId: "TestJob_Suspend" },
  { method: "POST", path: `${DRAFT_PATH}/undoEdit`, operationId: "RunbookDraft_UndoEdit" },
  { method: "POST", path: `${RUNBOOK_PATH}/publish`, operationId: "Runbook_Publish" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Runbook type reported by the service. */
export type RunbookTypeEnum =
  | "Script"
  | "Graph"
  | "PowerShellWorkflow"
  | "PowerShell"
  | "GraphPowerShellWorkflow"
  | "GraphPowerShell";

/** Lifecycle state of a runbook. */
export type RunbookState = "New" | "Edit" | "Published";

/** Provisioning state of a runbook. */
export type RunbookProvisioningState = "Succeeded";

/** Stream type of a job stream entry. */
export type JobStreamType = "Progress" | "Output" | "Warning" | "Error" | "Debug" | "Verbose" | "Any";

/** Content hash of runbook content. */
export interface ContentHash {
  readonly algorithm: string;
  readonly value: string;
}

/** Link describing where runbook content lives. */
export interface ContentLink {
  readonly contentHash?: ContentHash;
  readonly uri?: string;
  readonly version?: string;
}

/** One declared runbook parameter. */
export interface RunbookParameter {
  readonly defaultValue?: string;
  readonly isMandatory?: boolean;
  readonly position?: number;
  readonly type?: string;
}

/** Draft representation of a runbook. */
export interface RunbookDraft {
  readonly creationTime?: string;
  readonly draftContentLink?: ContentLink;
  readonly inEdit?: boolean;
  readonly lastModifiedTime?: string;
  readonly outputTypes?: readonly string[];
  readonly parameters?: Readonly<Record<string, RunbookParameter>>;
}

/** Properties of a runbook resource. */
export interface RunbookProperties {
  readonly creationTime?: string;
  readonly description?: string;
  readonly draft?: RunbookDraft;
  readonly jobCount?: number;
  readonly lastModifiedBy?: string;
  readonly lastModifiedTime?: string;
  readonly logActivityTrace?: number;
  readonly logProgress?: boolean;
  readonly logVerbose?: boolean;
  readonly outputTypes?: readonly string[];
  readonly parameters?: Readonly<Record<string, RunbookParameter>>;
  readonly provisioningState?: RunbookProvisioningState;
  readonly publishContentLink?: ContentLink;
  readonly runbookType?: RunbookTypeEnum;
  readonly state?: RunbookState;
}

/** ARM tracked resource envelope for a runbook. */
export interface Runbook {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RunbookProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Response model for the list runbook operation. */
export interface RunbookListResult {
  readonly nextLink?: string;
  readonly value?: readonly Runbook[];
}

/** Properties accepted when creating or updating a runbook. */
export interface RunbookCreateOrUpdateProperties {
  readonly description?: string;
  readonly draft?: RunbookDraft;
  readonly logActivityTrace?: number;
  readonly logProgress?: boolean;
  readonly logVerbose?: boolean;
  readonly publishContentLink?: ContentLink;
  readonly runbookType: RunbookTypeEnum;
}

/** Request body for `Runbook_CreateOrUpdate`. */
export interface RunbookCreateOrUpdateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties: RunbookCreateOrUpdateProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Properties accepted when updating a runbook. */
export interface RunbookUpdateProperties {
  readonly description?: string;
  readonly logActivityTrace?: number;
  readonly logProgress?: boolean;
  readonly logVerbose?: boolean;
}

/** Request body for `Runbook_Update`. */
export interface RunbookUpdateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RunbookUpdateProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Response model for the undo edit runbook operation. */
export interface RunbookDraftUndoEditResult {
  readonly requestId?: string;
  readonly statusCode?: string;
}

/** Properties of a job stream. */
export interface JobStreamProperties {
  readonly jobStreamId?: string;
  readonly streamText?: string;
  readonly streamType?: JobStreamType;
  readonly summary?: string;
  readonly time?: string;
  readonly value?: Readonly<Record<string, unknown>>;
}

/** One job stream entry. */
export interface JobStream {
  readonly id?: string;
  readonly properties?: JobStreamProperties;
}

/** Response model for the list job stream operation. */
export interface JobStreamListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobStream[];
}

/** Definition of a test job. */
export interface TestJob {
  readonly creationTime?: string;
  readonly endTime?: string;
  readonly exception?: string;
  readonly lastModifiedTime?: string;
  readonly lastStatusModifiedTime?: string;
  readonly logActivityTrace?: number;
  readonly parameters?: Readonly<Record<string, string>>;
  readonly runOn?: string;
  readonly startTime?: string;
  readonly status?: string;
  readonly statusDetails?: string;
}

/** Request body for `TestJob_Create`. */
export interface TestJobCreateParameters {
  readonly parameters?: Readonly<Record<string, string>>;
  readonly runOn?: string;
}

/** Error description and code explaining why an operation failed. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
  signal?: AbortSignal;
}

/** Path parameters shared by every runbook-scoped operation. */
export interface RunbookParams {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
  runbookName: string;
  apiVersion?: string;
}

/** Path parameters shared by every automation-account-scoped operation. */
export interface AutomationAccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
  apiVersion?: string;
}

/** Options accepted by `Runbook_ListByAutomationAccount`. */
export type RunbookListParams = AutomationAccountParams;

/** Options accepted by `Runbook_Get`, `Runbook_Delete`, `Runbook_GetContent` and `Runbook_Publish`. */
export type RunbookNameParams = RunbookParams;

/** Options accepted by `Runbook_CreateOrUpdate`. */
export interface RunbookCreateOrUpdateParams extends RunbookParams {
  body: RunbookCreateOrUpdateParameters;
}

/** Options accepted by `Runbook_Update`. */
export interface RunbookUpdateParams extends RunbookParams {
  body: RunbookUpdateParameters;
}

/** Options accepted by `RunbookDraft_Get` and `RunbookDraft_UndoEdit`. */
export type RunbookDraftParams = RunbookParams;

/** Options accepted by `RunbookDraft_ReplaceContent`. */
export interface RunbookDraftReplaceContentParams extends RunbookParams {
  /** Raw PowerShell draft content. */
  content: string;
}

/** Options accepted by `TestJob_Get` and the resume/stop/suspend operations. */
export type TestJobParams = RunbookParams;

/** Options accepted by `TestJob_Create`. */
export interface TestJobCreateParams extends RunbookParams {
  body: TestJobCreateParameters;
}

/** Options accepted by `TestJobStreams_ListByTestJob`. */
export interface TestJobStreamsListParams extends RunbookParams {
  filter?: string;
}

/** Options accepted by `TestJobStreams_Get`. */
export interface TestJobStreamsGetParams extends RunbookParams {
  jobStreamId: string;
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
const DEFAULT_API_VERSION = "2018-06-30";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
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
 * Typed client for the Azure Automation Runbook Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const runbooks = await client.runbookListByAutomationAccount({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /** `GET .../runbooks` — retrieve a list of runbooks. */
  async runbookListByAutomationAccount(
    params: RunbookListParams,
    options: RequestOptions = {}
  ): Promise<RunbookListResult> {
    return this.request<RunbookListResult>(
      "GET",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../runbooks/{runbookName}` — delete the runbook by name. */
  async runbookDelete(params: RunbookNameParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.runbookPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../runbooks/{runbookName}` — retrieve the runbook identified by name. */
  async runbookGet(params: RunbookNameParams, options: RequestOptions = {}): Promise<Runbook> {
    return this.request<Runbook>(
      "GET",
      this.runbookPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../runbooks/{runbookName}` — update the runbook identified by name. */
  async runbookUpdate(params: RunbookUpdateParams, options: RequestOptions = {}): Promise<Runbook> {
    return this.request<Runbook>(
      "PATCH",
      this.runbookPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../runbooks/{runbookName}` — create the runbook identified by name. */
  async runbookCreateOrUpdate(
    params: RunbookCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Runbook> {
    return this.request<Runbook>(
      "PUT",
      this.runbookPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../runbooks/{runbookName}/content` — retrieve the published runbook content. */
  async runbookGetContent(params: RunbookNameParams, options: RequestOptions = {}): Promise<string> {
    const text = await this.requestText(
      "GET",
      `${this.runbookPath(params)}/content`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
    return text ?? "";
  }

  /** `GET .../runbooks/{runbookName}/draft` — retrieve the runbook draft. */
  async runbookDraftGet(params: RunbookDraftParams, options: RequestOptions = {}): Promise<RunbookDraft> {
    return this.request<RunbookDraft>(
      "GET",
      `${this.runbookPath(params)}/draft`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../runbooks/{runbookName}/draft/content` — retrieve the runbook draft content. */
  async runbookDraftGetContent(params: RunbookDraftParams, options: RequestOptions = {}): Promise<string> {
    const text = await this.requestText(
      "GET",
      `${this.runbookPath(params)}/draft/content`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
    return text ?? "";
  }

  /** `PUT .../runbooks/{runbookName}/draft/content` — replace the runbook draft content. */
  async runbookDraftReplaceContent(
    params: RunbookDraftReplaceContentParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    return this.requestText(
      "PUT",
      `${this.runbookPath(params)}/draft/content`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.content,
      "text/powershell"
    );
  }

  /** `GET .../runbooks/{runbookName}/draft/testJob` — retrieve the test job for the runbook. */
  async testJobGet(params: TestJobParams, options: RequestOptions = {}): Promise<TestJob> {
    return this.request<TestJob>(
      "GET",
      `${this.runbookPath(params)}/draft/testJob`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../runbooks/{runbookName}/draft/testJob` — create a test job of the runbook. */
  async testJobCreate(params: TestJobCreateParams, options: RequestOptions = {}): Promise<TestJob> {
    return this.request<TestJob>(
      "PUT",
      `${this.runbookPath(params)}/draft/testJob`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../runbooks/{runbookName}/draft/testJob/resume` — resume the test job. */
  async testJobResume(params: TestJobParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.runbookPath(params)}/draft/testJob/resume`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../runbooks/{runbookName}/draft/testJob/stop` — stop the test job. */
  async testJobStop(params: TestJobParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.runbookPath(params)}/draft/testJob/stop`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../runbooks/{runbookName}/draft/testJob/streams` — list test job streams. */
  async testJobStreamsListByTestJob(
    params: TestJobStreamsListParams,
    options: RequestOptions = {}
  ): Promise<JobStreamListResult> {
    return this.request<JobStreamListResult>(
      "GET",
      `${this.runbookPath(params)}/draft/testJob/streams`,
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../runbooks/{runbookName}/draft/testJob/streams/{jobStreamId}` — get one test job stream. */
  async testJobStreamsGet(params: TestJobStreamsGetParams, options: RequestOptions = {}): Promise<JobStream> {
    const streamId = encodeSegment(params.jobStreamId, "jobStreamId");
    return this.request<JobStream>(
      "GET",
      `${this.runbookPath(params)}/draft/testJob/streams/${streamId}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../runbooks/{runbookName}/draft/testJob/suspend` — suspend the test job. */
  async testJobSuspend(params: TestJobParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.runbookPath(params)}/draft/testJob/suspend`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../runbooks/{runbookName}/draft/undoEdit` — undo the draft edit to the published state. */
  async runbookDraftUndoEdit(
    params: RunbookDraftParams,
    options: RequestOptions = {}
  ): Promise<RunbookDraftUndoEditResult> {
    return this.request<RunbookDraftUndoEditResult>(
      "POST",
      `${this.runbookPath(params)}/draft/undoEdit`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../runbooks/{runbookName}/publish` — publish the runbook draft. */
  async runbookPublish(params: RunbookNameParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.runbookPath(params)}/publish`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private accountPath(params: AutomationAccountParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Automation/automationAccounts" +
      `/${encodeSegment(params.automationAccountName, "automationAccountName")}/runbooks`
    );
  }

  private runbookPath(params: RunbookParams): string {
    return `${this.accountPath(params)}/${encodeSegment(params.runbookName, "runbookName")}`;
  }

  private async requestText(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: string,
    contentType?: string
  ): Promise<string | undefined> {
    const result = await this.send(method, path, query, body, contentType, options);
    return result.text.length === 0 ? undefined : result.text;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const result = await this.send(method, path, query, payload, "application/json", options);
    return parseBody(result.text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: string | undefined,
    contentType: string | undefined,
    options: RequestOptions
  ): Promise<{ text: string; status: number }> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", contentType ?? "application/json");
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.ok) {
          return { text, status: response.status };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseBody(text, false)
        );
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
