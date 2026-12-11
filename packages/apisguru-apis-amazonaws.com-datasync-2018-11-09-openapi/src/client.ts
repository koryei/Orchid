/**
 * Zero-dependency TypeScript SDK for the AWS DataSync API (2018-11-09).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests are AWS JSON 1.1 documents dispatched by the
 * `X-Amz-Target` header; signing is done by the caller and passed in through the
 * `Authorization` header.
 */

/** Loose object shape used for the JSON request and response payloads. */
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

/** Query values accepted by the SDK helpers. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Query string of one request. */
export type QueryParams = Record<string, QueryValue>;

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint. */
export const DEFAULT_BASE_URL = `https://datasync.${DEFAULT_REGION}.amazonaws.com`;

/** Content type of the AWS JSON 1.1 protocol used by DataSync. */
export const CONTENT_TYPE = "application/x-amz-json-1.1";

/** Prefix of the `X-Amz-Target` header values. */
export const TARGET_PREFIX = "FmrsService";

/** Request members that the DataSync API also exposes as query parameters. */
export const QUERY_KEYS = ["MaxResults", "NextToken"] as const;

/**
 * Every operation of the API with its required request members.
 *
 * This object is the single source of truth for {@link SDK_ENDPOINTS}, the typed
 * client methods and the MCP tool input schemas.
 */
export const OPERATIONS = {
  AddStorageSystem: ["ServerConfiguration", "SystemType", "AgentArns", "ClientToken", "Credentials"],
  CancelTaskExecution: ["TaskExecutionArn"],
  CreateAgent: ["ActivationKey"],
  CreateLocationAzureBlob: ["ContainerUrl", "AuthenticationType", "AgentArns"],
  CreateLocationEfs: ["EfsFilesystemArn", "Ec2Config"],
  CreateLocationFsxLustre: ["FsxFilesystemArn", "SecurityGroupArns"],
  CreateLocationFsxOntap: ["Protocol", "SecurityGroupArns", "StorageVirtualMachineArn"],
  CreateLocationFsxOpenZfs: ["FsxFilesystemArn", "Protocol", "SecurityGroupArns"],
  CreateLocationFsxWindows: ["FsxFilesystemArn", "SecurityGroupArns", "User", "Password"],
  CreateLocationHdfs: ["NameNodes", "AuthenticationType", "AgentArns"],
  CreateLocationNfs: ["Subdirectory", "ServerHostname", "OnPremConfig"],
  CreateLocationObjectStorage: ["ServerHostname", "BucketName", "AgentArns"],
  CreateLocationS3: ["S3BucketArn", "S3Config"],
  CreateLocationSmb: ["Subdirectory", "ServerHostname", "User", "Password", "AgentArns"],
  CreateTask: ["SourceLocationArn", "DestinationLocationArn"],
  DeleteAgent: ["AgentArn"],
  DeleteLocation: ["LocationArn"],
  DeleteTask: ["TaskArn"],
  DescribeAgent: ["AgentArn"],
  DescribeDiscoveryJob: ["DiscoveryJobArn"],
  DescribeLocationAzureBlob: ["LocationArn"],
  DescribeLocationEfs: ["LocationArn"],
  DescribeLocationFsxLustre: ["LocationArn"],
  DescribeLocationFsxOntap: ["LocationArn"],
  DescribeLocationFsxOpenZfs: ["LocationArn"],
  DescribeLocationFsxWindows: ["LocationArn"],
  DescribeLocationHdfs: ["LocationArn"],
  DescribeLocationNfs: ["LocationArn"],
  DescribeLocationObjectStorage: ["LocationArn"],
  DescribeLocationS3: ["LocationArn"],
  DescribeLocationSmb: ["LocationArn"],
  DescribeStorageSystem: ["StorageSystemArn"],
  DescribeStorageSystemResourceMetrics: ["DiscoveryJobArn", "ResourceType", "ResourceId"],
  DescribeStorageSystemResources: ["DiscoveryJobArn", "ResourceType"],
  DescribeTask: ["TaskArn"],
  DescribeTaskExecution: ["TaskExecutionArn"],
  GenerateRecommendations: ["DiscoveryJobArn", "ResourceIds", "ResourceType"],
  ListAgents: [],
  ListDiscoveryJobs: [],
  ListLocations: [],
  ListStorageSystems: [],
  ListTagsForResource: ["ResourceArn"],
  ListTaskExecutions: [],
  ListTasks: [],
  RemoveStorageSystem: ["StorageSystemArn"],
  StartDiscoveryJob: ["StorageSystemArn", "CollectionDurationMinutes", "ClientToken"],
  StartTaskExecution: ["TaskArn"],
  StopDiscoveryJob: ["DiscoveryJobArn"],
  TagResource: ["ResourceArn", "Tags"],
  UntagResource: ["ResourceArn", "Keys"],
  UpdateAgent: ["AgentArn"],
  UpdateDiscoveryJob: ["DiscoveryJobArn", "CollectionDurationMinutes"],
  UpdateLocationAzureBlob: ["LocationArn"],
  UpdateLocationHdfs: ["LocationArn"],
  UpdateLocationNfs: ["LocationArn"],
  UpdateLocationObjectStorage: ["LocationArn"],
  UpdateLocationSmb: ["LocationArn"],
  UpdateStorageSystem: ["StorageSystemArn"],
  UpdateTask: ["TaskArn"],
  UpdateTaskExecution: ["TaskExecutionArn", "Options"],
} as const satisfies Record<string, readonly string[]>;

