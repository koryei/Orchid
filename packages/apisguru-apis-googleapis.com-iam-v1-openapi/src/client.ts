/**
 * Zero-dependency TypeScript SDK for the Identity and Access Management (IAM) API
 * (`apisguru-apis-googleapis.com-iam-v1-openapi`).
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
  { method: "POST", path: "/v1/iamPolicies:lintPolicy", operationId: "iam.iamPolicies.lintPolicy" },
  {
    method: "POST",
    path: "/v1/iamPolicies:queryAuditableServices",
    operationId: "iam.iamPolicies.queryAuditableServices",
  },
  {
    method: "POST",
    path: "/v1/permissions:queryTestablePermissions",
    operationId: "iam.permissions.queryTestablePermissions",
  },
  { method: "GET", path: "/v1/roles", operationId: "iam.roles.list" },
  { method: "POST", path: "/v1/roles:queryGrantableRoles", operationId: "iam.roles.queryGrantableRoles" },
  { method: "GET", path: "/v1/{location}/workforcePools", operationId: "iam.locations.workforcePools.list" },
  { method: "POST", path: "/v1/{location}/workforcePools", operationId: "iam.locations.workforcePools.create" },
  { method: "DELETE", path: "/v1/{name}", operationId: "iam.projects.serviceAccounts.keys.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "iam.roles.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "iam.projects.serviceAccounts.patch" },
  { method: "PUT", path: "/v1/{name}", operationId: "iam.projects.serviceAccounts.update" },
  { method: "GET", path: "/v1/{name}/keys", operationId: "iam.projects.serviceAccounts.keys.list" },
  { method: "POST", path: "/v1/{name}/keys", operationId: "iam.projects.serviceAccounts.keys.create" },
  { method: "POST", path: "/v1/{name}/keys:upload", operationId: "iam.projects.serviceAccounts.keys.upload" },
  { method: "GET", path: "/v1/{name}/serviceAccounts", operationId: "iam.projects.serviceAccounts.list" },
  { method: "POST", path: "/v1/{name}/serviceAccounts", operationId: "iam.projects.serviceAccounts.create" },
  { method: "POST", path: "/v1/{name}:disable", operationId: "iam.projects.serviceAccounts.keys.disable" },
  { method: "POST", path: "/v1/{name}:enable", operationId: "iam.projects.serviceAccounts.keys.enable" },
  { method: "POST", path: "/v1/{name}:signBlob", operationId: "iam.projects.serviceAccounts.signBlob" },
  { method: "POST", path: "/v1/{name}:signJwt", operationId: "iam.projects.serviceAccounts.signJwt" },
  { method: "POST", path: "/v1/{name}:undelete", operationId: "iam.projects.serviceAccounts.undelete" },
  {
    method: "GET",
    path: "/v1/{parent}/keys",
    operationId: "iam.projects.locations.workloadIdentityPools.providers.keys.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/keys",
    operationId: "iam.projects.locations.workloadIdentityPools.providers.keys.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/providers",
    operationId: "iam.projects.locations.workloadIdentityPools.providers.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/providers",
    operationId: "iam.projects.locations.workloadIdentityPools.providers.create",
  },
  { method: "GET", path: "/v1/{parent}/roles", operationId: "iam.projects.roles.list" },
  { method: "POST", path: "/v1/{parent}/roles", operationId: "iam.projects.roles.create" },
  {
    method: "GET",
    path: "/v1/{parent}/workloadIdentityPools",
    operationId: "iam.projects.locations.workloadIdentityPools.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/workloadIdentityPools",
    operationId: "iam.projects.locations.workloadIdentityPools.create",
  },
  {
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "iam.projects.serviceAccounts.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "iam.projects.serviceAccounts.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "iam.projects.serviceAccounts.testIamPermissions",
  },
];

/** Identifier of one operation, e.g. `iam.roles.list`. */
export type OperationId = string;

/** A JSON object with unknown shape (Google API messages). */
export type Json = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Path parameters substituted into a templated endpoint path. */
export type PathParams = Record<string, string | number>;

