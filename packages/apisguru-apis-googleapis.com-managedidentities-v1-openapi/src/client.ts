/**
 * Zero-dependency TypeScript SDK for the Managed Service for Microsoft Active Directory API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-managedidentities-v1-openapi.json`.
 */
import type {
  CheckMigrationPermissionResponse,
  DomainJoinMachineResponse,
  Empty,
  JsonBody,
  LdapsSettings,
  ListBackupsResponse,
  ListDomainsResponse,
  ListLocationsResponse,
  ListPeeringsResponse,
  ListSqlIntegrationsResponse,
  Operation,
  Peering,
  Policy,
  ResetAdminPasswordResponse,
  TestIamPermissionsResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ManagedIdentitiesClient}. */
export interface ManagedIdentitiesClientOptions {
  /** API root, defaults to `https://managedidentities.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth bearer token. Prefer {@link ManagedIdentitiesClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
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

/** Standard Google API system query parameters. */
export interface SystemParams {
  /** JSONP callback name. */
  callback?: string;
  /** V1 error format (`1` or `2`). */
  xgafv?: string;
  /** Data format for the response (`json`, `media` or `proto`). */
  alt?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Query parameters shared by collection listing endpoints. */
export interface ListParams extends SystemParams {
  /** Standard list filter. */
  filter?: string;
  /** Specifies the ordering of results. */
  orderBy?: string;
  /** Maximum number of items to return. */
  pageSize?: number;
  /** Page token returned by a previous list call. */
  pageToken?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ManagedIdentitiesApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ManagedIdentitiesApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://managedidentities.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a resource name used as a single path parameter.
 *
 * Google resource names contain slashes (`projects/p/locations/global/domains/d`),
 * so each segment is encoded independently while traversal segments are rejected.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === ".." || segment === "." || segment === "") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      if (segment.includes("\\") || segment.includes("%")) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

/** Converts {@link SystemParams} plus ad-hoc extras into a query record. */
function toQuery(
  params: SystemParams | undefined,
  extra?: Record<string, string | number | undefined>
): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {
    "$.xgafv": params?.xgafv,
    access_token: params?.accessToken,
    alt: params?.alt,
    callback: params?.callback,
    fields: params?.fields,
    key: params?.key,
    oauth_token: params?.oauthToken,
    prettyPrint: params?.prettyPrint,
    quotaUser: params?.quotaUser,
    upload_protocol: params?.uploadProtocol,
    uploadType: params?.uploadType,
  };
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      query[key] = value;
    }
  }
  return query;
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
  if (err instanceof ManagedIdentitiesApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Managed Service for Microsoft Active Directory API v1. */
export class ManagedIdentitiesClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ManagedIdentitiesClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ManagedIdentitiesApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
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
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ManagedIdentitiesApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- domain migration ----------------------------------------------------

  /** `POST /v1/{domain}:checkMigrationPermission` - Checks the state of DomainMigration. */
  checkMigrationPermission(
    domain: string,
    body?: JsonBody,
    params?: SystemParams
  ): Promise<CheckMigrationPermissionResponse> {
    return this.request<CheckMigrationPermissionResponse>("POST", "/v1/{domain}:checkMigrationPermission", {
      pathParams: { domain },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{domain}:disableMigration` - Disables Domain Migration. */
  disableMigration(domain: string, body?: JsonBody, params?: SystemParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{domain}:disableMigration", {
      pathParams: { domain },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{domain}:domainJoinMachine` - Joins a Compute Engine VM to the domain. */
  domainJoinMachine(
    domain: string,
    body?: JsonBody,
    params?: SystemParams
  ): Promise<DomainJoinMachineResponse> {
    return this.request<DomainJoinMachineResponse>("POST", "/v1/{domain}:domainJoinMachine", {
      pathParams: { domain },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{domain}:enableMigration` - Enables Domain Migration. */
  enableMigration(domain: string, body?: JsonBody, params?: SystemParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{domain}:enableMigration", {
      pathParams: { domain },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{domain}:extendSchema` - Extends the schema of a domain. */
  extendSchema(domain: string, body?: JsonBody, params?: SystemParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{domain}:extendSchema", {
      pathParams: { domain },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  // ---- peering -------------------------------------------------------------

  /** `DELETE /v1/{name}` - Deletes the identified Peering. */
  deletePeering(name: string, params?: SystemParams): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", {
      pathParams: { name },
      query: toQuery(params),
    });
  }

  /** `GET /v1/{name}` - Gets details of a single Peering. */
  getPeering(name: string, params?: ListParams): Promise<Peering> {
    return this.request<Peering>("GET", "/v1/{name}", {
      pathParams: { name },
      query: toQuery(params, {
        filter: params?.filter,
        pageSize: params?.pageSize,
        pageToken: params?.pageToken,
      }),
    });
  }

  /** `PATCH /v1/{name}` - Updates the labels for the specified Peering. */
  patchPeering(
    name: string,
    body?: JsonBody,
    params?: SystemParams & { updateMask?: string }
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: toQuery(params, { updateMask: params?.updateMask }),
      body: body ?? {},
    });
  }

  // ---- LDAPS settings ------------------------------------------------------

  /** `GET /v1/{name}/ldapssettings` - Gets the domain LDAPS settings. */
  getLdapsSettings(name: string, params?: SystemParams): Promise<LdapsSettings> {
    return this.request<LdapsSettings>("GET", "/v1/{name}/ldapssettings", {
      pathParams: { name },
      query: toQuery(params),
    });
  }

  /** `PATCH /v1/{name}/ldapssettings` - Patches a single LDAPS settings. */
  updateLdapsSettings(
    name: string,
    body?: JsonBody,
    params?: SystemParams & { updateMask?: string }
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}/ldapssettings", {
      pathParams: { name },
      query: toQuery(params, { updateMask: params?.updateMask }),
      body: body ?? {},
    });
  }

  // ---- locations -----------------------------------------------------------

  /** `GET /v1/{name}/locations` - Lists information about the supported locations. */
  listLocations(name: string, params?: ListParams): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", {
      pathParams: { name },
      query: toQuery(params, {
        filter: params?.filter,
        pageSize: params?.pageSize,
        pageToken: params?.pageToken,
      }),
    });
  }

  // ---- domain trust lifecycle ---------------------------------------------

  /** `POST /v1/{name}:attachTrust` - Adds an AD trust to a domain. */
  attachTrust(name: string, body?: JsonBody, params?: SystemParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:attachTrust", {
      pathParams: { name },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of a long-running operation. */
  cancelOperation(name: string, body?: JsonBody, params?: SystemParams): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", {
      pathParams: { name },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{name}:detachTrust` - Removes an AD trust. */
  detachTrust(name: string, body?: JsonBody, params?: SystemParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:detachTrust", {
      pathParams: { name },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{name}:reconfigureTrust` - Updates the DNS conditional forwarder. */
  reconfigureTrust(name: string, body?: JsonBody, params?: SystemParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:reconfigureTrust", {
      pathParams: { name },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{name}:resetAdminPassword` - Resets a domain administrator password. */
  resetAdminPassword(
    name: string,
    body?: JsonBody,
    params?: SystemParams
  ): Promise<ResetAdminPasswordResponse> {
    return this.request<ResetAdminPasswordResponse>("POST", "/v1/{name}:resetAdminPassword", {
      pathParams: { name },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{name}:restore` - Restores a domain backup. */
  restoreDomain(name: string, body?: JsonBody, params?: SystemParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:restore", {
      pathParams: { name },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{name}:validateTrust` - Validates the state of a trust. */
  validateTrust(name: string, body?: JsonBody, params?: SystemParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:validateTrust", {
      pathParams: { name },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  // ---- backups -------------------------------------------------------------

  /** `GET /v1/{parent}/backups` - Lists backups in a given project. */
  listBackups(parent: string, params?: ListParams): Promise<ListBackupsResponse> {
    return this.request<ListBackupsResponse>("GET", "/v1/{parent}/backups", {
      pathParams: { parent },
      query: toQuery(params, {
        filter: params?.filter,
        orderBy: params?.orderBy,
        pageSize: params?.pageSize,
        pageToken: params?.pageToken,
      }),
    });
  }

  /** `POST /v1/{parent}/backups` - Creates a Backup for a domain. */
  createBackup(
    parent: string,
    body?: JsonBody,
    params?: SystemParams & { backupId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/backups", {
      pathParams: { parent },
      query: toQuery(params, { backupId: params?.backupId }),
      body: body ?? {},
    });
  }

  // ---- domains -------------------------------------------------------------

  /** `GET /v1/{parent}/domains` - Lists domains in a project. */
  listDomains(parent: string, params?: ListParams): Promise<ListDomainsResponse> {
    return this.request<ListDomainsResponse>("GET", "/v1/{parent}/domains", {
      pathParams: { parent },
      query: toQuery(params, {
        filter: params?.filter,
        orderBy: params?.orderBy,
        pageSize: params?.pageSize,
        pageToken: params?.pageToken,
      }),
    });
  }

  /** `POST /v1/{parent}/domains` - Creates a Microsoft AD domain. */
  createDomain(
    parent: string,
    body?: JsonBody,
    params?: SystemParams & { domainName?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/domains", {
      pathParams: { parent },
      query: toQuery(params, { domainName: params?.domainName }),
      body: body ?? {},
    });
  }

  // ---- peerings collection -------------------------------------------------

  /** `GET /v1/{parent}/peerings` - Lists Peerings in a given project. */
  listPeerings(parent: string, params?: ListParams): Promise<ListPeeringsResponse> {
    return this.request<ListPeeringsResponse>("GET", "/v1/{parent}/peerings", {
      pathParams: { parent },
      query: toQuery(params, {
        filter: params?.filter,
        orderBy: params?.orderBy,
        pageSize: params?.pageSize,
        pageToken: params?.pageToken,
      }),
    });
  }

  /** `POST /v1/{parent}/peerings` - Creates a Peering for a Managed AD instance. */
  createPeering(
    parent: string,
    body?: JsonBody,
    params?: SystemParams & { peeringId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/peerings", {
      pathParams: { parent },
      query: toQuery(params, { peeringId: params?.peeringId }),
      body: body ?? {},
    });
  }

  // ---- SQL integrations ----------------------------------------------------

  /** `GET /v1/{parent}/sqlIntegrations` - Lists SQL integrations in a given domain. */
  listSqlIntegrations(parent: string, params?: ListParams): Promise<ListSqlIntegrationsResponse> {
    return this.request<ListSqlIntegrationsResponse>("GET", "/v1/{parent}/sqlIntegrations", {
      pathParams: { parent },
      query: toQuery(params, {
        filter: params?.filter,
        orderBy: params?.orderBy,
        pageSize: params?.pageSize,
        pageToken: params?.pageToken,
      }),
    });
  }

  // ---- IAM -----------------------------------------------------------------

  /** `GET /v1/{resource}:getIamPolicy` - Gets the access control policy for a resource. */
  getIamPolicy(
    resource: string,
    params?: SystemParams & { requestedPolicyVersion?: number }
  ): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query: toQuery(params, { "options.requestedPolicyVersion": params?.requestedPolicyVersion }),
    });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the access control policy on a resource. */
  setIamPolicy(resource: string, body?: JsonBody, params?: SystemParams): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", {
      pathParams: { resource },
      query: toQuery(params),
      body: body ?? {},
    });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns the permissions a caller has on a resource. */
  testIamPermissions(
    resource: string,
    body?: JsonBody,
    params?: SystemParams
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      query: toQuery(params),
      body: body ?? {},
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1/{domain}:checkMigrationPermission", operationId: "checkMigrationPermission" },
  { method: "POST", path: "/v1/{domain}:disableMigration", operationId: "disableMigration" },
  { method: "POST", path: "/v1/{domain}:domainJoinMachine", operationId: "domainJoinMachine" },
  { method: "POST", path: "/v1/{domain}:enableMigration", operationId: "enableMigration" },
  { method: "POST", path: "/v1/{domain}:extendSchema", operationId: "extendSchema" },
  { method: "DELETE", path: "/v1/{name}", operationId: "deletePeering" },
  { method: "GET", path: "/v1/{name}", operationId: "getPeering" },
  { method: "PATCH", path: "/v1/{name}", operationId: "patchPeering" },
  { method: "GET", path: "/v1/{name}/ldapssettings", operationId: "getLdapsSettings" },
  { method: "PATCH", path: "/v1/{name}/ldapssettings", operationId: "updateLdapsSettings" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "listLocations" },
  { method: "POST", path: "/v1/{name}:attachTrust", operationId: "attachTrust" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "cancelOperation" },
  { method: "POST", path: "/v1/{name}:detachTrust", operationId: "detachTrust" },
  { method: "POST", path: "/v1/{name}:reconfigureTrust", operationId: "reconfigureTrust" },
  { method: "POST", path: "/v1/{name}:resetAdminPassword", operationId: "resetAdminPassword" },
  { method: "POST", path: "/v1/{name}:restore", operationId: "restoreDomain" },
  { method: "POST", path: "/v1/{name}:validateTrust", operationId: "validateTrust" },
  { method: "GET", path: "/v1/{parent}/backups", operationId: "listBackups" },
  { method: "POST", path: "/v1/{parent}/backups", operationId: "createBackup" },
  { method: "GET", path: "/v1/{parent}/domains", operationId: "listDomains" },
  { method: "POST", path: "/v1/{parent}/domains", operationId: "createDomain" },
  { method: "GET", path: "/v1/{parent}/peerings", operationId: "listPeerings" },
  { method: "POST", path: "/v1/{parent}/peerings", operationId: "createPeering" },
  { method: "GET", path: "/v1/{parent}/sqlIntegrations", operationId: "listSqlIntegrations" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "testIamPermissions" },
];
