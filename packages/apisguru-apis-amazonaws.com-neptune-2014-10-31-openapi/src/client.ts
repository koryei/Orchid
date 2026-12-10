/**
 * Zero-dependency TypeScript SDK for the Amazon Neptune API (2014-10-31).
 *
 * Amazon Neptune speaks the AWS Query protocol: every operation is addressable
 * as `/#Action=Name` and accepts either GET query parameters or a POST form
 * body. This client uses only Web Standards: fetch, URL, URLSearchParams,
 * Headers and AbortController.
 */

/** Scalars and nested structures accepted as AWS Query parameters. */
export type ParamValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ParamValue[]
  | { [key: string]: ParamValue };

/** Free-form bag of AWS Query parameters for one operation. */
export type QueryParams = Record<string, ParamValue>;

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request options. */
export interface RequestOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Headers produced by a credentials provider (for example SigV4). */
export type AuthHeaders = Record<string, string>;

/** Configuration for {@link NeptuneClient}. */
export interface NeptuneClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  credentials?: () => AuthHeaders | Promise<AuthHeaders>;
}

/** Error thrown for every non-2xx response. */
export class NeptuneApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly body: string;

  constructor(message: string, status: number, body: string, code?: string) {
    super(message);
    this.name = "NeptuneApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** API version sent with every request. */
export const API_VERSION = "2014-10-31";
/** Default AWS region. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://rds.${DEFAULT_REGION}.amazonaws.com`;
/** Signing name used by AWS Signature Version 4 for this service. */
export const SIGNING_NAME = "rds";

/**
 * Every Neptune action in the OpenAPI document. The document exposes each
 * action under `/<#Action=Name>` for both GET and POST.
 */
export const OPERATIONS = [
  "AddRoleToDBCluster",
  "AddSourceIdentifierToSubscription",
  "AddTagsToResource",
  "ApplyPendingMaintenanceAction",
  "CopyDBClusterParameterGroup",
  "CopyDBClusterSnapshot",
  "CopyDBParameterGroup",
  "CreateDBCluster",
  "CreateDBClusterEndpoint",
  "CreateDBClusterParameterGroup",
  "CreateDBClusterSnapshot",
  "CreateDBInstance",
  "CreateDBParameterGroup",
  "CreateDBSubnetGroup",
  "CreateEventSubscription",
  "CreateGlobalCluster",
  "DeleteDBCluster",
  "DeleteDBClusterEndpoint",
  "DeleteDBClusterParameterGroup",
  "DeleteDBClusterSnapshot",
  "DeleteDBInstance",
  "DeleteDBParameterGroup",
  "DeleteDBSubnetGroup",
  "DeleteEventSubscription",
  "DeleteGlobalCluster",
  "DescribeDBClusterEndpoints",
  "DescribeDBClusterParameterGroups",
  "DescribeDBClusterParameters",
  "DescribeDBClusterSnapshotAttributes",
  "DescribeDBClusterSnapshots",
  "DescribeDBClusters",
  "DescribeDBEngineVersions",
  "DescribeDBInstances",
  "DescribeDBParameterGroups",
  "DescribeDBParameters",
  "DescribeDBSubnetGroups",
  "DescribeEngineDefaultClusterParameters",
  "DescribeEngineDefaultParameters",
  "DescribeEventCategories",
  "DescribeEventSubscriptions",
  "DescribeEvents",
  "DescribeGlobalClusters",
  "DescribeOrderableDBInstanceOptions",
  "DescribePendingMaintenanceActions",
  "DescribeValidDBInstanceModifications",
  "FailoverDBCluster",
  "FailoverGlobalCluster",
  "ListTagsForResource",
  "ModifyDBCluster",
  "ModifyDBClusterEndpoint",
  "ModifyDBClusterParameterGroup",
  "ModifyDBClusterSnapshotAttribute",
  "ModifyDBInstance",
  "ModifyDBParameterGroup",
  "ModifyDBSubnetGroup",
  "ModifyEventSubscription",
  "ModifyGlobalCluster",
  "PromoteReadReplicaDBCluster",
  "RebootDBInstance",
  "RemoveFromGlobalCluster",
  "RemoveRoleFromDBCluster",
  "RemoveSourceIdentifierFromSubscription",
  "RemoveTagsFromResource",
  "ResetDBClusterParameterGroup",
  "ResetDBParameterGroup",
  "RestoreDBClusterFromSnapshot",
  "RestoreDBClusterToPointInTime",
  "StartDBCluster",
  "StopDBCluster",
] as const;

/** Union of all supported operation names. */
export type OperationName = (typeof OPERATIONS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.flatMap((operation) => [
  { method: "GET", path: `/#Action=${operation}`, operationId: `GET_${operation}` },
  { method: "POST", path: `/#Action=${operation}`, operationId: `POST_${operation}` },
]);

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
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

/** Rejects CRLF sequences that would let a value inject headers. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Flattens a nested value into AWS Query `Name.member.N` entries. */
export function serializeParams(
  params: QueryParams,
  into: Array<[string, string]> = []
): Array<[string, string]> {
  const visit = (prefix: string, value: ParamValue): void => {
    if (value === null || value === undefined) {
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(`${prefix}.member.${index + 1}`, item));
      return;
    }
    if (typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        if (FORBIDDEN_KEYS.has(key) || key.includes("\r") || key.includes("\n")) {
          continue;
        }
        visit(prefix.length === 0 ? key : `${prefix}.${key}`, child);
      }
      return;
    }
    into.push([prefix, String(value)]);
  };
  for (const [key, value] of Object.entries(params)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    visit(key, value);
  }
  return into;
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
 */
export function appendQuery(
  path: string,
  params: Array<[string, string]> | Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = Array.isArray(params)
    ? params
    : Object.entries(params).flatMap(([key, value]) =>
        value === undefined || value === "" ? [] : [[key, String(value)] as [string, string]]
      );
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function errorCode(body: string): string | undefined {
  const match = /<Code>([^<]+)<\/Code>/.exec(body);
  return match?.[1];
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Client for the Amazon Neptune API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, credential
 * headers) live in {@link NeptuneClient.call} so every action stays a thin,
 * typed wrapper.
 */
export class NeptuneClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly credentials: (() => AuthHeaders | Promise<AuthHeaders>) | undefined;

  constructor(config: NeptuneClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://rds.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.credentials = config.credentials;
  }

  /** Resolves a spec path such as `/#Action=CreateDBCluster` against the base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Builds the wire URL and optional form body for one operation.
   *
   * The `#Action=` fragment of the spec path is preserved as the request
   * identity; the parameters themselves travel in the query string (GET) or the
   * form body (POST).
   */
  buildRequest(
    operation: OperationName,
    method: "GET" | "POST",
    params: QueryParams = {}
  ): { url: string; body: string | undefined; contentType: string | undefined } {
    const entries: Array<[string, string]> = [
      ["Action", operation],
      ["Version", API_VERSION],
    ];
    serializeParams(params, entries);
    if (method === "GET") {
      return {
        url: appendQuery(this.buildUrl(`/#Action=${operation}`), entries),
        body: undefined,
        contentType: undefined,
      };
    }
    return {
      url: this.buildUrl(`/#Action=${operation}`),
      body: new URLSearchParams(entries).toString(),
      contentType: "application/x-www-form-urlencoded; charset=utf-8",
    };
  }

  /** Executes one operation and returns the raw response body. */
  async call(
    operation: OperationName,
    params: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<string> {
    const method = options.method ?? "POST";
    const { url, body, contentType } = this.buildRequest(operation, method, params);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (contentType !== undefined && body !== undefined) {
          headers.set("Content-Type", contentType);
        }
        if (this.credentials !== undefined) {
          for (const [key, value] of Object.entries(await this.credentials())) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        const code = errorCode(text);
        throw new NeptuneApiError(
          `HTTP ${response.status} for ${operation}${code === undefined ? "" : ` (${code})`}`,
          response.status,
          text,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof NeptuneApiError) {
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

  /** Executes an operation using GET query parameters. */
  get(
    operation: OperationName,
    params: QueryParams = {},
    options: Omit<RequestOptions, "method"> = {}
  ): Promise<string> {
    return this.call(operation, params, { ...options, method: "GET" });
  }

  /** Executes an operation using a POST form body. */
  post(
    operation: OperationName,
    params: QueryParams = {},
    options: Omit<RequestOptions, "method"> = {}
  ): Promise<string> {
    return this.call(operation, params, { ...options, method: "POST" });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: NeptuneClientConfig = {}): NeptuneClient {
  return new NeptuneClient(config);
}
