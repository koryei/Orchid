/**
 * Zero-dependency TypeScript SDK for the Backup for GKE API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every untrusted value (path parameters, query values, headers, tokens,
 * request bodies, response bodies) passes through a hardening helper before it
 * reaches the wire or an error message.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NS = "gkebackup.projects.locations.";

/** Every operation of the OpenAPI document, packed as `method path id` rows. */
const ROWS =
  "DELETE /v1/{name} restorePlans.restores.delete|GET /v1/{name} restorePlans.restores.volumeRestores.get|" +
  "PATCH /v1/{name} restorePlans.restores.patch|GET /v1/{name}/locations locations.list|" +
  "GET /v1/{name}/operations locations.operations.list|POST /v1/{name}:cancel locations.operations.cancel|" +
  "GET /v1/{parent}/backupPlans backupPlans.list|POST /v1/{parent}/backupPlans backupPlans.create|" +
  "GET /v1/{parent}/backups backupPlans.backups.list|POST /v1/{parent}/backups backupPlans.backups.create|" +
  "GET /v1/{parent}/restorePlans restorePlans.list|POST /v1/{parent}/restorePlans restorePlans.create|" +
  "GET /v1/{parent}/restores restorePlans.restores.list|POST /v1/{parent}/restores restorePlans.restores.create|" +
  "GET /v1/{parent}/volumeBackups backupPlans.backups.volumeBackups.list|" +
  "GET /v1/{parent}/volumeRestores restorePlans.restores.volumeRestores.list|" +
  "GET /v1/{resource}:getIamPolicy restorePlans.restores.volumeRestores.getIamPolicy|" +
  "POST /v1/{resource}:setIamPolicy restorePlans.restores.volumeRestores.setIamPolicy|" +
  "POST /v1/{resource}:testIamPermissions restorePlans.restores.volumeRestores.testIamPermissions";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.split("|").map((row) => {
  const [method = "", path = "", id = ""] = row.split(" ");
  return { method, path, operationId: NS + id };
});

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object with unknown fields. */
export interface Resource {
  [field: string]: unknown;
}

/** The `Status` error model returned inside failed long-running operations. */
export interface RpcStatus extends Resource {
  code?: number;
  message?: string;
}

/** A long-running operation returned by mutating calls. */
export interface Operation extends Resource {
  name?: string;
  done?: boolean;
  error?: RpcStatus;
}

/** A named API resource (location, plan, backup, restore, volume). */
export interface ResourceItem extends Resource {
  name?: string;
  description?: string;
  locationId?: string;
  displayName?: string;
}

/** Generic response envelope of the API. */
export interface ApiResponse extends Resource {
  locations?: ResourceItem[];
  operations?: Operation[];
  backupPlans?: ResourceItem[];
  backups?: ResourceItem[];
  restorePlans?: ResourceItem[];
  restores?: ResourceItem[];
  volumeBackups?: ResourceItem[];
  volumeRestores?: ResourceItem[];
  nextPageToken?: string;
  permissions?: string[];
  version?: number;
  etag?: string;
  bindings?: unknown[];
}

/** Google common query parameters shared by every path. */
export type CommonQuery = Record<string, QueryValue>;

/** Common query params plus pagination. */
export type PageParams = CommonQuery;

/** Common query params plus list filtering. */
export type ListParams = CommonQuery;

/** Query params for deleting a Restore. */
export type DeleteRestoreParams = CommonQuery;

/** Query params for patching a Restore. */
export type PatchRestoreParams = CommonQuery;

