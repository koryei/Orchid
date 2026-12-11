/**
 * Zero-dependency TypeScript SDK for the App Hub API
 * (`apisguru-apis-googleapis.com-apphub-v1alpha-openapi`).
 *
 * Every operation is one row of the {@link ROWS} table below: the endpoint
 * manifest, the typed client methods and (in `mcp.ts`) the semantic MCP tools
 * are all derived from it, so 100% OpenAPI parity is structural rather than
 * hand-maintained. Requests use only Web Standards: `fetch`, `URL`, `Headers`
 * and `AbortController`.
 */
import { MAX_TEXT, SecurityError, fillPath, redact, sanitize } from "./hardening";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * `METHOD path methodName operationId`, one row per OpenAPI operation.
 * The first `{placeholder}` of the path is the leading resource argument.
 */
const ROWS: readonly string[] = [
  "DELETE /v1alpha/{name} deleteServiceProjectAttachment apphub.projects.locations.serviceProjectAttachments.delete",
  "GET /v1alpha/{name} getServiceProjectAttachment apphub.projects.locations.serviceProjectAttachments.get",
  "PATCH /v1alpha/{name} patchWorkload apphub.projects.locations.applications.workloads.patch",
  "GET /v1alpha/{name}/locations listLocations apphub.projects.locations.list",
  "GET /v1alpha/{name}/operations listOperations apphub.projects.locations.operations.list",
  "POST /v1alpha/{name}:cancel cancelOperation apphub.projects.locations.operations.cancel",
  "POST /v1alpha/{name}:detachServiceProjectAttachment detachServiceProjectAttachment apphub.projects.locations.detachServiceProjectAttachment",
  "GET /v1alpha/{name}:lookupServiceProjectAttachment lookupServiceProjectAttachment apphub.projects.locations.lookupServiceProjectAttachment",
  "GET /v1alpha/{parent}/applications listApplications apphub.projects.locations.applications.list",
  "POST /v1alpha/{parent}/applications createApplication apphub.projects.locations.applications.create",
  "GET /v1alpha/{parent}/discoveredServices listDiscoveredServices apphub.projects.locations.discoveredServices.list",
  "GET /v1alpha/{parent}/discoveredServices:findUnregistered findUnregisteredServices apphub.projects.locations.discoveredServices.findUnregistered",
  "GET /v1alpha/{parent}/discoveredWorkloads listDiscoveredWorkloads apphub.projects.locations.discoveredWorkloads.list",
  "GET /v1alpha/{parent}/discoveredWorkloads:findUnregistered findUnregisteredWorkloads apphub.projects.locations.discoveredWorkloads.findUnregistered",
  "GET /v1alpha/{parent}/serviceProjectAttachments listServiceProjectAttachments apphub.projects.locations.serviceProjectAttachments.list",
  "POST /v1alpha/{parent}/serviceProjectAttachments createServiceProjectAttachment apphub.projects.locations.serviceProjectAttachments.create",
  "GET /v1alpha/{parent}/services listServices apphub.projects.locations.applications.services.list",
  "POST /v1alpha/{parent}/services createService apphub.projects.locations.applications.services.create",
  "GET /v1alpha/{parent}/workloads listWorkloads apphub.projects.locations.applications.workloads.list",
  "POST /v1alpha/{parent}/workloads createWorkload apphub.projects.locations.applications.workloads.create",
  "GET /v1alpha/{resource}:getIamPolicy getIamPolicy apphub.projects.locations.applications.getIamPolicy",
  "POST /v1alpha/{resource}:setIamPolicy setIamPolicy apphub.projects.locations.applications.setIamPolicy",
  "POST /v1alpha/{resource}:testIamPermissions testIamPermissions apphub.projects.locations.applications.testIamPermissions",
];

/** The row table split into fields, in declaration order. */
const FIELDS: readonly (readonly string[])[] = ROWS.map((row) => row.split(" "));

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = FIELDS.map((fields) => ({
  method: fields[0] ?? "",
  path: fields[1] ?? "",
  operationId: fields[3] ?? "",
}));

/** Minimum fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Bag of query-string parameters. */
export type QueryParams = Record<string, QueryValue>;

