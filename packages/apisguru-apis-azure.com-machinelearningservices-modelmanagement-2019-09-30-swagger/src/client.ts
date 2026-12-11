/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Model
 * Management Service (`2019-09-30`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (method, path) pair declared in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/assets", operationId: "Assets_ListQuery" },
  { method: "POST", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/assets", operationId: "Assets_Create" },
  { method: "DELETE", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/assets/{id}", operationId: "Assets_Delete" },
  { method: "GET", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/assets/{id}", operationId: "Assets_QueryById" },
  { method: "PATCH", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/assets/{id}", operationId: "Assets_Patch" },
  { method: "GET", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/images/{imageId}/profiles", operationId: "Profiles_ListQuery" },
  { method: "POST", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/images/{imageId}/profiles", operationId: "Profiles_Create" },
  { method: "GET", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/images/{imageId}/profiles/{id}", operationId: "Profiles_QueryById" },
  { method: "GET", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models", operationId: "MLModels_ListQuery" },
  { method: "POST", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models", operationId: "MLModels_Register" },
  { method: "DELETE", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models/{id}", operationId: "MLModels_Delete" },
  { method: "GET", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models/{id}", operationId: "MLModels_QueryById" },
  { method: "PATCH", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models/{id}", operationId: "MLModels_Patch" },
  { method: "GET", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/models/{id}/metrics", operationId: "MLModels_GetMetrics" },
  { method: "GET", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/operations/{id}", operationId: "Operations_Get" },
  { method: "GET", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services", operationId: "Services_ListQuery" },
  { method: "POST", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services", operationId: "Services_Create" },
  { method: "DELETE", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}", operationId: "Services_Delete" },
  { method: "GET", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}", operationId: "Services_QueryById" },
  { method: "PATCH", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}", operationId: "Services_Patch" },
  { method: "POST", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}/listkeys", operationId: "Services_ListServiceKeys" },
  { method: "POST", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}/regenerateKeys", operationId: "Services_RegenerateServiceKeys" },
  { method: "POST", path: "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}/token", operationId: "Services_GetServiceToken" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON Patch operation as defined by RFC 6902. */
export interface JsonPatchOperation {
  from?: string;
  op?: string;
  path?: string;
  value?: unknown;
}

/** Details of an artifact stored next to an Asset. */
export interface ArtifactDetails {
  id?: string;
  prefix?: string;
}

/** The Asset definition. */
export interface Asset {
  artifacts?: ArtifactDetails[];
  createdTime?: string;
  description?: string;
  id?: string;
  kvTags?: Record<string, string>;
  meta?: Record<string, string>;
  name: string;
  properties?: Record<string, string>;
  runid?: string;
}

/** A paginated list of Assets. */
export interface PaginatedAssetList {
  nextLink?: string;
  value?: Asset[];
}

/** The Model Management Service error body. */
export interface ModelErrorResponse {
  code?: string;
  details?: ErrorDetails[];
  message?: string;
  statusCode?: number;
}

/** One error detail entry. */
export interface ErrorDetails {
  code?: string;
  message?: string;
  target?: string;
}

/** The request for creating a profile. */
export interface ProfileRequestBase {
  description?: string;
  inputData?: string;
  kvTags?: Record<string, string>;
  name: string;
  properties?: Record<string, string>;
}

/** The profile response. */
export interface ProfileResponse {
  createdTime?: string;
  description?: string;
  error?: ModelErrorResponse;
  imageId?: string;
  inputData?: string;
  kvTags?: Record<string, string>;
  name?: string;
  profileRunResult?: string;
  profilingErrorLogs?: string;
  properties?: Record<string, string>;
  recommendationLatencyInMs?: number;
  recommendedCpu?: number;
  recommendedMemoryInGB?: number;
  state?: string;
}

/** A paginated list of ProfileResponses. */
export interface PaginatedProfileResponseList {
  nextLink?: string;
  value?: ProfileResponse[];
}

/** A reference to a registered dataset. */
export interface DatasetReference {
  id?: string;
  name?: string;
}

/** An Azure Machine Learning Model. */
export interface Model {
  createdTime?: string;
  datasets?: DatasetReference[];
  description?: string;
  experimentName?: string;
  framework?: string;
  frameworkVersion?: string;
  id?: string;
  kvTags?: Record<string, string>;
  mimeType: string;
  modifiedTime?: string;
  name: string;
  parentModelId?: string;
  properties?: Record<string, string>;
  runId?: string;
  unpack?: boolean;
  url: string;
  version?: number;
}

/** A paginated list of Models. */
export interface PaginatedModelList {
  nextLink?: string;
  value?: Model[];
}

/** Summary of the deployments of a Model. */
export interface DeploymentSummary {
  successfulDeployments?: number;
  unsuccessfulDeployments?: number;
}

/** The operational state of a Model. */
export interface ModelOperationalState {
  deploymentSummary?: DeploymentSummary;
  endTime?: string;
  startTime?: string;
}

/** The async operation details. */
export interface AsyncOperationDetails {
  subOperationState?: string;
  subOperationType?: string;
}

/** The async operation status. */
export interface AsyncOperationStatus {
  createdTime?: string;
  endTime?: string;
  error?: ModelErrorResponse;
  id?: string;
  operationDetails?: AsyncOperationDetails;
  operationLog?: string;
  operationType?: string;
  parentRequestId?: string;
  resourceLocation?: string;
  state?: string;
}

/** Base service response shared by every compute flavour. */
export interface ServiceResponseBase {
  computeType: string;
  createdTime?: string;
  deploymentType?: string;
  description?: string;
  error?: ModelErrorResponse;
  id?: string;
  kvTags?: Record<string, string>;
  name?: string;
  operationId?: string;
  properties?: Record<string, string>;
  state?: string;
  updatedTime?: string;
}

/** A paginated list of Services. */
export interface PaginatedServiceList {
  nextLink?: string;
  value?: ServiceResponseBase[];
}

/** Keys of a deployed Service. */
export interface AuthKeys {
  primaryKey?: string;
  secondaryKey?: string;
}

/** An access token for a deployed Service. */
export interface AuthToken {
  accessToken?: string;
  expiryOn?: number;
  refreshAfter?: number;
  tokenType?: string;
}

/** Registry credentials used when pulling images. */
export interface RegistryInfo {
  location: string;
  password: string;
  user: string;
}

/** Request to regenerate the keys of a Service. */
export interface RegenerateServiceKeysRequest {
  keyType?: number;
  keyValue?: string;
}

/** Container resource requirements (cpu, memory, gpu). */
export interface ContainerResourceRequirements {
  cpu?: number;
  fpga?: number;
  gpu?: number;
  memoryInGB?: number;
}

/** Asset describing an environment image. */
export interface EnvironmentImageAsset {
  id?: string;
  mimeType?: string;
  unpack?: boolean;
  url?: string;
}

/** Docker section of an environment definition. */
export interface ModelDockerSection {
  arguments?: string[];
  baseDockerfile?: string;
  baseImage?: string;
  baseImageRegistry?: RegistryInfo;
  enabled?: boolean;
  gpuSupport?: boolean;
  sharedVolumes?: boolean;
  shmSize?: string;
}

/** Python section of an environment definition. */
export interface ModelPythonSection {
  baseCondaEnvironment?: string;
  condaDependencies?: unknown;
  interpreterPath?: string;
  userManagedDependencies?: boolean;
}

/** Spark package coordinate. */
export interface SparkMavenPackage {
  artifact?: string;
  group?: string;
  version?: string;
}

/** Spark section of an environment definition. */
export interface ModelSparkSection {
  packages?: SparkMavenPackage[];
  precachePackages?: boolean;
  repositories?: string[];
}

/** Environment used to build an image. */
export interface ModelEnvironmentDefinition {
  docker?: ModelDockerSection;
  environmentVariables?: Record<string, string>;
  inferencingStackVersion?: string;
  name?: string;
  python?: ModelPythonSection;
  spark?: ModelSparkSection;
  version?: string;
}

/** Request payload describing an image build. */
export interface EnvironmentImageRequest {
  assets?: EnvironmentImageAsset[];
  driverProgram?: string;
  environment?: ModelEnvironmentDefinition;
  modelIds?: string[];
}

/** Base request for creating a Service. */
export interface CreateServiceRequest {
  computeType: string;
  deploymentType?: string;
  description?: string;
  environmentImageRequest?: EnvironmentImageRequest;
  imageId?: string;
  keys?: AuthKeys;
  kvTags?: Record<string, string>;
  location?: string;
  name: string;
  properties?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared in the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used by workspace-scoped operations. */
  subscriptionId?: string;
  /** Default resource group used by workspace-scoped operations. */
  resourceGroup?: string;
  /** Default workspace name used by workspace-scoped operations. */
  workspace?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single retry delay in milliseconds (default 5000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters shared by every operation of this API. */
export interface ScopeParams {
  subscriptionId?: string;
  resourceGroup?: string;
  workspace?: string;
}

/** Options accepted by `Assets_ListQuery`. */
export interface ListAssetsParams extends ScopeParams {
  runId?: string;
  name?: string;
  count?: number;
  skipToken?: string;
  tags?: string;
  properties?: string;
  orderby?: string;
}

/** Options accepted by `Profiles_ListQuery`. */
export interface ListProfilesParams extends ScopeParams {
  name?: string;
  description?: string;
  tags?: string;
  properties?: string;
  count?: number;
  skipToken?: string;
  orderBy?: string;
}

/** Options accepted by `MLModels_ListQuery`. */
export interface ListModelsParams extends ScopeParams {
  name?: string;
  framework?: string;
  description?: string;
  count?: number;
  skipToken?: string;
  tags?: string;
  properties?: string;
  runId?: string;
  orderBy?: string;
}

/** Options accepted by `MLModels_GetMetrics`. */
export interface GetModelMetricsParams extends ScopeParams {
  startDate?: string;
  endDate?: string;
}

/** Options accepted by `Services_ListQuery`. */
export interface ListServicesParams extends ScopeParams {
  imageId?: string;
  imageName?: string;
  modelId?: string;
  modelName?: string;
  name?: string;
  count?: number;
  computeType?: string;
  skipToken?: string;
  tags?: string;
  properties?: string;
  expand?: boolean;
  orderby?: string;
}

/** Options accepted by `Services_QueryById`. */
export interface GetServiceParams extends ScopeParams {
  expand?: boolean;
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
const PREFIX = "/modelmanagement/v1.0/subscriptions";
const PROVIDER = "/providers/Microsoft.MachineLearningServices/workspaces";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum nesting depth accepted in a JSON payload. */
const MAX_DEPTH = 32;
/** Maximum number of values accepted in a JSON payload. */
const MAX_NODES = 20_000;
/** Maximum length of a single path segment. */
const MAX_SEGMENT_LENGTH = 1_024;
/** Maximum number of query parameters accepted on one request. */
const MAX_QUERY_PARAMS = 64;

const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CRLF = /[\r\n\u0000]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const DRIVE_LETTER = /^[A-Za-z]:[\\/]/;

/** Thrown when an input would escape its intended origin, path or header. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Reject any string that would inject a second header line. */
export function assertHeaderSafe(value: string, label = "header value"): string {
  if (CRLF.test(value)) {
    throw new SecurityError(`Invalid CRLF sequence in ${label}`);
  }
  return value;
}

/** Validate and normalise an HTTP header name. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError("Invalid header name");
  }
  const lowered = name.toLowerCase();
  if (lowered === "host" || lowered === "content-length") {
    throw new SecurityError(`Forbidden header name: ${lowered}`);
  }
  return name;
}

/**
 * True when a path segment tries to escape its position: dot segments,
 * Windows separators, an absolute path or a drive letter. Percent-encoded
 * dot segments (`%2e%2e`) and encoded slashes (`%2f`, `%5c`) are caught too
 * because a single decode pass runs before the check.
 */
export function isUnsafeSegment(raw: string): boolean {
  if (raw.length === 0 || raw.length > MAX_SEGMENT_LENGTH) {
    return true;
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return true;
  }
  if (decoded.includes("/") || decoded.includes("\\")) {
    return true;
  }
  if (decoded.includes("..") || decoded.includes("\u0000")) {
    return true;
  }
  if (decoded.startsWith(".") || DRIVE_LETTER.test(decoded)) {
    return true;
  }
  return CRLF.test(decoded);
}

/** Encode one path parameter after refusing traversal payloads. */
export function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (isUnsafeSegment(raw)) {
    throw new SecurityError("Unsafe path parameter rejected");
  }
  return encodeURIComponent(raw);
}

/** Refuse keys that could pollute `Object.prototype`. */
export function assertSafeKey(key: string): string {
  if (DANGEROUS_KEYS.has(key)) {
    throw new SecurityError("Prototype pollution attempt rejected");
  }
  return key;
}

/** Walk a parsed JSON value and reject dangerous keys and abusive shapes. */
export function assertSafeJson(value: unknown, depth = 0, budget = { nodes: 0 }): void {
  if (depth > MAX_DEPTH) {
    throw new SecurityError("JSON payload nesting too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new SecurityError("JSON payload too large");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1, budget);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      assertSafeKey(key);
      assertSafeJson((value as Record<string, unknown>)[key], depth + 1, budget);
    }
  }
}

function abortError(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

const SECRET_QUERY = /([?&](?:token|access_token|sig|signature|key|keys|password|secret|code)=)[^&#\s]*/gi;
const SECRET_HEADER = /\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]+/gi;

/** Strip credentials from a message before it can reach a log or an MCP client. */
export function redact(message: string): string {
  return message.replace(SECRET_QUERY, "$1[redacted]").replace(SECRET_HEADER, "$1 [redacted]");
}

/** Sleep that rejects as soon as the caller aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError(signal));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError(signal as AbortSignal));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  if (ok) {
    assertSafeJson(parsed);
  }
  return parsed;
}

/** Validate a base URL: http(s) only, no credentials, no CRLF. */
function normalizeBase(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new SecurityError("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new SecurityError(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new SecurityError("Base URL must not embed credentials");
  }
  if (CRLF.test(base)) {
    throw new SecurityError("Invalid CRLF sequence in base URL");
  }
  return base;
}

/** Reject a relative path that tries to climb out of the API root. */
function assertSafePath(path: string): string {
  if (CRLF.test(path) || path.includes("\\") || path.includes("//")) {
    throw new SecurityError("Unsafe request path rejected");
  }
  for (const segment of path.split("/")) {
    if (segment === "." || segment === ".." || segment.toLowerCase().includes("%2e")) {
      throw new SecurityError("Unsafe request path rejected");
    }
  }
  return path;
}

/**
 * Typed client for the Azure Machine Learning Model Management Service.
 *
 * Every path parameter is encoded and checked for traversal, every header for
 * CRLF injection, and every payload for prototype pollution.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", resourceGroup: "rg", workspace: "ws" });
 * const models = await client.listModels({});
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroup: string | undefined;
  readonly workspace: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBase(options.baseUrl ?? DEFAULT_BASE_URL);
    this.subscriptionId = options.subscriptionId;
    this.resourceGroup = options.resourceGroup;
    this.workspace = options.workspace;
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[assertHeaderName(name)] = assertHeaderSafe(value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 5_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl;
    const relative = assertSafePath(path.startsWith("/") ? path : `/${path}`);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    const entries = Object.entries(query ?? {});
    if (entries.length > MAX_QUERY_PARAMS) {
      throw new SecurityError("Too many query parameters");
    }
    for (const [key, value] of entries) {
      assertSafeKey(key);
      if (CRLF.test(key)) {
        throw new SecurityError("Invalid CRLF sequence in query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertHeaderSafe(String(value), "query parameter"));
      }
    }
    return url;
  }

  private required(value: string | undefined, fallback: string | undefined, label: string): string {
    const resolved = value ?? fallback;
    if (!resolved) {
      throw new Error(`Missing required path parameter: ${label}`);
    }
    return resolved;
  }

  /** Workspace-scoped path prefix for one operation. */
  scopePath(scope: ScopeParams = {}): string {
    const sub = this.required(scope.subscriptionId, this.subscriptionId, "subscriptionId");
    const rg = this.required(scope.resourceGroup, this.resourceGroup, "resourceGroup");
    const ws = this.required(scope.workspace, this.workspace, "workspace");
    return `${PREFIX}/${encodeSegment(sub)}/resourceGroups/${encodeSegment(rg)}${PROVIDER}/${encodeSegment(ws)}`;
  }

  // ---------------------------------------------------------------- Assets

  /** `GET .../assets` — query the list of Assets in a workspace. */
  async listAssets(params: ListAssetsParams = {}, options: RequestOptions = {}): Promise<PaginatedAssetList> {
    return this.request<PaginatedAssetList>("GET", `${this.scopePath(params)}/assets`, {
      runId: params.runId,
      name: params.name,
      count: params.count,
      $skipToken: params.skipToken,
      tags: params.tags,
      properties: params.properties,
      orderby: params.orderby,
    }, undefined, options);
  }

  /** `POST .../assets` — create an Asset from the provided payload. */
  async createAsset(body: Asset, params: ScopeParams = {}, options: RequestOptions = {}): Promise<Asset> {
    return this.request<Asset>("POST", `${this.scopePath(params)}/assets`, {}, body, options);
  }

  /** `DELETE .../assets/{id}` — delete the specified Asset. */
  async deleteAsset(id: string, params: ScopeParams = {}, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", `${this.scopePath(params)}/assets/${encodeSegment(id)}`, {}, undefined, options);
  }

  /** `GET .../assets/{id}` — get an Asset by Id. */
  async getAsset(id: string, params: ScopeParams = {}, options: RequestOptions = {}): Promise<Asset> {
    return this.request<Asset>("GET", `${this.scopePath(params)}/assets/${encodeSegment(id)}`, {}, undefined, options);
  }

  /** `PATCH .../assets/{id}` — patch a specific Asset. */
  async patchAsset(
    id: string,
    body: JsonPatchOperation[],
    params: ScopeParams = {},
    options: RequestOptions = {}
  ): Promise<Asset> {
    return this.request<Asset>(
      "PATCH",
      `${this.scopePath(params)}/assets/${encodeSegment(id)}`,
      {},
      body,
      options,
      "application/json-patch+json"
    );
  }

  // -------------------------------------------------------------- Profiles

  /** `GET .../images/{imageId}/profiles` — list the Profiles of an Image. */
  async listProfiles(
    imageId: string,
    params: ListProfilesParams = {},
    options: RequestOptions = {}
  ): Promise<PaginatedProfileResponseList> {
    return this.request<PaginatedProfileResponseList>(
      "GET",
      `${this.scopePath(params)}/images/${encodeSegment(imageId)}/profiles`,
      {
        name: params.name,
        description: params.description,
        tags: params.tags,
        properties: params.properties,
        count: params.count,
        $skipToken: params.skipToken,
        orderBy: params.orderBy,
      },
      undefined,
      options
    );
  }

  /** `POST .../images/{imageId}/profiles` — create a Profile for an Image. */
  async createProfile(
    imageId: string,
    body: ProfileRequestBase,
    params: ScopeParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.scopePath(params)}/images/${encodeSegment(imageId)}/profiles`,
      {},
      body,
      options
    );
  }

  /** `GET .../images/{imageId}/profiles/{id}` — get one Profile of an Image. */
  async getProfile(
    imageId: string,
    id: string,
    params: ScopeParams = {},
    options: RequestOptions = {}
  ): Promise<ProfileResponse> {
    return this.request<ProfileResponse>(
      "GET",
      `${this.scopePath(params)}/images/${encodeSegment(imageId)}/profiles/${encodeSegment(id)}`,
      {},
      undefined,
      options
    );
  }

  // ---------------------------------------------------------------- Models

  /** `GET .../models` — query the list of Models in a workspace. */
  async listModels(params: ListModelsParams = {}, options: RequestOptions = {}): Promise<PaginatedModelList> {
    return this.request<PaginatedModelList>("GET", `${this.scopePath(params)}/models`, {
      name: params.name,
      framework: params.framework,
      description: params.description,
      count: params.count,
      $skipToken: params.skipToken,
      tags: params.tags,
      properties: params.properties,
      runId: params.runId,
      orderBy: params.orderBy,
    }, undefined, options);
  }

  /** `POST .../models` — register a Model. */
  async registerModel(body: Model, params: ScopeParams = {}, options: RequestOptions = {}): Promise<Model> {
    return this.request<Model>("POST", `${this.scopePath(params)}/models`, {}, body, options);
  }

  /** `DELETE .../models/{id}` — delete the specified Model. */
  async deleteModel(id: string, params: ScopeParams = {}, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", `${this.scopePath(params)}/models/${encodeSegment(id)}`, {}, undefined, options);
  }

  /** `GET .../models/{id}` — get a Model by Id. */
  async getModel(id: string, params: ScopeParams = {}, options: RequestOptions = {}): Promise<Model> {
    return this.request<Model>("GET", `${this.scopePath(params)}/models/${encodeSegment(id)}`, {}, undefined, options);
  }

  /** `PATCH .../models/{id}` — update an existing Model with a JSON Patch. */
  async patchModel(
    id: string,
    body: JsonPatchOperation[],
    params: ScopeParams = {},
    options: RequestOptions = {}
  ): Promise<Model> {
    return this.request<Model>(
      "PATCH",
      `${this.scopePath(params)}/models/${encodeSegment(id)}`,
      {},
      body,
      options,
      "application/json-patch+json"
    );
  }

  /** `GET .../models/{id}/metrics` — retrieve the metrics of a Model. */
  async getModelMetrics(
    id: string,
    params: GetModelMetricsParams = {},
    options: RequestOptions = {}
  ): Promise<ModelOperationalState> {
    return this.request<ModelOperationalState>(
      "GET",
      `${this.scopePath(params)}/models/${encodeSegment(id)}/metrics`,
      { startDate: params.startDate, endDate: params.endDate },
      undefined,
      options
    );
  }

  // ------------------------------------------------------------ Operations

  /** `GET .../operations/{id}` — status of an async operation. */
  async getOperation(id: string, params: ScopeParams = {}, options: RequestOptions = {}): Promise<AsyncOperationStatus> {
    return this.request<AsyncOperationStatus>(
      "GET",
      `${this.scopePath(params)}/operations/${encodeSegment(id)}`,
      {},
      undefined,
      options
    );
  }

  // -------------------------------------------------------------- Services

  /** `GET .../services` — query the list of Services in a workspace. */
  async listServices(params: ListServicesParams = {}, options: RequestOptions = {}): Promise<PaginatedServiceList> {
    return this.request<PaginatedServiceList>("GET", `${this.scopePath(params)}/services`, {
      imageId: params.imageId,
      imageName: params.imageName,
      modelId: params.modelId,
      modelName: params.modelName,
      name: params.name,
      count: params.count,
      computeType: params.computeType,
      $skipToken: params.skipToken,
      tags: params.tags,
      properties: params.properties,
      expand: params.expand,
      orderby: params.orderby,
    }, undefined, options);
  }

  /** `POST .../services` — create a Service. */
  async createService(body: CreateServiceRequest, params: ScopeParams = {}, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.scopePath(params)}/services`, {}, body, options);
  }

  /** `DELETE .../services/{id}` — delete a specific Service. */
  async deleteService(id: string, params: ScopeParams = {}, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", `${this.scopePath(params)}/services/${encodeSegment(id)}`, {}, undefined, options);
  }

  /** `GET .../services/{id}` — get a Service by Id. */
  async getService(id: string, params: GetServiceParams = {}, options: RequestOptions = {}): Promise<ServiceResponseBase> {
    return this.request<ServiceResponseBase>(
      "GET",
      `${this.scopePath(params)}/services/${encodeSegment(id)}`,
      { expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../services/{id}` — patch a specific Service. */
  async patchService(
    id: string,
    body: JsonPatchOperation[],
    params: ScopeParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      `${this.scopePath(params)}/services/${encodeSegment(id)}`,
      {},
      body,
      options,
      "application/json-patch+json"
    );
  }

  /** `POST .../services/{id}/listkeys` — list the keys of a Service. */
  async listServiceKeys(id: string, params: ScopeParams = {}, options: RequestOptions = {}): Promise<AuthKeys> {
    return this.request<AuthKeys>(
      "POST",
      `${this.scopePath(params)}/services/${encodeSegment(id)}/listkeys`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../services/{id}/regenerateKeys` — regenerate the keys of a Service. */
  async regenerateServiceKeys(
    id: string,
    body: RegenerateServiceKeysRequest,
    params: ScopeParams = {},
    options: RequestOptions = {}
  ): Promise<AuthKeys> {
    return this.request<AuthKeys>(
      "POST",
      `${this.scopePath(params)}/services/${encodeSegment(id)}/regenerateKeys`,
      {},
      body,
      options
    );
  }

  /** `POST .../services/{id}/token` — generate a Service access token. */
  async getServiceToken(id: string, params: ScopeParams = {}, options: RequestOptions = {}): Promise<AuthToken> {
    return this.request<AuthToken>(
      "POST",
      `${this.scopePath(params)}/services/${encodeSegment(id)}/token`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    contentType = "application/json"
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw abortError(callerSignal);
    }
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${this.timeoutMs}ms`)), this.timeoutMs);
      const forwardAbort = (): void => controller.abort(abortError(callerSignal as AbortSignal));
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      let retryDelay: number | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertHeaderSafe(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", contentType);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          retryDelay = this.retryDelay(response, attempt);
        } else {
          throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw abortError(callerSignal);
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        retryDelay = this.backoff(attempt);
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
      if (retryDelay !== null) {
        await sleep(retryDelay, callerSignal);
      }
    }
  }

  private backoff(attempt: number): number {
    const exponential = this.baseDelayMs * 2 ** attempt;
    return Math.min(exponential, this.maxDelayMs);
  }

  /** Delay for a retryable response, honouring `Retry-After` seconds or HTTP-date. */
  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    if (header !== null && header.trim() !== "") {
      const trimmed = header.trim();
      const seconds = Number(trimmed);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, this.maxDelayMs);
      }
      const date = Date.parse(trimmed);
      if (!Number.isNaN(date)) {
        return Math.min(Math.max(date - Date.now(), 0), this.maxDelayMs);
      }
    }
    return this.backoff(attempt);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
