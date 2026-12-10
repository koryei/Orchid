/**
 * Zero-dependency TypeScript SDK for the Looker (Google Cloud core) API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-googleapis.com-looker-v1-openapi.json` is
 * implemented here and declared in {@link SDK_ENDPOINTS}.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link LookerClient}. */
export interface LookerClientOptions {
  /** API root, defaults to `https://looker.googleapis.com/`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async access token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API key sent as the `key` query parameter when set. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: object;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Google API "Empty" message: a response with no meaningful payload. */
export interface Empty {
  [key: string]: unknown;
}

/** The `Status` error model used by operations. */
export interface Status {
  code?: number;
  message?: string;
  details?: Record<string, unknown>[];
}

/** A long-running operation resource. */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: Record<string, unknown>;
  response?: Record<string, unknown>;
  error?: Status;
}

/** A Looker instance resource. */
export interface Instance {
  name?: string;
  platformEdition?: string;
  state?: string;
  publicIpEnabled?: boolean;
  privateIpEnabled?: boolean;
  pscEnabled?: boolean;
  consumerNetwork?: string;
  reservedRange?: string;
  [key: string]: unknown;
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** Response of `instances.list`. */
export interface ListInstancesResponse {
  instances?: Instance[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response of `locations.list`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of `operations.list`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** A CEL condition attached to a binding. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** A single IAM role binding. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Per-permission-type audit logging configuration. */
export interface AuditLogConfig {
  logType?: string;
  exemptedMembers?: string[];
}

/** Audit logging configuration for a service. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

/** An IAM policy document. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

/** Request of `setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request of `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response of `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Request of `operations.cancel`. */
export interface CancelOperationRequest {
  [key: string]: unknown;
}

/** Request of `instances.export`. */
export interface ExportInstanceRequest {
  gcsUri?: string;
  encryptionConfig?: { kmsKeyName?: string };
}

/** Request of `instances.import`. */
export interface ImportInstanceRequest {
  gcsUri?: string;
}

/** Request of `instances.restart`. */
export interface RestartInstanceRequest {
  [key: string]: unknown;
}

/**
 * Query parameters shared by every operation in the OpenAPI document
 * (`$.xgafv`, `access_token`, `alt`, `callback`, `fields`, `key`,
 * `oauth_token`, `prettyPrint`, `quotaUser`, `upload_protocol`, `uploadType`).
 */
export type GlobalParams = {
  "$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
};

/** Error thrown for any non-2xx response or transport failure. */
export class LookerApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LookerApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://looker.googleapis.com/";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a resource-name path parameter. Slashes are preserved (resource
 * names are hierarchical) but traversal, backslashes, pre-encoded escapes and
 * control characters are rejected.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: object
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
  if (/\{[^}]+\}/.test(resolved)) {
    throw new Error(`Unresolved path template: ${resolved}`);
  }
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
  if (err instanceof LookerApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Looker (Google Cloud core) API v1. */
export class LookerClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: LookerClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, unknown> = {};
    if (opts.query) {
      for (const [key, value] of Object.entries(opts.query)) {
        query[key] = value;
      }
    }
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof LookerApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new LookerApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- operations ---------------------------------------------------------

  /** `DELETE /v1/{name}` - Deletes a long-running operation. */
  deleteOperation(name: string, query: { force?: boolean } & GlobalParams = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string, query: GlobalParams = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `PATCH /v1/{name}` - Update Instance. */
  patchInstance(name: string, body: Instance, query: { updateMask?: string } & GlobalParams = {}): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", { pathParams: { name }, query, body });
  }

  // ---- locations ----------------------------------------------------------

  /** `GET /v1/{name}/locations` - Lists information about the supported locations. */
  listLocations(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } & GlobalParams = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", { pathParams: { name }, query });
  }

  // ---- operations list ----------------------------------------------------

  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } & GlobalParams = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", { pathParams: { name }, query });
  }

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, body: CancelOperationRequest = {}, query: GlobalParams = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { pathParams: { name }, query, body });
  }

  // ---- instance lifecycle -------------------------------------------------

  /** `POST /v1/{name}:export` - Export instance. */
  exportInstance(name: string, body: ExportInstanceRequest, query: GlobalParams = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:export", { pathParams: { name }, query, body });
  }

  /** `POST /v1/{name}:import` - Import instance. */
  importInstance(name: string, body: ImportInstanceRequest, query: GlobalParams = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:import", { pathParams: { name }, query, body });
  }

  /** `POST /v1/{name}:restart` - Restart instance. */
  restartInstance(name: string, body: RestartInstanceRequest = {}, query: GlobalParams = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:restart", { pathParams: { name }, query, body });
  }

  // ---- instances ----------------------------------------------------------

  /** `GET /v1/{parent}/instances` - Lists Instances in a given project and location. */
  listInstances(
    parent: string,
    query: { pageSize?: number; pageToken?: string } & GlobalParams = {}
  ): Promise<ListInstancesResponse> {
    return this.request<ListInstancesResponse>("GET", "/v1/{parent}/instances", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/instances` - Creates a new Instance. */
  createInstance(
    parent: string,
    body: Instance,
    query: { instanceId?: string } & GlobalParams = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/instances", { pathParams: { parent }, query, body });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `GET /v1/{resource}:getIamPolicy` - Gets the access control policy for a resource. */
  getIamPolicy(
    resource: string,
    query: { "options.requestedPolicyVersion"?: number } & GlobalParams = {}
  ): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", { pathParams: { resource }, query });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the access control policy on a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, query: GlobalParams = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", { pathParams: { resource }, query, body });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns permissions for a caller. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    query: GlobalParams = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      query,
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "looker.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "looker.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "looker.projects.locations.instances.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "looker.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "looker.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "looker.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/{name}:export", operationId: "looker.projects.locations.instances.export" },
  { method: "POST", path: "/v1/{name}:import", operationId: "looker.projects.locations.instances.import" },
  { method: "POST", path: "/v1/{name}:restart", operationId: "looker.projects.locations.instances.restart" },
  { method: "GET", path: "/v1/{parent}/instances", operationId: "looker.projects.locations.instances.list" },
  { method: "POST", path: "/v1/{parent}/instances", operationId: "looker.projects.locations.instances.create" },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "looker.projects.locations.instances.backups.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "looker.projects.locations.instances.backups.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "looker.projects.locations.instances.backups.testIamPermissions",
  },
];