/** A `google.rpc.Status` error payload. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Json[];
}

/** A long-running operation envelope. */
export interface Operation {
  name?: string;
  metadata?: Json;
  done?: boolean;
  error?: Status;
  response?: Json;
}

/** The generic empty message. */
export type Empty = Json;

/** A Common Expression Language expression. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** One role binding inside a policy. */
export interface Binding {
  role?: string;
  members?: readonly string[];
  condition?: Expr;
}

/** An IAM policy document. */
export interface Policy {
  version?: number;
  etag?: string;
  bindings?: readonly Binding[];
  auditConfigs?: readonly Json[];
}

/** A role definition (predefined or custom). */
export interface Role {
  name?: string;
  title?: string;
  description?: string;
  includedPermissions?: readonly string[];
  stage?: string;
  etag?: string;
  deleted?: boolean;
}

/** An IAM service account. */
export interface ServiceAccount {
  name?: string;
  projectId?: string;
  uniqueId?: string;
  email?: string;
  displayName?: string;
  etag?: string;
  description?: string;
  oauth2ClientId?: string;
  disabled?: boolean;
}

/** A service account key pair descriptor. */
export interface ServiceAccountKey {
  name?: string;
  privateKeyType?: string;
  keyAlgorithm?: string;
  privateKeyData?: string;
  publicKeyData?: string;
  validAfterTime?: string;
  validBeforeTime?: string;
  keyOrigin?: string;
  keyType?: string;
  disabled?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://iam.googleapis.com`. */
  baseUrl?: string;
  /** Optional OAuth access token sent as the `Authorization` header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

/** Parameters for the generic {@link OrchidClient.call} dispatcher. */
export interface CallParams extends RequestOptions {
  path?: PathParams;
  query?: Record<string, QueryValue>;
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://iam.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ENDPOINT_BY_ID = new Map<string, EndpointSpec>(SDK_ENDPOINTS.map((e) => [e.operationId, e]));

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

/**
 * Percent-encode one path segment while keeping `:` and `@`, which are legal
 * `pchar` characters and appear verbatim in Google resource names.
 */
function encodeSegment(segment: string): string {
  return encodeURIComponent(segment).replace(/%(?:3A|40)/gi, (match: string) => decodeURIComponent(match));
}

/**
 * Typed client for the IAM API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const roles = await client.listRoles({ parent: "" });
 */
export class OrchidClient {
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    let url: URL;
    try {
      url = new URL(`${base}${relative}`);
    } catch {
      throw new Error("Malformed request URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Resolve `{placeholder}` segments of an endpoint path.
   *
   * Google resource names are hierarchical (`projects/p/roles/r`), so `/`
   * separators are preserved while every other reserved character is escaped.
   */
  resolvePath(template: string, params: PathParams = {}): string {
    return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return String(value).split("/").map(encodeSegment).join("/");
    });
  }

  /** Dispatch any operation of {@link SDK_ENDPOINTS} by its `operationId`. */
  async call<T = unknown>(operationId: OperationId, params: CallParams = {}): Promise<T> {
    const endpoint = ENDPOINT_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const query: Record<string, QueryValue> = { ...params.query };
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    return this.request<T>(
      endpoint.method,
      this.resolvePath(endpoint.path, params.path),
      query,
      params.body,
      params
    );
  }

  /** `POST /v1/iamPolicies:lintPolicy` */
  lintPolicy(body: Json = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("iam.iamPolicies.lintPolicy", { body, ...options });
  }

  /** `POST /v1/iamPolicies:queryAuditableServices` */
  queryAuditableServices(body: Json = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("iam.iamPolicies.queryAuditableServices", { body, ...options });
  }

  /** `POST /v1/permissions:queryTestablePermissions` */
  queryTestablePermissions(body: Json = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("iam.permissions.queryTestablePermissions", { body, ...options });
  }

