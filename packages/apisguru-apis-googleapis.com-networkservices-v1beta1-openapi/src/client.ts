/**
 * Zero-dependency TypeScript SDK for the Google Cloud Network Services API
 * (`apisguru-apis-googleapis.com-networkservices-v1beta1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (31 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "networkservices.projects.locations.tlsRoutes.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "networkservices.projects.locations.tlsRoutes.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "networkservices.projects.locations.tlsRoutes.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "networkservices.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "networkservices.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "networkservices.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1beta1/{parent}/endpointPolicies", operationId: "networkservices.projects.locations.endpointPolicies.list" },
  { method: "POST", path: "/v1beta1/{parent}/endpointPolicies", operationId: "networkservices.projects.locations.endpointPolicies.create" },
  { method: "GET", path: "/v1beta1/{parent}/gateways", operationId: "networkservices.projects.locations.gateways.list" },
  { method: "POST", path: "/v1beta1/{parent}/gateways", operationId: "networkservices.projects.locations.gateways.create" },
  { method: "GET", path: "/v1beta1/{parent}/grpcRoutes", operationId: "networkservices.projects.locations.grpcRoutes.list" },
  { method: "POST", path: "/v1beta1/{parent}/grpcRoutes", operationId: "networkservices.projects.locations.grpcRoutes.create" },
  { method: "GET", path: "/v1beta1/{parent}/httpRoutes", operationId: "networkservices.projects.locations.httpRoutes.list" },
  { method: "POST", path: "/v1beta1/{parent}/httpRoutes", operationId: "networkservices.projects.locations.httpRoutes.create" },
  { method: "GET", path: "/v1beta1/{parent}/lbRouteExtensions", operationId: "networkservices.projects.locations.lbRouteExtensions.list" },
  { method: "POST", path: "/v1beta1/{parent}/lbRouteExtensions", operationId: "networkservices.projects.locations.lbRouteExtensions.create" },
  { method: "GET", path: "/v1beta1/{parent}/lbTrafficExtensions", operationId: "networkservices.projects.locations.lbTrafficExtensions.list" },
  { method: "POST", path: "/v1beta1/{parent}/lbTrafficExtensions", operationId: "networkservices.projects.locations.lbTrafficExtensions.create" },
  { method: "GET", path: "/v1beta1/{parent}/meshes", operationId: "networkservices.projects.locations.meshes.list" },
  { method: "POST", path: "/v1beta1/{parent}/meshes", operationId: "networkservices.projects.locations.meshes.create" },
  { method: "GET", path: "/v1beta1/{parent}/serviceBindings", operationId: "networkservices.projects.locations.serviceBindings.list" },
  { method: "POST", path: "/v1beta1/{parent}/serviceBindings", operationId: "networkservices.projects.locations.serviceBindings.create" },
  { method: "GET", path: "/v1beta1/{parent}/serviceLbPolicies", operationId: "networkservices.projects.locations.serviceLbPolicies.list" },
  { method: "POST", path: "/v1beta1/{parent}/serviceLbPolicies", operationId: "networkservices.projects.locations.serviceLbPolicies.create" },
  { method: "GET", path: "/v1beta1/{parent}/tcpRoutes", operationId: "networkservices.projects.locations.tcpRoutes.list" },
  { method: "POST", path: "/v1beta1/{parent}/tcpRoutes", operationId: "networkservices.projects.locations.tcpRoutes.create" },
  { method: "GET", path: "/v1beta1/{parent}/tlsRoutes", operationId: "networkservices.projects.locations.tlsRoutes.list" },
  { method: "POST", path: "/v1beta1/{parent}/tlsRoutes", operationId: "networkservices.projects.locations.tlsRoutes.create" },
  { method: "GET", path: "/v1beta1/{resource}:getIamPolicy", operationId: "networkservices.projects.locations.serviceLbPolicies.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "networkservices.projects.locations.serviceLbPolicies.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "networkservices.projects.locations.serviceLbPolicies.testIamPermissions" },
];

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export type JsonObject = { [key: string]: JsonValue };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link NetworkServicesClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token forwarded as `access_token` and `Authorization`. */
  accessToken?: string;
  /** API key forwarded as the `key` query parameter. */
  apiKey?: string;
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

