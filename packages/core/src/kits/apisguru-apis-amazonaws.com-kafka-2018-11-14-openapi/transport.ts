/**
 * Request engine of the Amazon MSK SDK.
 *
 * One origin-locked URL builder plus one retrying `fetch` call with per-attempt
 * timeouts, `Retry-After`-aware backoff, caller-abort forwarding and tolerant
 * JSON parsing. Every operation method is generated from the wire table, so
 * the surface stays table driven instead of one hand-written method per route.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */
import { OPERATIONS, OPERATION_IDS, fragmentKey, methodName, splitDef } from "./endpoints";
import type { OperationId } from "./endpoints";
import { DEFAULT_REGION, KafkaApiError } from "./types";
import type {
  JsonObject,
  KafkaClientConfig,
  PathParams,
  QueryParams,
  RequestOptions,
} from "./types";
import type {
  BatchAssociateScramSecretInput,
  BatchAssociateScramSecretOutput,
  BatchDisassociateScramSecretInput,
  BatchDisassociateScramSecretOutput,
  CreateClusterInput,
  CreateClusterOutput,
  CreateClusterV2Input,
  CreateClusterV2Output,
  CreateConfigurationInput,
  CreateConfigurationOutput,
  CreateVpcConnectionInput,
  CreateVpcConnectionOutput,
  DeleteClusterOutput,
  DeleteConfigurationOutput,
  DeleteVpcConnectionOutput,
  DescribeClusterOperationOutput,
  DescribeClusterOperationV2Output,
  DescribeClusterOutput,
  DescribeClusterV2Output,
  DescribeConfigurationOutput,
  DescribeConfigurationRevisionOutput,
  DescribeVpcConnectionOutput,
  EmptyResult,
  GetBootstrapBrokersOutput,
  GetClusterPolicyOutput,
  GetCompatibleKafkaVersionsOutput,
  ListClientVpcConnectionsOutput,
  ListClusterOperationsOutput,
  ListClusterOperationsV2Output,
  ListClustersOutput,
  ListClustersV2Output,
  ListConfigurationRevisionsOutput,
  ListConfigurationsOutput,
  ListKafkaVersionsOutput,
  ListNodesOutput,
  ListScramSecretsOutput,
  ListTagsForResourceOutput,
  ListVpcConnectionsOutput,
  PutClusterPolicyInput,
  PutClusterPolicyOutput,
  RebootBrokerInput,
  RebootBrokerOutput,
  RejectClientVpcConnectionInput,
  TagResourceInput,
  UpdateBrokerCountInput,
  UpdateBrokerStorageInput,
  UpdateBrokerTypeInput,
  UpdateClusterConfigurationInput,
  UpdateClusterKafkaVersionInput,
  UpdateConfigurationInput,
  UpdateConfigurationOutput,
  UpdateConnectivityInput,
  UpdateMonitoringInput,
  UpdateSecurityInput,
  UpdateStorageInput,
} from "./payloads";
import type { ListQuery } from "./types";

/** HTTP status codes worth retrying. */
const RETRYABLE = [429, 500, 502, 503, 504];

