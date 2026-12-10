/**
 * Zero-dependency TypeScript SDK for the Google API Gateway API (v1alpha2).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ApigatewayStatus {
  code?: number;
  details?: Record<string, unknown>[];
  message?: string;
}

export interface ApigatewayOperation {
  done?: boolean;
  error?: ApigatewayStatus;
  metadata?: Record<string, unknown>;
  name?: string;
  response?: Record<string, unknown>;
}

export interface ApigatewayLocation {
  displayName?: string;
  labels?: Record<string, string>;
  locationId?: string;
  metadata?: Record<string, unknown>;
  name?: string;
}

export interface ApigatewayListLocationsResponse {
  locations?: ApigatewayLocation[];
  nextPageToken?: string;
}

export interface ApigatewayListOperationsResponse {
  nextPageToken?: string;
  operations?: ApigatewayOperation[];
}

export interface ApigatewayExpr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

export interface ApigatewayAuditLogConfig {
  exemptedMembers?: string[];
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
}

export interface ApigatewayAuditConfig {
  auditLogConfigs?: ApigatewayAuditLogConfig[];
  service?: string;
}

export interface ApigatewayBinding {
  condition?: ApigatewayExpr;
  members?: string[];
  role?: string;
}

export interface ApigatewayPolicy {
  auditConfigs?: ApigatewayAuditConfig[];
  bindings?: ApigatewayBinding[];
  etag?: string;
  version?: number;
}

export interface ApigatewaySetIamPolicyRequest {
  policy?: ApigatewayPolicy;
  updateMask?: string;
}

export interface ApigatewayTestIamPermissionsRequest {
  permissions?: string[];
}

export interface ApigatewayTestIamPermissionsResponse {
  permissions?: string[];
}

export interface ApigatewayCancelOperationRequest {
  [field: string]: unknown;
}

export interface Empty {
  [field: string]: unknown;
}

/** Google API "system parameters" accepted by every v1alpha2 method. */
export interface CommonQueryParams {
  dollarXgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

export interface ListLocationsParams extends CommonQueryParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

export interface ListOperationsParams extends CommonQueryParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

export interface GetIamPolicyParams extends CommonQueryParams {
  optionsRequestedPolicyVersion?: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  accessToken?: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "DELETE",
    path: "/v1alpha2/{name}",
    operationId: "apigateway.projects.locations.operations.delete",
  },
  {
    method: "GET",
    path: "/v1alpha2/{name}",
    operationId: "apigateway.projects.locations.operations.get",
  },
  {
    method: "GET",
    path: "/v1alpha2/{name}/locations",
    operationId: "apigateway.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1alpha2/{name}/operations",
    operationId: "apigateway.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1alpha2/{name}:cancel",
    operationId: "apigateway.projects.locations.operations.cancel",
  },
  {
    method: "GET",
    path: "/v1alpha2/{resource}:getIamPolicy",
    operationId: "apigateway.projects.locations.gateways.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha2/{resource}:setIamPolicy",
    operationId: "apigateway.projects.locations.gateways.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha2/{resource}:testIamPermissions",
    operationId: "apigateway.projects.locations.gateways.testIamPermissions",
  },
];

const DEFAULT_BASE_URL = "https://apigateway.googleapis.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  const encoded = encodeURIComponent(value).replace(/%2F/g, "/");
  const segments = encoded.split("/");
  for (const segment of segments) {
    if (segment === ".." || segment === ".") {
      throw new Error("Path traversal segment rejected");
    }
  }
  return encoded;
}

