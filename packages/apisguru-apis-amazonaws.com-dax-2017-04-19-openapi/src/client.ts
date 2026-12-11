/**
 * Zero-dependency TypeScript SDK for Amazon DynamoDB Accelerator (DAX),
 * API version 2017-04-19.
 *
 * Every operation is a JSON POST to the service root whose `X-Amz-Target`
 * header selects the DAX action, exactly as described by the OpenAPI document.
 * Only Web Standards are used: fetch, URL, URLSearchParams, Headers and
 * AbortController.
 */

/** Loose JSON object shape used for free-form request and response payloads. */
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

/** Configuration for {@link DaxClient}. */
export interface DaxClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DaxApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code: string) {
    super(message);
    this.name = "DaxApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2017-04-19";
export const TARGET_PREFIX = "AmazonDAXV3";
export const TARGET_PATH = `/#X-Amz-Target=${TARGET_PREFIX}.`;
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://dax.${DEFAULT_REGION}.amazonaws.com`;

/** Every DAX action described by the OpenAPI document. */
export const OPERATION_IDS = [
  "CreateCluster",
  "CreateParameterGroup",
  "CreateSubnetGroup",
  "DecreaseReplicationFactor",
  "DeleteCluster",
  "DeleteParameterGroup",
  "DeleteSubnetGroup",
  "DescribeClusters",
  "DescribeDefaultParameters",
  "DescribeEvents",
  "DescribeParameterGroups",
  "DescribeParameters",
  "DescribeSubnetGroups",
  "IncreaseReplicationFactor",
  "ListTags",
  "RebootNode",
  "TagResource",
  "UntagResource",
  "UpdateCluster",
  "UpdateParameterGroup",
  "UpdateSubnetGroup",
] as const;

/** Name of any DAX operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PATH}${operationId}`,
  operationId,
}));

/** One resource tag. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** DAX cluster endpoint information. */
export interface Endpoint {
  Address?: string;
  Port?: number;
  URL?: string;
}

/** Description of a DAX cluster. */
export interface Cluster {
  ClusterName?: string;
  Description?: string;
  ClusterArn?: string;
  TotalNodes?: number;
  ActiveNodes?: number;
  NodeType?: string;
  Status?: string;
  ClusterDiscoveryEndpoint?: Endpoint;
  NodeIdsToRemove?: string[];
  Nodes?: JsonObject[];
  PreferredMaintenanceWindow?: string;
  SubnetGroup?: string;
  SecurityGroups?: JsonObject[];
  IamRoleArn?: string;
  ParameterGroup?: JsonObject;
  SSEDescription?: JsonObject;
  ClusterEndpointEncryptionType?: string;
}

/** Description of a DAX parameter group. */
export interface ParameterGroup {
  ParameterGroupName?: string;
  Description?: string;
}

/** Description of a DAX subnet group. */
export interface SubnetGroup {
  SubnetGroupName?: string;
  Description?: string;
  VpcId?: string;
  Subnets?: JsonObject[];
}

const RETRYABLE_STATUS = new Set([429, 480, 481, 482, 483, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "ThrottlingException",
  "RequestLimitExceeded",
  "InternalServerError",
  "ServiceUnavailable",
  "ServiceQuotaExceededException",
]);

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

function errorCode(parsed: unknown, status: number): string {
  if (parsed !== null && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    const raw = record["__type"] ?? record["code"] ?? record["Code"];
    if (typeof raw === "string" && raw.length > 0) {
      const parts = raw.split("#");
      return parts[parts.length - 1] ?? raw;
    }
  }
  return `HttpStatus${status}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return Math.min(25 * 2 ** attempt, 1000);
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape it (SSRF guard).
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

/** Appends query parameters to `path`, preserving any fragment. */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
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
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

/**
 * Client for Amazon DAX (2017-04-19).
 *
 * URL origin locking, timeouts, abort signals and retry with exponential
 * backoff live in {@link DaxClient.call} so each operation method stays a
 * thin, typed wrapper.
 */
export class DaxClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DaxClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://dax.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves an operation path against the configured base URL, locked to its origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Invokes any DAX action by its operation id. */
  async call<T = JsonObject>(
    operationId: string,
    body: unknown = {},
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(`${TARGET_PATH}${operationId}`);
    const payload = JSON.stringify(body ?? {});
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        const code = errorCode(parsed, response.status);
        const retryable = RETRYABLE_STATUS.has(response.status) || RETRYABLE_CODES.has(code);
        if (retryable && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new DaxApiError(
          `HTTP ${response.status} ${code} for ${operationId}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DaxApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Creates a DAX cluster. */
  createCluster(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateCluster", body, options);
  }

  /** Creates a new parameter group. */
  createParameterGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateParameterGroup", body, options);
  }

  /** Creates a new subnet group. */
  createSubnetGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateSubnetGroup", body, options);
  }

  /** Removes one or more nodes from a DAX cluster. */
  decreaseReplicationFactor(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DecreaseReplicationFactor", body, options);
  }

  /** Deletes a previously provisioned DAX cluster. */
  deleteCluster(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteCluster", body, options);
  }

  /** Deletes the specified parameter group. */
  deleteParameterGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteParameterGroup", body, options);
  }

  /** Deletes a subnet group. */
  deleteSubnetGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteSubnetGroup", body, options);
  }

  /** Returns information about provisioned DAX clusters. */
  describeClusters(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeClusters", body, options);
  }

  /** Returns the default system parameter information for the DAX caching software. */
  describeDefaultParameters(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeDefaultParameters", body, options);
  }

  /** Returns events related to DAX clusters and parameter groups. */
  describeEvents(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeEvents", body, options);
  }

  /** Returns a list of parameter group descriptions. */
  describeParameterGroups(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeParameterGroups", body, options);
  }

  /** Returns the detailed parameter list for a particular parameter group. */
  describeParameters(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeParameters", body, options);
  }

  /** Returns a list of subnet group descriptions. */
  describeSubnetGroups(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeSubnetGroups", body, options);
  }

  /** Adds one or more nodes to a DAX cluster. */
  increaseReplicationFactor(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("IncreaseReplicationFactor", body, options);
  }

  /** Lists all of the tags for a DAX cluster. */
  listTags(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTags", body, options);
  }

  /** Reboots a single node of a DAX cluster. */
  rebootNode(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("RebootNode", body, options);
  }

  /** Associates a set of tags with a DAX resource. */
  tagResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", body, options);
  }

  /** Removes the association of tags from a DAX resource. */
  untagResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UntagResource", body, options);
  }

  /** Modifies the settings for a DAX cluster. */
  updateCluster(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateCluster", body, options);
  }

  /** Modifies the parameters of a parameter group. */
  updateParameterGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateParameterGroup", body, options);
  }

  /** Modifies an existing subnet group. */
  updateSubnetGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateSubnetGroup", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DaxClientConfig = {}): DaxClient {
  return new DaxClient(config);
}