/** Values substituted into `{placeholder}` path templates. */
export type PathParams = Record<string, string>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 bearer token. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Pagination parameters shared by every list operation. */
export type PageParams = QueryParams & {
  pageToken?: string;
  pageSize?: number;
  filter?: string;
  orderBy?: string;
};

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

/** A long-running operation returned by mutating calls. */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: Record<string, unknown>;
  response?: Record<string, unknown>;
}

/** An App Hub application: the governance boundary for services and workloads. */
export interface Application {
  name?: string;
  displayName?: string;
  description?: string;
  scope?: Record<string, unknown>;
  attributes?: Record<string, unknown>;
  state?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
}

/** An App Hub service backed by a discovered service. */
export interface Service {
  name?: string;
  displayName?: string;
  description?: string;
  discoveredService?: string;
  attributes?: Record<string, unknown>;
  state?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
}

/** An App Hub workload backed by a discovered workload. */
export interface Workload {
  name?: string;
  displayName?: string;
  description?: string;
  discoveredWorkload?: string;
  attributes?: Record<string, unknown>;
  state?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
}

/** Attachment of a service project to a host project. */
export interface ServiceProjectAttachment {
  name?: string;
  serviceProject?: string;
  state?: string;
  uid?: string;
  createTime?: string;
}

/** Response of the application list operation. */
export interface ListApplicationsResponse {
  applications?: readonly Application[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Response of `GET /v1alpha/{name}:lookupServiceProjectAttachment`. */
export interface LookupServiceProjectAttachmentResponse {
  serviceProjectAttachment?: ServiceProjectAttachment;
}

/** Response of `POST /v1alpha/{name}:detachServiceProjectAttachment`. */
export interface DetachServiceProjectAttachmentResponse {
  readonly detached?: boolean;
}

/** Request body of the detach operation. */
export interface DetachServiceProjectAttachmentRequest {
  readonly name?: string;
}

/** Request body of the operation cancel operation. */
export interface CancelOperationRequest {
  readonly name?: string;
}

/** An Identity and Access Management policy. */
export interface Policy {
  version?: number;
  bindings?: readonly Record<string, unknown>[];
  auditConfigs?: readonly Record<string, unknown>[];
  etag?: string;
}

/** Request body of `setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request body of `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: readonly string[];
}

/** Response of `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: readonly string[];
}

/** A generic empty response. */
export interface Empty {
  readonly [field: string]: unknown;
}

/**
 * Typed methods of {@link OrchidClient}, one per OpenAPI operation. The
 * implementations are installed from {@link ROWS} after the class body so the
 * table stays the single source of truth.
 */
export interface OrchidClient {
  deleteServiceProjectAttachment(
    name: string,
    params?: { requestId?: string },
    options?: RequestOptions
  ): Promise<Operation>;
  getServiceProjectAttachment(name: string, options?: RequestOptions): Promise<ServiceProjectAttachment>;
  patchWorkload(
    name: string,
    body: Workload,
    params?: { requestId?: string; updateMask?: string },
    options?: RequestOptions
  ): Promise<Operation>;
  listLocations(name: string, params?: PageParams, options?: RequestOptions): Promise<Record<string, unknown>>;
  listOperations(name: string, params?: PageParams, options?: RequestOptions): Promise<Record<string, unknown>>;
  cancelOperation(name: string, body?: CancelOperationRequest, options?: RequestOptions): Promise<Empty>;
  detachServiceProjectAttachment(
    name: string,
    body?: DetachServiceProjectAttachmentRequest,
    options?: RequestOptions
  ): Promise<DetachServiceProjectAttachmentResponse>;
  lookupServiceProjectAttachment(
    name: string,
    options?: RequestOptions
  ): Promise<LookupServiceProjectAttachmentResponse>;
  listApplications(
    parent: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<ListApplicationsResponse>;
  createApplication(
    parent: string,
    body: Application,
    params?: { applicationId?: string; requestId?: string },
    options?: RequestOptions
  ): Promise<Operation>;
  listDiscoveredServices(
    parent: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<Record<string, unknown>>;
  findUnregisteredServices(
    parent: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<Record<string, unknown>>;
  listDiscoveredWorkloads(
    parent: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<Record<string, unknown>>;
  findUnregisteredWorkloads(
    parent: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<Record<string, unknown>>;
  listServiceProjectAttachments(
    parent: string,
    params?: PageParams,
    options?: RequestOptions
  ): Promise<Record<string, unknown>>;
  createServiceProjectAttachment(
    parent: string,
    body: ServiceProjectAttachment,
    params?: { serviceProjectAttachmentId?: string; requestId?: string },
    options?: RequestOptions
  ): Promise<Operation>;
  listServices(parent: string, params?: PageParams, options?: RequestOptions): Promise<Record<string, unknown>>;
  createService(
    parent: string,
    body: Service,
    params?: { serviceId?: string; requestId?: string },
    options?: RequestOptions
  ): Promise<Operation>;
  listWorkloads(parent: string, params?: PageParams, options?: RequestOptions): Promise<Record<string, unknown>>;
  createWorkload(
    parent: string,
    body: Workload,
    params?: { workloadId?: string; requestId?: string },
    options?: RequestOptions
  ): Promise<Operation>;
  getIamPolicy(
    resource: string,
    params?: { "options.requestedPolicyVersion"?: number },
    options?: RequestOptions
  ): Promise<Policy>;
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options?: RequestOptions): Promise<Policy>;
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options?: RequestOptions
  ): Promise<TestIamPermissionsResponse>;
}

const DEFAULT_BASE_URL = "https://apphub.googleapis.com";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];
const MAX_RETRY_DELAY_MS = 2_000;
const POISON_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/;

function assertSafeQueryKey(key: string): void {
  if (POISON_KEYS.has(key)) {
    throw new SecurityError("Prototype-polluting query key rejected");
  }
  sanitize(key, "query parameter name");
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
  if (text.length > MAX_TEXT) {
    throw new ApiError(`Response exceeds ${MAX_TEXT} characters`, ok ? 200 : 413, undefined);
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, 512));
    }
    return text;
  }
}

/**
 * Typed client for the App Hub API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const page = await client.listApplications("projects/p/locations/us-east1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: PathParams = {}, query?: QueryParams): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + fillPath(path.startsWith("/") ? path : `/${path}`, pathParams));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.keys(query ?? {})) {
      assertSafeQueryKey(key);
      const value = query?.[key];
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const text = Array.isArray(value) ? value.join(",") : String(value);
      sanitize(text, `query parameter ${key}`);
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Execute one low-level request against a templated endpoint path. */
  async request<T>(
    method: string,
    path: string,
    init: {
      pathParams?: PathParams;
      query?: QueryParams;
      body?: unknown;
      options?: RequestOptions;
    } = {}
  ): Promise<T> {
    const options = init.options ?? {};
    const query: QueryParams = {};
    for (const key of Object.keys(init.query ?? {})) {
      assertSafeQueryKey(key);
      query[key] = init.query?.[key];
    }
    if (this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    if (this.accessToken !== undefined) {
      query.access_token = this.accessToken;
    }
    const url = this.buildUrl(path, init.pathParams, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (!HEADER_NAME.test(key)) {
            throw new SecurityError("Invalid header name rejected");
          }
          headers.set(key, sanitize(value, "header value"));
        }
        headers.set("Accept", "application/json");
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitize(this.accessToken, "access token")}`);
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: init.body === undefined ? undefined : JSON.stringify(init.body),
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return (parsed === undefined ? {} : parsed) as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redact(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), MAX_RETRY_DELAY_MS);
  }
}

const PROTOTYPE = OrchidClient.prototype as unknown as Record<string, unknown>;

for (const [method = "", path = "", name = ""] of FIELDS) {
  const slot = PLACEHOLDER.exec(path)?.[1] ?? "";
  const mutating = method === "POST" || method === "PATCH";
  PROTOTYPE[name] = function request(
    this: OrchidClient,
    id: string,
    first?: unknown,
    second?: unknown,
    third?: unknown
  ): Promise<unknown> {
    return this.request(method, path, {
      pathParams: { [slot]: id },
      body: mutating ? first : undefined,
      query: (mutating ? second : first) as QueryParams | undefined,
      options: (mutating ? third : second) as RequestOptions | undefined,
    });
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
