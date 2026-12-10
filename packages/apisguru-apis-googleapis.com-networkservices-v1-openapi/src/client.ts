/**
 * Zero-dependency TypeScript SDK for the Google Cloud Network Services API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} declares every operation with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-networkservices-v1-openapi.json`.
 */

/** Production API root for the Network Services API. */
export const API_BASE_URL = "https://networkservices.googleapis.com";

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** An untyped JSON object. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Common fields shared by every Network Services resource. */
export interface Resource extends JsonObject {
  name?: string;
  description?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
  selfLink?: string;
}

/** A long-running operation resource. */
export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
  error?: JsonObject;
  metadata?: JsonObject;
  response?: JsonObject;
}

/** An IAM policy document. */
export interface Policy extends JsonObject {
  version?: number;
  etag?: string;
  bindings?: JsonObject[];
  auditConfigs?: JsonObject[];
}

/** Response for Locations.ListLocations. */
export interface ListLocationsResponse extends JsonObject {
  locations?: JsonObject[];
  nextPageToken?: string;
}

/** Response for Operations.ListOperations. */
export interface ListOperationsResponse extends JsonObject {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Request for Operations.CancelOperation. */
export type CancelOperationRequest = JsonObject;

/** Request for SetIamPolicy. */
export interface SetIamPolicyRequest extends JsonObject {
  policy?: Policy;
  updateMask?: string;
}

/** Request for TestIamPermissions. */
export interface TestIamPermissionsRequest extends JsonObject {
  permissions?: string[];
}

/** Response for TestIamPermissions. */
export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: string[];
}

/** A generic empty message. */
export type Empty = JsonObject;

/** TlsRoute defines how traffic is routed based on SNI and L3 attributes. */
export interface TlsRoute extends Resource {
  meshes?: string[];
  gateways?: string[];
  rules?: JsonObject[];
}

/** TcpRoute defines how TCP traffic is routed by a Mesh or Gateway. */
export interface TcpRoute extends Resource {
  meshes?: string[];
  gateways?: string[];
  rules?: JsonObject[];
}

/** HttpRoute defines how HTTP traffic is routed by a Mesh or Gateway. */
export interface HttpRoute extends Resource {
  meshes?: string[];
  gateways?: string[];
  hostnames?: string[];
  rules?: JsonObject[];
}

/** GrpcRoute defines how gRPC traffic is routed by a Mesh or Gateway. */
export interface GrpcRoute extends Resource {
  meshes?: string[];
  gateways?: string[];
  hostnames?: string[];
  rules?: JsonObject[];
}

/** Mesh is a logical grouping for workload-to-workload communication. */
export interface Mesh extends Resource {
  interceptionPort?: number;
  envoyHeaders?: string;
}

/** Gateway is the configuration for a proxy exposing services. */
export interface Gateway extends Resource {
  addresses?: string[];
  certificateUrls?: string[];
  ports?: number[];
  type?: string;
  scope?: string;
  network?: string;
  subnetwork?: string;
  serverTlsPolicy?: string;
  gatewaySecurityPolicy?: string;
  ipVersion?: string;
  envoyHeaders?: string;
}

/** EndpointPolicy applies configuration to endpoints matching criteria. */
export interface EndpointPolicy extends Resource {
  type?: string;
  authorizationPolicy?: string;
  clientTlsPolicy?: string;
  serverTlsPolicy?: string;
  endpointMatcher?: JsonObject;
  trafficPortSelector?: JsonObject;
}

/** ServiceBinding binds a Service Directory service for a BackendService. */
export interface ServiceBinding extends Resource {
  service?: string;
  serviceId?: string;
}

/** ServiceLbPolicy holds global load balancing configuration. */
export interface ServiceLbPolicy extends Resource {
  loadBalancingAlgorithm?: string;
  failoverConfig?: JsonObject;
  autoCapacityDrain?: JsonObject;
}

/** LbRouteExtension controls where traffic is routed for a request. */
export interface LbRouteExtension extends Resource {
  extensionChains?: JsonObject[];
  forwardingRules?: string[];
  loadBalancingScheme?: string;
}

/** LbTrafficExtension modifies request and response headers and payloads. */
export interface LbTrafficExtension extends Resource {
  extensionChains?: JsonObject[];
  forwardingRules?: string[];
  loadBalancingScheme?: string;
}

/** Pagination and filtering parameters accepted by list operations. */
export type ListParams = {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
};

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link NetworkServicesClient}. */
export interface NetworkServicesClientOptions {
  /** API root, defaults to {@link API_BASE_URL}. */
  baseUrl?: string;
  /** Static OAuth access token. */
  token?: string;
  /** Async token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class NetworkServicesError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NetworkServicesError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes one path parameter. Google resource names contain `/`, so each
 * segment is encoded separately while traversal segments are rejected.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n\\%]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === ".." || segment === ".") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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
  if (err instanceof NetworkServicesError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Network Services API v1. */
export class NetworkServicesClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: NetworkServicesClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? API_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const delay =
          err instanceof NetworkServicesError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(delay);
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
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new NetworkServicesError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- TlsRoute (/{name}) -------------------------------------------------

