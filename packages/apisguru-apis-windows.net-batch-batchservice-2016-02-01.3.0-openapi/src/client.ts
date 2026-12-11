/**
 * Zero-dependency TypeScript SDK for the Azure Batch service
 * (`apisguru-apis-windows.net-batch-batchservice-2016-02-01.3.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Route methods are generated at load time from the single {@link SDK_ENDPOINTS}
 * table, so every path template is stored on disk exactly once.
 */

/** A JSON value as returned by the Azure Batch service. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** HTTP verbs used by the Batch service. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/applications", operationId: "Application_List" },
  { method: "GET", path: "/applications/{applicationId}", operationId: "Application_Get" },
  { method: "GET", path: "/certificates", operationId: "Certificate_List" },
  { method: "POST", path: "/certificates", operationId: "Certificate_Add" },
  {
    method: "DELETE",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    operationId: "Certificate_Delete",
  },
  {
    method: "GET",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
    operationId: "Certificate_Get",
  },
  {
    method: "POST",
    path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete",
    operationId: "Certificate_CancelDeletion",
  },
  { method: "GET", path: "/jobs", operationId: "Job_List" },
  { method: "POST", path: "/jobs", operationId: "Job_Add" },
  { method: "DELETE", path: "/jobs/{jobId}", operationId: "Job_Delete" },
  { method: "GET", path: "/jobs/{jobId}", operationId: "Job_Get" },
  { method: "PATCH", path: "/jobs/{jobId}", operationId: "Job_Patch" },
  { method: "PUT", path: "/jobs/{jobId}", operationId: "Job_Update" },
  { method: "POST", path: "/jobs/{jobId}/addtaskcollection", operationId: "Task_AddCollection" },
  { method: "POST", path: "/jobs/{jobId}/disable", operationId: "Job_Disable" },
  { method: "POST", path: "/jobs/{jobId}/enable", operationId: "Job_Enable" },
  {
    method: "GET",
    path: "/jobs/{jobId}/jobpreparationandreleasetaskstatus",
    operationId: "Job_ListPreparationAndReleaseTaskStatus",
  },
  { method: "GET", path: "/jobs/{jobId}/tasks", operationId: "Task_List" },
  { method: "POST", path: "/jobs/{jobId}/tasks", operationId: "Task_Add" },
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Delete" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Get" },
  { method: "PUT", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Update" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files", operationId: "File_ListFromTask" },
  {
    method: "DELETE",
    path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}",
    operationId: "File_DeleteFromTask",
  },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}", operationId: "File_GetFromTask" },
  {
    method: "HEAD",
    path: "/jobs/{jobId}/tasks/{taskId}/files/{fileName}",
    operationId: "File_GetNodeFilePropertiesFromTask",
  },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", operationId: "Task_ListSubtasks" },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/terminate", operationId: "Task_Terminate" },
  { method: "POST", path: "/jobs/{jobId}/terminate", operationId: "Job_Terminate" },
  { method: "GET", path: "/jobschedules", operationId: "JobSchedule_List" },
  { method: "POST", path: "/jobschedules", operationId: "JobSchedule_Add" },
  { method: "DELETE", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Delete" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Get" },
  { method: "HEAD", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Exists" },
  { method: "PATCH", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Patch" },
  { method: "PUT", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Update" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/disable", operationId: "JobSchedule_Disable" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/enable", operationId: "JobSchedule_Enable" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}/jobs", operationId: "Job_ListFromJobSchedule" },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/terminate", operationId: "JobSchedule_Terminate" },
  { method: "GET", path: "/lifetimejobstats", operationId: "Job_GetAllJobsLifetimeStatistics" },
  { method: "GET", path: "/lifetimepoolstats", operationId: "Pool_GetAllPoolsLifetimeStatistics" },
  { method: "GET", path: "/nodeagentskus", operationId: "Account_ListNodeAgentSkus" },
  { method: "GET", path: "/pools", operationId: "Pool_List" },
  { method: "POST", path: "/pools", operationId: "Pool_Add" },
  { method: "DELETE", path: "/pools/{poolId}", operationId: "Pool_Delete" },
  { method: "GET", path: "/pools/{poolId}", operationId: "Pool_Get" },
  { method: "HEAD", path: "/pools/{poolId}", operationId: "Pool_Exists" },
  { method: "PATCH", path: "/pools/{poolId}", operationId: "Pool_Patch" },
  { method: "POST", path: "/pools/{poolId}/disableautoscale", operationId: "Pool_DisableAutoScale" },
  { method: "POST", path: "/pools/{poolId}/enableautoscale", operationId: "Pool_EnableAutoScale" },
  { method: "POST", path: "/pools/{poolId}/evaluateautoscale", operationId: "Pool_EvaluateAutoScale" },
  { method: "GET", path: "/pools/{poolId}/nodes", operationId: "ComputeNode_List" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}", operationId: "ComputeNode_Get" },
  {
    method: "POST",
    path: "/pools/{poolId}/nodes/{nodeId}/disablescheduling",
    operationId: "ComputeNode_DisableScheduling",
  },
  {
    method: "POST",
    path: "/pools/{poolId}/nodes/{nodeId}/enablescheduling",
    operationId: "ComputeNode_EnableScheduling",
  },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/files", operationId: "File_ListFromComputeNode" },
  {
    method: "DELETE",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}",
    operationId: "File_DeleteFromComputeNode",
  },
  {
    method: "GET",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}",
    operationId: "File_GetFromComputeNode",
  },
  {
    method: "HEAD",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{fileName}",
    operationId: "File_GetNodeFilePropertiesFromComputeNode",
  },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/rdp", operationId: "ComputeNode_GetRemoteDesktop" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reboot", operationId: "ComputeNode_Reboot" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reimage", operationId: "ComputeNode_Reimage" },
  {
    method: "GET",
    path: "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings",
    operationId: "ComputeNode_GetRemoteLoginSettings",
  },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/users", operationId: "ComputeNode_AddUser" },
  {
    method: "DELETE",
    path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
    operationId: "ComputeNode_DeleteUser",
  },
  {
    method: "PUT",
    path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}",
    operationId: "ComputeNode_UpdateUser",
  },
  { method: "POST", path: "/pools/{poolId}/removenodes", operationId: "Pool_RemoveNodes" },
  { method: "POST", path: "/pools/{poolId}/resize", operationId: "Pool_Resize" },
  { method: "POST", path: "/pools/{poolId}/stopresize", operationId: "Pool_StopResize" },
  { method: "POST", path: "/pools/{poolId}/updateproperties", operationId: "Pool_UpdateProperties" },
  { method: "POST", path: "/pools/{poolId}/upgradeos", operationId: "Pool_UpgradeOS" },
  { method: "GET", path: "/poolusagemetrics", operationId: "Pool_ListPoolUsageMetrics" },
] as const satisfies readonly EndpointSpec[];

/** One entry of the {@link SDK_ENDPOINTS} table. */
export type Endpoint = (typeof SDK_ENDPOINTS)[number];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link BatchClient}. */
export interface ClientOptions {
  /** Service root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the required `api-version` query parameter. */
  apiVersion?: string;
  /** OAuth bearer token sent as `Authorization` when provided. */
  token?: string;
  /** OAuth token source; concurrent callers share a single in-flight refresh. */
  tokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query string parameters merged with the mandatory `api-version`. */
  query?: Record<string, QueryValue>;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** JSON request body (POST/PUT/PATCH operations). */
  body?: JsonValue;
  /** Caller abort signal, forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Decoded response envelope returned by every SDK method. */
export interface BatchResult<T> {
  /** HTTP status code. */
  readonly status: number;
  /** Value of the `request-id` response header. */
  readonly requestId: string | undefined;
  /** Value of the `ETag` response header. */
  readonly etag: string | undefined;
  /** Value of the `Last-Modified` response header. */
  readonly lastModified: string | undefined;
  /** Parsed payload (`undefined` for empty bodies and HEAD requests). */
  readonly data: T;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: JsonValue | undefined;

