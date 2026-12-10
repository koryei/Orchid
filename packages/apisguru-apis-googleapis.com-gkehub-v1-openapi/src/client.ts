/**
 * Zero-dependency TypeScript SDK for the GKE Hub API
 * (`apisguru-apis-googleapis.com-gkehub-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Requests are sent to the first server of the OpenAPI document,
 * `https://gkehub.googleapis.com/`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "gkehub.projects.locations.scopes.rbacrolebindings.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "gkehub.projects.locations.scopes.rbacrolebindings.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "gkehub.projects.locations.scopes.rbacrolebindings.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "gkehub.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "gkehub.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "gkehub.projects.locations.operations.cancel" },
  {
    method: "GET",
    path: "/v1/{name}:generateConnectManifest",
    operationId: "gkehub.projects.locations.memberships.generateConnectManifest",
  },
  { method: "GET", path: "/v1/{parent}/bindings", operationId: "gkehub.projects.locations.memberships.bindings.list" },
  {
    method: "POST",
    path: "/v1/{parent}/bindings",
    operationId: "gkehub.projects.locations.memberships.bindings.create",
  },
  { method: "GET", path: "/v1/{parent}/features", operationId: "gkehub.projects.locations.features.list" },
  { method: "POST", path: "/v1/{parent}/features", operationId: "gkehub.projects.locations.features.create" },
  { method: "GET", path: "/v1/{parent}/fleets", operationId: "gkehub.projects.locations.fleets.list" },
  { method: "POST", path: "/v1/{parent}/fleets", operationId: "gkehub.projects.locations.fleets.create" },
  { method: "GET", path: "/v1/{parent}/memberships", operationId: "gkehub.projects.locations.memberships.list" },
  { method: "POST", path: "/v1/{parent}/memberships", operationId: "gkehub.projects.locations.memberships.create" },
  { method: "GET", path: "/v1/{parent}/namespaces", operationId: "gkehub.projects.locations.scopes.namespaces.list" },
  {
    method: "POST",
    path: "/v1/{parent}/namespaces",
    operationId: "gkehub.projects.locations.scopes.namespaces.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/rbacrolebindings",
    operationId: "gkehub.projects.locations.scopes.rbacrolebindings.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/rbacrolebindings",
    operationId: "gkehub.projects.locations.scopes.rbacrolebindings.create",
  },
  { method: "GET", path: "/v1/{parent}/scopes", operationId: "gkehub.projects.locations.scopes.list" },
  { method: "POST", path: "/v1/{parent}/scopes", operationId: "gkehub.projects.locations.scopes.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "gkehub.projects.locations.scopes.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "gkehub.projects.locations.scopes.setIamPolicy" },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "gkehub.projects.locations.scopes.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload accepted as a request body. */
export type JsonBody = Record<string, unknown>;

/** Constructor options for {@link GkeHubClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as a `Bearer` authorization header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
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

/** Common Google API system parameters available on every operation. */
export interface SystemParams {
  /** V1 error format (`1` or `2`). */
  "$.xgafv"?: string;
  /** OAuth access token as a query parameter. */
  access_token?: string;
  /** Data format for response (`json`, `media` or `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota user for server-side quota purposes. */
  quotaUser?: string;
  /** Upload protocol for media (`raw` or `multipart`). */
  upload_protocol?: string;
  /** Legacy upload protocol for media (`media` or `multipart`). */
  uploadType?: string;
}