/** Name of one API operation, e.g. `"CreateTask"`. */
export type OpName = keyof typeof OPERATIONS;

/**
 * Typed request document of an operation: every required member is a `string`
 * and any other member of the service model is accepted as `unknown`.
 */
export type OpInput<K extends OpName> = {
  [F in (typeof OPERATIONS)[K][number]]: string;
} & {
  [key: string]: unknown;
};

/** The `/#X-Amz-Target=...` path template of an operation, as declared in the spec. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Extracts the `X-Amz-Target` header value from a path produced by {@link targetPath}. */
export function targetOf(path: string): string | undefined {
  const marker = "#X-Amz-Target=";
  const at = path.indexOf(marker);
  return at < 0 ? undefined : decodeURIComponent(path.slice(at + marker.length));
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (Object.keys(OPERATIONS) as OpName[]).map(
  (operationId) => ({ method: "POST", path: targetPath(operationId), operationId })
);

/** Error thrown for every non-2xx response. */
export class DataSyncApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataSyncApiError";
    this.status = status;
    this.body = body;
  }
}

/** Configuration for {@link DataSyncClient}. */
export interface DataSyncClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped so callers can pass optional fields directly.
 */
export function appendQuery(path: string, params: QueryParams): string {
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

function parseBody(text: string): JsonObject {
  if (text.trim() === "") {
    return {};
  }
  const parsed: unknown = JSON.parse(text);
  if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
    return parsed as JsonObject;
  }
  return { value: parsed };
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
 * Client for the AWS DataSync API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every operation method stays a thin wrapper.
 */
export class DataSyncClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DataSyncClientConfig = {}) {
    const base =
      config.baseUrl ??
      (config.region === undefined ? DEFAULT_BASE_URL : `https://datasync.${config.region}.amazonaws.com`);
    this.baseUrl = base.replace(/\/+$/, "");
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