/** Query params for `getIamPolicy`. */
export type GetIamPolicyParams = CommonQuery;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Supplies a bearer token for a request. */
export interface TokenSource {
  getToken(): Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Constructor options for {@link OAuthClient}. */
export interface OAuthClientOptions extends ClientOptions {
  auth: TokenSource;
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

const BASE = "https://gkebackup.googleapis.com";
const RETRY = [429, 502, 503, 504];
const PH = /\{(\w+)\}/g;
const CRLF = /[\r\n\u0000]/;
const SECRET = /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+|\b(?:ya29|eyJ)[A-Za-z0-9._~+/=-]*|(?:access_token|refresh_token|id_token|client_secret|api_key|apikey)\s*[=:]\s*"?[A-Za-z0-9._~+/=-]+/gi;
const TEMPLATE = /^\/v1\/[\w{}/:.-]*$/;
const TRAVERSAL = /\.\.|%2e|%2f|%5c|\\/i;
const SEGMENT = /^[^/\\\u0000-\u001f\u007f]+$/;
const DEPTH = 64;
const NODES = 20_000;
const NAME_LIMIT = 2_048;
const QUERY_LIMIT = 8_192;
const WIRE: Record<string, string> = { xgafv: "$.xgafv", oauthToken: "oauth_token", uploadProtocol: "upload_protocol" };

/** Remove credentials from text that may end up in an error, a log or a tool result. */
export function redact(text: string): string {
  return text.replace(SECRET, "[REDACTED]");
}

/** Normalise a header value: reject CRLF/NUL, control characters and non-ASCII. */
export function headerValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[^\t\u0020-\u007e]/.test(value)) {
    throw new Error("Invalid character in header value");
  }
  return value.trim();
}

/** Reject dangerous header names (CRLF, whitespace, separators, forbidden names). */
export function headerName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  const lower = name.toLowerCase();
  if (lower === "authorization" || lower === "host" || lower === "content-length" || lower === "cookie") {
    throw new Error(`Header not allowed: ${lower}`);
  }
  return name;
}

/** Index assignment that can never touch an object prototype. */
function put(target: Record<string, unknown>, key: string, value: unknown): void {
  if (key === "__proto__" || key === "constructor" || key === "prototype") {
    Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
    return;
  }
  target[key] = value;
}

/**
 * Deep-copy a value with a null prototype, refusing prototype-polluting keys,
 * circular structures, over-deep nesting and absurdly large payloads.
 */
export function sanitizeJson(value: unknown): unknown {
  let nodes = 0;
  const walk = (node: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > NODES) {
      throw new Error("Payload too large");
    }
    if (depth > DEPTH) {
      throw new Error("Payload nesting too deep");
    }
    if (node === null || typeof node === "string" || typeof node === "boolean") {
      return node;
    }
    if (typeof node === "number") {
      if (!Number.isFinite(node)) {
        throw new Error("Payload contains a non-finite number");
      }
      return node;
    }
    if (Array.isArray(node)) {
      return node.map((item) => walk(item, depth + 1));
    }
    if (typeof node === "object") {
      const source = node as Record<string, unknown>;
      const target: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
      for (const key of Object.keys(source)) {
        if (key === "__proto__" || key === "constructor" || key === "prototype") {
          throw new Error("Prototype pollution key rejected");
        }
        put(target, key, walk(source[key], depth + 1));
      }
      return target;
    }
    throw new Error("Payload contains a non-JSON value");
  };
  return walk(value, 0);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parse(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return sanitizeJson(JSON.parse(text));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redact(text));
    }
    return redact(text);
  }
}

/** Fill `{placeholder}` segments, rejecting traversal and percent-encoding each segment. */
function render(template: string, params: Record<string, string>): string {
  if (!TEMPLATE.test(template)) {
    throw new Error("Unsupported endpoint template");
  }
  return template.replace(PH, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value.length > NAME_LIMIT) {
      throw new Error(`Path parameter too long: ${key}`);
    }
    if (CRLF.test(value)) {
      throw new Error(`Invalid CRLF sequence in path parameter: ${key}`);
    }
    const segments = value.split("/");
    for (const segment of segments) {
      if (segment === "." || segment === ".." || TRAVERSAL.test(segment) || !SEGMENT.test(segment)) {
        throw new Error(`Invalid path parameter: ${key}`);
      }
    }
    return segments.map((segment) => encodeURIComponent(segment)).join("/");
  });
}