  constructor(message: string, status: number, body: JsonValue | undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://batch.core.windows.net";
const DEFAULT_API_VERSION = "2016-02-01.3.0";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const PATH_PARAM = /\{(\w+)\}/g;
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const FORBIDDEN_HEADERS = new Set(["host", "content-length", "connection", "transfer-encoding", "upgrade"]);
const QUERY_KEY = /^[A-Za-z0-9_.$@-]+$/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const UNSAFE_PATH = /(^|[/\\])\.{1,2}([/\\]|$)|%2e|%2f|%5c|[\u0000-\u001f\u007f\\]/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const MAX_BODY_DEPTH = 64;
const MAX_QUERY_VALUE = 8192;

function paramNames(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(PATH_PARAM)].map((match) => match[1] ?? "");
}

function operationName(operationId: string): string {
  const [head = "", ...tail] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + tail.join("");
}

function isBinaryGet(endpoint: EndpointSpec): boolean {
  return endpoint.method === "GET" && (endpoint.path.endsWith("/files/{fileName}") || endpoint.path.endsWith("/rdp"));
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name}`);
  }
  return name;
}

function assertSafePathValue(name: string, value: string): void {
  if (UNSAFE_PATH.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
}

function assertSafeQuery(key: string, value: QueryValue): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter: ${key}`);
  }
  if (!QUERY_KEY.test(key)) {
    throw new Error(`Invalid query parameter name: ${key}`);
  }
  const text = String(value);
  if (text.length > MAX_QUERY_VALUE) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (CONTROL_CHARS.test(text)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
}

function assertSafeJson(value: JsonValue, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body is nested too deeply");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe request body key: ${key}`);
      }
      const child = (value as Record<string, JsonValue>)[key];
      assertSafeJson(child === undefined ? null : child, depth + 1);
    }
  }
}

function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