export function expandPath(template: string, pathParams: Record<string, string>): string {
  const expanded = template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
  if (expanded.includes("{")) {
    throw new Error("Unresolved path template placeholder");
  }
  return expanded;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function commonQuery(params: CommonQueryParams | undefined): Record<string, string | undefined> {
  if (!params) return {};
  return {
    "$.xgafv": params.dollarXgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint === undefined ? undefined : String(params.prettyPrint),
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

function numeric(value: number | undefined): string | undefined {
  return value === undefined ? undefined : String(value);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestShape {
  method: string;
  pathTemplate: string;
  pathParams: Record<string, string>;
  query: Record<string, string | undefined>;
  body?: unknown;
}

export class ApigatewayClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly accessToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(shape: RequestShape): Promise<T> {
    const path = expandPath(shape.pathTemplate, shape.pathParams);
    const url = buildUrl(this.baseUrl, path, shape.query);
    const payload = shape.body === undefined ? undefined : JSON.stringify(shape.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.accessToken !== undefined) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method: shape.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Deletes a long-running operation (DELETE /v1alpha2/{name}). */
  deleteOperation(name: string, params: CommonQueryParams = {}): Promise<Empty> {
    return this.request<Empty>({
      method: "DELETE",
      pathTemplate: "/v1alpha2/{name}",
      pathParams: { name },
      query: commonQuery(params),
    });
  }

  /** Gets the latest state of a long-running operation (GET /v1alpha2/{name}). */
  getOperation(name: string, params: CommonQueryParams = {}): Promise<ApigatewayOperation> {
    return this.request<ApigatewayOperation>({
      method: "GET",
      pathTemplate: "/v1alpha2/{name}",
      pathParams: { name },
      query: commonQuery(params),
    });
  }

  /** Lists information about the supported locations (GET /v1alpha2/{name}/locations). */
  listLocations(
    name: string,
    params: ListLocationsParams = {}
  ): Promise<ApigatewayListLocationsResponse> {
    return this.request<ApigatewayListLocationsResponse>({
      method: "GET",
      pathTemplate: "/v1alpha2/{name}/locations",
      pathParams: { name },
      query: {
        ...commonQuery(params),
        filter: params.filter,
        pageSize: numeric(params.pageSize),
        pageToken: params.pageToken,
      },
    });
  }

  /** Lists operations that match a filter (GET /v1alpha2/{name}/operations). */
  listOperations(
    name: string,
    params: ListOperationsParams = {}
  ): Promise<ApigatewayListOperationsResponse> {
    return this.request<ApigatewayListOperationsResponse>({
      method: "GET",
      pathTemplate: "/v1alpha2/{name}/operations",
      pathParams: { name },
      query: {
        ...commonQuery(params),
        filter: params.filter,
        pageSize: numeric(params.pageSize),
        pageToken: params.pageToken,
      },
    });
  }

  /** Starts asynchronous cancellation of a long-running operation (POST /v1alpha2/{name}:cancel). */
  cancelOperation(
    name: string,
    body: ApigatewayCancelOperationRequest = {},
    params: CommonQueryParams = {}
  ): Promise<Empty> {
    return this.request<Empty>({
      method: "POST",
      pathTemplate: "/v1alpha2/{name}:cancel",
      pathParams: { name },
      query: commonQuery(params),
      body,
    });
  }

  /** Gets the access control policy for a resource (GET /v1alpha2/{resource}:getIamPolicy). */
  getIamPolicy(
    resource: string,
    params: GetIamPolicyParams = {}
  ): Promise<ApigatewayPolicy> {
    return this.request<ApigatewayPolicy>({
      method: "GET",
      pathTemplate: "/v1alpha2/{resource}:getIamPolicy",
      pathParams: { resource },
      query: {
        ...commonQuery(params),
        "options.requestedPolicyVersion": numeric(params.optionsRequestedPolicyVersion),
      },
    });
  }

  /** Sets the access control policy on a resource (POST /v1alpha2/{resource}:setIamPolicy). */
  setIamPolicy(
    resource: string,
    body: ApigatewaySetIamPolicyRequest,
    params: CommonQueryParams = {}
  ): Promise<ApigatewayPolicy> {
    return this.request<ApigatewayPolicy>({
      method: "POST",
      pathTemplate: "/v1alpha2/{resource}:setIamPolicy",
      pathParams: { resource },
      query: commonQuery(params),
      body,
    });
  }

  /** Returns permissions that a caller has on a resource (POST /v1alpha2/{resource}:testIamPermissions). */
  testIamPermissions(
    resource: string,
    body: ApigatewayTestIamPermissionsRequest,
    params: CommonQueryParams = {}
  ): Promise<ApigatewayTestIamPermissionsResponse> {
    return this.request<ApigatewayTestIamPermissionsResponse>({
      method: "POST",
      pathTemplate: "/v1alpha2/{resource}:testIamPermissions",
      pathParams: { resource },
      query: commonQuery(params),
      body,
    });
  }
}

export function createClient(options: ClientOptions = {}): ApigatewayClient {
  return new ApigatewayClient(options);
}
