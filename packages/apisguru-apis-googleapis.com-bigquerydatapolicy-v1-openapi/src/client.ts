/**
 * Zero-dependency TypeScript SDK for the BigQuery Data Policy API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `AbortSignal`
 * and `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-bigquerydatapolicy-v1-openapi.json`.
 *
 * Hot paths are allocation-conscious: path templates are compiled once and
 * their resolved URLs memoized, global query defaults are flattened at
 * construction time, static request headers are reused across calls, and
 * request timeouts share a single coalesced timer instead of allocating one
 * timer per call.
 */
import type {
  DataPolicy,
  Empty,
  GetIamPolicyRequest,
  ListDataPoliciesResponse,
  Policy,
  RenameDataPolicyRequest,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * The `$alt`/`$.xgafv`-style global query parameters that Google APIs accept on
 * every method. All are optional; `undefined` values are omitted from the URL.
 */
export interface GlobalQueryParams {
  /** `$.xgafv` - V1 error format (`1` or `2`). */
  xgafv?: string;
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response (`json`, `media` or `proto`). */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket, up to 40 arbitrary characters. */
  quotaUser?: string;
  /** Upload protocol for media (`raw` or `multipart`). */
  upload_protocol?: string;
  /** Legacy upload protocol for media (`media` or `multipart`). */
  uploadType?: string;
}

/** Configuration for {@link DataPolicyClient}. */
export interface DataPolicyClientOptions extends GlobalQueryParams {
  /** API root, defaults to `https://bigquerydatapolicy.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link DataPolicyClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000; `0` disables it. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Options accepted by {@link DataPolicyClient.listDataPolicies}. */
export interface ListDataPoliciesOptions extends GlobalQueryParams {
  /** Filters data policies by the policy tags they are associated with. */
  filter?: string;
  /** Maximum number of data policies to return (1-1000, defaults to 50). */
  pageSize?: number;
  /** `nextPageToken` from a previous list request. */
  pageToken?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class DataPolicyApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataPolicyApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_429 = 429;
const RETRYABLE_502 = 502;
const RETRYABLE_503 = 503;
const RETRYABLE_504 = 504;

function isRetryableStatus(status: number): boolean {
  return status === RETRYABLE_429 || status === RETRYABLE_502 || status === RETRYABLE_503 || status === RETRYABLE_504;
}

const DEFAULT_BASE_URL = "https://bigquerydatapolicy.googleapis.com";
const CRLF = /[\r\n]/;
const UNSAFE_SEGMENT = /[^A-Za-z0-9._~-]/;

function rejectHeaderInjection(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodeSegment(segment: string): string {
  if (segment.length === 0 || segment === "." || segment === "..") {
    throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
  }
  return UNSAFE_SEGMENT.test(segment) ? encodeURIComponent(segment) : segment;
}

/**
 * Encodes a Google-style resource name. Slashes separate resource segments and
 * are preserved; every segment is individually percent-encoded so that `.`/
 * `..` traversal, backslashes and control characters are rejected outright.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (CRLF.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (raw.indexOf("/") < 0) {
    return encodeSegment(raw);
  }
  const segments = raw.split("/");
  const count = segments.length;
  const encoded = new Array<string>(count);
  for (let i = 0; i < count; i++) {
    encoded[i] = encodeSegment(segments[i] as string);
  }
  return encoded.join("/");
}

/** A pre-compiled path template with literal text, parameter slots and URL memo. */
interface CompiledPath {
  readonly literals: readonly string[];
  readonly params: readonly string[];
  readonly cache: Map<string, string>;
}

const compiledPaths = new Map<string, CompiledPath>();
const MAX_CACHED_URLS = 256;

function compilePath(pathTemplate: string): CompiledPath {
  const cached = compiledPaths.get(pathTemplate);
  if (cached !== undefined) {
    return cached;
  }
  const literals: string[] = [];
  const params: string[] = [];
  let cursor = 0;
  let start = pathTemplate.indexOf("{");
  while (start >= 0) {
    const end = pathTemplate.indexOf("}", start + 1);
    if (end < 0) {
      break;
    }
    literals.push(pathTemplate.slice(cursor, start));
    params.push(pathTemplate.slice(start + 1, end));
    cursor = end + 1;
    start = pathTemplate.indexOf("{", cursor);
  }
  literals.push(pathTemplate.slice(cursor));
  const compiled: CompiledPath = { literals, params, cache: new Map<string, string>() };
  compiledPaths.set(pathTemplate, compiled);
  return compiled;
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/** Collects the defined global query parameters into a plain query object. */
export function globalQuery(params: GlobalQueryParams): Record<string, string | number | boolean | undefined> {
  const out: Record<string, string | number | boolean | undefined> = {};
  if (params.xgafv !== undefined) out["$.xgafv"] = params.xgafv;
  if (params.access_token !== undefined) out.access_token = params.access_token;
  if (params.alt !== undefined) out.alt = params.alt;
  if (params.callback !== undefined) out.callback = params.callback;
  if (params.fields !== undefined) out.fields = params.fields;
  if (params.key !== undefined) out.key = params.key;
  if (params.oauth_token !== undefined) out.oauth_token = params.oauth_token;
  if (params.prettyPrint !== undefined) out.prettyPrint = params.prettyPrint;
  if (params.quotaUser !== undefined) out.quotaUser = params.quotaUser;
  if (params.upload_protocol !== undefined) out.upload_protocol = params.upload_protocol;
  if (params.uploadType !== undefined) out.uploadType = params.uploadType;
  return out;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof DataPolicyApiError) {
    return isRetryableStatus(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function appendQuery(url: string, query: Record<string, string | number | boolean | undefined>): string {
  let out = url;
  let separator = "?";
  for (const key in query) {
    const value = query[key];
    if (value === undefined) {
      continue;
    }
    out += `${separator}${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`;
    separator = "&";
  }
  return out;
}

// ---- coalesced request timeouts -------------------------------------------

/** One in-flight request deadline guarded by the shared timer. */
interface TimeoutEntry {
  readonly deadline: number;
  readonly controller: AbortController;
}

const pendingTimeouts = new Set<TimeoutEntry>();
let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
let timeoutAt = Infinity;

/** Keeps a pending timer from holding the event loop open on its own. */
function unrefHandle(handle: ReturnType<typeof setTimeout>): void {
  const maybe = handle as unknown as { unref?: () => void };
  if (typeof maybe.unref === "function") {
    maybe.unref();
  }
}

function armFor(deadline: number): void {
  if (deadline >= timeoutAt) {
    return;
  }
  if (timeoutHandle !== undefined) {
    clearTimeout(timeoutHandle);
  }
  timeoutAt = deadline;
  const handle = setTimeout(flushTimeouts, Math.max(deadline - performance.now(), 0));
  timeoutHandle = handle;
  unrefHandle(handle);
}

function flushTimeouts(): void {
  timeoutHandle = undefined;
  timeoutAt = Infinity;
  const now = performance.now();
  for (const entry of pendingTimeouts) {
    if (entry.deadline <= now) {
      pendingTimeouts.delete(entry);
      entry.controller.abort();
    }
  }
  let earliest = Infinity;
  for (const entry of pendingTimeouts) {
    if (entry.deadline < earliest) {
      earliest = entry.deadline;
    }
  }
  if (earliest !== Infinity) {
    armFor(earliest);
  }
}

function scheduleTimeout(timeoutMs: number): TimeoutEntry {
  const entry: TimeoutEntry = {
    deadline: performance.now() + timeoutMs,
    controller: new AbortController(),
  };
  pendingTimeouts.add(entry);
  armFor(entry.deadline);
  return entry;
}

function cancelTimeout(entry: TimeoutEntry): void {
  pendingTimeouts.delete(entry);
}

/** Typed client for the BigQuery Data Policy API v1. */
export class DataPolicyClient {
  readonly baseUrl: string;
  private readonly prefix: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly defaultQuery: Record<string, string | number | boolean | undefined>;
  private readonly hasDefaults: boolean;
  private plainHeaders?: Record<string, string>;

  constructor(options: DataPolicyClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    this.prefix = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.defaultQuery = globalQuery(options);
    this.hasDefaults = Object.keys(this.defaultQuery).length > 0;
  }

  /** Merges per-call global parameters over the client-level defaults. */
  private queryFor(
    perCall: GlobalQueryParams | undefined,
    extra?: Record<string, string | number | boolean | undefined>
  ): Record<string, string | number | boolean | undefined> | undefined {
    const base = this.defaultQuery;
    let out: Record<string, string | number | boolean | undefined> | undefined = this.hasDefaults
      ? base
      : undefined;
    if (perCall !== undefined) {
      const perCallQuery = globalQuery(perCall);
      for (const key in perCallQuery) {
        if (out === undefined || out === base) {
          out = { ...base };
        }
        out[key] = perCallQuery[key];
      }
    }
    if (extra !== undefined) {
      for (const key in extra) {
        const value = extra[key];
        if (value === undefined) {
          continue;
        }
        if (out === undefined || out === base) {
          out = { ...base };
        }
        out[key] = value;
      }
    }
    return out;
  }

  /** Resolves a path template to an absolute URL, memoizing repeated resolutions. */
  private resolveUrl(
    pathTemplate: string,
    pathParams?: Record<string, string | number | boolean>,
    query?: Record<string, string | number | boolean | undefined>
  ): string {
    const compiled = compilePath(pathTemplate);
    const params = compiled.params;
    const literals = compiled.literals;
    let path = literals[0] as string;
    for (let i = 0; i < params.length; i++) {
      const value = pathParams?.[params[i] as string];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${params[i] as string}`);
      }
      path += `${encodePathValue(typeof value === "string" ? value : String(value))}${literals[i + 1] as string}`;
    }
    if (path.charCodeAt(0) !== 47) {
      path = `/${path}`;
    }
    const absolute = this.prefix + path;
    return query === undefined ? absolute : appendQuery(absolute, query);
  }

  /** Builds (or reuses) the outgoing header bag for one attempt. */
  private headersFor(
    extra: Record<string, string> | undefined,
    hasBody: boolean,
    bearer: string | undefined
  ): Record<string, string> {
    if (extra === undefined && !hasBody && this.getToken === undefined && bearer === this.token) {
      const cached = this.plainHeaders;
      if (cached !== undefined) {
        return cached;
      }
      const headers: Record<string, string> = {};
      for (const key in this.headers) {
        headers[key] = rejectHeaderInjection(this.headers[key] as string);
      }
      if (bearer !== undefined) {
        headers.Authorization = rejectHeaderInjection(`Bearer ${bearer}`);
      }
      this.plainHeaders = headers;
      return headers;
    }
    const headers: Record<string, string> = {};
    for (const key in this.headers) {
      headers[key] = rejectHeaderInjection(this.headers[key] as string);
    }
    if (extra !== undefined) {
      for (const key in extra) {
        headers[key] = rejectHeaderInjection(extra[key] as string);
      }
    }
    if (bearer !== undefined) {
      headers.Authorization = rejectHeaderInjection(`Bearer ${bearer}`);
    }
    if (hasBody) {
      headers["Content-Type"] = "application/json";
    }
    return headers;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = this.resolveUrl(pathTemplate, opts.pathParams, opts.query);
    return this.dispatch<T>(method, url, opts.body, opts.headers);
  }

  /** Fast path for the templated operations with exactly one path parameter. */
  private send<T>(
    method: string,
    pathTemplate: string,
    paramValue: string,
    query: Record<string, string | number | boolean | undefined> | undefined,
    body: unknown
  ): Promise<T> {
    const compiled = compilePath(pathTemplate);
    let url: string | undefined;
    if (query === undefined) {
      url = compiled.cache.get(paramValue);
    }
    if (url === undefined) {
      const literals = compiled.literals;
      const path = `${literals[0] as string}${encodePathValue(paramValue)}${literals[1] as string}`;
      url = query === undefined ? `${this.prefix}${path}` : appendQuery(`${this.prefix}${path}`, query);
      if (query === undefined) {
        if (compiled.cache.size >= MAX_CACHED_URLS) {
          compiled.cache.clear();
        }
        compiled.cache.set(paramValue, url);
      }
    }
    return this.dispatch<T>(method, url, body, undefined);
  }

  /** Executes one logical request with retries. */
  private async dispatch<T>(
    method: string,
    url: string,
    body: unknown,
    extraHeaders: Record<string, string> | undefined
  ): Promise<T> {
    const hasBody = body !== undefined;
    const payload = hasBody ? JSON.stringify(body) : undefined;
    const fetchFn = this.fetchFn;
    const timeoutMs = this.timeoutMs;
    const maxRetries = this.maxRetries;
    for (let attempt = 0; ; attempt++) {
      try {
        const bearer = this.token ?? (this.getToken === undefined ? undefined : await this.getToken());
        const headers = this.headersFor(extraHeaders, hasBody, bearer);
        let response: Response;
        let text: string;
        if (timeoutMs > 0) {
          const entry = scheduleTimeout(timeoutMs);
          try {
            response = await fetchFn(url, { method, headers, body: payload, signal: entry.controller.signal });
            text = await response.text();
          } finally {
            cancelTimeout(entry);
          }
        } else {
          response = await fetchFn(url, { method, headers, body: payload });
          text = await response.text();
        }
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        const status = response.status;
        const error = new DataPolicyApiError(`HTTP ${status} for ${method} ${url}`, status, parsed);
        const retryAfterHeader = response.headers.get("Retry-After");
        if (retryAfterHeader !== null && isRetryableStatus(status)) {
          const retryAfter = Number(retryAfterHeader);
          if (Number.isFinite(retryAfter) && retryAfter > 0) {
            error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
          }
        }
        throw error;
      } catch (err) {
        if (attempt >= maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof DataPolicyApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  // ---- data policies ------------------------------------------------------

  /** `GET /v1/{name}` - Gets the data policy specified by its resource name. */
  getDataPolicy(name: string, params?: GlobalQueryParams): Promise<DataPolicy> {
    return this.send<DataPolicy>("GET", "/v1/{name}", name, this.queryFor(params), undefined);
  }

  /** `DELETE /v1/{name}` - Deletes the data policy specified by its resource name. */
  deleteDataPolicy(name: string, params?: GlobalQueryParams): Promise<Empty> {
    return this.send<Empty>("DELETE", "/v1/{name}", name, this.queryFor(params), undefined);
  }

  /** `PATCH /v1/{name}` - Updates the metadata for an existing data policy. */
  patchDataPolicy(
    name: string,
    body: DataPolicy,
    options: { updateMask?: string } & GlobalQueryParams = {}
  ): Promise<DataPolicy> {
    const { updateMask, ...rest } = options;
    return this.send<DataPolicy>("PATCH", "/v1/{name}", name, this.queryFor(rest, { updateMask }), body);
  }

  /** `POST /v1/{name}:rename` - Renames the id (display name) of the specified data policy. */
  renameDataPolicy(name: string, body: RenameDataPolicyRequest, params?: GlobalQueryParams): Promise<DataPolicy> {
    return this.send<DataPolicy>("POST", "/v1/{name}:rename", name, this.queryFor(params), body);
  }

  /** `GET /v1/{parent}/dataPolicies` - Lists all data policies in the specified parent project. */
  listDataPolicies(parent: string, options: ListDataPoliciesOptions = {}): Promise<ListDataPoliciesResponse> {
    const { filter, pageSize, pageToken, ...rest } = options;
    return this.send<ListDataPoliciesResponse>(
      "GET",
      "/v1/{parent}/dataPolicies",
      parent,
      this.queryFor(rest, { filter, pageSize, pageToken }),
      undefined
    );
  }

  /** `POST /v1/{parent}/dataPolicies` - Creates a new data policy under a project. */
  createDataPolicy(parent: string, body: DataPolicy, params?: GlobalQueryParams): Promise<DataPolicy> {
    return this.send<DataPolicy>("POST", "/v1/{parent}/dataPolicies", parent, this.queryFor(params), body);
  }

  // ---- IAM ----------------------------------------------------------------

  /** `POST /v1/{resource}:getIamPolicy` - Gets the IAM policy for the specified data policy. */
  getIamPolicy(
    resource: string,
    body: GetIamPolicyRequest = {},
    params?: GlobalQueryParams
  ): Promise<Policy> {
    return this.send<Policy>("POST", "/v1/{resource}:getIamPolicy", resource, this.queryFor(params), body);
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the IAM policy for the specified data policy. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, params?: GlobalQueryParams): Promise<Policy> {
    return this.send<Policy>("POST", "/v1/{resource}:setIamPolicy", resource, this.queryFor(params), body);
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns the caller's permission on the resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    params?: GlobalQueryParams
  ): Promise<TestIamPermissionsResponse> {
    return this.send<TestIamPermissionsResponse>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      resource,
      this.queryFor(params),
      body
    );
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.patch",
  },
  {
    method: "POST",
    path: "/v1/{name}:rename",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.rename",
  },
  {
    method: "GET",
    path: "/v1/{parent}/dataPolicies",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/dataPolicies",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.create",
  },
  {
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.testIamPermissions",
  },
];