/** Standard Google list pagination and filtering parameters. */
export interface PageParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Idempotency parameters for mutating calls. */
export interface IdentityParams {
  requestId?: string;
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

const DEFAULT_BASE_URL = "https://networkservices.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter ${key} for ${template}`);
    }
    return encodePathValue(value);
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
}

function pageQuery(params: PageParams): Record<string, QueryValue> {
  return {
    filter: params.filter,
    pageSize: params.pageSize,
    pageToken: params.pageToken,
    orderBy: params.orderBy,
  };
}

/**
 * Typed client for the Google Cloud Network Services API (v1beta1).
 *
 * @example
 * const client = new NetworkServicesClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const meshes = await client.meshesList("projects/p/locations/global");
 */
export class NetworkServicesClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for an endpoint path, rejecting foreign origins. */
  buildUrl(pathTemplate: string, pathValues: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${fillPath(pathTemplate, pathValues)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, { key: this.apiKey, access_token: this.accessToken });
    appendQuery(url, query);
    return url;
  }

  /** `DELETE /v1beta1/{name}` - deletes a single TlsRoute. */
  tlsRoutesDelete(name: string, params: IdentityParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", "/v1beta1/{name}", { name }, { requestId: params.requestId }, undefined, options);
  }

  /** `GET /v1beta1/{name}` - gets details of a single TlsRoute. */
  tlsRoutesGet(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v1beta1/{name}", { name }, {}, undefined, options);
  }

  /** `PATCH /v1beta1/{name}` - updates the parameters of a single TlsRoute. */
  tlsRoutesPatch(
    name: string,
    body: JsonObject,
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("PATCH", "/v1beta1/{name}", { name }, { updateMask: params.updateMask }, body, options);
  }

  /** `GET /v1beta1/{name}/locations` - lists supported locations for the service. */
  locationsList(name: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1beta1/{name}/locations",
      { name },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{name}/operations` - lists operations matching the filter. */
  operationsList(name: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1beta1/{name}/operations",
      { name },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{name}:cancel` - starts asynchronous cancellation of an operation. */
  operationsCancel(name: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{name}:cancel", { name }, {}, body, options);
  }

  /** `GET /v1beta1/{parent}/endpointPolicies` - lists EndpointPolicies. */
  endpointPoliciesList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v1beta1/{parent}/endpointPolicies", { parent }, pageQuery(params), undefined, options);
  }

  /** `POST /v1beta1/{parent}/endpointPolicies` - creates an EndpointPolicy. */
  endpointPoliciesCreate(
    parent: string,
    body: JsonObject,
    params: { endpointPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1beta1/{parent}/endpointPolicies",
      { parent },
      { endpointPolicyId: params.endpointPolicyId },
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/gateways` - lists Gateways. */
  gatewaysList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v1beta1/{parent}/gateways", { parent }, pageQuery(params), undefined, options);
  }

  /** `POST /v1beta1/{parent}/gateways` - creates a Gateway. */
  gatewaysCreate(
    parent: string,
    body: JsonObject,
    params: { gatewayId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{parent}/gateways", { parent }, { gatewayId: params.gatewayId }, body, options);
  }

  /** `GET /v1beta1/{parent}/grpcRoutes` - lists GrpcRoutes. */
  grpcRoutesList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v1beta1/{parent}/grpcRoutes", { parent }, pageQuery(params), undefined, options);
  }

  /** `POST /v1beta1/{parent}/grpcRoutes` - creates a GrpcRoute. */
  grpcRoutesCreate(
    parent: string,
    body: JsonObject,
    params: { grpcRouteId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1beta1/{parent}/grpcRoutes",
      { parent },
      { grpcRouteId: params.grpcRouteId },
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/httpRoutes` - lists HttpRoutes. */
  httpRoutesList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v1beta1/{parent}/httpRoutes", { parent }, pageQuery(params), undefined, options);
  }

  /** `POST /v1beta1/{parent}/httpRoutes` - creates an HttpRoute. */
  httpRoutesCreate(
    parent: string,
    body: JsonObject,
    params: { httpRouteId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1beta1/{parent}/httpRoutes",
      { parent },
      { httpRouteId: params.httpRouteId },
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/lbRouteExtensions` - lists LbRouteExtensions. */
  lbRouteExtensionsList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1beta1/{parent}/lbRouteExtensions",
      { parent },
      pageQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/lbRouteExtensions` - creates an LbRouteExtension. */
  lbRouteExtensionsCreate(
    parent: string,
    body: JsonObject,
    params: { lbRouteExtensionId?: string } & IdentityParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1beta1/{parent}/lbRouteExtensions",
      { parent },
      { lbRouteExtensionId: params.lbRouteExtensionId, requestId: params.requestId },
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/lbTrafficExtensions` - lists LbTrafficExtensions. */
  lbTrafficExtensionsList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1beta1/{parent}/lbTrafficExtensions",
      { parent },
      pageQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/lbTrafficExtensions` - creates an LbTrafficExtension. */
  lbTrafficExtensionsCreate(
    parent: string,
    body: JsonObject,
    params: { lbTrafficExtensionId?: string } & IdentityParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1beta1/{parent}/lbTrafficExtensions",
      { parent },
      { lbTrafficExtensionId: params.lbTrafficExtensionId, requestId: params.requestId },
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/meshes` - lists Meshes. */
  meshesList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v1beta1/{parent}/meshes", { parent }, pageQuery(params), undefined, options);
  }

  /** `POST /v1beta1/{parent}/meshes` - creates a Mesh. */
  meshesCreate(
    parent: string,
    body: JsonObject,
    params: { meshId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{parent}/meshes", { parent }, { meshId: params.meshId }, body, options);
  }

  /** `GET /v1beta1/{parent}/serviceBindings` - lists ServiceBindings. */
  serviceBindingsList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1beta1/{parent}/serviceBindings",
      { parent },
      pageQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/serviceBindings` - creates a ServiceBinding. */
  serviceBindingsCreate(
    parent: string,
    body: JsonObject,
    params: { serviceBindingId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1beta1/{parent}/serviceBindings",
      { parent },
      { serviceBindingId: params.serviceBindingId },
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/serviceLbPolicies` - lists ServiceLbPolicies. */
  serviceLbPoliciesList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1beta1/{parent}/serviceLbPolicies",
      { parent },
      pageQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/serviceLbPolicies` - creates a ServiceLbPolicy. */
  serviceLbPoliciesCreate(
    parent: string,
    body: JsonObject,
    params: { serviceLbPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1beta1/{parent}/serviceLbPolicies",
      { parent },
      { serviceLbPolicyId: params.serviceLbPolicyId },
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/tcpRoutes` - lists TcpRoutes. */
  tcpRoutesList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v1beta1/{parent}/tcpRoutes", { parent }, pageQuery(params), undefined, options);
  }

  /** `POST /v1beta1/{parent}/tcpRoutes` - creates a TcpRoute. */
  tcpRoutesCreate(
    parent: string,
    body: JsonObject,
    params: { tcpRouteId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{parent}/tcpRoutes", { parent }, { tcpRouteId: params.tcpRouteId }, body, options);
  }

  /** `GET /v1beta1/{parent}/tlsRoutes` - lists TlsRoutes. */
  tlsRoutesList(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v1beta1/{parent}/tlsRoutes", { parent }, pageQuery(params), undefined, options);
  }

  /** `POST /v1beta1/{parent}/tlsRoutes` - creates a TlsRoute. */
  tlsRoutesCreate(
    parent: string,
    body: JsonObject,
    params: { tlsRouteId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{parent}/tlsRoutes", { parent }, { tlsRouteId: params.tlsRouteId }, body, options);
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` - gets the IAM policy for a resource. */
  serviceLbPoliciesGetIamPolicy(
    resource: string,
    params: { requestedPolicyVersion?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1beta1/{resource}:getIamPolicy",
      { resource },
      { "options.requestedPolicyVersion": params.requestedPolicyVersion },
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` - sets the IAM policy on a resource. */
  serviceLbPoliciesSetIamPolicy(resource: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, {}, body, options);
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` - returns the caller's permissions on a resource. */
  serviceLbPoliciesTestIamPermissions(
    resource: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request("POST", "/v1beta1/{resource}:testIamPermissions", { resource }, {}, body, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathValues: Record<string, string>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathValues, query);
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
        options.signal?.removeEventListener("abort", forwardAbort);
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

function parseBody(text: string, ok: boolean): JsonValue {
  if (text.length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Convenience factory mirroring `new NetworkServicesClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkServicesClient {
  return new NetworkServicesClient(options);
}
