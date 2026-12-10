/**
 * Zero-dependency TypeScript SDK for the Azure Automation Runbook API
 * (`apisguru-apis-azure.com-automation-runbook-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNT_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";
const RUNBOOK_PATH = `${ACCOUNT_PREFIX}/runbooks/{runbookName}`;
const TEST_JOB_PATH = `${RUNBOOK_PATH}/draft/testJob`;

/** 100% of the operations defined in the Automation Runbook OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${ACCOUNT_PREFIX}/runbooks`, operationId: "Runbook_ListByAutomationAccount" },
  { method: "DELETE", path: RUNBOOK_PATH, operationId: "Runbook_Delete" },
  { method: "GET", path: RUNBOOK_PATH, operationId: "Runbook_Get" },
  { method: "PATCH", path: RUNBOOK_PATH, operationId: "Runbook_Update" },
  { method: "PUT", path: RUNBOOK_PATH, operationId: "Runbook_CreateOrUpdate" },
  { method: "GET", path: `${RUNBOOK_PATH}/content`, operationId: "Runbook_GetContent" },
  { method: "GET", path: `${RUNBOOK_PATH}/draft`, operationId: "RunbookDraft_Get" },
  { method: "GET", path: `${RUNBOOK_PATH}/draft/content`, operationId: "RunbookDraft_GetContent" },
  { method: "PUT", path: `${RUNBOOK_PATH}/draft/content`, operationId: "RunbookDraft_ReplaceContent" },
  { method: "POST", path: `${RUNBOOK_PATH}/draft/publish`, operationId: "RunbookDraft_Publish" },
  { method: "GET", path: TEST_JOB_PATH, operationId: "TestJob_Get" },
  { method: "PUT", path: TEST_JOB_PATH, operationId: "TestJob_Create" },
  { method: "POST", path: `${TEST_JOB_PATH}/resume`, operationId: "TestJob_Resume" },
  { method: "POST", path: `${TEST_JOB_PATH}/stop`, operationId: "TestJob_Stop" },
  { method: "GET", path: `${TEST_JOB_PATH}/streams`, operationId: "TestJobStreams_ListByTestJob" },
  { method: "GET", path: `${TEST_JOB_PATH}/streams/{jobStreamId}`, operationId: "TestJobStreams_Get" },
  { method: "POST", path: `${TEST_JOB_PATH}/suspend`, operationId: "TestJob_Suspend" },
  { method: "POST", path: `${RUNBOOK_PATH}/draft/undoEdit`, operationId: "RunbookDraft_UndoEdit" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Content hash of a runbook payload. */
export interface ContentHash {
  readonly algorithm?: string;
  readonly value?: string;
}

/** Link to the published content of a runbook. */
export interface ContentLink {
  readonly contentHash?: ContentHash;
  readonly uri?: string;
  readonly version?: string;
}

/** One runbook parameter definition. */
export interface RunbookParameter {
  readonly defaultValue?: string;
  readonly isMandatory?: boolean;
  readonly position?: number;
  readonly type?: string;
}

/** The draft state of a runbook. */
export interface RunbookDraft {
  readonly creationTime?: string;
  readonly draftContentLink?: ContentLink;
  readonly inEdit?: boolean;
  readonly lastModifiedTime?: string;
  readonly outputTypes?: readonly string[];
  readonly parameters?: Readonly<Record<string, RunbookParameter>>;
}

/** Editable properties of a runbook. */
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
  readonly provisioningState?: string;
  readonly publishContentLink?: ContentLink;
  readonly runbookType?: string;
  readonly state?: string;
}

/** An Automation runbook resource. */
export interface Runbook {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RunbookProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Paged list of runbooks. */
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
  readonly runbookType?: string;
}

/** Body of `Runbook_CreateOrUpdate`. */
export interface RunbookCreateOrUpdateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RunbookCreateOrUpdateProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Properties accepted when patching a runbook. */
export interface RunbookUpdateProperties {
  readonly description?: string;
  readonly logActivityTrace?: number;
  readonly logProgress?: boolean;
  readonly logVerbose?: boolean;
}

