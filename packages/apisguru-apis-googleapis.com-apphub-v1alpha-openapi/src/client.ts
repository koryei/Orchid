/**
 * Zero-dependency TypeScript SDK for the App Hub API
 * (`apisguru-apis-googleapis.com-apphub-v1alpha-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { MAX_TEXT, SecurityError, fillPath, redact, sanitize } from "./hardening";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1alpha/{name}", operationId: "apphub.projects.locations.serviceProjectAttachments.delete" },
  { method: "GET", path: "/v1alpha/{name}", operationId: "apphub.projects.locations.serviceProjectAttachments.get" },
  { method: "PATCH", path: "/v1alpha/{name}", operationId: "apphub.projects.locations.applications.workloads.patch" },
  { method: "GET", path: "/v1alpha/{name}/locations", operationId: "apphub.projects.locations.list" },
  { method: "GET", path: "/v1alpha/{name}/operations", operationId: "apphub.projects.locations.operations.list" },
  { method: "POST", path: "/v1alpha/{name}:cancel", operationId: "apphub.projects.locations.operations.cancel" },
  {
    method: "POST",
    path: "/v1alpha/{name}:detachServiceProjectAttachment",
    operationId: "apphub.projects.locations.detachServiceProjectAttachment",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}:lookupServiceProjectAttachment",
    operationId: "apphub.projects.locations.lookupServiceProjectAttachment",
  },
  { method: "GET", path: "/v1alpha/{parent}/applications", operationId: "apphub.projects.locations.applications.list" },
  { method: "POST", path: "/v1alpha/{parent}/applications", operationId: "apphub.projects.locations.applications.create" },
  {
    method: "GET",
    path: "/v1alpha/{parent}/discoveredServices",
    operationId: "apphub.projects.locations.discoveredServices.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/discoveredServices:findUnregistered",
    operationId: "apphub.projects.locations.discoveredServices.findUnregistered",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/discoveredWorkloads",
    operationId: "apphub.projects.locations.discoveredWorkloads.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/discoveredWorkloads:findUnregistered",
    operationId: "apphub.projects.locations.discoveredWorkloads.findUnregistered",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/serviceProjectAttachments",
    operationId: "apphub.projects.locations.serviceProjectAttachments.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/serviceProjectAttachments",
    operationId: "apphub.projects.locations.serviceProjectAttachments.create",
  },
  { method: "GET", path: "/v1alpha/{parent}/services", operationId: "apphub.projects.locations.applications.services.list" },
  { method: "POST", path: "/v1alpha/{parent}/services", operationId: "apphub.projects.locations.applications.services.create" },
  { method: "GET", path: "/v1alpha/{parent}/workloads", operationId: "apphub.projects.locations.applications.workloads.list" },
  {
    method: "POST",
    path: "/v1alpha/{parent}/workloads",
    operationId: "apphub.projects.locations.applications.workloads.create",
  },
  { method: "GET", path: "/v1alpha/{resource}:getIamPolicy", operationId: "apphub.projects.locations.applications.getIamPolicy" },
  { method: "POST", path: "/v1alpha/{resource}:setIamPolicy", operationId: "apphub.projects.locations.applications.setIamPolicy" },
  {
    method: "POST",
    path: "/v1alpha/{resource}:testIamPermissions",
    operationId: "apphub.projects.locations.applications.testIamPermissions",
  },
];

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
  error?: Status;
  metadata?: Record<string, unknown>;
  response?: Record<string, unknown>;
}

/** google.rpc.Status error payload. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** An App Hub application: the governance boundary for services and workloads. */
export interface Application {
  name?: string;
  displayName?: string;
  description?: string;
  scope?: Scope;
  attributes?: Attributes;
  state?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
}

/** Scope of an application. */
export interface Scope {
  type?: string;
}

/** Consumer provided attributes. */
export interface Attributes {
  criticality?: Criticality;
  environment?: Environment;
  developerOwners?: readonly ContactInfo[];
  operatorOwners?: readonly ContactInfo[];
  businessOwners?: readonly ContactInfo[];
}

/** Criticality of an application, service or workload. */
export interface Criticality {
  type?: string;
  level?: string;
  missionCritical?: boolean;
}

/** Environment of an application, service or workload. */
export interface Environment {
  type?: string;
  environment?: string;
}

/** Contact information of stakeholders. */
export interface ContactInfo {
  displayName?: string;
  email?: string;
  channel?: Channel;
}

/** Communication channel of a contact. */
export interface Channel {
  uri?: string;
}

