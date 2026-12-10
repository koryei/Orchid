/**
 * Zero-dependency TypeScript SDK for the Google Cloud Network Security API
 * (`apisguru-apis-googleapis.com-networksecurity-v1-openapi`).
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
  { method: "POST", path: "/v1/{addressGroup}:addItems", operationId: "networksecurity.projects.locations.addressGroups.addItems" },
  { method: "POST", path: "/v1/{addressGroup}:cloneItems", operationId: "networksecurity.projects.locations.addressGroups.cloneItems" },
  { method: "GET", path: "/v1/{addressGroup}:listReferences", operationId: "networksecurity.projects.locations.addressGroups.listReferences" },
  { method: "POST", path: "/v1/{addressGroup}:removeItems", operationId: "networksecurity.projects.locations.addressGroups.removeItems" },
  { method: "DELETE", path: "/v1/{name}", operationId: "networksecurity.projects.locations.urlLists.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "networksecurity.projects.locations.urlLists.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "networksecurity.projects.locations.urlLists.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "networksecurity.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "networksecurity.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "networksecurity.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{parent}/addressGroups", operationId: "networksecurity.projects.locations.addressGroups.list" },
  { method: "POST", path: "/v1/{parent}/addressGroups", operationId: "networksecurity.projects.locations.addressGroups.create" },
  { method: "GET", path: "/v1/{parent}/authorizationPolicies", operationId: "networksecurity.projects.locations.authorizationPolicies.list" },
  { method: "POST", path: "/v1/{parent}/authorizationPolicies", operationId: "networksecurity.projects.locations.authorizationPolicies.create" },
  { method: "GET", path: "/v1/{parent}/clientTlsPolicies", operationId: "networksecurity.projects.locations.clientTlsPolicies.list" },
  { method: "POST", path: "/v1/{parent}/clientTlsPolicies", operationId: "networksecurity.projects.locations.clientTlsPolicies.create" },
  { method: "GET", path: "/v1/{parent}/gatewaySecurityPolicies", operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.list" },
  { method: "POST", path: "/v1/{parent}/gatewaySecurityPolicies", operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.create" },
  { method: "GET", path: "/v1/{parent}/rules", operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.rules.list" },
  { method: "POST", path: "/v1/{parent}/rules", operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.rules.create" },
  { method: "GET", path: "/v1/{parent}/serverTlsPolicies", operationId: "networksecurity.projects.locations.serverTlsPolicies.list" },
  { method: "POST", path: "/v1/{parent}/serverTlsPolicies", operationId: "networksecurity.projects.locations.serverTlsPolicies.create" },
  { method: "GET", path: "/v1/{parent}/tlsInspectionPolicies", operationId: "networksecurity.projects.locations.tlsInspectionPolicies.list" },
  { method: "POST", path: "/v1/{parent}/tlsInspectionPolicies", operationId: "networksecurity.projects.locations.tlsInspectionPolicies.create" },
  { method: "GET", path: "/v1/{parent}/urlLists", operationId: "networksecurity.projects.locations.urlLists.list" },
  { method: "POST", path: "/v1/{parent}/urlLists", operationId: "networksecurity.projects.locations.urlLists.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "networksecurity.projects.locations.serverTlsPolicies.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "networksecurity.projects.locations.serverTlsPolicies.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "networksecurity.projects.locations.serverTlsPolicies.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary JSON object payload. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** A long-running operation returned by mutating calls. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
  readonly error?: Status;
}

/** The logical error model shared by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A generic empty response body. */
export interface Empty {
  readonly [key: string]: unknown;
}

/** One Cloud location. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonObject;
}

/** Response of `projects.locations.list`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response of `projects.locations.operations.list`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** An IAM policy document. */
export interface GoogleIamV1Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly GoogleIamV1Binding[];
  readonly auditConfigs?: readonly JsonObject[];
}

/** One IAM role binding. */
export interface GoogleIamV1Binding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: JsonObject;
}

/** Request of `setIamPolicy`. */
export interface GoogleIamV1SetIamPolicyRequest {
  readonly policy?: GoogleIamV1Policy;
  readonly updateMask?: string;
}