/** Path parameters of `/v1/{name}` and `/v1/{name}:*` operations. */
export interface NameParams extends SystemParams {
  /** Resource name, e.g. `projects/p/locations/l/scopes/s/rbacrolebindings/r`. */
  name: string;
  /** If true, subresources of a Membership are deleted as well. */
  force?: boolean;
  /** A request ID to identify requests (UUID). */
  requestId?: string;
  /** Required for PATCH: the fields to be updated. */
  updateMask?: string;
  /** Filter to narrow down the listed locations or operations. */
  filter?: string;
  /** Maximum number of results to return. */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
  /** The image pull secret content for the registry, if not public. */
  imagePullSecretContent?: string;
  /** If true, generate resources for upgrade only. */
  isUpgrade?: boolean;
  /** Namespace for GKE Connect agent resources. */
  namespace?: string;
  /** URI of a proxy for the connect agent. */
  proxy?: string;
  /** The registry to fetch the connect agent image from. */
  registry?: string;
  /** The Connect agent version to use. */
  version?: string;
}

/** Path parameters of `/v1/{parent}/*` operations. */
export interface ParentParams extends SystemParams {
  /** Parent resource name, e.g. `projects/p/locations/l`. */
  parent: string;
  /** Filter expression (AIP-160) for listings. */
  filter?: string;
  /** One or more fields to sort the output by. */
  orderBy?: string;
  /** Maximum number of results to return. */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
  /** The ID to use for the MembershipBinding. */
  membershipBindingId?: string;
  /** The ID of the feature to create. */
  featureId?: string;
  /** A request ID to identify requests (UUID). */
  requestId?: string;
  /** Client chosen ID for the membership. */
  membershipId?: string;
  /** Client chosen ID for the Namespace. */
  scopeNamespaceId?: string;
  /** Client chosen ID for the RBACRoleBinding. */
  rbacrolebindingId?: string;
  /** Client chosen ID for the Scope. */
  scopeId?: string;
}

/** Path parameters of `/v1/{resource}:*` IAM operations. */
export interface ResourceParams extends SystemParams {
  /** The resource the policy applies to. */
  resource: string;
  /** Maximum policy version used to format the policy. */
  "options.requestedPolicyVersion"?: number;
}

/** Result of an operation: an Operation, Empty or a typed resource payload. */
export interface OperationResult {
  readonly [key: string]: unknown;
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

const DEFAULT_BASE_URL = "https://gkehub.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a resource name for use in a URL path.
 *
 * Slashes are kept (resource names are hierarchical) while each segment is
 * percent-encoded and `.`/`..` traversal segments are discarded.
 */
function encodeSegment(value: string): string {
  return value
    .split("/")
    .filter((segment) => segment !== "" && segment !== "." && segment !== "..")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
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

function toQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    out[key] = value;
  }
  return out;
}

