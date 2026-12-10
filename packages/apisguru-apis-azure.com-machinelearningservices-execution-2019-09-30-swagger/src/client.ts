/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Services
 * Execution API (`apisguru-apis-azure.com-machinelearningservices-execution-2019-09-30-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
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
    method: "POST",
    path: "/execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}/runId/{runId}/cancel",
    operationId: "Runs_CancelRunWithUri",
  },
  {
    method: "POST",
    path: "/execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}/snapshotrun",
    operationId: "Runs_StartSnapshotRun",
  },
  {
    method: "POST",
    path: "/execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}/startlocalrun",
    operationId: "Runs_StartLocalRun",
  },
  {
    method: "POST",
    path: "/execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}/startrun",
    operationId: "Runs_StartRun",
  },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Opaque JSON object used for open-ended request/response payloads. */
export type JsonObject = Record<string, unknown>;

/** Docker registry credentials used by a run environment. */
export interface ContainerRegistry {
  address?: string;
  username?: string;
  password?: string;
}

/** Docker section of an environment definition. */
export interface DockerSection {
  enabled?: boolean;
  baseImage?: string;
  baseDockerfile?: string;
  baseImageRegistry?: ContainerRegistry;
  arguments?: string[];
  sharedVolumes?: boolean;
}

/** Python section of an environment definition. */
export interface PythonSection {
  interpreterPath?: string;
  userManagedDependencies?: boolean;
  condaDependencies?: JsonObject;
  baseCondaEnvironment?: string;
}

/** Spark Maven package descriptor. */
export interface SparkMavenPackage {
  group?: string;
  artifact?: string;
  version?: string;
}

/** Spark section of an environment definition. */
export interface SparkSection {
  packages?: SparkMavenPackage[];
  repositories?: string[];
  precachePackages?: boolean;
}

/** Environment definition attached to a run. */
export interface EnvironmentDefinition {
  name?: string;
  version?: string;
  python?: PythonSection;
  docker?: DockerSection;
  spark?: SparkSection;
  environmentVariables?: Record<string, string>;
  inferencingStackVersion?: string;
}

/** Data reference configuration for a mounted/downloaded datastore path. */
export interface DataReferenceConfiguration {
  dataStoreName?: string;
  pathOnDataStore?: string;
  pathOnCompute?: string;
  mode?: "Mount" | "Download" | "Upload";
  overwrite?: boolean;
}

/** MPI configuration for distributed runs. */
export interface MpiConfiguration {
  processCountPerNode?: number;
}

/** HDI configuration for a run. */
export interface HdiConfiguration {
  yarnDeployMode?: "None" | "Client" | "Cluster";
}

/** Spark configuration map. */
export interface SparkConfiguration {
  configuration?: Record<string, string>;
}

/** TensorFlow configuration for distributed runs. */
export interface TensorflowConfiguration {
  parameterServerCount?: number;
  workerCount?: number;
}

/** History collection configuration. */
export interface HistoryConfiguration {
  directoriesToWatch?: string[];
  outputCollection?: boolean;
}

/** Run configuration describing how a run executes. */
export interface RunConfiguration {
  script?: string;
  arguments?: string[];
  target?: string;
  environment?: EnvironmentDefinition;
  framework?: "Python" | "PySpark" | "Cntk" | "TensorFlow" | "PyTorch";
  communicator?: "None" | "ParameterServer" | "Gloo" | "Mpi" | "Nccl";
  nodeCount?: number;
  maxRunDurationSeconds?: number;
  jobName?: string;
  dataReferences?: Record<string, DataReferenceConfiguration>;
  mpi?: MpiConfiguration;
  hdi?: HdiConfiguration;
  spark?: SparkConfiguration;
  tensorflow?: TensorflowConfiguration;
  history?: HistoryConfiguration;
}

/** Run definition submitted when starting or snapshotting a run. */
export interface RunDefinition {
  snapshotId?: string;
  runType?: string;
  parentRunId?: string;
  configuration?: RunConfiguration;
}

/** Result of a start/cancel operation. */
export interface StartRunResult {
  runId: string;
}

/** Error details returned by the service. */
export interface ErrorDetails {
  code?: string;
  message?: string;
  target?: string;
}

/** Nested error structure. */
export interface InnerErrorResponse {
  code?: string;
  innerError?: InnerErrorResponse;
}

/** Root error of an error response. */
export interface RootError {
  code?: string;
  message?: string;
  target?: string;
  details?: ErrorDetails[];
  innerError?: InnerErrorResponse;
}

/** Error response body returned by the service. */
export interface ErrorResponse {
  error?: RootError;
  correlation?: Record<string, string>;
  environment?: string;
  location?: string;
  time?: string;
}

/** Common path parameters for every execution operation. */
export interface WorkspaceParams {
  subscriptionId: string;
  resourceGroupName: string;
  workspaceName: string;
  experimentName: string;
}

/** Parameters for {@link OrchidClient.cancelRun}. */
export interface CancelRunParams extends WorkspaceParams {
  runId: string;
}

/** Parameters for {@link OrchidClient.startSnapshotRun} and {@link OrchidClient.startLocalRun}. */
export interface StartRunParams extends WorkspaceParams {
  runId?: string;
  body: RunDefinition;
}

/** Parameters for {@link OrchidClient.startRun}. */
export interface StartRunMultipartParams extends WorkspaceParams {
  runId?: string;
  /** JSON run definition file contents. */
  runDefinitionFile: string | Blob;
  /** Zip archive of the project folder. */
  projectZipFile: string | Blob;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const EXECUTION_PREFIX =
  "/execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}";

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

function segment(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function workspacePath(params: WorkspaceParams): string {
  return (
    EXECUTION_PREFIX.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{workspaceName}", segment(params.workspaceName, "workspaceName"))
      .replace("{experimentName}", segment(params.experimentName, "experimentName"))
  );
}

/**
 * Typed client for the Azure Machine Learning Services Execution API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const result = await client.startRun({
 *   subscriptionId, resourceGroupName, workspaceName, experimentName,
 *   runDefinitionFile: "{}", projectZipFile: new Blob([]),
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `POST .../runId/{runId}/cancel` (`Runs_CancelRunWithUri`) — cancel a run. */
  async cancelRun(params: CancelRunParams, options: RequestOptions = {}): Promise<StartRunResult> {
    const base = workspacePath(params);
    const path = `${base}/runId/${segment(params.runId, "runId")}/cancel`;
    return this.request<StartRunResult>("POST", path, {}, undefined, options);
  }

  /** `POST .../snapshotrun` (`Runs_StartSnapshotRun`) — start a run from a snapshot. */
  async startSnapshotRun(params: StartRunParams, options: RequestOptions = {}): Promise<StartRunResult> {
    const base = workspacePath(params);
    return this.request<StartRunResult>(
      "POST",
      `${base}/snapshotrun`,
      { runId: params.runId },
      { json: params.body },
      options
    );
  }

  /** `POST .../startlocalrun` (`Runs_StartLocalRun`) — start a run on a local machine. */
  async startLocalRun(params: StartRunParams, options: RequestOptions = {}): Promise<Uint8Array> {
    const base = workspacePath(params);
    const response = await this.send(
      "POST",
      `${base}/startlocalrun`,
      { runId: params.runId },
      { json: params.body },
      options
    );
    return new Uint8Array(await response.arrayBuffer());
  }

  /** `POST .../startrun` (`Runs_StartRun`) — start a run on a remote compute target. */
  async startRun(
    params: StartRunMultipartParams,
    options: RequestOptions = {}
  ): Promise<StartRunResult> {
    const base = workspacePath(params);
    const form = new FormData();
    form.set("runDefinitionFile", params.runDefinitionFile);
    form.set("projectZipFile", params.projectZipFile);
    return this.request<StartRunResult>(
      "POST",
      `${base}/startrun`,
      { runId: params.runId },
      { form },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: Payload | undefined,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, payload, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: Payload | undefined,
    options: RequestOptions
  ): Promise<Response> {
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
        if (this.token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        let body: BodyInit | undefined;
        if (payload && "json" in payload) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(payload.json);
        } else if (payload && "form" in payload) {
          body = payload.form;
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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

type Payload = { json: unknown } | { form: FormData };

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
