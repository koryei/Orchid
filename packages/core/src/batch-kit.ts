/**
 * Shared primitives for Azure Batch style SDKs and MCP servers.
 *
 * The Azure Batch service speaks OData: `api-version` and `timeout` travel as
 * query parameters, conditional state is carried by `If-Match` style headers,
 * and file paths are hierarchical path parameters. Everything that is not
 * specific to one generated package lives here: the public types, the hostile
 * input guards and the small path/query/header builders.
 *
 * Nothing in this module trusts its argument: paths, query values, headers and
 * JSON bodies are all validated before they reach `fetch`.
 */

/** One OpenAPI operation exposed by an SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature an SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters shared by every operation of the service. */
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
  /** OData `$filter` clause. */
  filter?: string;
  /** OData `$select` clause. */
  select?: string;
  /** OData `$expand` clause. */
  expand?: string;
  /** Maximum number of items to return. */
  maxResults?: number;
  /** Recurse into directories (file listing operations). */
  recursive?: boolean;
  /** Byte range header `ocp-range` (file download operations). */
  ocpRange?: string;
  /** Earliest aggregation time (usage metrics). */
  startTime?: string;
  /** Latest aggregation time (usage metrics). */
  endTime?: string;
}

/** Paging options shared by list operations. */
export interface ListOptions extends BatchOptions {}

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
  /** Shared options (api version, timeout, conditional headers). */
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

/** Constructor options for a Batch client. */
export interface ClientOptions {
  /** API root, defaults to the service endpoint. */
  baseUrl?: string;
  /** Credential sent in the `Authorization` header when provided. */
  credential?: string;
  /** Client API version. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a server supplied `Retry-After` delay (default 60000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Single-flight credential refresh used to rotate expiring tokens safely. */
  refreshCredential?: (current: string | undefined) => Promise<CredentialRefresh> | CredentialRefresh;
  /** Lifetime applied to a refreshed credential that reports no expiry. */
  credentialTtlMs?: number;
}

/** Maximum accepted length of a request path. */
export const MAX_PATH_LENGTH = 8_192;
/** Maximum accepted length of one query value. */
export const MAX_QUERY_VALUE_LENGTH = 8_192;
/** Maximum accepted length of one header value. */
export const MAX_HEADER_VALUE_LENGTH = 8_192;
/** Maximum accepted JSON body size in bytes. */
export const MAX_BODY_BYTES = 1_048_576;
/** Maximum accepted JSON nesting depth. */
export const MAX_JSON_DEPTH = 32;
/** Default upper bound for a `Retry-After` delay. */
export const DEFAULT_MAX_RETRY_AFTER_MS = 60_000;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "host",
  "content-length",
  "connection",
  "transfer-encoding",
  "upgrade",
]);

/** True when the key is a prototype-pollution vector. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Narrow an unknown value to a plain record (never a class instance). */
export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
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

/** Parse a response body without ever throwing on hostile input. */
export function safeParseBody(text: string, contentType: string): unknown {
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

/** Encode one path parameter, blocking traversal in hierarchical file paths. */
export function encodePathParam(name: string, value: string | number): string {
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

/** Expand `{name}` placeholders and reject traversal, CRLF and oversize paths. */
export function buildBatchPath(template: string, params: PathParams): string {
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

/** Conditional state headers derived from the shared options. */
export function conditionalHeaders(options: BatchOptions): Record<string, string> {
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

/** Reject forbidden names, CRLF and oversized query values. */
export function assertQueryValue(key: string, value: QueryValue): void {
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

/** Map flat operation options onto the OData query parameters of the service. */
export function batchQueryFrom(options: BatchOptions): Record<string, QueryValue> {
  return {
    "$filter": options.filter,
    "$select": options.select,
    "$expand": options.expand,
    maxresults: options.maxResults,
    recursive: options.recursive,
    starttime: options.startTime,
    endtime: options.endTime,
  };
}

/** Map flat operation options onto the extra request headers of the service. */
export function batchHeadersFrom(options: BatchOptions): Record<string, string> {
  return options.ocpRange === undefined ? {} : { "ocp-range": options.ocpRange };
}

/** camelCase SDK method name derived from an operation id such as `Job_Add`. */
export function batchMethodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action}`;
}

/** Minimal client surface an MCP server needs from a Batch SDK client. */
export interface BatchClientLike {
  /** Every operation exposed by the SDK. */
  readonly endpoints: readonly EndpointSpec[];
  /** Execute one operation. */
  call<T = unknown>(spec: CallSpec, request?: RequestOptions): Promise<BatchResponse<T>>;
}
