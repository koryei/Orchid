/**
 * Zero-dependency TypeScript SDK for Amazon ElastiCache (2015-02-02).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. ElastiCache speaks the AWS Query protocol, so every
 * operation is addressable as `/#Action=<Name>` and parameters travel either
 * as a query string (GET) or a form-encoded body (POST).
 */
import { appendQuery, type QueryValue } from "./query";
import { resolveSameOrigin } from "./url";

/** Loose object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP method exercised by an ElastiCache action. */
export type HttpMethod = "GET" | "POST";

/** Query/body parameter map for an action. */
export type ActionParams = Record<string, QueryValue>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ElastiCacheClient}. */
export interface ElastiCacheClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Parsed result of one action invocation. */
export interface ActionResult<T = string> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

/** Error thrown for every non-2xx response. */
export class ElastiCacheApiError extends Error {
  readonly status: number;
  readonly body: string;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: string, code?: string) {
    super(message);
    this.name = "ElastiCacheApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Version of the ElastiCache API implemented by this SDK. */
export const API_VERSION = "2015-02-02";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://elasticache.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every ElastiCache action of the 2015-02-02 API, in specification order. */
export const ACTIONS = [
  "AddTagsToResource",
  "AuthorizeCacheSecurityGroupIngress",
  "BatchApplyUpdateAction",
  "BatchStopUpdateAction",
  "CompleteMigration",
  "CopySnapshot",
  "CreateCacheCluster",
  "CreateCacheParameterGroup",
  "CreateCacheSecurityGroup",
  "CreateCacheSubnetGroup",
  "CreateGlobalReplicationGroup",
  "CreateReplicationGroup",
  "CreateSnapshot",
  "CreateUser",
  "CreateUserGroup",
  "DecreaseNodeGroupsInGlobalReplicationGroup",
  "DecreaseReplicaCount",
  "DeleteCacheCluster",
  "DeleteCacheParameterGroup",
  "DeleteCacheSecurityGroup",
  "DeleteCacheSubnetGroup",
  "DeleteGlobalReplicationGroup",
  "DeleteReplicationGroup",
  "DeleteSnapshot",
  "DeleteUser",
  "DeleteUserGroup",
  "DescribeCacheClusters",
  "DescribeCacheEngineVersions",
  "DescribeCacheParameterGroups",
  "DescribeCacheParameters",
  "DescribeCacheSecurityGroups",
  "DescribeCacheSubnetGroups",
  "DescribeEngineDefaultParameters",
  "DescribeEvents",
  "DescribeGlobalReplicationGroups",
  "DescribeReplicationGroups",
  "DescribeReservedCacheNodes",
  "DescribeReservedCacheNodesOfferings",
  "DescribeServiceUpdates",
  "DescribeSnapshots",
  "DescribeUpdateActions",
  "DescribeUserGroups",
  "DescribeUsers",
  "DisassociateGlobalReplicationGroup",
  "FailoverGlobalReplicationGroup",
  "IncreaseNodeGroupsInGlobalReplicationGroup",
  "IncreaseReplicaCount",
  "ListAllowedNodeTypeModifications",
  "ListTagsForResource",
  "ModifyCacheCluster",
  "ModifyCacheParameterGroup",
  "ModifyCacheSubnetGroup",
  "ModifyGlobalReplicationGroup",
  "ModifyReplicationGroup",
  "ModifyReplicationGroupShardConfiguration",
  "ModifyUser",
  "ModifyUserGroup",
  "PurchaseReservedCacheNodesOffering",
  "RebalanceSlotsInGlobalReplicationGroup",
  "RebootCacheCluster",
  "RemoveTagsFromResource",
  "ResetCacheParameterGroup",
  "RevokeCacheSecurityGroupIngress",
  "StartMigration",
  "TestFailover",
] as const;

/** Name of one ElastiCache action. */
export type ActionName = (typeof ACTIONS)[number];

/** Every (method, path) pair exposed by this SDK: GET and POST per action. */
export const SDK_ENDPOINTS: EndpointSpec[] = ACTIONS.flatMap((action): EndpointSpec[] => [
  { method: "GET", path: `/#Action=${action}`, operationId: `GET_${action}` },
  { method: "POST", path: `/#Action=${action}`, operationId: `POST_${action}` },
]);

function endpointFor(action: string, method: HttpMethod): EndpointSpec {
  const operationId = `${method}_${action}`;
  const found = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
  if (found === undefined) {
    throw new Error(`Unknown ElastiCache action: ${action}`);
  }
  return found;
}

function errorCode(body: string): string | undefined {
  const match = /<Code>([^<]+)<\/Code>/.exec(body);
  if (match !== null && match[1] !== undefined) {
    return match[1];
  }
  const json = /"__type"\s*:\s*"([^"]+)"/.exec(body);
  if (json !== null && json[1] !== undefined) {
    return json[1];
  }
  return undefined;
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
  return 50 * (attempt + 1);
}

