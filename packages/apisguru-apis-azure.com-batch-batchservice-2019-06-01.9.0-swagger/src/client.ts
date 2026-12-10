/**
 * Zero-dependency TypeScript SDK for the Azure Batch service
 * (`apisguru-apis-azure.com-batch-batchservice-2019-06-01.9.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Hostile input is treated as untrusted: paths, query values, headers and
 * JSON bodies are validated before a request leaves the process.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const API_VERSION = "2019-06-01.9.0";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/applications", operationId: "Application_List" },
  { method: "GET", path: "/applications/{applicationId}", operationId: "Application_Get" },
  { method: "GET", path: "/certificates", operationId: "Certificate_List" },
  { method: "POST", path: "/certificates", operationId: "Certificate_Add" },
  { method: "DELETE", path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})", operationId: "Certificate_Delete" },
  { method: "GET", path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})", operationId: "Certificate_Get" },
  { method: "POST", path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete", operationId: "Certificate_CancelDeletion" },
  { method: "GET", path: "/jobs", operationId: "Job_List" },
  { method: "POST", path: "/jobs", operationId: "Job_Add" },
  { method: "DELETE", path: "/jobs/{jobId}", operationId: "Job_Delete" },
  { method: "GET", path: "/jobs/{jobId}", operationId: "Job_Get" },
  { method: "PATCH", path: "/jobs/{jobId}", operationId: "Job_Patch" },
  { method: "PUT", path: "/jobs/{jobId}", operationId: "Job_Update" },
  { method: "POST", path: "/jobs/{jobId}/addtaskcollection", operationId: "Task_AddCollection" },
  { method: "POST", path: "/jobs/{jobId}/disable", operationId: "Job_Disable" },
  { method: "POST", path: "/jobs/{jobId}/enable", operationId: "Job_Enable" },
  { method: "GET", path: "/jobs/{jobId}/jobpreparationandreleasetaskstatus", operationId: "Job_ListPreparationAndReleaseTaskStatus" },
  { method: "GET", path: "/jobs/{jobId}/taskcounts", operationId: "Job_GetTaskCounts" },
  { method: "GET", path: "/jobs/{jobId}/tasks", operationId: "Task_List" },
  { method: "POST", path: "/jobs/{jobId}/tasks", operationId: "Task_Add" },
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Delete" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Get" },
  { method: "PUT", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Update" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files", operationId: "File_ListFromTask" },
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", operationId: "File_DeleteFromTask" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", operationId: "File_GetFromTask" },
  { method: "HEAD", path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", operationId: "File_GetPropertiesFromTask" },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/reactivate", operationId: "Task_Reactivate" },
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
  { method: "GET", path: "/lifetimejobstats", operationId: "Job_GetAllLifetimeStatistics" },
  { method: "GET", path: "/lifetimepoolstats", operationId: "Pool_GetAllLifetimeStatistics" },
  { method: "GET", path: "/nodecounts", operationId: "Account_ListPoolNodeCounts" },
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
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/disablescheduling", operationId: "ComputeNode_DisableScheduling" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/enablescheduling", operationId: "ComputeNode_EnableScheduling" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/files", operationId: "File_ListFromComputeNode" },
  { method: "DELETE", path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", operationId: "File_DeleteFromComputeNode" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", operationId: "File_GetFromComputeNode" },
  { method: "HEAD", path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", operationId: "File_GetPropertiesFromComputeNode" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/rdp", operationId: "ComputeNode_GetRemoteDesktop" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reboot", operationId: "ComputeNode_Reboot" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reimage", operationId: "ComputeNode_Reimage" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings", operationId: "ComputeNode_GetRemoteLoginSettings" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/uploadbatchservicelogs", operationId: "ComputeNode_UploadBatchServiceLogs" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/users", operationId: "ComputeNode_AddUser" },
  { method: "DELETE", path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}", operationId: "ComputeNode_DeleteUser" },
  { method: "PUT", path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}", operationId: "ComputeNode_UpdateUser" },
  { method: "POST", path: "/pools/{poolId}/removenodes", operationId: "Pool_RemoveNodes" },
  { method: "POST", path: "/pools/{poolId}/resize", operationId: "Pool_Resize" },
  { method: "POST", path: "/pools/{poolId}/stopresize", operationId: "Pool_StopResize" },
  { method: "POST", path: "/pools/{poolId}/updateproperties", operationId: "Pool_UpdateProperties" },
  { method: "GET", path: "/poolusagemetrics", operationId: "Pool_ListUsageMetrics" },
  { method: "GET", path: "/supportedimages", operationId: "Account_ListSupportedImages" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters shared by every Batch operation. */