/** An App Hub service backed by a discovered service. */
export interface Service {
  name?: string;
  displayName?: string;
  description?: string;
  discoveredService?: string;
  serviceReference?: ServiceReference;
  serviceProperties?: ServiceProperties;
  attributes?: Attributes;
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
  workloadReference?: WorkloadReference;
  workloadProperties?: WorkloadProperties;
  attributes?: Attributes;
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

/** Reference to an underlying networking resource. */
export interface ServiceReference {
  uri?: string;
  path?: string;
}

/** Properties of an underlying cloud resource that can comprise a service. */
export interface ServiceProperties {
  gcpProject?: string;
  location?: string;
  zone?: string;
}

/** Reference of an underlying compute resource represented by a workload. */
export interface WorkloadReference {
  uri?: string;
}

/** Properties of an underlying compute resource represented by a workload. */
export interface WorkloadProperties {
  gcpProject?: string;
  location?: string;
  zone?: string;
}

/** A discovered service that can be registered to an App Hub service. */
export interface DiscoveredService {
  name?: string;
  serviceReference?: ServiceReference;
  serviceProperties?: ServiceProperties;
}

/** A discovered workload that can be registered to an App Hub workload. */
export interface DiscoveredWorkload {
  name?: string;
  workloadReference?: WorkloadReference;
  workloadProperties?: WorkloadProperties;
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** Response of `GET /v1alpha/{name}/locations`. */
export interface ListLocationsResponse {
  locations?: readonly Location[];
  nextPageToken?: string;
}

/** Response of `GET /v1alpha/{name}/operations`. */
export interface ListOperationsResponse {
  operations?: readonly Operation[];
  nextPageToken?: string;
}

/** Response of the application list operation. */
export interface ListApplicationsResponse {
  applications?: readonly Application[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Response of the discovered service list operation. */
export interface ListDiscoveredServicesResponse {
  discoveredServices?: readonly DiscoveredService[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Response of the discovered workload list operation. */
export interface ListDiscoveredWorkloadsResponse {
  discoveredWorkloads?: readonly DiscoveredWorkload[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Response of the service project attachment list operation. */
export interface ListServiceProjectAttachmentsResponse {
  serviceProjectAttachments?: readonly ServiceProjectAttachment[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Response of the service list operation. */
export interface ListServicesResponse {
  services?: readonly Service[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Response of the workload list operation. */
export interface ListWorkloadsResponse {
  workloads?: readonly Workload[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Response of the unregistered service search. */
export interface FindUnregisteredServicesResponse {
  discoveredServices?: readonly DiscoveredService[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Response of the unregistered workload search. */
export interface FindUnregisteredWorkloadsResponse {
  discoveredWorkloads?: readonly DiscoveredWorkload[];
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
  bindings?: readonly Binding[];
  auditConfigs?: readonly AuditConfig[];
  etag?: string;
}

/** Associates members with a role. */
export interface Binding {
  role?: string;
  members?: readonly string[];
  condition?: Expr;
}

/** A textual CEL expression. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Audit logging configuration for a service. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: readonly AuditLogConfig[];
}

/** Logging configuration for a permission type. */
export interface AuditLogConfig {
  logType?: string;
  exemptedMembers?: readonly string[];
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

const DEFAULT_BASE_URL = "https://apphub.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;
const POISON_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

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
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${resolved}`);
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

  /** `DELETE /v1alpha/{name}` - deletes a service project attachment. */
  deleteServiceProjectAttachment(
    name: string,
    params: { requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1alpha/{name}", { pathParams: { name }, query: params, options });
  }

  /** `GET /v1alpha/{name}` - gets a service project attachment. */
  getServiceProjectAttachment(name: string, options: RequestOptions = {}): Promise<ServiceProjectAttachment> {
    return this.request<ServiceProjectAttachment>("GET", "/v1alpha/{name}", { pathParams: { name }, options });
  }

  /** `PATCH /v1alpha/{name}` - updates a workload in an application. */
  patchWorkload(
    name: string,
    body: Workload,
    params: { requestId?: string; updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1alpha/{name}", {
      pathParams: { name },
      query: params,
      body,
      options,
    });
  }

  /** `GET /v1alpha/{name}/locations` - lists supported locations. */
  listLocations(name: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1alpha/{name}/locations", {
      pathParams: { name },
      query: params,
      options,
    });
  }

  /** `GET /v1alpha/{name}/operations` - lists long-running operations. */
  listOperations(name: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1alpha/{name}/operations", {
      pathParams: { name },
      query: params,
      options,
    });
  }

  /** `POST /v1alpha/{name}:cancel` - starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, body: CancelOperationRequest = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1alpha/{name}:cancel", {
      pathParams: { name },
      body,
      options,
    });
  }

  /** `POST /v1alpha/{name}:detachServiceProjectAttachment` - detaches a service project. */
  detachServiceProjectAttachment(
    name: string,
    body: DetachServiceProjectAttachmentRequest = {},
    options: RequestOptions = {}
  ): Promise<DetachServiceProjectAttachmentResponse> {
    return this.request<DetachServiceProjectAttachmentResponse>(
      "POST",
      "/v1alpha/{name}:detachServiceProjectAttachment",
      { pathParams: { name }, body, options }
    );
  }

  /** `GET /v1alpha/{name}:lookupServiceProjectAttachment` - looks up a service project attachment. */
  lookupServiceProjectAttachment(
    name: string,
    options: RequestOptions = {}
  ): Promise<LookupServiceProjectAttachmentResponse> {
    return this.request<LookupServiceProjectAttachmentResponse>(
      "GET",
      "/v1alpha/{name}:lookupServiceProjectAttachment",
      { pathParams: { name }, options }
    );
  }

  /** `GET /v1alpha/{parent}/applications` - lists applications in a host project. */
  listApplications(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListApplicationsResponse> {
    return this.request<ListApplicationsResponse>("GET", "/v1alpha/{parent}/applications", {
      pathParams: { parent },
      query: params,
      options,
    });
  }

  /** `POST /v1alpha/{parent}/applications` - creates an application. */
  createApplication(
    parent: string,
    body: Application,
    params: { applicationId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1alpha/{parent}/applications", {
      pathParams: { parent },
      query: params,
      body,
      options,
    });
  }

  /** `GET /v1alpha/{parent}/discoveredServices` - lists discovered services. */
  listDiscoveredServices(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListDiscoveredServicesResponse> {
    return this.request<ListDiscoveredServicesResponse>("GET", "/v1alpha/{parent}/discoveredServices", {
      pathParams: { parent },
      query: params,
      options,
    });
  }

  /** `GET /v1alpha/{parent}/discoveredServices:findUnregistered` - finds unregistered services. */
  findUnregisteredServices(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<FindUnregisteredServicesResponse> {
    return this.request<FindUnregisteredServicesResponse>(
      "GET",
      "/v1alpha/{parent}/discoveredServices:findUnregistered",
      { pathParams: { parent }, query: params, options }
    );
  }

  /** `GET /v1alpha/{parent}/discoveredWorkloads` - lists discovered workloads. */
  listDiscoveredWorkloads(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListDiscoveredWorkloadsResponse> {
    return this.request<ListDiscoveredWorkloadsResponse>("GET", "/v1alpha/{parent}/discoveredWorkloads", {
      pathParams: { parent },
      query: params,
      options,
    });
  }

  /** `GET /v1alpha/{parent}/discoveredWorkloads:findUnregistered` - finds unregistered workloads. */
  findUnregisteredWorkloads(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<FindUnregisteredWorkloadsResponse> {
    return this.request<FindUnregisteredWorkloadsResponse>(
      "GET",
      "/v1alpha/{parent}/discoveredWorkloads:findUnregistered",
      { pathParams: { parent }, query: params, options }
    );
  }

  /** `GET /v1alpha/{parent}/serviceProjectAttachments` - lists attached service projects. */
  listServiceProjectAttachments(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListServiceProjectAttachmentsResponse> {
    return this.request<ListServiceProjectAttachmentsResponse>(
      "GET",
      "/v1alpha/{parent}/serviceProjectAttachments",
      { pathParams: { parent }, query: params, options }
    );
  }

  /** `POST /v1alpha/{parent}/serviceProjectAttachments` - attaches a service project. */
  createServiceProjectAttachment(
    parent: string,
    body: ServiceProjectAttachment,
    params: { serviceProjectAttachmentId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1alpha/{parent}/serviceProjectAttachments", {
      pathParams: { parent },
      query: params,
      body,
      options,
    });
  }

  /** `GET /v1alpha/{parent}/services` - lists services in an application. */
  listServices(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListServicesResponse> {
    return this.request<ListServicesResponse>("GET", "/v1alpha/{parent}/services", {
      pathParams: { parent },
      query: params,
      options,
    });
  }

  /** `POST /v1alpha/{parent}/services` - creates a service in an application. */
  createService(
    parent: string,
    body: Service,
    params: { serviceId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1alpha/{parent}/services", {
      pathParams: { parent },
      query: params,
      body,
      options,
    });
  }

  /** `GET /v1alpha/{parent}/workloads` - lists workloads in an application. */
  listWorkloads(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListWorkloadsResponse> {
    return this.request<ListWorkloadsResponse>("GET", "/v1alpha/{parent}/workloads", {
      pathParams: { parent },
      query: params,
      options,
    });
  }

  /** `POST /v1alpha/{parent}/workloads` - creates a workload in an application. */
  createWorkload(
    parent: string,
    body: Workload,
    params: { workloadId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1alpha/{parent}/workloads", {
      pathParams: { parent },
      query: params,
      body,
      options,
    });
  }

  /** `GET /v1alpha/{resource}:getIamPolicy` - gets the IAM policy of a resource. */
  getIamPolicy(
    resource: string,
    params: { "options.requestedPolicyVersion"?: number } = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>("GET", "/v1alpha/{resource}:getIamPolicy", {
      pathParams: { resource },
      query: params,
      options,
    });
  }

  /** `POST /v1alpha/{resource}:setIamPolicy` - replaces the IAM policy of a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v1alpha/{resource}:setIamPolicy", {
      pathParams: { resource },
      body,
      options,
    });
  }

  /** `POST /v1alpha/{resource}:testIamPermissions` - returns the caller's permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1alpha/{resource}:testIamPermissions", {
      pathParams: { resource },
      body,
      options,
    });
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
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return (parsed === undefined ? {} : parsed) as T;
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
        throw new Error(redact(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redact(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), MAX_RETRY_DELAY_MS);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