/** Encodes one path segment, refusing traversal values. */
function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw === "." || raw === "..") {
    throw new Error(`Unsafe path segment: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Parses a response body, tolerating empty and non-JSON payloads. */
function parseBody(text: string): unknown {
  if (!text.trim()) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Extracts the API error code from a parsed error body. */
function errorCode(body: unknown): string | undefined {
  if (body === null || typeof body !== "object") {
    return undefined;
  }
  const message = (body as JsonObject)["message"];
  return typeof message === "string" && message ? message : undefined;
}

/** Waits for the given number of milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Backoff delay of one retry, honouring a server supplied Retry-After. */
function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, 2000)
    : baseDelayMs * (attempt + 1);
}

/** Maps the positional arguments of a generated method onto the wire request. */
function dispatch(client: KafkaClient, operationId: OperationId, args: unknown[]): Promise<unknown> {
  const [method, path] = splitDef(OPERATIONS[operationId]);
  const pathParams: PathParams = {};
  let consumed = 0;
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    const value = args[consumed];
    consumed += 1;
    if (key !== undefined && value !== undefined) {
      pathParams[key] = value as string | number | boolean;
    }
  }
  const fragment = fragmentKey(path);
  let query: QueryParams | undefined;
  let body: unknown;
  for (const arg of args.slice(consumed)) {
    if (Array.isArray(arg)) {
      query = { ...query, [fragment]: arg as (string | number)[] };
    } else if (typeof arg === "string" && fragment !== "") {
      query = { ...query, [fragment]: arg };
    } else if (arg !== null && typeof arg === "object") {
      if (method === "GET" || method === "DELETE") {
        query = { ...query, ...(arg as QueryParams) };
      } else {
        body = arg;
      }
    }
  }
  return client.call<unknown>(operationId, {}, pathParams, query, body);
}

/** True when a trailing method argument is a per-call transport option bag. */
function isOptions(value: unknown): value is RequestOptions {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const keys = Object.keys(value);
  return keys.length > 0 && keys.every((key) => key === "headers" || key === "signal");
}

/**
 * Client for Amazon Managed Streaming for Apache Kafka.
 *
 * Transport concerns (URL building, timeouts, abort signals, retry with
 * backoff) live in one place so every endpoint method stays a thin wrapper
 * around {@link KafkaClient.call}.
 */
export class KafkaClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;
  private readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;

  constructor(config: KafkaClientConfig = {}) {
    this.baseUrl = (
      config.baseUrl ?? `https://kafka.${config.region ?? DEFAULT_REGION}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
    this.getAuthHeader = config.getAuthHeader;
  }

  /** Resolves an endpoint path template against the configured base URL. */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: QueryParams): string {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value);
    });
    const hashAt = resolved.indexOf("#");
    const pathname = hashAt < 0 ? resolved : resolved.slice(0, hashAt);
    if (!pathname.startsWith("/") || pathname.startsWith("//")) {
      throw new Error(`Foreign origin: ${pathname}`);
    }
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) search.append(key, String(item));
      } else {
        search.set(key, String(value));
      }
    }
    const qs = search.toString();
    return `${this.baseUrl}${pathname}${qs ? `?${qs}` : ""}${hashAt < 0 ? "" : resolved.slice(hashAt)}`;
  }

  /** Dispatches one operation by id, retrying transient failures. */
  async call<T>(
    operationId: string,
    options: RequestOptions = {},
    pathParams?: PathParams,
    query?: QueryParams,
    body?: unknown
  ): Promise<T> {
    const [method, path] = splitDef(OPERATIONS[operationId as OperationId]);
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const timeout = AbortSignal.timeout(this.timeoutMs);
      const signal = external === undefined ? timeout : AbortSignal.any([external, timeout]);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        if (this.getAuthHeader !== undefined) {
          const auth = await this.getAuthHeader();
          if (auth) {
            headers.set("Authorization", auth);
          }
        }
        const response = await this.fetchImpl(url, { method, headers, body: payload, signal });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (external?.aborted !== true && RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new KafkaApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        if (error instanceof KafkaApiError || external?.aborted === true || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, this.baseDelayMs, null));
      }
    }
  }
}

