/**
 * Zero-dependency TypeScript SDK for Amazon MemoryDB (API version 2021-01-01).
 *
 * Every operation is a JSON POST to the service root whose `X-Amz-Target`
 * header selects the MemoryDB action, exactly as described by the OpenAPI
 * document. Only Web Standards are used: fetch, URL, URLSearchParams, Headers
 * and AbortController.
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

/** Configuration for {@link MemoryDbClient}. */
export interface MemoryDbClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MemoryDbApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code: string) {
    super(message);
    this.name = "MemoryDbApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2021-01-01";
export const TARGET_PREFIX = "AmazonMemoryDB";
export const TARGET_PATH = `/#X-Amz-Target=${TARGET_PREFIX}.`;
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://memory-db.${DEFAULT_REGION}.amazonaws.com`;

/** Every MemoryDB action described by the OpenAPI document. */
export const OPERATION_IDS = [
  "BatchUpdateCluster",
  "CopySnapshot",
  "CreateACL",
  "CreateCluster",
  "CreateParameterGroup",
  "CreateSnapshot",
  "CreateSubnetGroup",
  "CreateUser",
  "DeleteACL",
  "DeleteCluster",
  "DeleteParameterGroup",
  "DeleteSnapshot",
  "DeleteSubnetGroup",
  "DeleteUser",
  "DescribeACLs",
  "DescribeClusters",
  "DescribeEngineVersions",
  "DescribeEvents",
  "DescribeParameterGroups",
  "DescribeParameters",
  "DescribeReservedNodes",
  "DescribeReservedNodesOfferings",
  "DescribeServiceUpdates",
  "DescribeSnapshots",
  "DescribeSubnetGroups",
  "DescribeUsers",
  "FailoverShard",
  "ListAllowedNodeTypeUpdates",
  "ListTags",
  "PurchaseReservedNodesOffering",
  "ResetParameterGroup",
  "TagResource",
  "UntagResource",
  "UpdateACL",
  "UpdateCluster",
  "UpdateParameterGroup",
  "UpdateSubnetGroup",
  "UpdateUser",
] as const;

/** Name of any MemoryDB operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PATH}${operationId}`,
  operationId,
}));

/** One resource tag. */
export interface Tag {
  Key: string;
  Value: string;
}

/** Connection endpoint of a cluster or node. */
export interface Endpoint {
  Address?: string;
  Port?: number;
}

/** Description of a cluster returned by the cluster operations. */
export interface Cluster {
  Name?: string;
  Description?: string;
  Status?: string;
  NodeType?: string;
  EngineVersion?: string;
  NumberOfShards?: number;
  ClusterEndpoint?: Endpoint;
  ARN?: string;
  ACLName?: string;
}

/** Description of a user. */
export interface User {
  Name?: string;
  Status?: string;
  AccessString?: string;
  ACLNames?: string[];
  ARN?: string;
}

/** Description of an Access Control List. */
export interface ACL {
  Name?: string;
  Status?: string;
  UserNames?: string[];
  MinimumEngineVersion?: string;
  ARN?: string;
}

/** Description of a snapshot. */
export interface Snapshot {
  Name?: string;
  Status?: string;
  Source?: string;
  ARN?: string;
  KmsKeyId?: string;
}

/** Description of a parameter group. */
export interface ParameterGroup {
  Name?: string;
  Family?: string;
  Description?: string;
  ARN?: string;
}

/** Description of a subnet group. */
export interface SubnetGroup {
  Name?: string;
  Description?: string;
  VpcId?: string;
  ARN?: string;
}

const RETRYABLE_STATUS = new Set([429, 480, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "APICallRateForCustomerExceededFault",
  "InvalidParameterValueException",
  "ServiceLinkedRoleNotFoundFault",
  "InternalServerError",
  "ThrottlingException",
  "ServiceUnavailable",
]);

/** Query parameters documented per operation, forwarded from the request body. */
const QUERY_PARAMS: Record<string, string[]> = {
  DescribeACLs: ["MaxResults", "NextToken"],
  DescribeClusters: ["MaxResults", "NextToken"],
  DescribeEngineVersions: ["MaxResults", "NextToken"],
  DescribeEvents: ["MaxResults", "NextToken"],
  DescribeParameterGroups: ["MaxResults", "NextToken"],
  DescribeParameters: ["MaxResults", "NextToken"],
  DescribeReservedNodes: ["MaxResults", "NextToken"],
  DescribeReservedNodesOfferings: ["MaxResults", "NextToken"],
  DescribeServiceUpdates: ["MaxResults", "NextToken"],
  DescribeSnapshots: ["MaxResults", "NextToken"],
  DescribeSubnetGroups: ["MaxResults", "NextToken"],
  DescribeUsers: ["MaxResults", "NextToken"],
};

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

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
 */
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

function queryValue(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function pickQuery(operationId: string, body: unknown): Record<string, string | undefined> {
  const names = QUERY_PARAMS[operationId];
  if (names === undefined) {
    return {};
  }
  const record =
    body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const out: Record<string, string | undefined> = {};
  for (const name of names) {
    out[name] = queryValue(record[name]);
  }
  return out;
}

/**
 * Client for Amazon MemoryDB (2021-01-01).
 *
 * URL origin locking, timeouts, abort signals and retry with exponential
 * backoff live in {@link MemoryDbClient.call} so each operation method stays a
 * thin, typed wrapper.
 */
export class MemoryDbClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MemoryDbClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://memory-db.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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

  /** Invokes any MemoryDB action by its operation id. */
  async call<T = JsonObject>(
    operationId: string,
    body: unknown = {},
    options?: RequestOptions
  ): Promise<T> {
    const path = appendQuery(`${TARGET_PATH}${operationId}`, pickQuery(operationId, body));
    const url = this.buildUrl(path);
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
        throw new MemoryDbApiError(
          `HTTP ${response.status} ${code} for ${operationId}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MemoryDbApiError) {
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

  /** Applies a service update to a list of clusters. */
  batchUpdateCluster(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("BatchUpdateCluster", body, options);
  }

  /** Makes a copy of an existing snapshot. */
  copySnapshot(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CopySnapshot", body, options);
  }

  /** Creates an Access Control List. */
  createACL(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateACL", body, options);
  }

  /** Creates a cluster. */
  createCluster(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateCluster", body, options);
  }

  /** Creates a new parameter group. */
  createParameterGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateParameterGroup", body, options);
  }

  /** Creates a copy of an entire cluster at a specific moment in time. */
  createSnapshot(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateSnapshot", body, options);
  }

  /** Creates a subnet group. */
  createSubnetGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateSubnetGroup", body, options);
  }

  /** Creates a MemoryDB user. */
  createUser(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("CreateUser", body, options);
  }

  /** Deletes an Access Control List. */
  deleteACL(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteACL", body, options);
  }

  /** Deletes a cluster together with its nodes and node endpoints. */
  deleteCluster(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteCluster", body, options);
  }

  /** Deletes the specified parameter group. */
  deleteParameterGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteParameterGroup", body, options);
  }

  /** Deletes an existing snapshot. */
  deleteSnapshot(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteSnapshot", body, options);
  }

  /** Deletes a subnet group. */
  deleteSubnetGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteSubnetGroup", body, options);
  }

  /** Deletes a user. */
  deleteUser(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DeleteUser", body, options);
  }

  /** Returns a list of ACLs. */
  describeACLs(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeACLs", body, options);
  }

  /** Returns information about all provisioned clusters or about one named cluster. */
  describeClusters(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeClusters", body, options);
  }

  /** Returns a list of the available Redis engine versions. */
  describeEngineVersions(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeEngineVersions", body, options);
  }

  /** Returns events related to clusters, security groups and parameter groups. */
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

  /** Returns information about reserved nodes for this account. */
  describeReservedNodes(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeReservedNodes", body, options);
  }

  /** Lists available reserved node offerings. */
  describeReservedNodesOfferings(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("DescribeReservedNodesOfferings", body, options);
  }

  /** Returns details of the service updates. */
  describeServiceUpdates(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeServiceUpdates", body, options);
  }

  /** Returns information about cluster snapshots. */
  describeSnapshots(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeSnapshots", body, options);
  }

  /** Returns a list of subnet group descriptions. */
  describeSubnetGroups(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeSubnetGroups", body, options);
  }

  /** Returns a list of users. */
  describeUsers(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("DescribeUsers", body, options);
  }

  /** Fails over a shard, for testing the behaviour of your application. */
  failoverShard(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("FailoverShard", body, options);
  }

  /** Lists the node types you can scale to from the cluster's current node type. */
  listAllowedNodeTypeUpdates(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("ListAllowedNodeTypeUpdates", body, options);
  }

  /** Lists all tags currently on a named resource. */
  listTags(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ListTags", body, options);
  }

  /** Purchases a reserved node offering. */
  purchaseReservedNodesOffering(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call("PurchaseReservedNodesOffering", body, options);
  }

  /** Modifies parameter group parameters back to their default values. */
  resetParameterGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("ResetParameterGroup", body, options);
  }

  /** Adds tags to a MemoryDB resource. */
  tagResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("TagResource", body, options);
  }

  /** Removes tags from a MemoryDB resource. */
  untagResource(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UntagResource", body, options);
  }

  /** Changes the list of users that belong to an Access Control List. */
  updateACL(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateACL", body, options);
  }

  /** Modifies the settings for a cluster. */
  updateCluster(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateCluster", body, options);
  }

  /** Updates the parameters of a parameter group. */
  updateParameterGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateParameterGroup", body, options);
  }

  /** Updates a subnet group. */
  updateSubnetGroup(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateSubnetGroup", body, options);
  }

  /** Changes user passwords and/or the access string. */
  updateUser(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.call("UpdateUser", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MemoryDbClientConfig = {}): MemoryDbClient {
  return new MemoryDbClient(config);
}
