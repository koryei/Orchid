/**
 * Zero-dependency TypeScript SDK for the Google Access Context Manager API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-accesscontextmanager-v1-openapi.json`.
 */
import type {
  AccessLevel,
  AccessPolicy,
  AuthorizedOrgsDesc,
  CancelOperationRequest,
  CommitServicePerimetersRequest,
  Empty,
  GcpUserAccessBinding,
  GetIamPolicyRequest,
  ListAccessLevelsResponse,
  ListAccessPoliciesResponse,
  ListAuthorizedOrgsDescsResponse,
  ListGcpUserAccessBindingsResponse,
  ListServicePerimetersResponse,
  ListSupportedServicesResponse,
  Operation,
  Policy,
  ReplaceAccessLevelsRequest,
  ReplaceServicePerimetersRequest,
  ServicePerimeter,
  SetIamPolicyRequest,
  SupportedService,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query flags shared by every Google API operation. */
export interface GoogleSystemParameters {
  /** V1 error format (`1` or `2`). */
  dollarXgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Configuration for {@link AccessContextManagerClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://accesscontextmanager.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth access token. */
  token?: string;
  /** Async OAuth access token supplier, invoked before every request. */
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
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://accesscontextmanager.googleapis.com";

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodeSegment(raw: string): string {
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
    .map((part) => encodeURIComponent(part))
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the configured origin (SSRF / path traversal).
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
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_m, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeSegment(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Query builder for {@link GoogleSystemParameters}. */
export function systemQuery(
  params: GoogleSystemParameters | undefined
): Record<string, string | number | boolean | undefined> {
  if (!params) {
    return {};
  }
  return {
    "$.xgafv": params.dollarXgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/** Typed client for Google Access Context Manager v1. */
export class AccessContextManagerClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
        const retryable = err instanceof ApiError ? RETRYABLE.has(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryable) {
          throw err;
        }
        const hinted =
          err instanceof ApiError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, safeHeader(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, safeHeader(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", safeHeader(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined && opts.body !== null) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new ApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- accessPolicies -----------------------------------------------------

  /** `GET /v1/accessPolicies` - Lists all access policies in an organization. */
  listAccessPolicies(
    params: { pageSize?: number; pageToken?: string; parent?: string } = {},
    system?: GoogleSystemParameters
  ): Promise<ListAccessPoliciesResponse> {
    return this.request<ListAccessPoliciesResponse>("GET", "/v1/accessPolicies", {
      query: { ...systemQuery(system), pageSize: params.pageSize, pageToken: params.pageToken, parent: params.parent },
    });
  }

  /** `POST /v1/accessPolicies` - Creates an access policy. */
  createAccessPolicy(body: AccessPolicy, system?: GoogleSystemParameters): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/accessPolicies", { query: systemQuery(system), body });
  }

  /** `POST /v1/{resource}:getIamPolicy` - Gets the IAM policy of a resource. */
  getIamPolicy(resource: string, body: GetIamPolicyRequest, system?: GoogleSystemParameters): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query: systemQuery(system),
      body,
    });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Replaces the IAM policy of a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, system?: GoogleSystemParameters): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", {
      pathParams: { resource },
      query: systemQuery(system),
      body,
    });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Lists caller permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    system?: GoogleSystemParameters
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      query: systemQuery(system),
      body,
    });
  }

  // ---- accessLevels -------------------------------------------------------

  /** `GET /v1/{parent}/accessLevels` - Lists all access levels for an access policy. */
  listAccessLevels(
    parent: string,
    params: { accessLevelFormat?: string; pageSize?: number; pageToken?: string } = {},
    system?: GoogleSystemParameters
  ): Promise<ListAccessLevelsResponse> {
    return this.request<ListAccessLevelsResponse>("GET", "/v1/{parent}/accessLevels", {
      pathParams: { parent },
      query: {
        ...systemQuery(system),
        accessLevelFormat: params.accessLevelFormat,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
    });
  }

  /** `POST /v1/{parent}/accessLevels` - Creates an access level. */
  createAccessLevel(parent: string, body: AccessLevel, system?: GoogleSystemParameters): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/accessLevels", {
      pathParams: { parent },
      query: systemQuery(system),
      body,
    });
  }

  /** `POST /v1/{parent}/accessLevels:replaceAll` - Atomically replaces all access levels. */
  replaceAllAccessLevels(
    parent: string,
    body: ReplaceAccessLevelsRequest,
    system?: GoogleSystemParameters
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/accessLevels:replaceAll", {
      pathParams: { parent },
      query: systemQuery(system),
      body,
    });
  }

  // ---- authorizedOrgsDescs ------------------------------------------------

  /** `GET /v1/{parent}/authorizedOrgsDescs` - Lists all authorized orgs descs. */
  listAuthorizedOrgsDescs(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    system?: GoogleSystemParameters
  ): Promise<ListAuthorizedOrgsDescsResponse> {
    return this.request<ListAuthorizedOrgsDescsResponse>("GET", "/v1/{parent}/authorizedOrgsDescs", {
      pathParams: { parent },
      query: { ...systemQuery(system), pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  /** `POST /v1/{parent}/authorizedOrgsDescs` - Creates an authorized orgs desc. */
  createAuthorizedOrgsDesc(
    parent: string,
    body: AuthorizedOrgsDesc,
    system?: GoogleSystemParameters
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/authorizedOrgsDescs", {
      pathParams: { parent },
      query: systemQuery(system),
      body,
    });
  }

  // ---- gcpUserAccessBindings ----------------------------------------------

  /** `GET /v1/{parent}/gcpUserAccessBindings` - Lists all bindings for an organization. */
  listGcpUserAccessBindings(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    system?: GoogleSystemParameters
  ): Promise<ListGcpUserAccessBindingsResponse> {
    return this.request<ListGcpUserAccessBindingsResponse>("GET", "/v1/{parent}/gcpUserAccessBindings", {
      pathParams: { parent },
      query: { ...systemQuery(system), pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  /** `POST /v1/{parent}/gcpUserAccessBindings` - Creates a GcpUserAccessBinding. */
  createGcpUserAccessBinding(
    parent: string,
    body: GcpUserAccessBinding,
    system?: GoogleSystemParameters
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/gcpUserAccessBindings", {
      pathParams: { parent },
      query: systemQuery(system),
      body,
    });
  }

  /** `GET /v1/{name}` - Gets the GcpUserAccessBinding with the given name. */
  getGcpUserAccessBinding(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    system?: GoogleSystemParameters
  ): Promise<GcpUserAccessBinding> {
    return this.request<GcpUserAccessBinding>("GET", "/v1/{name}", {
      pathParams: { name },
      query: { ...systemQuery(system), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  /** `PATCH /v1/{name}` - Updates a GcpUserAccessBinding. */
  patchGcpUserAccessBinding(
    name: string,
    body: GcpUserAccessBinding,
    params: { updateMask?: string } = {},
    system?: GoogleSystemParameters
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: { ...systemQuery(system), updateMask: params.updateMask },
      body,
    });
  }

  /** `DELETE /v1/{name}` - Deletes a GcpUserAccessBinding. */
  deleteGcpUserAccessBinding(name: string, system?: GoogleSystemParameters): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { pathParams: { name }, query: systemQuery(system) });
  }

  // ---- servicePerimeters --------------------------------------------------

  /** `GET /v1/{parent}/servicePerimeters` - Lists all service perimeters. */
  listServicePerimeters(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    system?: GoogleSystemParameters
  ): Promise<ListServicePerimetersResponse> {
    return this.request<ListServicePerimetersResponse>("GET", "/v1/{parent}/servicePerimeters", {
      pathParams: { parent },
      query: { ...systemQuery(system), pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  /** `POST /v1/{parent}/servicePerimeters` - Creates a service perimeter. */
  createServicePerimeter(
    parent: string,
    body: ServicePerimeter,
    system?: GoogleSystemParameters
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/servicePerimeters", {
      pathParams: { parent },
      query: systemQuery(system),
      body,
    });
  }

  /** `POST /v1/{parent}/servicePerimeters:commit` - Commits dry-run perimeter specs. */
  commitServicePerimeters(
    parent: string,
    body: CommitServicePerimetersRequest,
    system?: GoogleSystemParameters
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/servicePerimeters:commit", {
      pathParams: { parent },
      query: systemQuery(system),
      body,
    });
  }

  /** `POST /v1/{parent}/servicePerimeters:replaceAll` - Atomically replaces all perimeters. */
  replaceAllServicePerimeters(
    parent: string,
    body: ReplaceServicePerimetersRequest,
    system?: GoogleSystemParameters
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/servicePerimeters:replaceAll", {
      pathParams: { parent },
      query: systemQuery(system),
      body,
    });
  }

  // ---- services -----------------------------------------------------------

  /** `GET /v1/services` - Lists all VPC-SC supported services. */
  listServices(
    params: { pageSize?: number; pageToken?: string } = {},
    system?: GoogleSystemParameters
  ): Promise<ListSupportedServicesResponse> {
    return this.request<ListSupportedServicesResponse>("GET", "/v1/services", {
      query: { ...systemQuery(system), pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  /** `GET /v1/services/{name}` - Returns a VPC-SC supported service by name. */
  getService(name: string, system?: GoogleSystemParameters): Promise<SupportedService> {
    return this.request<SupportedService>("GET", "/v1/services/{name}", {
      pathParams: { name },
      query: systemQuery(system),
    });
  }

  // ---- operations ---------------------------------------------------------

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, body: CancelOperationRequest, system?: GoogleSystemParameters): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { pathParams: { name }, query: systemQuery(system), body });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/accessPolicies", operationId: "accesscontextmanager.accessPolicies.list" },
  { method: "POST", path: "/v1/accessPolicies", operationId: "accesscontextmanager.accessPolicies.create" },
  { method: "GET", path: "/v1/services", operationId: "accesscontextmanager.services.list" },
  { method: "GET", path: "/v1/services/{name}", operationId: "accesscontextmanager.services.get" },
  { method: "DELETE", path: "/v1/{name}", operationId: "accesscontextmanager.organizations.gcpUserAccessBindings.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "accesscontextmanager.organizations.gcpUserAccessBindings.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "accesscontextmanager.organizations.gcpUserAccessBindings.patch" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "accesscontextmanager.operations.cancel" },
  { method: "GET", path: "/v1/{parent}/accessLevels", operationId: "accesscontextmanager.accessPolicies.accessLevels.list" },
  {
    method: "POST",
    path: "/v1/{parent}/accessLevels",
    operationId: "accesscontextmanager.accessPolicies.accessLevels.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/accessLevels:replaceAll",
    operationId: "accesscontextmanager.accessPolicies.accessLevels.replaceAll",
  },
  {
    method: "GET",
    path: "/v1/{parent}/authorizedOrgsDescs",
    operationId: "accesscontextmanager.accessPolicies.authorizedOrgsDescs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/authorizedOrgsDescs",
    operationId: "accesscontextmanager.accessPolicies.authorizedOrgsDescs.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/gcpUserAccessBindings",
    operationId: "accesscontextmanager.organizations.gcpUserAccessBindings.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/gcpUserAccessBindings",
    operationId: "accesscontextmanager.organizations.gcpUserAccessBindings.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/servicePerimeters",
    operationId: "accesscontextmanager.accessPolicies.servicePerimeters.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/servicePerimeters",
    operationId: "accesscontextmanager.accessPolicies.servicePerimeters.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/servicePerimeters:commit",
    operationId: "accesscontextmanager.accessPolicies.servicePerimeters.commit",
  },
  {
    method: "POST",
    path: "/v1/{parent}/servicePerimeters:replaceAll",
    operationId: "accesscontextmanager.accessPolicies.servicePerimeters.replaceAll",
  },
  { method: "POST", path: "/v1/{resource}:getIamPolicy", operationId: "accesscontextmanager.accessPolicies.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "accesscontextmanager.accessPolicies.setIamPolicy" },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "accesscontextmanager.accessPolicies.servicePerimeters.testIamPermissions",
  },
];