/** Typed, human-friendly method surface generated from the wire table. */
export interface KafkaClient {
  /** Dispatches one operation by id. */
  call<T>(
    operationId: string,
    options?: RequestOptions,
    pathParams?: PathParams,
    query?: QueryParams,
    body?: unknown
  ): Promise<T>;
  /** Associates one or more Scram Secrets with an Amazon MSK cluster. */
  batchAssociateScramSecret(clusterArn: string, body: BatchAssociateScramSecretInput, options?: RequestOptions): Promise<BatchAssociateScramSecretOutput>;
  /** Disassociates one or more Scram Secrets from an Amazon MSK cluster. */
  batchDisassociateScramSecret(clusterArn: string, body: BatchDisassociateScramSecretInput, options?: RequestOptions): Promise<BatchDisassociateScramSecretOutput>;
  /** Returns a list of the Scram Secrets associated with an Amazon MSK cluster. */
  listScramSecrets(clusterArn: string, params?: ListQuery, options?: RequestOptions): Promise<ListScramSecretsOutput>;
  /** Creates a new MSK cluster. */
  createCluster(body: CreateClusterInput, options?: RequestOptions): Promise<CreateClusterOutput>;
  /** Returns a list of all the MSK clusters in the current Region. */
  listClusters(params?: ListQuery & { clusterNameFilter?: string }, options?: RequestOptions): Promise<ListClustersOutput>;
  /** Creates a new MSK cluster using the v2 API. */
  createClusterV2(body: CreateClusterV2Input, options?: RequestOptions): Promise<CreateClusterV2Output>;
  /** Returns a list of all the MSK clusters in the current Region using the v2 API. */
  listClustersV2(params?: ListQuery & { clusterNameFilter?: string; clusterTypeFilter?: string }, options?: RequestOptions): Promise<ListClustersV2Output>;
  /** Creates a new MSK configuration. */
  createConfiguration(body: CreateConfigurationInput, options?: RequestOptions): Promise<CreateConfigurationOutput>;
  /** Returns a list of all the MSK configurations in this Region. */
  listConfigurations(params?: ListQuery, options?: RequestOptions): Promise<ListConfigurationsOutput>;
  /** Creates a new MSK VPC connection. */
  createVpcConnection(body: CreateVpcConnectionInput, options?: RequestOptions): Promise<CreateVpcConnectionOutput>;
  /** Deletes the MSK cluster specified by the ARN in the request. */
  deleteCluster(clusterArn: string, params?: { currentVersion?: string }, options?: RequestOptions): Promise<DeleteClusterOutput>;
  /** Returns a description of the MSK cluster whose ARN is specified. */
  describeCluster(clusterArn: string, options?: RequestOptions): Promise<DescribeClusterOutput>;
  /** Deletes the MSK cluster policy specified by the ARN in the request. */
  deleteClusterPolicy(clusterArn: string, options?: RequestOptions): Promise<JsonObject>;
  /** Gets the MSK cluster policy specified by the ARN in the request. */
  getClusterPolicy(clusterArn: string, options?: RequestOptions): Promise<GetClusterPolicyOutput>;
  /** Creates or updates the MSK cluster policy specified by the ARN. */
  putClusterPolicy(clusterArn: string, body: PutClusterPolicyInput, options?: RequestOptions): Promise<PutClusterPolicyOutput>;
  /** Deletes an MSK configuration. */
  deleteConfiguration(arn: string, options?: RequestOptions): Promise<DeleteConfigurationOutput>;
  /** Returns a description of this MSK configuration. */
  describeConfiguration(arn: string, options?: RequestOptions): Promise<DescribeConfigurationOutput>;
  /** Updates an MSK configuration. */
  updateConfiguration(arn: string, body: UpdateConfigurationInput, options?: RequestOptions): Promise<UpdateConfigurationOutput>;
  /** Deletes an MSK VPC connection. */
  deleteVpcConnection(arn: string, options?: RequestOptions): Promise<DeleteVpcConnectionOutput>;
  /** Returns a description of this MSK VPC connection. */
  describeVpcConnection(arn: string, options?: RequestOptions): Promise<DescribeVpcConnectionOutput>;
  /** Returns a description of the MSK cluster using the v2 API. */
  describeClusterV2(clusterArn: string, options?: RequestOptions): Promise<DescribeClusterV2Output>;
  /** Returns a description of the cluster operation specified by the ARN. */
  describeClusterOperation(clusterOperationArn: string, options?: RequestOptions): Promise<DescribeClusterOperationOutput>;
  /** Returns a description of the cluster operation using the v2 API. */
  describeClusterOperationV2(clusterOperationArn: string, options?: RequestOptions): Promise<DescribeClusterOperationV2Output>;
  /** Returns a description of this revision of the configuration. */
  describeConfigurationRevision(arn: string, revision: number, options?: RequestOptions): Promise<DescribeConfigurationRevisionOutput>;
  /** A list of brokers that a client application can use to bootstrap. */
  getBootstrapBrokers(clusterArn: string, options?: RequestOptions): Promise<GetBootstrapBrokersOutput>;
  /** Gets the Apache Kafka versions to which you can update the MSK cluster. */
  getCompatibleKafkaVersions(params?: { clusterArn?: string }, options?: RequestOptions): Promise<GetCompatibleKafkaVersionsOutput>;
  /** Returns all the operations performed on the specified MSK cluster. */
  listClusterOperations(clusterArn: string, params?: ListQuery, options?: RequestOptions): Promise<ListClusterOperationsOutput>;
  /** Returns all the operations performed on the specified MSK cluster (v2 API). */
  listClusterOperationsV2(clusterArn: string, params?: ListQuery, options?: RequestOptions): Promise<ListClusterOperationsV2Output>;
  /** Returns all revisions of the specified MSK configuration. */
  listConfigurationRevisions(arn: string, params?: ListQuery, options?: RequestOptions): Promise<ListConfigurationRevisionsOutput>;
  /** Returns a list of Apache Kafka versions. */
  listKafkaVersions(params?: ListQuery, options?: RequestOptions): Promise<ListKafkaVersionsOutput>;
  /** Returns a list of the broker nodes in the cluster. */
  listNodes(clusterArn: string, params?: ListQuery, options?: RequestOptions): Promise<ListNodesOutput>;
  /** Returns a list of the tags associated with the specified resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<ListTagsForResourceOutput>;
  /** Adds tags to the specified MSK resource. */
  tagResource(resourceArn: string, body: TagResourceInput, options?: RequestOptions): Promise<EmptyResult>;
  /** Returns a list of all the client VPC connections in this Region. */
  listClientVpcConnections(clusterArn: string, params?: ListQuery, options?: RequestOptions): Promise<ListClientVpcConnectionsOutput>;
  /** Returns a list of all the VPC connections in this Region. */
  listVpcConnections(params?: ListQuery, options?: RequestOptions): Promise<ListVpcConnectionsOutput>;
  /** Rejects a client VPC connection and returns an empty response. */
  rejectClientVpcConnection(clusterArn: string, body: RejectClientVpcConnectionInput, options?: RequestOptions): Promise<EmptyResult>;
  /** Reboots one broker at a time. */
  rebootBroker(clusterArn: string, body: RebootBrokerInput, options?: RequestOptions): Promise<RebootBrokerOutput>;
  /** Removes the tags associated with the keys provided in the query. */
  untagResource(resourceArn: string, tagKeys: string[] | string, options?: RequestOptions): Promise<EmptyResult>;
  /** Updates the number of broker nodes in the cluster. */
  updateBrokerCount(clusterArn: string, body: UpdateBrokerCountInput, options?: RequestOptions): Promise<JsonObject>;
  /** Updates the EC2 instance type of the brokers. */
  updateBrokerType(clusterArn: string, body: UpdateBrokerTypeInput, options?: RequestOptions): Promise<JsonObject>;
  /** Updates the EBS storage associated with MSK brokers. */
  updateBrokerStorage(clusterArn: string, body: UpdateBrokerStorageInput, options?: RequestOptions): Promise<JsonObject>;
  /** Updates the cluster's connectivity configuration. */
  updateConnectivity(clusterArn: string, body: UpdateConnectivityInput, options?: RequestOptions): Promise<JsonObject>;
  /** Updates the cluster with the configuration specified in the request body. */
  updateClusterConfiguration(clusterArn: string, body: UpdateClusterConfigurationInput, options?: RequestOptions): Promise<JsonObject>;
  /** Updates the Apache Kafka version for the cluster. */
  updateClusterKafkaVersion(clusterArn: string, body: UpdateClusterKafkaVersionInput, options?: RequestOptions): Promise<JsonObject>;
  /** Updates the monitoring settings for the cluster. */
  updateMonitoring(clusterArn: string, body: UpdateMonitoringInput, options?: RequestOptions): Promise<JsonObject>;
  /** Updates the security settings for the cluster. */
  updateSecurity(clusterArn: string, body: UpdateSecurityInput, options?: RequestOptions): Promise<JsonObject>;
  /** Updates the cluster broker volume size or storage mode. */
  updateStorage(clusterArn: string, body: UpdateStorageInput, options?: RequestOptions): Promise<JsonObject>;
}