/**
 * Client for Amazon ElastiCache.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so every action stays a thin typed wrapper.
 */
export class ElastiCacheClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ElastiCacheClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://elasticache.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "text/xml, application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one action, with the version parameter appended. */
  operationPath(action: string, method: HttpMethod, params: ActionParams = {}): string {
    return appendQuery(endpointFor(action, method).path, { ...params, Version: API_VERSION });
  }

  private async send<T>(
    action: string,
    method: HttpMethod,
    params: ActionParams,
    options: RequestOptions & { body?: string; parse?: (text: string) => T }
  ): Promise<ActionResult<T>> {
    const paramsWithVersion: ActionParams = { ...params, Version: API_VERSION };
    const isForm = options.body === undefined && method === "POST";
    const path =
      method === "GET" || isForm
        ? appendQuery(endpointFor(action, method).path, method === "GET" ? paramsWithVersion : {})
        : endpointFor(action, method).path;
    const url = this.buildUrl(path);
    const payload = isForm
      ? new URLSearchParams(
          Object.entries(paramsWithVersion).flatMap(([key, value]) =>
            value === undefined
              ? []
              : Array.isArray(value)
                ? value.map((item): [string, string] => [key, String(item)])
                : [[key, String(value)] as [string, string]]
          )
        ).toString()
      : options.body;
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (isForm) {
          headers.set("Content-Type", "application/x-www-form-urlencoded; charset=utf-8");
        } else if (payload !== undefined) {
          headers.set("Content-Type", "application/xml");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          const data = options.parse === undefined ? (text as T) : options.parse(text);
          return { status: response.status, headers: response.headers, data };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries && external?.aborted !== true) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ElastiCacheApiError(
          `HTTP ${response.status} for ${action}`,
          response.status,
          text,
          errorCode(text)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ElastiCacheApiError || external?.aborted === true) {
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

  /** Invokes an action over GET, parameters travelling as a query string. */
  getAction<T = string>(
    action: string,
    params: ActionParams = {},
    options: RequestOptions & { parse?: (text: string) => T } = {}
  ): Promise<ActionResult<T>> {
    return this.send<T>(action, "GET", params, options);
  }

  /** Invokes an action over POST, parameters form-encoded in the body. */
  postAction<T = string>(
    action: string,
    params: ActionParams = {},
    options: RequestOptions & { body?: string; parse?: (text: string) => T } = {}
  ): Promise<ActionResult<T>> {
    return this.send<T>(action, "POST", params, options);
  }

  /** Invokes an action, parsing a JSON response body when one is returned. */
  callAction(
    action: string,
    method: HttpMethod = "POST",
    params: ActionParams = {},
    options: RequestOptions = {}
  ): Promise<ActionResult<JsonObject | string>> {
    const parse = (text: string): JsonObject | string => {
      if (text.trim().length === 0) {
        return {};
      }
      try {
        const parsed = JSON.parse(text) as unknown;
        if (parsed !== null && typeof parsed === "object") {
          return parsed as JsonObject;
        }
        return text;
      } catch {
        return text;
      }
    };
    return method === "GET"
      ? this.getAction<JsonObject | string>(action, params, { ...options, parse })
      : this.postAction<JsonObject | string>(action, params, { ...options, parse });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ElastiCacheClientConfig = {}): ElastiCacheClient {
  return new ElastiCacheClient(config);
}