function sanitizeError(error: unknown, secrets: readonly (string | undefined)[]): Error {
  const message = error instanceof Error ? error.message : "Request failed";
  return new Error(redactSecrets(message, secrets));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJsonText(text: string): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure Batch service.
 *
 * @example
 * const client = new BatchClient({ token: process.env.BATCH_TOKEN });
 * const pools = await client.poolList({ query: { $filter: "state eq 'active'" } });
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const names = paramNames(pathTemplate);
    for (const name of Object.keys(pathParams)) {
      if (!names.includes(name)) {
        throw new Error(`Unknown path parameter: ${name}`);
      }
    }
    const rendered = pathTemplate.replace(PATH_PARAM, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      assertSafePathValue(key, value);
      return encodeURIComponent(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = rendered.startsWith("/") ? rendered : `/${rendered}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (key === "api-version") {
        continue;
      }
      if (value !== undefined && value !== null && value !== "") {
        assertSafeQuery(key, value);
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the OpenAPI descriptor for an operation id. */
  endpoint(operationId: string): Endpoint | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes so parallel
   * callers never trigger more than one provider invocation.
   */
  async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (!this.tokenProvider) {
      return undefined;
    }
    if (this.pendingToken === null) {
      const provider = this.tokenProvider;
      this.pendingToken = provider().finally(() => {
        this.pendingToken = null;
      });
    }
    return this.pendingToken;
  }

  /** Execute one OpenAPI operation against the service. */
  call(
    endpoint: EndpointSpec,
    pathParams: Record<string, string> = {},
    options: RequestOptions = {}
  ): Promise<BatchResult<unknown>> {
    const read =
      endpoint.method === "HEAD"
        ? async (): Promise<unknown> => undefined
        : isBinaryGet(endpoint)
          ? async (response: Response): Promise<unknown> => response.blob()
          : async (response: Response): Promise<unknown> => parseJsonText(await response.text());
    return this.send(endpoint.method, endpoint.path, pathParams, options, read);
  }

  private async send<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: Record<string, string>,
    options: RequestOptions,
    read: (response: Response) => Promise<T>
  ): Promise<BatchResult<T>> {
    const url = this.buildUrl(pathTemplate, pathParams, options.query ?? {});
    if (options.body !== undefined) {
      assertSafeJson(options.body);
    }
    const token = await this.resolveToken();
    const secrets: (string | undefined)[] = [token, this.token];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        let payload: string | undefined;
        if (options.body !== undefined && method !== "GET" && method !== "HEAD") {
          payload = JSON.stringify(options.body);
          headers.set("Content-Type", "application/json; odata=minimalmetadata");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok) {
          return {
            status: response.status,
            requestId: response.headers.get("request-id") ?? undefined,
            etag: response.headers.get("ETag") ?? undefined,
            lastModified: response.headers.get("Last-Modified") ?? undefined,
            data: await read(response),
          };
        }

        const text = await response.text();
        const parsed = parseJsonText(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        const retryable = error instanceof Error && error.name !== "AbortError";
        if (retryable && attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw sanitizeError(error, secrets);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw sanitizeError(lastError, secrets);
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

type RouteMethod = (this: BatchClient, ...args: unknown[]) => Promise<unknown>;

const routes = BatchClient.prototype as unknown as Record<string, RouteMethod>;

for (const endpoint of SDK_ENDPOINTS) {
  const names = paramNames(endpoint.path);
  routes[operationName(endpoint.operationId)] = function (this: BatchClient, ...args: unknown[]): Promise<unknown> {
    const pathParams: Record<string, string> = {};
    for (let index = 0; index < names.length; index += 1) {
      pathParams[names[index] ?? ""] = String(args[index] ?? "");
    }
    return this.call(endpoint, pathParams, (args[names.length] ?? {}) as RequestOptions);
  };
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: ClientOptions = {}): BatchClient {
  return new BatchClient(options);
}

type ParamsOf<S extends string> = S extends `${string}{${infer P}}${infer R}` ? [P, ...ParamsOf<R>] : [];
type StringTuple<L extends readonly unknown[]> = { -readonly [K in keyof L]: string };
type ArgsOf<E extends Endpoint> = [...StringTuple<ParamsOf<E["path"]>>, RequestOptions?];
type DataOf<E extends Endpoint> = E["method"] extends "HEAD"
  ? undefined
  : E["path"] extends `${string}/files/{fileName}` | `${string}/rdp`
    ? Blob | undefined
    : JsonValue | undefined;
type MethodOf<E extends Endpoint> = (...args: ArgsOf<E>) => Promise<BatchResult<DataOf<E>>>;
type Rest<S extends string> = S extends `${infer A}_${infer B}` ? `${A}${Rest<B>}` : S;
type OperationName<S extends string> = S extends `${infer A}_${infer B}` ? `${Uncapitalize<A>}${Rest<B>}` : Uncapitalize<S>;
type RouteMethods = { [E in Endpoint as OperationName<E["operationId"]>]: MethodOf<E> };

/** Generated operation methods, one per OpenAPI operation. */
export interface BatchClient extends RouteMethods {}