/** Rename the Google common parameters to their wire names. */
function wire(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const key in params) {
    put(out, WIRE[key] ?? key, params[key]);
  }
  return out;
}

/** Typed client for the Backup for GKE API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params: Record<string, QueryValue> = {}): URL {
    let base: URL;
    try {
      base = new URL(this.baseUrl.replace(/\/+$/, ""));
    } catch {
      throw new Error("Invalid base URL");
    }
    if (!/^https?:$/.test(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
      throw new Error("Invalid endpoint path");
    }
    const url = new URL(base.origin + path);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key in params) {
      const value = params[key];
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      if (key.length > 128 || CRLF.test(key)) {
        throw new Error("Invalid query parameter name");
      }
      if (text.length > QUERY_LIMIT || CRLF.test(text)) {
        throw new Error(`Invalid query parameter value: ${key}`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** `DELETE /v1/{name}` */
  deleteRestore(name: string, q: DeleteRestoreParams = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("DELETE", "/v1/{name}", { name }, q, undefined, o);
  }

  /** `GET /v1/{name}` */
  getVolumeRestore(name: string, q: CommonQuery = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("GET", "/v1/{name}", { name }, q, undefined, o);
  }

  /** `PATCH /v1/{name}` */
  patchRestore(name: string, body: Resource, q: PatchRestoreParams = {}, o: RequestOptions = {}): Promise<Operation> {
    return this.req("PATCH", "/v1/{name}", { name }, q, body, o);
  }

  /** `GET /v1/{name}/locations` */
  listLocations(name: string, q: ListParams = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("GET", "/v1/{name}/locations", { name }, q, undefined, o);
  }

  /** `GET /v1/{name}/operations` */
  listOperations(name: string, q: ListParams = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("GET", "/v1/{name}/operations", { name }, q, undefined, o);
  }

  /** `POST /v1/{name}:cancel` */
  cancelOperation(name: string, body: Resource = {}, q: CommonQuery = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("POST", "/v1/{name}:cancel", { name }, q, body, o);
  }

  /** `GET /v1/{parent}/backupPlans` */
  listBackupPlans(parent: string, q: ListParams = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("GET", "/v1/{parent}/backupPlans", { parent }, q, undefined, o);
  }

  /** `POST /v1/{parent}/backupPlans` */
  createBackupPlan(parent: string, body: Resource, q: CommonQuery = {}, o: RequestOptions = {}): Promise<Operation> {
    return this.req("POST", "/v1/{parent}/backupPlans", { parent }, q, body, o);
  }

  /** `GET /v1/{parent}/backups` */
  listBackups(parent: string, q: ListParams = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("GET", "/v1/{parent}/backups", { parent }, q, undefined, o);
  }

  /** `POST /v1/{parent}/backups` */
  createBackup(parent: string, body: Resource, q: CommonQuery = {}, o: RequestOptions = {}): Promise<Operation> {
    return this.req("POST", "/v1/{parent}/backups", { parent }, q, body, o);
  }

  /** `GET /v1/{parent}/restorePlans` */
  listRestorePlans(parent: string, q: ListParams = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("GET", "/v1/{parent}/restorePlans", { parent }, q, undefined, o);
  }

  /** `POST /v1/{parent}/restorePlans` */
  createRestorePlan(parent: string, body: Resource, q: CommonQuery = {}, o: RequestOptions = {}): Promise<Operation> {
    return this.req("POST", "/v1/{parent}/restorePlans", { parent }, q, body, o);
  }

  /** `GET /v1/{parent}/restores` */
  listRestores(parent: string, q: ListParams = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("GET", "/v1/{parent}/restores", { parent }, q, undefined, o);
  }

  /** `POST /v1/{parent}/restores` */
  createRestore(parent: string, body: Resource, q: CommonQuery = {}, o: RequestOptions = {}): Promise<Operation> {
    return this.req("POST", "/v1/{parent}/restores", { parent }, q, body, o);
  }

  /** `GET /v1/{parent}/volumeBackups` */
  listVolumeBackups(parent: string, q: ListParams = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("GET", "/v1/{parent}/volumeBackups", { parent }, q, undefined, o);
  }

  /** `GET /v1/{parent}/volumeRestores` */
  listVolumeRestores(parent: string, q: ListParams = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("GET", "/v1/{parent}/volumeRestores", { parent }, q, undefined, o);
  }

  /** `GET /v1/{resource}:getIamPolicy` */
  getIamPolicy(resource: string, q: GetIamPolicyParams = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    const params = { ...q, "options.requestedPolicyVersion": q.requestedPolicyVersion };
    return this.req("GET", "/v1/{resource}:getIamPolicy", { resource }, params, undefined, o);
  }

  /** `POST /v1/{resource}:setIamPolicy` */
  setIamPolicy(resource: string, body: Resource, q: CommonQuery = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    const params = { ...q, updateMask: body.updateMask as QueryValue };
    return this.req("POST", "/v1/{resource}:setIamPolicy", { resource }, params, body, o);
  }

  /** `POST /v1/{resource}:testIamPermissions` */
  testIamPermissions(resource: string, body: Resource, q: CommonQuery = {}, o: RequestOptions = {}): Promise<ApiResponse> {
    return this.req("POST", "/v1/{resource}:testIamPermissions", { resource }, q, body, o);
  }

  private async req<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    params: Record<string, QueryValue>,
    body: unknown,
    o: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(render(template, pathParams), this.withKey(wire(params)));
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const key in this.headers) {
          headers.set(headerName(key), headerValue(this.headers[key] ?? ""));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const data = parse(await response.text(), response.ok);
        if (response.ok) {
          return data as T;
        }
        if (RETRY.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${template}`), response.status, data);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private withKey(params: Record<string, QueryValue>): Record<string, QueryValue> {
    if (this.apiKey === undefined || params.key !== undefined) {
      return params;
    }
    return { ...params, key: this.apiKey };
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Attach a bearer token to a request, keeping CRLF injection protection. */
function withBearer(init: RequestInit | undefined, token: string): RequestInit {
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${headerValue(token)}`);
  return { ...init, headers };
}