function pick<In extends object>(source: In, keys: readonly string[]): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const key of keys) {
    const value = (source as Record<string, unknown>)[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Keys every path-level request accepts as query parameters. */
export const SYSTEM_QUERY_KEYS: readonly string[] = [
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
];

/**
 * Typed client for the GKE Hub API.
 *
 * @example
 * const client = new GkeHubClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const locations = await client.projectsLocationsList({ name: "projects/p" });
 */
export class GkeHubClient {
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
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (this.apiKey !== undefined && url.searchParams.get("key") === null) {
      url.searchParams.set("key", this.apiKey);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — deletes a Scope RBACRoleBinding. */
  projectsLocationsScopesRbacrolebindingsDelete(
    params: NameParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["force", "requestId"]),
    };
    return this.request<OperationResult>("DELETE", `/v1/${encodeSegment(params.name)}`, query, undefined, options);
  }

  /** `GET /v1/{name}` — returns a Scope RBACRoleBinding. */
  projectsLocationsScopesRbacrolebindingsGet(
    params: NameParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = pick(params, SYSTEM_QUERY_KEYS);
    return this.request<OperationResult>("GET", `/v1/${encodeSegment(params.name)}`, query, undefined, options);
  }

  /** `PATCH /v1/{name}` — updates a Scope RBACRoleBinding. */
  projectsLocationsScopesRbacrolebindingsPatch(
    params: NameParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["updateMask"]),
    };
    return this.request<OperationResult>("PATCH", `/v1/${encodeSegment(params.name)}`, query, body, options);
  }

  /** `GET /v1/{name}/locations` — lists supported locations. */
  projectsLocationsList(params: NameParams, options: RequestOptions = {}): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["filter", "pageSize", "pageToken"]),
    };
    return this.request<OperationResult>("GET", `/v1/${encodeSegment(params.name)}/locations`, query, undefined, options);
  }

  /** `GET /v1/{name}/operations` — lists long-running operations. */
  projectsLocationsOperationsList(params: NameParams, options: RequestOptions = {}): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["filter", "pageSize", "pageToken"]),
    };
    return this.request<OperationResult>(
      "GET",
      `/v1/${encodeSegment(params.name)}/operations`,
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  projectsLocationsOperationsCancel(
    params: NameParams,
    body?: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = pick(params, SYSTEM_QUERY_KEYS);
    return this.request<OperationResult>("POST", `/v1/${encodeSegment(params.name)}:cancel`, query, body, options);
  }

  /** `GET /v1/{name}:generateConnectManifest` — generates the GKE connect agent manifest. */
  projectsLocationsMembershipsGenerateConnectManifest(
    params: NameParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["imagePullSecretContent", "isUpgrade", "namespace", "proxy", "registry", "version"]),
    };
    return this.request<OperationResult>(
      "GET",
      `/v1/${encodeSegment(params.name)}:generateConnectManifest`,
      query,
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/bindings` — lists MembershipBindings. */
  projectsLocationsMembershipsBindingsList(params: ParentParams, options: RequestOptions = {}): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["filter", "pageSize", "pageToken"]),
    };
    return this.request<OperationResult>(
      "GET",
      `/v1/${encodeSegment(params.parent)}/bindings`,
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/bindings` — creates a MembershipBinding. */
  projectsLocationsMembershipsBindingsCreate(
    params: ParentParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["membershipBindingId"]),
    };
    return this.request<OperationResult>(
      "POST",
      `/v1/${encodeSegment(params.parent)}/bindings`,
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/features` — lists Features. */
  projectsLocationsFeaturesList(params: ParentParams, options: RequestOptions = {}): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["filter", "orderBy", "pageSize", "pageToken"]),
    };
    return this.request<OperationResult>(
      "GET",
      `/v1/${encodeSegment(params.parent)}/features`,
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/features` — adds a new Feature. */
  projectsLocationsFeaturesCreate(
    params: ParentParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["featureId", "requestId"]),
    };
    return this.request<OperationResult>(
      "POST",
      `/v1/${encodeSegment(params.parent)}/features`,
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/fleets` — lists fleets within an organization or project. */
  projectsLocationsFleetsList(params: ParentParams, options: RequestOptions = {}): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["pageSize", "pageToken"]),
    };
    return this.request<OperationResult>("GET", `/v1/${encodeSegment(params.parent)}/fleets`, query, undefined, options);
  }

  /** `POST /v1/{parent}/fleets` — creates a fleet. */
  projectsLocationsFleetsCreate(
    params: ParentParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = pick(params, SYSTEM_QUERY_KEYS);
    return this.request<OperationResult>(
      "POST",
      `/v1/${encodeSegment(params.parent)}/fleets`,
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/memberships` — lists Memberships. */
  projectsLocationsMembershipsList(params: ParentParams, options: RequestOptions = {}): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["filter", "orderBy", "pageSize", "pageToken"]),
    };
    return this.request<OperationResult>(
      "GET",
      `/v1/${encodeSegment(params.parent)}/memberships`,
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/memberships` — creates a new Membership. */
  projectsLocationsMembershipsCreate(
    params: ParentParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["membershipId", "requestId"]),
    };
    return this.request<OperationResult>(
      "POST",
      `/v1/${encodeSegment(params.parent)}/memberships`,
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/namespaces` — lists fleet namespaces. */
  projectsLocationsScopesNamespacesList(params: ParentParams, options: RequestOptions = {}): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["pageSize", "pageToken"]),
    };
    return this.request<OperationResult>(
      "GET",
      `/v1/${encodeSegment(params.parent)}/namespaces`,
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/namespaces` — creates a fleet namespace. */
  projectsLocationsScopesNamespacesCreate(
    params: ParentParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["scopeNamespaceId"]),
    };
    return this.request<OperationResult>(
      "POST",
      `/v1/${encodeSegment(params.parent)}/namespaces`,
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/rbacrolebindings` — lists all Scope RBACRoleBindings. */
  projectsLocationsScopesRbacrolebindingsList(
    params: ParentParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["pageSize", "pageToken"]),
    };
    return this.request<OperationResult>(
      "GET",
      `/v1/${encodeSegment(params.parent)}/rbacrolebindings`,
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/rbacrolebindings` — creates a Scope RBACRoleBinding. */
  projectsLocationsScopesRbacrolebindingsCreate(
    params: ParentParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["rbacrolebindingId"]),
    };
    return this.request<OperationResult>(
      "POST",
      `/v1/${encodeSegment(params.parent)}/rbacrolebindings`,
      query,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/scopes` — lists Scopes. */
  projectsLocationsScopesList(params: ParentParams, options: RequestOptions = {}): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["pageSize", "pageToken"]),
    };
    return this.request<OperationResult>("GET", `/v1/${encodeSegment(params.parent)}/scopes`, query, undefined, options);
  }

  /** `POST /v1/{parent}/scopes` — creates a Scope. */
  projectsLocationsScopesCreate(
    params: ParentParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["scopeId"]),
    };
    return this.request<OperationResult>(
      "POST",
      `/v1/${encodeSegment(params.parent)}/scopes`,
      query,
      body,
      options
    );
  }

  /** `GET /v1/{resource}:getIamPolicy` — gets the IAM policy for a resource. */
  projectsLocationsScopesGetIamPolicy(params: ResourceParams, options: RequestOptions = {}): Promise<OperationResult> {
    const query = {
      ...pick(params, SYSTEM_QUERY_KEYS),
      ...pick(params, ["options.requestedPolicyVersion"]),
    };
    return this.request<OperationResult>(
      "GET",
      `/v1/${encodeSegment(params.resource)}:getIamPolicy`,
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — sets the IAM policy on a resource. */
  projectsLocationsScopesSetIamPolicy(
    params: ResourceParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = pick(params, SYSTEM_QUERY_KEYS);
    return this.request<OperationResult>(
      "POST",
      `/v1/${encodeSegment(params.resource)}:setIamPolicy`,
      query,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` — returns permissions for a resource. */
  projectsLocationsScopesTestIamPermissions(
    params: ResourceParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const query = pick(params, SYSTEM_QUERY_KEYS);
    return this.request<OperationResult>(
      "POST",
      `/v1/${encodeSegment(params.resource)}:testIamPermissions`,
      query,
      body,
      options
    );
  }

  /** Dispatch an operation by its `METHOD path` OpenAPI key. */
  dispatch(
    endpoint: string,
    args: { pathParams?: Record<string, string>; query?: SystemParams; body?: JsonBody } = {},
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    const [method, rawPath] = endpoint.split(" ");
    if (!method || !rawPath) {
      throw new Error(`Invalid endpoint key: ${endpoint}`);
    }
    let path = rawPath;
    for (const [key, value] of Object.entries(args.pathParams ?? {})) {
      path = path.replace(`{${key}}`, encodeSegment(value));
    }
    if (/\{[^}]+\}/.test(path)) {
      throw new Error(`Missing path parameter for ${endpoint}`);
    }
    return this.request<OperationResult>(
      method.toUpperCase(),
      path,
      toQuery({ ...(args.query ?? {}) }),
      args.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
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
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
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

/** Convenience factory mirroring `new GkeHubClient(options)`. */
export function createClient(options: ClientOptions = {}): GkeHubClient {
  return new GkeHubClient(options);
}