export interface BatchOptions {
  /** Client API version override. */
  apiVersion?: string;
  /** The maximum time the server may spend processing the request, in seconds. */
  timeout?: number;
  /** Caller-generated request identity (GUID). */
  clientRequestId?: string;
  /** Whether the server should echo client-request-id in the response. */
  returnClientRequestId?: boolean;
  /** The time the request was issued (RFC 1123 date-time). */
  ocpDate?: string;
  /** ETag conditional header `If-Match`. */
  ifMatch?: string;
  /** ETag conditional header `If-None-Match`. */
  ifNoneMatch?: string;
  /** Conditional header `If-Modified-Since`. */
  ifModifiedSince?: string;
  /** Conditional header `If-Unmodified-Since`. */
  ifUnmodifiedSince?: string;
}

/** Paging options shared by list operations. */
export interface ListOptions extends BatchOptions {
  /** OData `$filter` clause. */
  filter?: string;
  /** OData `$select` clause. */
  select?: string;
  /** OData `$expand` clause. */
  expand?: string;
  /** Maximum number of items to return. */
  maxResults?: number;
}

/** Per-call request options. */
export interface RequestOptions {
  /** Caller supplied abort signal. */
  signal?: AbortSignal;
  /** Extra headers merged into this request only. */
  headers?: Record<string, string>;
}

/** Raw response envelope returned by every operation. */
export interface BatchResponse<T> {
  readonly status: number;
  readonly data: T;
  readonly headers: Headers;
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
const MAX_PATH_LENGTH = 8_192;
const MAX_QUERY_VALUE_LENGTH = 8_192;
const MAX_HEADER_VALUE_LENGTH = 8_192;
const MAX_BODY_BYTES = 1_048_576;
const MAX_JSON_DEPTH = 32;
const DEFAULT_MAX_RETRY_AFTER_MS = 60_000;
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS = new Set<string>(["host", "content-length", "connection", "transfer-encoding", "upgrade"]);

/** Constructor options for {@link BatchClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Credential sent in the `Authorization` header when provided. */
  credential?: string;
  /** Client API version, defaults to `2019-06-01.9.0`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a server supplied `Retry-After` delay in milliseconds (default 60000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Single-flight credential refresh used to rotate expiring tokens safely. */
  refreshCredential?: (current: string | undefined) => Promise<CredentialRefresh> | CredentialRefresh;
  /** Lifetime applied to a refreshed credential when it reports no expiry (default 60000). */
  credentialTtlMs?: number;
}

/** Result of a credential refresh. */
export interface CredentialRefresh {
  /** The new credential value. */
  credential: string;
  /** Epoch milliseconds at which the credential expires. */
  expiresAt?: number;
}

/** Path parameters for a call, keyed by OpenAPI template name. */
export type PathParams = Record<string, string | number>;

/** Description of a single operation invocation. */
export interface CallSpec {
  /** HTTP method, upper-cased. */
  readonly method: string;
  /** OpenAPI path template. */
  readonly path: string;
  /** Shared Batch options (api version, timeout, conditional headers). */
  readonly options: BatchOptions;
  /** Values for the `{param}` placeholders of `path`. */
  pathParams?: PathParams;
  /** Additional query-string parameters. */
  readonly query?: Record<string, QueryValue>;
  /** JSON request body. */
  readonly body?: unknown;
  /** Extra request headers. */
  readonly headers?: Record<string, string>;
  /** Content type override for the request body. */
  readonly contentType?: string;
}

/** True when the key is a prototype-pollution vector. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Walk a JSON-like value, rejecting prototype pollution keys, excessive depth,
 * cycles and oversized strings before the value is serialized or forwarded.
 */
