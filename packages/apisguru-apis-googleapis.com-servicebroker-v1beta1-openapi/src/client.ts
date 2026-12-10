/**
 * Zero-dependency TypeScript SDK for the Google Cloud Platform Service Broker
 * API (`apisguru-apis-googleapis.com-servicebroker-v1beta1-openapi`).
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
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "servicebroker.projects.brokers.v2.service_instances.patch" },
  { method: "GET", path: "/v1beta1/{name}/last_operation", operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.getLast_operation" },
  { method: "GET", path: "/v1beta1/{parent}/bindings", operationId: "servicebroker.projects.brokers.instances.bindings.list" },
  { method: "GET", path: "/v1beta1/{parent}/brokers", operationId: "servicebroker.projects.brokers.list" },
  { method: "POST", path: "/v1beta1/{parent}/brokers", operationId: "servicebroker.projects.brokers.create" },
  { method: "GET", path: "/v1beta1/{parent}/instances", operationId: "servicebroker.projects.brokers.instances.list" },
  { method: "PUT", path: "/v1beta1/{parent}/service_bindings/{binding_id}", operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.create" },
  { method: "GET", path: "/v1beta1/{parent}/v2/catalog", operationId: "servicebroker.projects.brokers.v2.catalog.list" },
  { method: "PUT", path: "/v1beta1/{parent}/v2/service_instances/{instance_id}", operationId: "servicebroker.projects.brokers.v2.service_instances.create" },
  { method: "GET", path: "/v1beta1/{resource}:getIamPolicy", operationId: "servicebroker.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "servicebroker.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "servicebroker.testIamPermissions" },
];

/** Arbitrary JSON object used by the free-form `map` style schema fields. */
export type JsonObject = Record<string, unknown>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Common Google API system parameters accepted by every operation. */
export interface GlobalParams {
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
  /** JSONP callback name. */
  callback?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** OAuth access token. */
  accessToken?: string;
  /** API key identifying the calling project. */
  key?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  uploadProtocol?: string;
  /** Opaque quota bucket for server-side applications. */
  quotaUser?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and transport failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** Describes a binding. */
export interface Binding {
  bind_resource?: JsonObject;
  binding_id?: string;
  createTime?: string;
  deploymentName?: string;
  parameters?: JsonObject;
  plan_id?: string;
  resourceName?: string;
  service_id?: string;
}

/** A consumable collection of Service Registry catalogs exposed as an OSB broker. */
export interface Broker {
  createTime?: string;
  name?: string;
  title?: string;
  url?: string;
}

/** Long running operation descriptor. */
export interface ServiceBrokerOperation {
  description?: string;
  state?: string;
}

/** Dashboard SSO client configuration. */
export interface DashboardClient {
  id?: string;
  redirect_uri?: string;
  secret?: string;
}

/** A service plan. */
export interface Plan {
  bindable?: boolean;
  description?: string;
  free?: boolean;
  id?: string;
  metadata?: JsonObject;
  name?: string;
  schemas?: JsonObject;
}

/** A service offered by a broker. */
export interface Service {
  bindable?: boolean;
  binding_retrievable?: boolean;
  bindings_retrievable?: boolean;
  dashboard_client?: DashboardClient;
  description?: string;
  id?: string;
  instances_retrievable?: boolean;
  metadata?: JsonObject;
  name?: string;
  plan_updateable?: boolean;
  plans?: readonly Plan[];
  tags?: readonly string[];
}

/** Inputs to provision or update a service instance. */
export interface ServiceInstance {
  context?: JsonObject;
  createTime?: string;
  deploymentName?: string;
  description?: string;
  instance_id?: string;
  organization_guid?: string;
  parameters?: JsonObject;
  plan_id?: string;
  previous_values?: JsonObject;
  resourceName?: string;
  service_id?: string;
  space_guid?: string;
}

/** Response for the delete binding method. */
export interface DeleteBindingResponse {
  description?: string;
  operation?: string;
}

/** Response for the get binding method. */
export interface GetBindingResponse {
  credentials?: JsonObject;
  deploymentName?: string;
  description?: string;
  resourceName?: string;
  route_service_url?: string;
  syslog_drain_url?: string;
  volume_mounts?: readonly JsonObject[];
}

/** Response for the create binding method. */
export interface CreateBindingResponse {
  credentials?: JsonObject;
  description?: string;
  operation?: string;
  route_service_url?: string;
  syslog_drain_url?: string;
  volume_mounts?: readonly JsonObject[];
}

/** Response for the create service instance method. */
export interface CreateServiceInstanceResponse {
  description?: string;
  operation?: string;
}

/** Response for the update service instance method. */
export interface UpdateServiceInstanceResponse {
  description?: string;
  operation?: string;
}

/** Response for the delete service instance method. */
export interface DeleteServiceInstanceResponse {
  description?: string;
  operation?: string;
}

/** The response for the list bindings method. */
export interface ListBindingsResponse {
  bindings?: readonly Binding[];
  description?: string;
  nextPageToken?: string;
}

/** The response for the list brokers method. */
export interface ListBrokersResponse {
  brokers?: readonly Broker[];
  nextPageToken?: string;
}

/** The response for the list catalog method. */
export interface ListCatalogResponse {
  description?: string;
  nextPageToken?: string;
  services?: readonly Service[];
}

/** The response for the list service instances method. */
export interface ListServiceInstancesResponse {
  description?: string;
  instances?: readonly ServiceInstance[];
  nextPageToken?: string;
}

/** Associates members with a role. */
export interface IamBinding {
  condition?: Expr;
  members?: readonly string[];
  role?: string;
}

/** Represents an expression text. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** An Identity and Access Management policy. */
export interface Policy {
  bindings?: readonly IamBinding[];
  etag?: string;
  version?: number;
}

/** Request message for the set IAM policy method. */
export interface SetIamPolicyRequest {
  policy?: Policy;
}

/** Request message for the test IAM permissions method. */
export interface TestIamPermissionsRequest {
  permissions?: readonly string[];
}

/** Response message for the test IAM permissions method. */
export interface TestIamPermissionsResponse {
  permissions?: readonly string[];
}

/** Parameters shared by the operations addressed by `{name}`. */
export interface NamedParams extends GlobalParams {
  /** Expanded resource name of the target. */
  name: string;
}

/** Parameters for {@link OrchidClient.deleteBinding}. */
export interface DeleteBindingParams extends NamedParams {
  acceptsIncomplete?: boolean;
  planId?: string;
  serviceId?: string;
}

/** Parameters for {@link OrchidClient.getBinding}. */
export interface GetBindingParams extends NamedParams {
  planId?: string;
  serviceId?: string;
}

/** Parameters for {@link OrchidClient.patchServiceInstance}. */
export interface PatchServiceInstanceParams extends NamedParams {
  acceptsIncomplete?: boolean;
  /** Service instance fields to update. */
  body?: ServiceInstance;
}

/** Parameters for {@link OrchidClient.getLastOperation}. */
export interface GetLastOperationParams extends NamedParams {
  operation?: string;
  planId?: string;
  serviceId?: string;
}

/** Parameters shared by the operations addressed by `{parent}`. */
export interface ParentParams extends GlobalParams {
  /** Expanded resource name of the parent container. */
  parent: string;
}

/** Parameters for the paged list operations. */
export interface PagedParams extends ParentParams {
  pageSize?: number;
  pageToken?: string;
}

/** Parameters for {@link OrchidClient.createBroker}. */
export interface CreateBrokerParams extends ParentParams {
  /** Broker to create. */
  body?: Broker;
}

/** Parameters for {@link OrchidClient.createBinding}. */
export interface CreateBindingParams extends ParentParams {
  /** Identifier of the binding, unique within the project. */
  bindingId: string;
  acceptsIncomplete?: boolean;
  /** Binding to create. */
  body?: Binding;
}

/** Parameters for {@link OrchidClient.createServiceInstance}. */
export interface CreateServiceInstanceParams extends ParentParams {
  /** Identifier of the service instance, unique within the project. */
  instanceId: string;
  acceptsIncomplete?: boolean;
  /** Service instance to provision. */
  body?: ServiceInstance;
}

/** Parameters shared by the IAM operations addressed by `{resource}`. */
export interface ResourceParams extends GlobalParams {
  /** Expanded resource name, e.g. `projects/p/brokers/b`. */
  resource: string;
}

/** Parameters for {@link OrchidClient.getIamPolicy}. */
export interface GetIamPolicyParams extends ResourceParams {
  requestedPolicyVersion?: number;
}

/** Parameters for {@link OrchidClient.setIamPolicy}. */
export interface SetIamPolicyParams extends ResourceParams {
  /** Policy to apply. */
  body?: SetIamPolicyRequest;
}

/** Parameters for {@link OrchidClient.testIamPermissions}. */
export interface TestIamPermissionsParams extends ResourceParams {
  /** Permissions to check. */
  body?: TestIamPermissionsRequest;
}

const DEFAULT_BASE_URL = "https://servicebroker.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function compact(source: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value !== undefined && value !== null) {
      out[key] = value;
    }
  }
  return out;
}