/** Body of `Runbook_Update`. */
export interface RunbookUpdateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RunbookUpdateProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Result of `RunbookDraft_UndoEdit`. */
export interface RunbookDraftUndoEditResult {
  readonly requestId?: string;
  readonly statusCode?: string;
}

/** A runbook test job. */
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

/** Body of `TestJob_Create`. */
export interface TestJobCreateParameters {
  readonly parameters?: Readonly<Record<string, string>>;
  readonly runOn?: string;
}

/** Properties of a test job stream. */
export interface JobStreamProperties {
  readonly jobStreamId?: string;
  readonly streamText?: string;
  readonly streamType?: string;
  readonly summary?: string;
  readonly time?: string;
  readonly value?: Readonly<Record<string, unknown>>;
}

/** One stream emitted by a test job. */
export interface JobStream {
  readonly id?: string;
  readonly properties?: JobStreamProperties;
}

/** Paged list of test job streams. */
export interface JobStreamListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobStream[];
}

/** Constructor options for {@link RunbookClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-10-31`. */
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
const DEFAULT_API_VERSION = "2015-10-31";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly text: string;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly rawBody?: string;
  readonly contentType?: string;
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

function parseJson<T>(text: string, status: number): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", status, text);
  }
}

function parseErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure Automation Runbook management API.
 *
 * @example
 * const client = new RunbookClient({ token: process.env.AZURE_TOKEN });
 * const runbooks = await client.listRunbooks("sub", "rg", "account");
 */
export class RunbookClient {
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

  /** `GET .../runbooks` - retrieve a list of runbooks. */
  async listRunbooks(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    options: RequestOptions = {}
  ): Promise<RunbookListResult> {
    const path = fillPath(`${ACCOUNT_PREFIX}/runbooks`, {
      subscriptionId,
      resourceGroupName,
      automationAccountName,
    });
    return this.send("GET", path, { signal: options.signal });
  }