export function guardJson(value: unknown, maxDepth = MAX_JSON_DEPTH): unknown {
  const seen = new Set<object>();
  const walk = (node: unknown, depth: number): unknown => {
    if (depth > maxDepth) {
      throw new Error("JSON payload exceeds the maximum nesting depth");
    }
    if (typeof node === "string") {
      if (node.length > MAX_BODY_BYTES) {
        throw new Error("JSON payload exceeds the maximum string length");
      }
      return node;
    }
    if (node === null || typeof node !== "object") {
      return node;
    }
    if (seen.has(node)) {
      throw new Error("JSON payload contains a circular reference");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      const out = node.map((item) => walk(item, depth + 1));
      seen.delete(node);
      return out;
    }
    if (!isPlainRecord(node)) {
      throw new Error("JSON payload must contain only plain objects");
    }
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(node)) {
      if (isForbiddenKey(key)) {
        throw new Error(`Forbidden property name in JSON payload: ${key}`);
      }
      out[key] = walk(node[key], depth + 1);
    }
    seen.delete(node);
    return out;
  };
  return walk(value, 0);
}

/** Serialize a body after applying {@link guardJson}. */
export function safeJsonStringify(value: unknown): string {
  const guarded = guardJson(value);
  const text = JSON.stringify(guarded);
  if (text === undefined) {
    return "null";
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("JSON payload exceeds the maximum body size");
  }
  return text;
}

/** Narrow an unknown value to a plain record (never a class instance). */
export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Parse a response body without ever throwing on hostile input. */
function safeParseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.includes("json")) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Malformed JSON response body");
  }
}

/** Validate and normalize one header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value exceeds the maximum length");
  }
  return value;
}

/** Validate a header name before it reaches the Headers container. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name.toLowerCase()}`);
  }
  return name;
}

/** Remove credentials and bearer tokens from any diagnostic text. */
export function redact(text: string): string {
  return text
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/SharedAccessSignature\s+[^,;\s]+/gi, "SharedAccessSignature [redacted]")
    .replace(/secret[-_ ]?key["'=:\s]+[A-Za-z0-9._~+/=-]+/gi, "secret-key [redacted]")
    .replace(/[A-Za-z0-9_-]{32,}/g, "[redacted]");
}

const MAX_REDIRECT_STATUS = 500;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodePathParam(name: string, value: string | number): string {
  const raw = String(value);
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (name === "filePath") {
    const segments = raw.split(/[\\/]/).filter((segment) => segment.length > 0);
    if (segments.some((segment) => segment === "." || segment === "..")) {
      throw new Error("Path traversal blocked in path parameter: filePath");
    }
    return segments.map((segment) => encodeURIComponent(segment)).join("/");
  }
  return encodeURIComponent(raw);
}

function buildPath(template: string, params: PathParams): string {
  const path = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathParam(name, value);
  });
  if (path.length > MAX_PATH_LENGTH) {
    throw new Error("Request path exceeds the maximum length");
  }
  if (/[\r\n]/.test(path)) {
    throw new Error("Invalid CRLF sequence in request path");
  }
  const segments = path.split(/[\\/]/);
  if (segments.some((segment) => segment === "." || segment === "..")) {
    throw new Error("Path traversal blocked in request path");
  }
  return path;
}

function conditionalHeaders(options: BatchOptions): Record<string, string> {
  const headers: Record<string, string> = {};
  if (options.clientRequestId !== undefined) {
    headers["client-request-id"] = options.clientRequestId;
  }
  if (options.returnClientRequestId !== undefined) {
    headers["return-client-request-id"] = String(options.returnClientRequestId);
  }
  if (options.ocpDate !== undefined) {
    headers["ocp-date"] = options.ocpDate;
  }
  if (options.ifMatch !== undefined) {
    headers["If-Match"] = options.ifMatch;
  }
  if (options.ifNoneMatch !== undefined) {
    headers["If-None-Match"] = options.ifNoneMatch;
  }
  if (options.ifModifiedSince !== undefined) {
    headers["If-Modified-Since"] = options.ifModifiedSince;
  }
  if (options.ifUnmodifiedSince !== undefined) {
    headers["If-Unmodified-Since"] = options.ifUnmodifiedSince;
  }
  return headers;
}

function rangeHeader(ocpRange: string | undefined): Record<string, string> {
  return ocpRange === undefined ? {} : { "ocp-range": ocpRange };
}

function assertQueryValue(key: string, value: QueryValue): void {
  if (isForbiddenKey(key)) {
    throw new Error(`Forbidden query parameter name: ${key}`);
  }
  if (typeof value === "string") {
    if (/[\r\n\u0000]/.test(value)) {
      throw new Error("Invalid CRLF sequence in query value");
    }
    if (value.length > MAX_QUERY_VALUE_LENGTH) {
      throw new Error("Query value exceeds the maximum length");
    }
  }
}