/** Request of `testIamPermissions`. */
export interface GoogleIamV1TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response of `testIamPermissions`. */
export interface GoogleIamV1TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** An address group resource. */
export interface AddressGroup {
  readonly name?: string;
  readonly description?: string;
  readonly capacity?: number;
  readonly items?: readonly string[];
  readonly labels?: Record<string, string>;
  readonly type?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly selfLink?: string;
}

/** A URL list resource. */
export interface UrlList {
  readonly name?: string;
  readonly description?: string;
  readonly values?: readonly string[];
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** Response of `addressGroups.list`. */
export interface ListAddressGroupsResponse {
  readonly addressGroups?: readonly AddressGroup[];
  readonly nextPageToken?: string;
}

/** Response of `urlLists.list`. */
export interface ListUrlListsResponse {
  readonly urlLists?: readonly UrlList[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response of `addressGroups.listReferences`. */
export interface ListAddressGroupReferencesResponse {
  readonly addressGroupReferences?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Common pagination query parameters. */
export type PageQuery = {
  readonly pageSize?: number;
  readonly pageToken?: string;
};

/** Pagination plus substring filter. */
export type ListQuery = PageQuery & {
  readonly filter?: string;
};

/** Constructor options for {@link NetworkSecurityClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://networksecurity.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("\\") || /[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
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

function toQueryEntries(query: Record<string, QueryValue> | undefined): [string, string][] {
  const entries: [string, string][] = [];
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      entries.push([key, String(value)]);
    }
  }
  return entries;
}

/**
 * Typed client for the Google Cloud Network Security API.
 *
 * @example
 * const client = new NetworkSecurityClient({ headers: { Authorization: "Bearer token" } });
 * const groups = await client.listAddressGroups("projects/p/locations/l");
 */
export class NetworkSecurityClient {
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of toQueryEntries(query)) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `POST /v1/{addressGroup}:addItems` */
  async addAddressGroupItems(
    addressGroup: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{addressGroup}:addItems", { addressGroup }, undefined, body, options);
  }

  /** `POST /v1/{addressGroup}:cloneItems` */
  async cloneAddressGroupItems(
    addressGroup: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{addressGroup}:cloneItems", { addressGroup }, undefined, body, options);
  }

  /** `GET /v1/{addressGroup}:listReferences` */
  async listAddressGroupReferences(
    addressGroup: string,
    query?: PageQuery,
    options: RequestOptions = {}
  ): Promise<ListAddressGroupReferencesResponse> {
    return this.request<ListAddressGroupReferencesResponse>(
      "GET",
      "/v1/{addressGroup}:listReferences",
      { addressGroup },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{addressGroup}:removeItems` */
  async removeAddressGroupItems(
    addressGroup: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{addressGroup}:removeItems", { addressGroup }, undefined, body, options);
  }

  /** `DELETE /v1/{name}` */
  async deleteUrlList(
    name: string,
    query?: { readonly force?: boolean },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { name }, query, undefined, options);
  }

  /** `GET /v1/{name}` */
  async getUrlList(name: string, options: RequestOptions = {}): Promise<UrlList> {
    return this.request<UrlList>("GET", "/v1/{name}", { name }, undefined, undefined, options);
  }

  /** `PATCH /v1/{name}` */
  async updateUrlList(
    name: string,
    body?: UrlList,
    query?: { readonly updateMask?: string },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", { name }, query, body, options);
  }

  /** `GET /v1/{name}/locations` */
  async listLocations(name: string, query?: ListQuery, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1/{name}/locations",
      { name },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` */
  async listOperations(
    name: string,
    query?: ListQuery,
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1/{name}/operations",
      { name },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` */
  async cancelOperation(name: string, body?: JsonObject, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { name }, undefined, body, options);
  }

  /** `GET /v1/{parent}/addressGroups` */
  async listAddressGroups(
    parent: string,
    query?: PageQuery,
    options: RequestOptions = {}
  ): Promise<ListAddressGroupsResponse> {
    return this.request<ListAddressGroupsResponse>(
      "GET",
      "/v1/{parent}/addressGroups",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/addressGroups` */
  async createAddressGroup(
    parent: string,
    body?: AddressGroup,
    query?: { readonly addressGroupId?: string; readonly requestId?: string },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/addressGroups", { parent }, query, body, options);
  }

  /** `GET /v1/{parent}/authorizationPolicies` */
  async listAuthorizationPolicies(
    parent: string,
    query?: PageQuery,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/authorizationPolicies",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/authorizationPolicies` */
  async createAuthorizationPolicy(
    parent: string,
    body?: JsonObject,
    query?: { readonly authorizationPolicyId?: string },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/authorizationPolicies",
      { parent },
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/clientTlsPolicies` */
  async listClientTlsPolicies(parent: string, query?: PageQuery, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/clientTlsPolicies",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/clientTlsPolicies` */
  async createClientTlsPolicy(
    parent: string,
    body?: JsonObject,
    query?: { readonly clientTlsPolicyId?: string },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/clientTlsPolicies",
      { parent },
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/gatewaySecurityPolicies` */
  async listGatewaySecurityPolicies(
    parent: string,
    query?: PageQuery,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/gatewaySecurityPolicies",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/gatewaySecurityPolicies` */
  async createGatewaySecurityPolicy(
    parent: string,
    body?: JsonObject,
    query?: { readonly gatewaySecurityPolicyId?: string },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/gatewaySecurityPolicies",
      { parent },
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/rules` */
  async listGatewaySecurityPolicyRules(
    parent: string,
    query?: PageQuery,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/rules", { parent }, query, undefined, options);
  }

  /** `POST /v1/{parent}/rules` */
  async createGatewaySecurityPolicyRule(
    parent: string,
    body?: JsonObject,
    query?: { readonly gatewaySecurityPolicyRuleId?: string },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/rules", { parent }, query, body, options);
  }

  /** `GET /v1/{parent}/serverTlsPolicies` */
  async listServerTlsPolicies(
    parent: string,
    query?: PageQuery,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/serverTlsPolicies",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/serverTlsPolicies` */
  async createServerTlsPolicy(
    parent: string,
    body?: JsonObject,
    query?: { readonly serverTlsPolicyId?: string },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/serverTlsPolicies",
      { parent },
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/tlsInspectionPolicies` */
  async listTlsInspectionPolicies(
    parent: string,
    query?: PageQuery,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1/{parent}/tlsInspectionPolicies",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/tlsInspectionPolicies` */
  async createTlsInspectionPolicy(
    parent: string,
    body?: JsonObject,
    query?: { readonly tlsInspectionPolicyId?: string },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/tlsInspectionPolicies",
      { parent },
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/urlLists` */
  async listUrlLists(parent: string, query?: PageQuery, options: RequestOptions = {}): Promise<ListUrlListsResponse> {
    return this.request<ListUrlListsResponse>(
      "GET",
      "/v1/{parent}/urlLists",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/urlLists` */
  async createUrlList(
    parent: string,
    body?: UrlList,
    query?: { readonly urlListId?: string },
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/urlLists", { parent }, query, body, options);
  }

  /** `GET /v1/{resource}:getIamPolicy` */
  async getServerTlsPolicyIamPolicy(
    resource: string,
    query?: { readonly "options.requestedPolicyVersion"?: number },
    options: RequestOptions = {}
  ): Promise<GoogleIamV1Policy> {
    return this.request<GoogleIamV1Policy>(
      "GET",
      "/v1/{resource}:getIamPolicy",
      { resource },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` */
  async setServerTlsPolicyIamPolicy(
    resource: string,
    body?: GoogleIamV1SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<GoogleIamV1Policy> {
    return this.request<GoogleIamV1Policy>(
      "POST",
      "/v1/{resource}:setIamPolicy",
      { resource },
      undefined,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` */
  async testServerTlsPolicyIamPermissions(
    resource: string,
    body?: GoogleIamV1TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<GoogleIamV1TestIamPermissionsResponse> {
    return this.request<GoogleIamV1TestIamPermissionsResponse>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource },
      undefined,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

/** Convenience factory mirroring `new NetworkSecurityClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkSecurityClient {
  return new NetworkSecurityClient(options);
}