  /** `DELETE .../runbooks/{runbookName}` - delete the runbook by name. */
  async deleteRunbook(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      this.runbookPath(subscriptionId, resourceGroupName, automationAccountName, runbookName),
      { signal: options.signal }
    );
  }

  /** `GET .../runbooks/{runbookName}` - retrieve the runbook identified by name. */
  async getRunbook(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<Runbook> {
    return this.send(
      "GET",
      this.runbookPath(subscriptionId, resourceGroupName, automationAccountName, runbookName),
      { signal: options.signal }
    );
  }

  /** `PATCH .../runbooks/{runbookName}` - update the runbook identified by name. */
  async updateRunbook(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    body: RunbookUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Runbook> {
    return this.send(
      "PATCH",
      this.runbookPath(subscriptionId, resourceGroupName, automationAccountName, runbookName),
      { body, signal: options.signal }
    );
  }

  /** `PUT .../runbooks/{runbookName}` - create the runbook identified by name. */
  async createOrUpdateRunbook(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    body: RunbookCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Runbook> {
    return this.send(
      "PUT",
      this.runbookPath(subscriptionId, resourceGroupName, automationAccountName, runbookName),
      { body, signal: options.signal }
    );
  }

  /** `GET .../runbooks/{runbookName}/content` - retrieve published runbook content. */
  async getRunbookContent(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<string> {
    const result = await this.sendRaw(
      "GET",
      `${this.runbookPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/content`,
      { signal: options.signal }
    );
    return result.text;
  }

  /** `GET .../runbooks/{runbookName}/draft` - retrieve the runbook draft. */
  async getRunbookDraft(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<RunbookDraft> {
    return this.send(
      "GET",
      `${this.runbookPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/draft`,
      { signal: options.signal }
    );
  }

  /** `GET .../runbooks/{runbookName}/draft/content` - retrieve draft content. */
  async getRunbookDraftContent(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<string> {
    const result = await this.sendRaw(
      "GET",
      `${this.runbookPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/draft/content`,
      { signal: options.signal }
    );
    return result.text;
  }

  /** `PUT .../runbooks/{runbookName}/draft/content` - replace the draft content. */
  async replaceRunbookDraftContent(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    runbookContent: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "PUT",
      `${this.runbookPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/draft/content`,
      { rawBody: runbookContent, contentType: "text/powershell", signal: options.signal }
    );
  }

  /** `POST .../runbooks/{runbookName}/draft/publish` - publish the runbook draft. */
  async publishRunbookDraft(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      `${this.runbookPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/draft/publish`,
      { signal: options.signal }
    );
  }

  /** `POST .../runbooks/{runbookName}/draft/undoEdit` - undo the last draft edit. */
  async undoEditRunbookDraft(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<RunbookDraftUndoEditResult> {
    return this.send(
      "POST",
      `${this.runbookPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/draft/undoEdit`,
      { signal: options.signal }
    );
  }

  /** `GET .../draft/testJob` - retrieve the test job for the runbook. */
  async getTestJob(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<TestJob> {
    return this.send(
      "GET",
      this.testJobPath(subscriptionId, resourceGroupName, automationAccountName, runbookName),
      { signal: options.signal }
    );
  }

  /** `PUT .../draft/testJob` - create a test job of the runbook. */
  async createTestJob(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    body: TestJobCreateParameters,
    options: RequestOptions = {}
  ): Promise<TestJob> {
    return this.send(
      "PUT",
      this.testJobPath(subscriptionId, resourceGroupName, automationAccountName, runbookName),
      { body, signal: options.signal }
    );
  }

  /** `POST .../draft/testJob/resume` - resume the test job. */
  async resumeTestJob(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      `${this.testJobPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/resume`,
      { signal: options.signal }
    );
  }

  /** `POST .../draft/testJob/stop` - stop the test job. */
  async stopTestJob(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      `${this.testJobPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/stop`,
      { signal: options.signal }
    );
  }

  /** `POST .../draft/testJob/suspend` - suspend the test job. */
  async suspendTestJob(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "POST",
      `${this.testJobPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/suspend`,
      { signal: options.signal }
    );
  }

  /** `GET .../draft/testJob/streams` - list the streams of the test job. */
  async listTestJobStreams(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    filter?: string,
    options: RequestOptions = {}
  ): Promise<JobStreamListResult> {
    return this.send(
      "GET",
      `${this.testJobPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/streams`,
      { query: { $filter: filter }, signal: options.signal }
    );
  }

  /** `GET .../draft/testJob/streams/{jobStreamId}` - retrieve one test job stream. */
  async getTestJobStream(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string,
    jobStreamId: string,
    options: RequestOptions = {}
  ): Promise<JobStream> {
    const streamsPath = `${this.testJobPath(subscriptionId, resourceGroupName, automationAccountName, runbookName)}/streams`;
    return this.send("GET", fillPath(`${streamsPath}/{jobStreamId}`, { jobStreamId }), {
      signal: options.signal,
    });
  }

  private runbookPath(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string
  ): string {
    return fillPath(RUNBOOK_PATH, {
      subscriptionId,
      resourceGroupName,
      automationAccountName,
      runbookName,
    });
  }

  private testJobPath(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    runbookName: string
  ): string {
    return fillPath(TEST_JOB_PATH, {
      subscriptionId,
      resourceGroupName,
      automationAccountName,
      runbookName,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return parseJson<T>(result.text, result.status);
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.rawBody ?? (options.body === undefined ? undefined : JSON.stringify(options.body));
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
          headers.set("Content-Type", options.contentType ?? "application/json");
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

        if (response.ok) {
          return { status: response.status, headers: response.headers, text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseErrorBody(text)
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

/** Convenience factory mirroring `new RunbookClient(options)`. */
export function createClient(options: ClientOptions = {}): RunbookClient {
  return new RunbookClient(options);
}
