/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Execution Service
 * (`apisguru-apis-azure.com-machinelearningservices-execution-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const EXPERIMENT_BASE =
  "/execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${EXPERIMENT_BASE}/runId/{runId}/cancel`,
    operationId: "Execution_CancelRunWithUri",
  },
  {
    method: "POST",
    path: `${EXPERIMENT_BASE}/snapshotrun`,
    operationId: "Execution_StartSnapshotRun",
  },
  {
    method: "POST",
    path: `${EXPERIMENT_BASE}/startlocalrun`,
    operationId: "Execution_StartLocalRun",
  },
  {
    method: "POST",
    path: `${EXPERIMENT_BASE}/startrun`,
    operationId: "Execution_StartRun",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Operation on the datastore. */
export type DataStoreMode = "Mount" | "Download" | "Upload";

/** Supported run communicators. */
export type Communicator = "None" | "ParameterServer" | "Gloo" | "Mpi" | "Nccl";

/** Supported run frameworks. */
export type Framework = "Python" | "PySpark" | "Cntk" | "TensorFlow" | "PyTorch";

/** YARN deployment mode of an HDI cluster. */
export type YarnDeployMode = "None" | "Client" | "Cluster";

/** Registry credentials used to pull a base image. */
export interface ContainerRegistry {
  readonly address?: string;
  readonly password?: string;
  readonly username?: string;
}

/** Reference to data available on a compute target. */
export interface DataReferenceConfiguration {
  readonly dataStoreName?: string;
  readonly mode?: DataStoreMode;
  readonly overwrite?: boolean;
  readonly pathOnCompute?: string;
  readonly pathOnDataStore?: string;
}

/** Docker settings of an environment. */
export interface DockerSection {
  readonly arguments?: readonly string[];
  readonly baseDockerfile?: string;
  readonly baseImage?: string;
  readonly baseImageRegistry?: ContainerRegistry;
  readonly enabled?: boolean;
  readonly sharedVolumes?: boolean;
}

/** Python settings of an environment. */
export interface PythonSection {
  readonly baseCondaEnvironment?: string;
  readonly condaDependencies?: Record<string, unknown>;
  readonly interpreterPath?: string;
  readonly userManagedDependencies?: boolean;
}

/** One Spark Maven package. */
export interface SparkMavenPackage {
  readonly artifact?: string;
  readonly group?: string;
  readonly version?: string;
}

/** Spark settings of an environment. */
export interface SparkSection {
  readonly packages?: readonly SparkMavenPackage[];
  readonly precachePackages?: boolean;
  readonly repositories?: readonly string[];
}

/** Environment used by a run. */
export interface EnvironmentDefinition {
  readonly docker?: DockerSection;
  readonly environmentVariables?: Record<string, string>;
  readonly inferencingStackVersion?: string;
  readonly name?: string;
  readonly python?: PythonSection;
  readonly spark?: SparkSection;
  readonly version?: string;
}

/** HDI settings of a run. */
export interface HdiConfiguration {
  readonly yarnDeployMode?: YarnDeployMode;
}

/** Run history collection settings. */
export interface HistoryConfiguration {
  readonly directoriesToWatch?: readonly string[];
  readonly outputCollection?: boolean;
}

/** MPI settings of a run. */
export interface MpiConfiguration {
  readonly processCountPerNode?: number;
}

/** TensorFlow settings of a run. */
export interface TensorflowConfiguration {
  readonly parameterServerCount?: number;
  readonly workerCount?: number;
}

/** Spark settings of a run. */
export interface SparkConfiguration {
  readonly configuration?: Record<string, string>;
}

/** Execution configuration of a run. */
export interface RunConfiguration {
  readonly arguments?: readonly string[];
  readonly communicator?: Communicator;
  readonly dataReferences?: Record<string, DataReferenceConfiguration>;
  readonly environment?: EnvironmentDefinition;
  readonly framework?: Framework;
  readonly hdi?: HdiConfiguration;
  readonly history?: HistoryConfiguration;
  readonly jobName?: string;
  readonly maxRunDurationSeconds?: number;
  readonly mpi?: MpiConfiguration;
  readonly nodeCount?: number;
  readonly script?: string;
  readonly spark?: SparkConfiguration;
  readonly target?: string;
  readonly tensorflow?: TensorflowConfiguration;
}

/** Definition of a run submitted to the execution service. */
export interface RunDefinition {
  readonly configuration?: RunConfiguration;
  readonly parentRunId?: string;
  readonly runType?: string;
  readonly snapshotId?: string;
}

/** Result of starting or cancelling a run. */
export interface StartRunResult {
  readonly runId: string;
}

/** One detailed error entry. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Nested error structure. */
export interface InnerErrorResponse {
  readonly code?: string;
  readonly innerError?: InnerErrorResponse;
}

/** Root error of an error response. */
export interface RootError {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: InnerErrorResponse;
  readonly message?: string;
  readonly target?: string;
}

/** Error envelope returned by the service. */
export interface ErrorResponse {
  readonly correlation?: Record<string, string>;
  readonly environment?: string;
  readonly error?: RootError;
  readonly location?: string;
  readonly time?: string;
}

/** Subscription, resource group and workspace scoping parameters. */
export interface WorkspaceParams {
  subscriptionId: string;
  resourceGroupName: string;
  workspaceName: string;
}

/** Workspace plus experiment scoping parameters. */
export interface ExperimentParams extends WorkspaceParams {
  experimentName: string;
}

/** Experiment plus run scoping parameters. */
export interface RunParams extends ExperimentParams {
  runId: string;
}

/** Optional query parameters shared by the start operations. */
export interface StartRunOptions {
  runId?: string;
}

/** Files uploaded by `startRun` as multipart form data. */
export interface StartRunFiles {
  runDefinitionFile: string | Blob;
  projectZipFile: string | Blob;
}

/** Result of `startLocalRun`: a run result or a binary stream payload. */
export type StartLocalRunResult = StartRunResult | ArrayBuffer;

/** Constructor options for {@link ExecutionClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure resource manager host. */
  baseUrl?: string;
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
  signal?: AbortSignal;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RUN_ID_PATTERN = /^[a-zA-Z0-9][\w-]{0,255}$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeRunId(runId: string): string {
  if (!RUN_ID_PATTERN.test(runId)) {
    throw new Error(`Invalid run id: ${runId}`);
  }
  return runId;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Machine Learning Execution Service.
 *
 * @example
 * const client = new ExecutionClient({ accessToken: getToken() });
 * const { runId } = await client.startRun(
 *   { subscriptionId, resourceGroupName, workspaceName, experimentName },
 *   { runDefinitionFile: definitionJson, projectZipFile: zipBlob }
 * );
 */
export class ExecutionClient {
  readonly baseUrl: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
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

  /** `POST .../runId/{runId}/cancel` — cancel a run within an experiment. */
  async cancelRunWithUri(params: RunParams, options: RequestOptions = {}): Promise<StartRunResult> {
    return this.request<StartRunResult>(
      "POST",
      `${EXPERIMENT_BASE}/runId/{runId}/cancel`,
      this.pathParams(params, sanitizeRunId(params.runId)),
      {},
      options,
      "json"
    );
  }

  /** `POST .../snapshotrun` — start a run from a snapshot on a remote compute target. */
  async startSnapshotRun(
    params: ExperimentParams,
    body: RunDefinition,
    start: StartRunOptions = {},
    options: RequestOptions = {}
  ): Promise<StartRunResult> {
    return this.request<StartRunResult>(
      "POST",
      `${EXPERIMENT_BASE}/snapshotrun`,
      this.pathParams(params),
      { runId: start.runId },
      options,
      "json",
      JSON.stringify(body)
    );
  }

  /** `POST .../startlocalrun` — start a run on the local machine. */
  async startLocalRun(
    params: ExperimentParams,
    body: RunDefinition,
    start: StartRunOptions = {},
    options: RequestOptions = {}
  ): Promise<StartLocalRunResult> {
    return this.request<StartLocalRunResult>(
      "POST",
      `${EXPERIMENT_BASE}/startlocalrun`,
      this.pathParams(params),
      { runId: start.runId },
      options,
      "auto",
      JSON.stringify(body)
    );
  }

  /**
   * `POST .../startrun` — start a run on a remote compute target.
   * The run definition and the zipped project are uploaded as multipart form data.
   */
  async startRun(
    params: ExperimentParams,
    files: StartRunFiles,
    start: StartRunOptions = {},
    options: RequestOptions = {}
  ): Promise<StartRunResult> {
    const form = new FormData();
    form.set("runDefinitionFile", files.runDefinitionFile);
    form.set("projectZipFile", files.projectZipFile);
    return this.request<StartRunResult>(
      "POST",
      `${EXPERIMENT_BASE}/startrun`,
      this.pathParams(params),
      { runId: start.runId },
      options,
      "json",
      form
    );
  }

  private pathParams(params: ExperimentParams, runId?: string): Record<string, PathValue> {
    const base: Record<string, PathValue> = {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      workspaceName: params.workspaceName,
      experimentName: params.experimentName,
    };
    return runId === undefined ? base : { ...base, runId };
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
    query: Record<string, QueryValue>,
    options: RequestOptions,
    mode: "json" | "auto",
    body?: string | FormData
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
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
        const token = await this.resolveToken();
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (body !== undefined && !isForm) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        if (response.ok) {
          return (await this.readBody(response, mode)) as T;
        }
        const failure = await this.readFailure(response);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, failure);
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

  private async readBody(response: Response, mode: "json" | "auto"): Promise<unknown> {
    const contentType = response.headers.get("Content-Type") ?? "";
    if (mode === "auto" && contentType.length > 0 && !contentType.includes("json")) {
      return await response.arrayBuffer();
    }
    const text = await response.text();
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      if (mode === "auto") {
        return text;
      }
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async readFailure(response: Response): Promise<unknown> {
    const text = await response.text();
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ExecutionClient(options)`. */
export function createClient(options: ClientOptions = {}): ExecutionClient {
  return new ExecutionClient(options);
}