  /** `GET /v1/roles` */
  listRoles(
    params: {
      pageSize?: number;
      pageToken?: string;
      parent?: string;
      showDeleted?: boolean;
      view?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<{ roles?: readonly Role[]; nextPageToken?: string }> {
    return this.call("iam.roles.list", { query: params, ...options });
  }

  /** `POST /v1/roles:queryGrantableRoles` */
  queryGrantableRoles(body: Json = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("iam.roles.queryGrantableRoles", { body, ...options });
  }

  /** `GET /v1/{location}/workforcePools` */
  listWorkforcePools(
    location: string,
    params: { pageSize?: number; pageToken?: string; parent?: string; showDeleted?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.call<Json>("iam.locations.workforcePools.list", {
      path: { location },
      query: params,
      ...options,
    });
  }

  /** `POST /v1/{location}/workforcePools` */
  createWorkforcePool(
    location: string,
    body: Json = {},
    params: { workforcePoolId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("iam.locations.workforcePools.create", {
      path: { location },
      query: params,
      body,
      ...options,
    });
  }

  /** `DELETE /v1/{name}` */
  deleteServiceAccountKey(
    name: string,
    params: { etag?: string } = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.call<Empty>("iam.projects.serviceAccounts.keys.delete", {
      path: { name },
      query: params,
      ...options,
    });
  }

  /** `GET /v1/{name}` */
  getRole(name: string, params: { publicKeyType?: string } = {}, options: RequestOptions = {}): Promise<Role> {
    return this.call<Role>("iam.roles.get", { path: { name }, query: params, ...options });
  }

  /** `PATCH /v1/{name}` */
  patchServiceAccount(
    name: string,
    body: Json = {},
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<ServiceAccount> {
    return this.call<ServiceAccount>("iam.projects.serviceAccounts.patch", {
      path: { name },
      query: params,
      body,
      ...options,
    });
  }

  /** `PUT /v1/{name}` */
  updateServiceAccount(name: string, body: Json = {}, options: RequestOptions = {}): Promise<ServiceAccount> {
    return this.call<ServiceAccount>("iam.projects.serviceAccounts.update", {
      path: { name },
      body,
      ...options,
    });
  }

  /** `GET /v1/{name}/keys` */
  listServiceAccountKeys(
    name: string,
    params: { keyTypes?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<{ keys?: readonly ServiceAccountKey[] }> {
    return this.call("iam.projects.serviceAccounts.keys.list", {
      path: { name },
      query: params,
      ...options,
    });
  }

  /** `POST /v1/{name}/keys` */
  createServiceAccountKey(name: string, body: Json = {}, options: RequestOptions = {}): Promise<ServiceAccountKey> {
    return this.call<ServiceAccountKey>("iam.projects.serviceAccounts.keys.create", {
      path: { name },
      body,
      ...options,
    });
  }

  /** `POST /v1/{name}/keys:upload` */
  uploadServiceAccountKey(name: string, body: Json = {}, options: RequestOptions = {}): Promise<ServiceAccountKey> {
    return this.call<ServiceAccountKey>("iam.projects.serviceAccounts.keys.upload", {
      path: { name },
      body,
      ...options,
    });
  }

  /** `GET /v1/{name}/serviceAccounts` */
  listServiceAccounts(
    name: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<{ accounts?: readonly ServiceAccount[]; nextPageToken?: string }> {
    return this.call("iam.projects.serviceAccounts.list", {
      path: { name },
      query: params,
      ...options,
    });
  }

  /** `POST /v1/{name}/serviceAccounts` */
  createServiceAccount(name: string, body: Json = {}, options: RequestOptions = {}): Promise<ServiceAccount> {
    return this.call<ServiceAccount>("iam.projects.serviceAccounts.create", {
      path: { name },
      body,
      ...options,
    });
  }

  /** `POST /v1/{name}:disable` */
  disableServiceAccountKey(name: string, body: Json = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("iam.projects.serviceAccounts.keys.disable", {
      path: { name },
      body,
      ...options,
    });
  }

  /** `POST /v1/{name}:enable` */
  enableServiceAccountKey(name: string, body: Json = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("iam.projects.serviceAccounts.keys.enable", {
      path: { name },
      body,
      ...options,
    });
  }

  /** `POST /v1/{name}:signBlob` */
  signBlob(name: string, body: Json = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("iam.projects.serviceAccounts.signBlob", {
      path: { name },
      body,
      ...options,
    });
  }

  /** `POST /v1/{name}:signJwt` */
  signJwt(name: string, body: Json = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("iam.projects.serviceAccounts.signJwt", {
      path: { name },
      body,
      ...options,
    });
  }

  /** `POST /v1/{name}:undelete` */
  undeleteServiceAccount(name: string, body: Json = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("iam.projects.serviceAccounts.undelete", {
      path: { name },
      body,
      ...options,
    });
  }

  /** `GET /v1/{parent}/keys` */
  listWorkloadIdentityPoolProviderKeys(
    parent: string,
    params: { pageSize?: number; pageToken?: string; showDeleted?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.call<Json>("iam.projects.locations.workloadIdentityPools.providers.keys.list", {
      path: { parent },
      query: params,
      ...options,
    });
  }

  /** `POST /v1/{parent}/keys` */
  createWorkloadIdentityPoolProviderKey(
    parent: string,
    body: Json = {},
    params: { workloadIdentityPoolProviderKeyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("iam.projects.locations.workloadIdentityPools.providers.keys.create", {
      path: { parent },
      query: params,
      body,
      ...options,
    });
  }

  /** `GET /v1/{parent}/providers` */
  listWorkloadIdentityPoolProviders(
    parent: string,
    params: { pageSize?: number; pageToken?: string; showDeleted?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.call<Json>("iam.projects.locations.workloadIdentityPools.providers.list", {
      path: { parent },
      query: params,
      ...options,
    });
  }

  /** `POST /v1/{parent}/providers` */
  createWorkloadIdentityPoolProvider(
    parent: string,
    body: Json = {},
    params: { workloadIdentityPoolProviderId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("iam.projects.locations.workloadIdentityPools.providers.create", {
      path: { parent },
      query: params,
      body,
      ...options,
    });
  }

  /** `GET /v1/{parent}/roles` */
  listProjectRoles(
    parent: string,
    params: { pageSize?: number; pageToken?: string; showDeleted?: boolean; view?: string } = {},
    options: RequestOptions = {}
  ): Promise<{ roles?: readonly Role[]; nextPageToken?: string }> {
    return this.call("iam.projects.roles.list", { path: { parent }, query: params, ...options });
  }

  /** `POST /v1/{parent}/roles` */
  createProjectRole(parent: string, body: Json = {}, options: RequestOptions = {}): Promise<Role> {
    return this.call<Role>("iam.projects.roles.create", { path: { parent }, body, ...options });
  }

  /** `GET /v1/{parent}/workloadIdentityPools` */
  listWorkloadIdentityPools(
    parent: string,
    params: { pageSize?: number; pageToken?: string; showDeleted?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.call<Json>("iam.projects.locations.workloadIdentityPools.list", {
      path: { parent },
      query: params,
      ...options,
    });
  }

  /** `POST /v1/{parent}/workloadIdentityPools` */
  createWorkloadIdentityPool(
    parent: string,
    body: Json = {},
    params: { workloadIdentityPoolId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("iam.projects.locations.workloadIdentityPools.create", {
      path: { parent },
      query: params,
      body,
      ...options,
    });
  }

  /** `POST /v1/{resource}:getIamPolicy` */
  getIamPolicy(
    resource: string,
    body: Json = {},
    params: { "options.requestedPolicyVersion"?: number } = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.call<Policy>("iam.projects.serviceAccounts.getIamPolicy", {
      path: { resource },
      query: params,
      body,
      ...options,
    });
  }

  /** `POST /v1/{resource}:setIamPolicy` */
  setIamPolicy(resource: string, body: Json = {}, options: RequestOptions = {}): Promise<Policy> {
    return this.call<Policy>("iam.projects.serviceAccounts.setIamPolicy", {
      path: { resource },
      body,
      ...options,
    });
  }

  /** `POST /v1/{resource}:testIamPermissions` */
  testIamPermissions(
    resource: string,
    body: Json = {},
    options: RequestOptions = {}
  ): Promise<{ permissions?: readonly string[] }> {
    return this.call("iam.projects.serviceAccounts.testIamPermissions", {
      path: { resource },
      body,
      ...options,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