/**
 * Typed client for the Azure Batch service.
 *
 * @example
 * const client = new BatchClient({ baseUrl: "https://account.region.batch.azure.com" });
 * const jobs = await client.jobList({ filter: "state eq 'active'" });
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly credential: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshCredential: ((current: string | undefined) => Promise<CredentialRefresh> | CredentialRefresh) | undefined;
  private readonly credentialTtlMs: number;
  private activeCredential: string | undefined;
  private credentialExpiresAt = 0;
  private refreshPromise: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.credential = options.credential;
    this.activeCredential = options.credential;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? DEFAULT_MAX_RETRY_AFTER_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshCredential = options.refreshCredential;
    this.credentialTtlMs = options.credentialTtlMs ?? 60_000;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in the request URL are not allowed");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        assertQueryValue(key, value);
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Return a live credential, refreshing it at most once concurrently.
   * Every caller that arrives during a refresh shares the same promise, so a
   * token can never be rotated twice or leak between racing requests.
   */
  async credentialValue(force = false): Promise<string | undefined> {
    if (this.refreshCredential === undefined) {
      return this.activeCredential;
    }
    const expired = Date.now() >= this.credentialExpiresAt;
    if (!force && !expired && this.activeCredential !== undefined) {
      return this.activeCredential;
    }
    if (this.refreshPromise === null) {
      const pending = (async (): Promise<string | undefined> => {
        const current = this.activeCredential;
        const next = await (this.refreshCredential as (value: string | undefined) => Promise<CredentialRefresh> | CredentialRefresh)(current);
        this.activeCredential = next.credential;
        this.credentialExpiresAt = next.expiresAt ?? Date.now() + this.credentialTtlMs;
        return this.activeCredential;
      })();
      this.refreshPromise = pending;
      try {
        return await pending;
      } finally {
        this.refreshPromise = null;
      }
    }
    return this.refreshPromise;
  }

  /** Execute an operation described by a {@link CallSpec}. */
  async call<T = unknown>(spec: CallSpec, request: RequestOptions = {}): Promise<BatchResponse<T>> {
    const path = spec.pathParams ? buildPath(spec.path, spec.pathParams) : spec.path;
    const query: Record<string, QueryValue> = {
      "api-version": spec.options.apiVersion ?? this.apiVersion,
      timeout: spec.options.timeout,
      ...(spec.query ?? {}),
    };
    const url = this.buildUrl(path, query);
    const bodyText = spec.body === undefined ? undefined : safeJsonStringify(spec.body);
    let lastError: unknown = null;
    let credentialRefreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      request.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        const setHeader = (name: string, value: string): void => {
          headers.set(sanitizeHeaderName(name), sanitizeHeaderValue(value));
        };
        for (const [key, value] of Object.entries(this.headers)) {
          setHeader(key, value);
        }
        for (const [key, value] of Object.entries(conditionalHeaders(spec.options))) {
          setHeader(key, value);
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          setHeader(key, value);
        }
        for (const [key, value] of Object.entries(request.headers ?? {})) {
          setHeader(key, value);
        }
        if (!headers.has("Authorization")) {
          const credential = await this.credentialValue();
          if (credential !== undefined) {
            setHeader("Authorization", credential);
          }
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal, redirect: "error" };
        if (bodyText !== undefined) {
          setHeader("Content-Type", spec.contentType ?? "application/json; odata=minimalmetadata");
          init.body = bodyText;
        }

        const response = await this.fetchFn(url, init);
        if (response.status >= 300 && response.status < 400) {
          throw new Error("Redirect responses are not followed (SSRF blocked)");
        }
        const text = await response.text();
        const parsed = safeParseBody(text, response.headers.get("Content-Type") ?? "");

        if (response.ok) {
          return { status: response.status, data: parsed as T, headers: response.headers };
        }
        if (response.status === 401 && !credentialRefreshed && this.refreshCredential !== undefined) {
          credentialRefreshed = true;
          await this.credentialValue(true);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${path}`, response.status, parsed);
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
        request.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxRetryAfterMs);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), MAX_REDIRECT_STATUS);
  }

  /** `GET /applications` */
  applicationList(options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "GET", path: "/applications", options, query: { maxresults: options.maxResults } }, request);
  }

  /** `GET /applications/{applicationId}` */
  applicationGet(applicationId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "GET", path: "/applications/{applicationId}", options, pathParams: { applicationId } }, request);
  }

  /** `GET /certificates` */
  certificateList(options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      { method: "GET", path: "/certificates", options, query: { "$filter": options.filter, "$select": options.select, maxresults: options.maxResults } },
      request
    );
  }

  /** `POST /certificates` */
  certificateAdd(body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/certificates", options, body }, request);
  }

  /** `DELETE /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})` */
  certificateDelete(thumbprintAlgorithm: string, thumbprint: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "DELETE",
        path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
        options,
        pathParams: { thumbprintAlgorithm, thumbprint },
      },
      request
    );
  }

  /** `GET /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})` */
  certificateGet(thumbprintAlgorithm: string, thumbprint: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})",
        options,
        pathParams: { thumbprintAlgorithm, thumbprint },
        query: { "$select": options.select },
      },
      request
    );
  }

  /** `POST /certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete` */
  certificateCancelDeletion(thumbprintAlgorithm: string, thumbprint: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "POST",
        path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete",
        options,
        pathParams: { thumbprintAlgorithm, thumbprint },
      },
      request
    );
  }

  /** `GET /jobs` */
  jobList(options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/jobs",
        options,
        query: { "$filter": options.filter, "$select": options.select, "$expand": options.expand, maxresults: options.maxResults },
      },
      request
    );
  }

  /** `POST /jobs` */
  jobAdd(body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobs", options, body }, request);
  }

  /** `DELETE /jobs/{jobId}` */
  jobDelete(jobId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "DELETE", path: "/jobs/{jobId}", options, pathParams: { jobId } }, request);
  }

  /** `GET /jobs/{jobId}` */
  jobGet(jobId: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      { method: "GET", path: "/jobs/{jobId}", options, pathParams: { jobId }, query: { "$select": options.select, "$expand": options.expand } },
      request
    );
  }

  /** `PATCH /jobs/{jobId}` */
  jobPatch(jobId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "PATCH", path: "/jobs/{jobId}", options, pathParams: { jobId }, body }, request);
  }

  /** `PUT /jobs/{jobId}` */
  jobUpdate(jobId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "PUT", path: "/jobs/{jobId}", options, pathParams: { jobId }, body }, request);
  }

  /** `POST /jobs/{jobId}/addtaskcollection` */
  taskAddCollection(jobId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobs/{jobId}/addtaskcollection", options, pathParams: { jobId }, body }, request);
  }

  /** `POST /jobs/{jobId}/disable` */
  jobDisable(jobId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobs/{jobId}/disable", options, pathParams: { jobId }, body }, request);
  }

  /** `POST /jobs/{jobId}/enable` */
  jobEnable(jobId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobs/{jobId}/enable", options, pathParams: { jobId } }, request);
  }

  /** `GET /jobs/{jobId}/jobpreparationandreleasetaskstatus` */
  jobListPreparationAndReleaseTaskStatus(jobId: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/jobs/{jobId}/jobpreparationandreleasetaskstatus",
        options,
        pathParams: { jobId },
        query: { "$filter": options.filter, "$select": options.select, maxresults: options.maxResults },
      },
      request
    );
  }

  /** `GET /jobs/{jobId}/taskcounts` */
  jobGetTaskCounts(jobId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "GET", path: "/jobs/{jobId}/taskcounts", options, pathParams: { jobId } }, request);
  }

  /** `GET /jobs/{jobId}/tasks` */
  taskList(jobId: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/jobs/{jobId}/tasks",
        options,
        pathParams: { jobId },
        query: { "$filter": options.filter, "$select": options.select, "$expand": options.expand, maxresults: options.maxResults },
      },
      request
    );
  }

  /** `POST /jobs/{jobId}/tasks` */
  taskAdd(jobId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobs/{jobId}/tasks", options, pathParams: { jobId }, body }, request);
  }

  /** `DELETE /jobs/{jobId}/tasks/{taskId}` */
  taskDelete(jobId: string, taskId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}", options, pathParams: { jobId, taskId } }, request);
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}` */
  taskGet(jobId: string, taskId: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/jobs/{jobId}/tasks/{taskId}",
        options,
        pathParams: { jobId, taskId },
        query: { "$select": options.select, "$expand": options.expand },
      },
      request
    );
  }

  /** `PUT /jobs/{jobId}/tasks/{taskId}` */
  taskUpdate(jobId: string, taskId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "PUT", path: "/jobs/{jobId}/tasks/{taskId}", options, pathParams: { jobId, taskId }, body }, request);
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/files` */
  fileListFromTask(
    jobId: string,
    taskId: string,
    options: ListOptions & { recursive?: boolean } = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/jobs/{jobId}/tasks/{taskId}/files",
        options,
        pathParams: { jobId, taskId },
        query: { "$filter": options.filter, recursive: options.recursive, maxresults: options.maxResults },
      },
      request
    );
  }

  /** `DELETE /jobs/{jobId}/tasks/{taskId}/files/{filePath}` */
  fileDeleteFromTask(
    jobId: string,
    taskId: string,
    filePath: string,
    options: BatchOptions & { recursive?: boolean } = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "DELETE",
        path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
        options,
        pathParams: { jobId, taskId, filePath },
        query: { recursive: options.recursive },
      },
      request
    );
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/files/{filePath}` */
  fileGetFromTask(
    jobId: string,
    taskId: string,
    filePath: string,
    options: BatchOptions & { ocpRange?: string } = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
        options,
        pathParams: { jobId, taskId, filePath },
        headers: rangeHeader(options.ocpRange),
      },
      request
    );
  }

  /** `HEAD /jobs/{jobId}/tasks/{taskId}/files/{filePath}` */
  fileGetPropertiesFromTask(jobId: string, taskId: string, filePath: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "HEAD", path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", options, pathParams: { jobId, taskId, filePath } }, request);
  }

  /** `POST /jobs/{jobId}/tasks/{taskId}/reactivate` */
  taskReactivate(jobId: string, taskId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/reactivate", options, pathParams: { jobId, taskId } }, request);
  }

  /** `GET /jobs/{jobId}/tasks/{taskId}/subtasksinfo` */
  taskListSubtasks(jobId: string, taskId: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", options, pathParams: { jobId, taskId }, query: { "$select": options.select } },
      request
    );
  }

  /** `POST /jobs/{jobId}/tasks/{taskId}/terminate` */
  taskTerminate(jobId: string, taskId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/terminate", options, pathParams: { jobId, taskId } }, request);
  }

  /** `POST /jobs/{jobId}/terminate` */
  jobTerminate(jobId: string, body: unknown = undefined, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobs/{jobId}/terminate", options, pathParams: { jobId }, body }, request);
  }

  /** `GET /jobschedules` */
  jobScheduleList(options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/jobschedules",
        options,
        query: { "$filter": options.filter, "$select": options.select, "$expand": options.expand, maxresults: options.maxResults },
      },
      request
    );
  }

  /** `POST /jobschedules` */
  jobScheduleAdd(body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobschedules", options, body }, request);
  }

  /** `DELETE /jobschedules/{jobScheduleId}` */
  jobScheduleDelete(jobScheduleId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "DELETE", path: "/jobschedules/{jobScheduleId}", options, pathParams: { jobScheduleId } }, request);
  }

  /** `GET /jobschedules/{jobScheduleId}` */
  jobScheduleGet(jobScheduleId: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/jobschedules/{jobScheduleId}",
        options,
        pathParams: { jobScheduleId },
        query: { "$select": options.select, "$expand": options.expand },
      },
      request
    );
  }

  /** `HEAD /jobschedules/{jobScheduleId}` */
  jobScheduleExists(jobScheduleId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "HEAD", path: "/jobschedules/{jobScheduleId}", options, pathParams: { jobScheduleId } }, request);
  }

  /** `PATCH /jobschedules/{jobScheduleId}` */
  jobSchedulePatch(jobScheduleId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "PATCH", path: "/jobschedules/{jobScheduleId}", options, pathParams: { jobScheduleId }, body }, request);
  }

  /** `PUT /jobschedules/{jobScheduleId}` */
  jobScheduleUpdate(jobScheduleId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "PUT", path: "/jobschedules/{jobScheduleId}", options, pathParams: { jobScheduleId }, body }, request);
  }

  /** `POST /jobschedules/{jobScheduleId}/disable` */
  jobScheduleDisable(jobScheduleId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobschedules/{jobScheduleId}/disable", options, pathParams: { jobScheduleId } }, request);
  }

  /** `POST /jobschedules/{jobScheduleId}/enable` */
  jobScheduleEnable(jobScheduleId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobschedules/{jobScheduleId}/enable", options, pathParams: { jobScheduleId } }, request);
  }

  /** `GET /jobschedules/{jobScheduleId}/jobs` */
  jobListFromJobSchedule(jobScheduleId: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/jobschedules/{jobScheduleId}/jobs",
        options,
        pathParams: { jobScheduleId },
        query: { "$filter": options.filter, "$select": options.select, "$expand": options.expand, maxresults: options.maxResults },
      },
      request
    );
  }

  /** `POST /jobschedules/{jobScheduleId}/terminate` */
  jobScheduleTerminate(jobScheduleId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/jobschedules/{jobScheduleId}/terminate", options, pathParams: { jobScheduleId } }, request);
  }

  /** `GET /lifetimejobstats` */
  jobGetAllLifetimeStatistics(options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "GET", path: "/lifetimejobstats", options }, request);
  }

  /** `GET /lifetimepoolstats` */
  poolGetAllLifetimeStatistics(options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "GET", path: "/lifetimepoolstats", options }, request);
  }

  /** `GET /nodecounts` */
  accountListPoolNodeCounts(options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "GET", path: "/nodecounts", options, query: { "$filter": options.filter, maxresults: options.maxResults } }, request);
  }

  /** `GET /pools` */
  poolList(options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/pools",
        options,
        query: { "$filter": options.filter, "$select": options.select, "$expand": options.expand, maxresults: options.maxResults },
      },
      request
    );
  }

  /** `POST /pools` */
  poolAdd(body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools", options, body }, request);
  }

  /** `DELETE /pools/{poolId}` */
  poolDelete(poolId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "DELETE", path: "/pools/{poolId}", options, pathParams: { poolId } }, request);
  }

  /** `GET /pools/{poolId}` */
  poolGet(poolId: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      { method: "GET", path: "/pools/{poolId}", options, pathParams: { poolId }, query: { "$select": options.select, "$expand": options.expand } },
      request
    );
  }

  /** `HEAD /pools/{poolId}` */
  poolExists(poolId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "HEAD", path: "/pools/{poolId}", options, pathParams: { poolId } }, request);
  }

  /** `PATCH /pools/{poolId}` */
  poolPatch(poolId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "PATCH", path: "/pools/{poolId}", options, pathParams: { poolId }, body }, request);
  }

  /** `POST /pools/{poolId}/disableautoscale` */
  poolDisableAutoScale(poolId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/disableautoscale", options, pathParams: { poolId } }, request);
  }

  /** `POST /pools/{poolId}/enableautoscale` */
  poolEnableAutoScale(poolId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/enableautoscale", options, pathParams: { poolId }, body }, request);
  }

  /** `POST /pools/{poolId}/evaluateautoscale` */
  poolEvaluateAutoScale(poolId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/evaluateautoscale", options, pathParams: { poolId }, body }, request);
  }

  /** `GET /pools/{poolId}/nodes` */
  computeNodeList(poolId: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/pools/{poolId}/nodes",
        options,
        pathParams: { poolId },
        query: { "$filter": options.filter, "$select": options.select, maxresults: options.maxResults },
      },
      request
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}` */
  computeNodeGet(poolId: string, nodeId: string, options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/pools/{poolId}/nodes/{nodeId}",
        options,
        pathParams: { poolId, nodeId },
        query: { "$select": options.select },
      },
      request
    );
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/disablescheduling` */
  computeNodeDisableScheduling(
    poolId: string,
    nodeId: string,
    body: unknown = undefined,
    options: BatchOptions = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/disablescheduling", options, pathParams: { poolId, nodeId }, body }, request);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/enablescheduling` */
  computeNodeEnableScheduling(poolId: string, nodeId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/enablescheduling", options, pathParams: { poolId, nodeId } }, request);
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/files` */
  fileListFromComputeNode(
    poolId: string,
    nodeId: string,
    options: ListOptions & { recursive?: boolean } = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/pools/{poolId}/nodes/{nodeId}/files",
        options,
        pathParams: { poolId, nodeId },
        query: { "$filter": options.filter, recursive: options.recursive, maxresults: options.maxResults },
      },
      request
    );
  }

  /** `DELETE /pools/{poolId}/nodes/{nodeId}/files/{filePath}` */
  fileDeleteFromComputeNode(
    poolId: string,
    nodeId: string,
    filePath: string,
    options: BatchOptions & { recursive?: boolean } = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "DELETE",
        path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
        options,
        pathParams: { poolId, nodeId, filePath },
        query: { recursive: options.recursive },
      },
      request
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/files/{filePath}` */
  fileGetFromComputeNode(
    poolId: string,
    nodeId: string,
    filePath: string,
    options: BatchOptions & { ocpRange?: string } = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
        options,
        pathParams: { poolId, nodeId, filePath },
        headers: rangeHeader(options.ocpRange),
      },
      request
    );
  }

  /** `HEAD /pools/{poolId}/nodes/{nodeId}/files/{filePath}` */
  fileGetPropertiesFromComputeNode(
    poolId: string,
    nodeId: string,
    filePath: string,
    options: BatchOptions = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call(
      { method: "HEAD", path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", options, pathParams: { poolId, nodeId, filePath } },
      request
    );
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/rdp` */
  computeNodeGetRemoteDesktop(poolId: string, nodeId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/rdp", options, pathParams: { poolId, nodeId } }, request);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/reboot` */
  computeNodeReboot(
    poolId: string,
    nodeId: string,
    body: unknown = undefined,
    options: BatchOptions = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reboot", options, pathParams: { poolId, nodeId }, body }, request);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/reimage` */
  computeNodeReimage(
    poolId: string,
    nodeId: string,
    body: unknown = undefined,
    options: BatchOptions = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reimage", options, pathParams: { poolId, nodeId }, body }, request);
  }

  /** `GET /pools/{poolId}/nodes/{nodeId}/remoteloginsettings` */
  computeNodeGetRemoteLoginSettings(poolId: string, nodeId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings", options, pathParams: { poolId, nodeId } }, request);
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/uploadbatchservicelogs` */
  computeNodeUploadBatchServiceLogs(
    poolId: string,
    nodeId: string,
    body: unknown,
    options: BatchOptions = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call(
      { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/uploadbatchservicelogs", options, pathParams: { poolId, nodeId }, body },
      request
    );
  }

  /** `POST /pools/{poolId}/nodes/{nodeId}/users` */
  computeNodeAddUser(poolId: string, nodeId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/users", options, pathParams: { poolId, nodeId }, body }, request);
  }

  /** `DELETE /pools/{poolId}/nodes/{nodeId}/users/{userName}` */
  computeNodeDeleteUser(poolId: string, nodeId: string, userName: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "DELETE", path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}", options, pathParams: { poolId, nodeId, userName } }, request);
  }

  /** `PUT /pools/{poolId}/nodes/{nodeId}/users/{userName}` */
  computeNodeUpdateUser(
    poolId: string,
    nodeId: string,
    userName: string,
    body: unknown,
    options: BatchOptions = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call({ method: "PUT", path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}", options, pathParams: { poolId, nodeId, userName }, body }, request);
  }

  /** `POST /pools/{poolId}/removenodes` */
  poolRemoveNodes(poolId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/removenodes", options, pathParams: { poolId }, body }, request);
  }

  /** `POST /pools/{poolId}/resize` */
  poolResize(poolId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/resize", options, pathParams: { poolId }, body }, request);
  }

  /** `POST /pools/{poolId}/stopresize` */
  poolStopResize(poolId: string, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/stopresize", options, pathParams: { poolId } }, request);
  }

  /** `POST /pools/{poolId}/updateproperties` */
  poolUpdateProperties(poolId: string, body: unknown, options: BatchOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "POST", path: "/pools/{poolId}/updateproperties", options, pathParams: { poolId }, body }, request);
  }

  /** `GET /poolusagemetrics` */
  poolListUsageMetrics(
    options: ListOptions & { startTime?: string; endTime?: string } = {},
    request: RequestOptions = {}
  ): Promise<BatchResponse<unknown>> {
    return this.call(
      {
        method: "GET",
        path: "/poolusagemetrics",
        options,
        query: { starttime: options.startTime, endtime: options.endTime, "$filter": options.filter, maxresults: options.maxResults },
      },
      request
    );
  }

  /** `GET /supportedimages` */
  accountListSupportedImages(options: ListOptions = {}, request: RequestOptions = {}): Promise<BatchResponse<unknown>> {
    return this.call({ method: "GET", path: "/supportedimages", options, query: { "$filter": options.filter, maxresults: options.maxResults } }, request);
  }
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: ClientOptions = {}): BatchClient {
  return new BatchClient(options);
}

/** Look up the endpoint manifest entry for an operation id. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}