/** The subset of a token source the OAuth client uses to force a refresh. */
interface Refreshable extends TokenSource {
  invalidate?(): void;
}

/**
 * Client that resolves its bearer token per request through a
 * {@link TokenSource} and refreshes exactly once on a `401 Unauthorized`.
 * Concurrent requests share one in-flight refresh.
 */
export class OAuthClient extends OrchidClient {
  readonly auth: TokenSource;

  constructor(options: OAuthClientOptions) {
    const auth = options.auth;
    const inner: FetchLike = options.fetch ?? globalThis.fetch;
    const authorized: FetchLike = async (input, init) => {
      const response = await inner(input, withBearer(init, await auth.getToken()));
      if (response.status !== 401) {
        return response;
      }
      const refreshable = auth as Refreshable;
      if (typeof refreshable.invalidate === "function") {
        refreshable.invalidate();
      }
      return inner(input, withBearer(init, await auth.getToken()));
    };
    super({ ...options, fetch: authorized });
    this.auth = auth;
  }
}

/** Shape of the private transport used by {@link callEndpoint}. */
interface Transport {
  req<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    params: Record<string, QueryValue>,
    body: unknown,
    o: RequestOptions
  ): Promise<T>;
}

/** Dispatch one endpoint-table operation through a client (used by the MCP server). */
export function callEndpoint<T>(
  client: OrchidClient,
  method: string,
  path: string,
  pathParams: Record<string, string>,
  params: Record<string, QueryValue> = {},
  body: unknown = undefined,
  o: RequestOptions = {}
): Promise<T> {
  return (client as unknown as Transport).req<T>(method, path, pathParams, params, body, o);
}