  /** `DELETE /v1/{name}` - Deletes a single TlsRoute. */
  deleteTlsRoute(name: string, params: { requestId?: string } = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { pathParams: { name }, query: params });
  }

  /** `GET /v1/{name}` - Gets details of a single TlsRoute. */
  getTlsRoute(name: string): Promise<TlsRoute> {
    return this.request<TlsRoute>("GET", "/v1/{name}", { pathParams: { name } });
  }

  /** `PATCH /v1/{name}` - Updates the parameters of a single TlsRoute. */
  updateTlsRoute(name: string, body: TlsRoute, params: { updateMask?: string } = {}): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", { pathParams: { name }, query: params, body });
  }

  // ---- Locations and operations ------------------------------------------

  /** `GET /v1/{name}/locations` - Lists supported locations for this service. */
  listLocations(name: string, params: ListParams = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", { pathParams: { name }, query: params });
  }

  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(name: string, params: ListParams = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", {
      pathParams: { name },
      query: params,
    });
  }

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, body: CancelOperationRequest = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { pathParams: { name }, body });
  }

  // ---- EndpointPolicies ---------------------------------------------------

  /** `GET /v1/{parent}/endpointPolicies` - Lists EndpointPolicies. */
  listEndpointPolicies(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/endpointPolicies", { pathParams: { parent }, query: params });
  }

  /** `POST /v1/{parent}/endpointPolicies` - Creates an EndpointPolicy. */
  createEndpointPolicy(
    parent: string,
    body: EndpointPolicy,
    params: { endpointPolicyId?: string } = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/endpointPolicies", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- Gateways -----------------------------------------------------------

  /** `GET /v1/{parent}/gateways` - Lists Gateways. */
  listGateways(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/gateways", { pathParams: { parent }, query: params });
  }

  /** `POST /v1/{parent}/gateways` - Creates a Gateway. */
  createGateway(parent: string, body: Gateway, params: { gatewayId?: string } = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/gateways", { pathParams: { parent }, query: params, body });
  }

  // ---- GrpcRoutes ---------------------------------------------------------

  /** `GET /v1/{parent}/grpcRoutes` - Lists GrpcRoutes. */
  listGrpcRoutes(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/grpcRoutes", { pathParams: { parent }, query: params });
  }

  /** `POST /v1/{parent}/grpcRoutes` - Creates a GrpcRoute. */
  createGrpcRoute(parent: string, body: GrpcRoute, params: { grpcRouteId?: string } = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/grpcRoutes", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- HttpRoutes ---------------------------------------------------------

  /** `GET /v1/{parent}/httpRoutes` - Lists HttpRoutes. */
  listHttpRoutes(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/httpRoutes", { pathParams: { parent }, query: params });
  }

  /** `POST /v1/{parent}/httpRoutes` - Creates an HttpRoute. */
  createHttpRoute(parent: string, body: HttpRoute, params: { httpRouteId?: string } = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/httpRoutes", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- LbRouteExtensions --------------------------------------------------

  /** `GET /v1/{parent}/lbRouteExtensions` - Lists LbRouteExtensions. */
  listLbRouteExtensions(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/lbRouteExtensions", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/lbRouteExtensions` - Creates an LbRouteExtension. */
  createLbRouteExtension(
    parent: string,
    body: LbRouteExtension,
    params: { lbRouteExtensionId?: string; requestId?: string } = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/lbRouteExtensions", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- LbTrafficExtensions ------------------------------------------------

  /** `GET /v1/{parent}/lbTrafficExtensions` - Lists LbTrafficExtensions. */
  listLbTrafficExtensions(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/lbTrafficExtensions", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/lbTrafficExtensions` - Creates an LbTrafficExtension. */
  createLbTrafficExtension(
    parent: string,
    body: LbTrafficExtension,
    params: { lbTrafficExtensionId?: string; requestId?: string } = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/lbTrafficExtensions", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- Meshes -------------------------------------------------------------

  /** `GET /v1/{parent}/meshes` - Lists Meshes. */
  listMeshes(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/meshes", { pathParams: { parent }, query: params });
  }

  /** `POST /v1/{parent}/meshes` - Creates a Mesh. */
  createMesh(parent: string, body: Mesh, params: { meshId?: string } = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/meshes", { pathParams: { parent }, query: params, body });
  }

  // ---- ServiceBindings ----------------------------------------------------

  /** `GET /v1/{parent}/serviceBindings` - Lists ServiceBindings. */
  listServiceBindings(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/serviceBindings", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/serviceBindings` - Creates a ServiceBinding. */
  createServiceBinding(
    parent: string,
    body: ServiceBinding,
    params: { serviceBindingId?: string } = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/serviceBindings", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- ServiceLbPolicies --------------------------------------------------

  /** `GET /v1/{parent}/serviceLbPolicies` - Lists ServiceLbPolicies. */
  listServiceLbPolicies(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/serviceLbPolicies", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1/{parent}/serviceLbPolicies` - Creates a ServiceLbPolicy. */
  createServiceLbPolicy(
    parent: string,
    body: ServiceLbPolicy,
    params: { serviceLbPolicyId?: string } = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/serviceLbPolicies", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- TcpRoutes ----------------------------------------------------------

  /** `GET /v1/{parent}/tcpRoutes` - Lists TcpRoutes. */
  listTcpRoutes(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/tcpRoutes", { pathParams: { parent }, query: params });
  }

  /** `POST /v1/{parent}/tcpRoutes` - Creates a TcpRoute. */
  createTcpRoute(parent: string, body: TcpRoute, params: { tcpRouteId?: string } = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/tcpRoutes", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- TlsRoutes collection ----------------------------------------------

  /** `GET /v1/{parent}/tlsRoutes` - Lists TlsRoutes. */
  listTlsRoutes(parent: string, params: ListParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/tlsRoutes", { pathParams: { parent }, query: params });
  }

  /** `POST /v1/{parent}/tlsRoutes` - Creates a TlsRoute. */
  createTlsRoute(parent: string, body: TlsRoute, params: { tlsRouteId?: string } = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/tlsRoutes", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `GET /v1/{resource}:getIamPolicy` - Gets the IAM policy for a resource. */
  getIamPolicy(resource: string, params: { "options.requestedPolicyVersion"?: number } = {}): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", { pathParams: { resource }, query: params });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the IAM policy for a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", { pathParams: { resource }, body });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Tests caller permissions on a resource. */
  testIamPermissions(resource: string, body: TestIamPermissionsRequest): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "networkservices.projects.locations.tlsRoutes.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "networkservices.projects.locations.tlsRoutes.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "networkservices.projects.locations.tlsRoutes.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "networkservices.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "networkservices.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "networkservices.projects.locations.operations.cancel" },
  {
    method: "GET",
    path: "/v1/{parent}/endpointPolicies",
    operationId: "networkservices.projects.locations.endpointPolicies.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/endpointPolicies",
    operationId: "networkservices.projects.locations.endpointPolicies.create",
  },
  { method: "GET", path: "/v1/{parent}/gateways", operationId: "networkservices.projects.locations.gateways.list" },
  { method: "POST", path: "/v1/{parent}/gateways", operationId: "networkservices.projects.locations.gateways.create" },
  {
    method: "GET",
    path: "/v1/{parent}/grpcRoutes",
    operationId: "networkservices.projects.locations.grpcRoutes.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/grpcRoutes",
    operationId: "networkservices.projects.locations.grpcRoutes.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/httpRoutes",
    operationId: "networkservices.projects.locations.httpRoutes.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/httpRoutes",
    operationId: "networkservices.projects.locations.httpRoutes.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/lbRouteExtensions",
    operationId: "networkservices.projects.locations.lbRouteExtensions.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/lbRouteExtensions",
    operationId: "networkservices.projects.locations.lbRouteExtensions.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/lbTrafficExtensions",
    operationId: "networkservices.projects.locations.lbTrafficExtensions.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/lbTrafficExtensions",
    operationId: "networkservices.projects.locations.lbTrafficExtensions.create",
  },
  { method: "GET", path: "/v1/{parent}/meshes", operationId: "networkservices.projects.locations.meshes.list" },
  { method: "POST", path: "/v1/{parent}/meshes", operationId: "networkservices.projects.locations.meshes.create" },
  {
    method: "GET",
    path: "/v1/{parent}/serviceBindings",
    operationId: "networkservices.projects.locations.serviceBindings.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/serviceBindings",
    operationId: "networkservices.projects.locations.serviceBindings.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/serviceLbPolicies",
    operationId: "networkservices.projects.locations.serviceLbPolicies.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/serviceLbPolicies",
    operationId: "networkservices.projects.locations.serviceLbPolicies.create",
  },
  { method: "GET", path: "/v1/{parent}/tcpRoutes", operationId: "networkservices.projects.locations.tcpRoutes.list" },
  {
    method: "POST",
    path: "/v1/{parent}/tcpRoutes",
    operationId: "networkservices.projects.locations.tcpRoutes.create",
  },
  { method: "GET", path: "/v1/{parent}/tlsRoutes", operationId: "networkservices.projects.locations.tlsRoutes.list" },
  {
    method: "POST",
    path: "/v1/{parent}/tlsRoutes",
    operationId: "networkservices.projects.locations.tlsRoutes.create",
  },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "networkservices.projects.locations.serviceLbPolicies.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "networkservices.projects.locations.serviceLbPolicies.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "networkservices.projects.locations.serviceLbPolicies.testIamPermissions",
  },
];