  private async request(
    method: string,
    rawPath: string,
    body: JsonObject | undefined,
    query: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const hashAt = rawPath.indexOf("#");
    const pathname = hashAt < 0 ? rawPath : rawPath.slice(0, hashAt);
    const url = this.buildUrl(appendQuery(pathname, query));
    const target = targetOf(rawPath);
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
          headers.set("Content-Type", CONTENT_TYPE);
        }
        if (target !== undefined) {
          headers.set("X-Amz-Target", target);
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
        if (response.ok) {
          return parseBody(text);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new DataSyncApiError(
          `HTTP ${response.status} for ${method} ${rawPath}`,
          response.status,
          text
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DataSyncApiError) {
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

  /**
   * Dispatches one operation by name. `MaxResults` and `NextToken` are moved
   * from the document into the query string, matching the service model.
   */
  dispatch(operationId: string, input?: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    const payload: JsonObject = input === undefined ? {} : { ...input };
    const query: QueryParams = {};
    for (const key of QUERY_KEYS) {
      const value = payload[key];
      if (typeof value === "string") {
        query[key] = value;
        delete payload[key];
      }
    }
    return this.request("POST", targetPath(operationId), payload, query, options);
  }

  /** Typed variant of {@link dispatch} for a known operation. */
  call<K extends OpName>(
    operationId: K,
    input?: OpInput<K>,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.dispatch(operationId, input, options);
  }

  addStorageSystem(i: OpInput<"AddStorageSystem">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("AddStorageSystem", i, o);
  }
  cancelTaskExecution(i: OpInput<"CancelTaskExecution">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CancelTaskExecution", i, o);
  }
  createAgent(i: OpInput<"CreateAgent">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateAgent", i, o);
  }
  createLocationAzureBlob(
    i: OpInput<"CreateLocationAzureBlob">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateLocationAzureBlob", i, o);
  }
  createLocationEfs(i: OpInput<"CreateLocationEfs">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateLocationEfs", i, o);
  }
  createLocationFsxLustre(
    i: OpInput<"CreateLocationFsxLustre">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateLocationFsxLustre", i, o);
  }
  createLocationFsxOntap(
    i: OpInput<"CreateLocationFsxOntap">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateLocationFsxOntap", i, o);
  }
  createLocationFsxOpenZfs(
    i: OpInput<"CreateLocationFsxOpenZfs">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateLocationFsxOpenZfs", i, o);
  }
  createLocationFsxWindows(
    i: OpInput<"CreateLocationFsxWindows">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateLocationFsxWindows", i, o);
  }
  createLocationHdfs(i: OpInput<"CreateLocationHdfs">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateLocationHdfs", i, o);
  }
  createLocationNfs(i: OpInput<"CreateLocationNfs">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateLocationNfs", i, o);
  }
  createLocationObjectStorage(
    i: OpInput<"CreateLocationObjectStorage">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("CreateLocationObjectStorage", i, o);
  }
  createLocationS3(i: OpInput<"CreateLocationS3">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateLocationS3", i, o);
  }
  createLocationSmb(i: OpInput<"CreateLocationSmb">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateLocationSmb", i, o);
  }
  createTask(i: OpInput<"CreateTask">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateTask", i, o);
  }
  deleteAgent(i: OpInput<"DeleteAgent">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteAgent", i, o);
  }
  deleteLocation(i: OpInput<"DeleteLocation">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteLocation", i, o);
  }
  deleteTask(i: OpInput<"DeleteTask">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteTask", i, o);
  }
  describeAgent(i: OpInput<"DescribeAgent">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeAgent", i, o);
  }
  describeDiscoveryJob(i: OpInput<"DescribeDiscoveryJob">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeDiscoveryJob", i, o);
  }
  describeLocationAzureBlob(
    i: OpInput<"DescribeLocationAzureBlob">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeLocationAzureBlob", i, o);
  }
  describeLocationEfs(i: OpInput<"DescribeLocationEfs">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeLocationEfs", i, o);
  }
  describeLocationFsxLustre(
    i: OpInput<"DescribeLocationFsxLustre">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeLocationFsxLustre", i, o);
  }
  describeLocationFsxOntap(
    i: OpInput<"DescribeLocationFsxOntap">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeLocationFsxOntap", i, o);
  }
  describeLocationFsxOpenZfs(
    i: OpInput<"DescribeLocationFsxOpenZfs">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeLocationFsxOpenZfs", i, o);
  }
  describeLocationFsxWindows(
    i: OpInput<"DescribeLocationFsxWindows">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeLocationFsxWindows", i, o);
  }
  describeLocationHdfs(i: OpInput<"DescribeLocationHdfs">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeLocationHdfs", i, o);
  }
  describeLocationNfs(i: OpInput<"DescribeLocationNfs">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeLocationNfs", i, o);
  }
  describeLocationObjectStorage(
    i: OpInput<"DescribeLocationObjectStorage">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeLocationObjectStorage", i, o);
  }
  describeLocationS3(i: OpInput<"DescribeLocationS3">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeLocationS3", i, o);
  }
  describeLocationSmb(i: OpInput<"DescribeLocationSmb">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeLocationSmb", i, o);
  }
  describeStorageSystem(
    i: OpInput<"DescribeStorageSystem">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeStorageSystem", i, o);
  }
  describeStorageSystemResourceMetrics(
    i: OpInput<"DescribeStorageSystemResourceMetrics">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeStorageSystemResourceMetrics", i, o);
  }
  describeStorageSystemResources(
    i: OpInput<"DescribeStorageSystemResources">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeStorageSystemResources", i, o);
  }
  describeTask(i: OpInput<"DescribeTask">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeTask", i, o);
  }
  describeTaskExecution(i: OpInput<"DescribeTaskExecution">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeTaskExecution", i, o);
  }
  generateRecommendations(
    i: OpInput<"GenerateRecommendations">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("GenerateRecommendations", i, o);
  }
  listAgents(i?: OpInput<"ListAgents">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListAgents", i, o);
  }
  listDiscoveryJobs(i?: OpInput<"ListDiscoveryJobs">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListDiscoveryJobs", i, o);
  }
  listLocations(i?: OpInput<"ListLocations">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListLocations", i, o);
  }
  listStorageSystems(i?: OpInput<"ListStorageSystems">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListStorageSystems", i, o);
  }
  listTagsForResource(i: OpInput<"ListTagsForResource">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTagsForResource", i, o);
  }
  listTaskExecutions(i?: OpInput<"ListTaskExecutions">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTaskExecutions", i, o);
  }
  listTasks(i?: OpInput<"ListTasks">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTasks", i, o);
  }
  removeStorageSystem(i: OpInput<"RemoveStorageSystem">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("RemoveStorageSystem", i, o);
  }
  startDiscoveryJob(i: OpInput<"StartDiscoveryJob">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("StartDiscoveryJob", i, o);
  }
  startTaskExecution(i: OpInput<"StartTaskExecution">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("StartTaskExecution", i, o);
  }
  stopDiscoveryJob(i: OpInput<"StopDiscoveryJob">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("StopDiscoveryJob", i, o);
  }
  tagResource(i: OpInput<"TagResource">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", i, o);
  }
  untagResource(i: OpInput<"UntagResource">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UntagResource", i, o);
  }
  updateAgent(i: OpInput<"UpdateAgent">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateAgent", i, o);
  }
  updateDiscoveryJob(i: OpInput<"UpdateDiscoveryJob">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateDiscoveryJob", i, o);
  }
  updateLocationAzureBlob(
    i: OpInput<"UpdateLocationAzureBlob">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateLocationAzureBlob", i, o);
  }
  updateLocationHdfs(i: OpInput<"UpdateLocationHdfs">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateLocationHdfs", i, o);
  }
  updateLocationNfs(i: OpInput<"UpdateLocationNfs">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateLocationNfs", i, o);
  }
  updateLocationObjectStorage(
    i: OpInput<"UpdateLocationObjectStorage">,
    o?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("UpdateLocationObjectStorage", i, o);
  }
  updateLocationSmb(i: OpInput<"UpdateLocationSmb">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateLocationSmb", i, o);
  }
  updateStorageSystem(i: OpInput<"UpdateStorageSystem">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateStorageSystem", i, o);
  }
  updateTask(i: OpInput<"UpdateTask">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateTask", i, o);
  }
  updateTaskExecution(i: OpInput<"UpdateTaskExecution">, o?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateTaskExecution", i, o);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DataSyncClientConfig = {}): DataSyncClient {
  return new DataSyncClient(config);
}
