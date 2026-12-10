/**
 * Zero-dependency TypeScript SDK for the Game Services API
 * (`apisguru-apis-googleapis.com-gameservices-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "gameservices.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "gameservices.projects.locations.operations.get" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "gameservices.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "gameservices.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "gameservices.projects.locations.operations.cancel" },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "gameservices.projects.locations.gameServerDeployments.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "gameservices.projects.locations.gameServerDeployments.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "gameservices.projects.locations.gameServerDeployments.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic empty message returned by delete/cancel operations. */
export interface Empty {}

/** A long-running operation resource. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly response?: Readonly<Record<string, unknown>>;
  readonly error?: Status;
}

/** The logical error model shared by Google RPC APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Readonly<Record<string, unknown>>[];
}

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/** Response of `GET /v1/{name}/locations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1/{name}/operations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** An Identity and Access Management policy. */
export interface Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly Binding[];
  readonly auditConfigs?: readonly AuditConfig[];
  readonly rules?: readonly Rule[];
}

/** Associates members with a role. */
export interface Binding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: Expr;
  readonly bindingId?: string;
}

/** A textual expression in Common Expression Language. */
export interface Expr {
  readonly expression?: string;
  readonly title?: string;
  readonly description?: string;
  readonly location?: string;
}

/** Audit logging configuration for a service. */
export interface AuditConfig {
  readonly service?: string;
  readonly auditLogConfigs?: readonly AuditLogConfig[];
}

/** Logging configuration for a single permission type. */
export interface AuditLogConfig {
  readonly logType?: string;
  readonly exemptedMembers?: readonly string[];
  readonly ignoreChildExemptions?: boolean;
}

/** A rule applied to an IAM policy. */
export interface Rule {
  readonly action?: string;
  readonly description?: string;
  readonly in?: readonly string[];
  readonly notIn?: readonly string[];
  readonly permissions?: readonly string[];
  readonly conditions?: readonly Condition[];
  readonly logConfig?: readonly LogConfig[];
}

/** A condition to be met by an IAM rule. */
export interface Condition {
  readonly iam?: string;
  readonly op?: string;
  readonly svc?: string;
  readonly sys?: string;
  readonly values?: readonly string[];
}

/** Logging configuration attached to an IAM rule. */
export interface LogConfig {
  readonly cloudAudit?: CloudAuditOptions;
  readonly counter?: CounterOptions;
  readonly dataAccess?: DataAccessOptions;
}

/** Cloud audit options for a log config. */
export interface CloudAuditOptions {
  readonly logName?: string;
  readonly authorizationLoggingOptions?: AuthorizationLoggingOptions;
}

/** Authorization metadata used by Cloud Audit Logging. */
export interface AuthorizationLoggingOptions {
  readonly permissionType?: string;
}

/** Counter options for a log config. */
export interface CounterOptions {
  readonly metric?: string;
  readonly field?: string;
  readonly customFields?: readonly CustomField[];
}

/** A custom counter field. */
export interface CustomField {
  readonly name?: string;
  readonly value?: string;
}

/** Data access options for a log config. */
export interface DataAccessOptions {
  readonly logMode?: string;
}

/** Request body of `POST /v1/{resource}:setIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** Request body of `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response of `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Request body of `POST /v1/{name}:cancel`. */
export interface CancelOperationRequest {}

/** Legacy Google query parameters accepted by every operation. */
export interface GoogleQueryParams {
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
}

/** Parameters of `DELETE /v1/{name}` and `GET /v1/{name}`. */
export interface OperationNameParams extends GoogleQueryParams {
  /** The operation resource name, e.g. `projects/p/locations/l/operations/o`. */
  name: string;
}

/** Parameters of `GET /v1/{name}/locations`. */
export interface ListLocationsParams extends GoogleQueryParams {
  /** The resource that owns the locations collection. */
  name: string;
  /** A filter to narrow results, e.g. `displayName=tokyo`. */
  filter?: string;
  /** Include locations which are not yet revealed. */
  includeUnrevealedLocations?: boolean;
  /** Maximum number of results to return. */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
}

/** Parameters of `GET /v1/{name}/operations`. */
export interface ListOperationsParams extends GoogleQueryParams {
  /** The operation's parent resource. */
  name: string;
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Parameters of `POST /v1/{name}:cancel`. */
export interface CancelOperationParams extends GoogleQueryParams {
  /** The operation resource name to cancel. */
  name: string;
}

/** Parameters of `GET /v1/{resource}:getIamPolicy`. */
export interface GetIamPolicyParams extends GoogleQueryParams {
  /** The resource whose policy is requested. */
  resource: string;
  /** The maximum policy version used to format the policy. */
  "options.requestedPolicyVersion"?: number;
}

/** Parameters of `POST /v1/{resource}:setIamPolicy`. */
export interface SetIamPolicyParams extends GoogleQueryParams {
  /** The resource whose policy is replaced. */
  resource: string;
}

/** Parameters of `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsParams extends GoogleQueryParams {
  /** The resource whose permissions are checked. */
  resource: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://gameservices.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const GOOGLE_QUERY_KEYS = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
] as const;

/**
 * Encode one path segment, keeping only RFC 3986 unreserved characters so that
 * slashes, backslashes, CRLF and dot segments can never escape the segment.
 */
export function encodeSegment(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function pickQuery(source: object): Record<string, QueryValue> {
  const record = source as Record<string, unknown>;
  const out: Record<string, QueryValue> = {};
  for (const key of GOOGLE_QUERY_KEYS) {
    const value = record[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Game Services API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const page = await client.listLocations({ name: "projects/demo" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — deletes a long-running operation. */
  async deleteOperation(params: OperationNameParams, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      `/v1/${encodeSegment(params.name)}`,
      pickQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — gets the latest state of a long-running operation. */
  async getOperation(params: OperationNameParams, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      `/v1/${encodeSegment(params.name)}`,
      pickQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/locations` — lists supported locations for this service. */
  async listLocations(params: ListLocationsParams, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      `/v1/${encodeSegment(params.name)}/locations`,
      {
        ...pickQuery(params),
        filter: params.filter,
        includeUnrevealedLocations: params.includeUnrevealedLocations,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — lists operations matching a filter. */
  async listOperations(params: ListOperationsParams, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      `/v1/${encodeSegment(params.name)}/operations`,
      {
        ...pickQuery(params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async cancelOperation(
    params: CancelOperationParams,
    body: CancelOperationRequest = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      `/v1/${encodeSegment(params.name)}:cancel`,
      pickQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{resource}:getIamPolicy` — gets the IAM policy for a resource. */
  async getIamPolicy(params: GetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>(
      "GET",
      `/v1/${encodeSegment(params.resource)}:getIamPolicy`,
      { ...pickQuery(params), "options.requestedPolicyVersion": params["options.requestedPolicyVersion"] },
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — sets the IAM policy for a resource. */
  async setIamPolicy(
    params: SetIamPolicyParams,
    body: SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      `/v1/${encodeSegment(params.resource)}:setIamPolicy`,
      pickQuery(params),
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` — returns the caller's permissions. */
  async testIamPermissions(
    params: TestIamPermissionsParams,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      `/v1/${encodeSegment(params.resource)}:testIamPermissions`,
      pickQuery(params),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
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