const prototype = KafkaClient.prototype as unknown as Record<string, unknown>;
for (const operationId of OPERATION_IDS) {
  prototype[methodName(operationId)] = function (
    this: KafkaClient,
    ...args: unknown[]
  ): Promise<unknown> {
    return dispatch(this, operationId, args);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: KafkaClientConfig = {}): KafkaClient {
  return new KafkaClient(config);
}

/**
 * Adds the trailing {@link RequestOptions} bag to every generated method: when
 * the last argument only carries transport keys it is forwarded to
 * {@link KafkaClient.call} instead of being read as a path, query or body value.
 */
for (const operationId of OPERATION_IDS) {
  const name = methodName(operationId);
  const generated = prototype[name] as (this: KafkaClient, ...args: unknown[]) => Promise<unknown>;
  prototype[name] = function (this: KafkaClient, ...args: unknown[]): Promise<unknown> {
    const last = args[args.length - 1];
    if (!isOptions(last)) {
      return generated.apply(this, args);
    }
    args.pop();
    const forward = this.call.bind(this);
    const scoped = {
      call: (
        id: string,
        _options: RequestOptions,
        pathParams?: PathParams,
        query?: QueryParams,
        body?: unknown
      ): Promise<unknown> => forward(id, last, pathParams, query, body),
    } as unknown as KafkaClient;
    return generated.apply(scoped, args);
  };
}

export { KafkaApiError, DEFAULT_BASE_URL, DEFAULT_REGION } from "./types";