function globalQuery(params: GlobalParams): Record<string, QueryValue> {
  return compact({
    fields: params.fields,
    uploadType: params.uploadType,
    callback: params.callback,
    oauth_token: params.oauthToken,
    "$.xgafv": params.xgafv,
    alt: params.alt,
    access_token: params.accessToken,
    key: params.key,
    upload_protocol: params.uploadProtocol,
    quotaUser: params.quotaUser,
    prettyPrint: params.prettyPrint,
  });
}

function withQuery(params: GlobalParams, extra: Record<string, QueryValue>): Record<string, QueryValue> {
  return { ...globalQuery(params), ...compact(extra) };
}

function encodeResourcePath(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  const segments = value.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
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

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Google Cloud Platform Service Broker API.
 *
 * @example
 * const client = new OrchidClient();
 * const brokers = await client.listBrokers({ parent: "projects/p" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeResourcePath(String(value));
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1beta1/{name}` - unbinds from a service instance. */
  async deleteBinding(params: DeleteBindingParams, options: RequestOptions = {}): Promise<DeleteBindingResponse> {
    return this.request<DeleteBindingResponse>("DELETE", "/v1beta1/{name}", {
      pathParams: { name: params.name },
      query: withQuery(params, {
        acceptsIncomplete: params.acceptsIncomplete,
        planId: params.planId,
        serviceId: params.serviceId,
      }),
      options,
    });
  }

  /** `GET /v1beta1/{name}` - returns the binding information. */
  async getBinding(params: GetBindingParams, options: RequestOptions = {}): Promise<GetBindingResponse> {
    return this.request<GetBindingResponse>("GET", "/v1beta1/{name}", {
      pathParams: { name: params.name },
      query: withQuery(params, { planId: params.planId, serviceId: params.serviceId }),
      options,
    });
  }

  /** `PATCH /v1beta1/{name}` - updates an existing service instance. */
  async patchServiceInstance(
    params: PatchServiceInstanceParams,
    options: RequestOptions = {}
  ): Promise<UpdateServiceInstanceResponse> {
    return this.request<UpdateServiceInstanceResponse>("PATCH", "/v1beta1/{name}", {
      pathParams: { name: params.name },
      query: withQuery(params, { acceptsIncomplete: params.acceptsIncomplete }),
      body: params.body,
      options,
    });
  }

  /** `GET /v1beta1/{name}/last_operation` - state of the last binding operation. */
  async getLastOperation(params: GetLastOperationParams, options: RequestOptions = {}): Promise<ServiceBrokerOperation> {
    return this.request<ServiceBrokerOperation>("GET", "/v1beta1/{name}/last_operation", {
      pathParams: { name: params.name },
      query: withQuery(params, {
        operation: params.operation,
        planId: params.planId,
        serviceId: params.serviceId,
      }),
      options,
    });
  }

  /** `GET /v1beta1/{parent}/bindings` - lists all bindings in the instance. */
  async listBindings(params: PagedParams, options: RequestOptions = {}): Promise<ListBindingsResponse> {
    return this.request<ListBindingsResponse>("GET", "/v1beta1/{parent}/bindings", {
      pathParams: { parent: params.parent },
      query: withQuery(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      options,
    });
  }

  /** `GET /v1beta1/{parent}/brokers` - lists brokers. */
  async listBrokers(params: PagedParams, options: RequestOptions = {}): Promise<ListBrokersResponse> {
    return this.request<ListBrokersResponse>("GET", "/v1beta1/{parent}/brokers", {
      pathParams: { parent: params.parent },
      query: withQuery(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      options,
    });
  }

  /** `POST /v1beta1/{parent}/brokers` - creates a broker. */
  async createBroker(params: CreateBrokerParams, options: RequestOptions = {}): Promise<Broker> {
    return this.request<Broker>("POST", "/v1beta1/{parent}/brokers", {
      pathParams: { parent: params.parent },
      query: globalQuery(params),
      body: params.body,
      options,
    });
  }

  /** `GET /v1beta1/{parent}/instances` - lists all instances in the broker. */
  async listServiceInstances(
    params: PagedParams,
    options: RequestOptions = {}
  ): Promise<ListServiceInstancesResponse> {
    return this.request<ListServiceInstancesResponse>("GET", "/v1beta1/{parent}/instances", {
      pathParams: { parent: params.parent },
      query: withQuery(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      options,
    });
  }

  /** `PUT /v1beta1/{parent}/service_bindings/{binding_id}` - creates a binding. */
  async createBinding(params: CreateBindingParams, options: RequestOptions = {}): Promise<CreateBindingResponse> {
    return this.request<CreateBindingResponse>(
      "PUT",
      "/v1beta1/{parent}/service_bindings/{binding_id}",
      {
        pathParams: { parent: params.parent, binding_id: params.bindingId },
        query: withQuery(params, { acceptsIncomplete: params.acceptsIncomplete }),
        body: params.body,
        options,
      }
    );
  }

  /** `GET /v1beta1/{parent}/v2/catalog` - lists services registered with the broker. */
  async listCatalog(params: PagedParams, options: RequestOptions = {}): Promise<ListCatalogResponse> {
    return this.request<ListCatalogResponse>("GET", "/v1beta1/{parent}/v2/catalog", {
      pathParams: { parent: params.parent },
      query: withQuery(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      options,
    });
  }

  /** `PUT /v1beta1/{parent}/v2/service_instances/{instance_id}` - provisions an instance. */
  async createServiceInstance(
    params: CreateServiceInstanceParams,
    options: RequestOptions = {}
  ): Promise<CreateServiceInstanceResponse> {
    return this.request<CreateServiceInstanceResponse>(
      "PUT",
      "/v1beta1/{parent}/v2/service_instances/{instance_id}",
      {
        pathParams: { parent: params.parent, instance_id: params.instanceId },
        query: withQuery(params, { acceptsIncomplete: params.acceptsIncomplete }),
        body: params.body,
        options,
      }
    );
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` - gets the access control policy. */
  async getIamPolicy(params: GetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>("GET", "/v1beta1/{resource}:getIamPolicy", {
      pathParams: { resource: params.resource },
      query: withQuery(params, { "options.requestedPolicyVersion": params.requestedPolicyVersion }),
      options,
    });
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` - sets the access control policy. */
  async setIamPolicy(params: SetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v1beta1/{resource}:setIamPolicy", {
      pathParams: { resource: params.resource },
      query: globalQuery(params),
      body: params.body,
      options,
    });
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` - permissions held on a resource. */
  async testIamPermissions(
    params: TestIamPermissionsParams,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1beta1/{resource}:testIamPermissions", {
      pathParams: { resource: params.resource },
      query: globalQuery(params),
      body: params.body,
      options,
    });
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    opts: {
      pathParams?: Record<string, string | number | boolean>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, opts.pathParams, opts.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(opts.body);
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        opts.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
