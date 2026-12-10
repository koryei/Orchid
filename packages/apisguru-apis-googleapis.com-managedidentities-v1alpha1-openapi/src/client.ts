/**
 * Zero-dependency TypeScript SDK for the Managed Service for Microsoft Active
 * Directory API (v1alpha1), generated from
 * `specs/valid/apisguru-apis-googleapis.com-managedidentities-v1alpha1-openapi.json`.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Constructor options for {@link ManagedIdentitiesClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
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

/** The API root taken from the OpenAPI `servers` entry. */
const DEFAULT_BASE_URL = "https://managedidentities.googleapis.com";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1alpha1/{domain}:checkMigrationPermission", operationId: "managedidentities.projects.locations.global.domains.checkMigrationPermission" },
  { method: "POST", path: "/v1alpha1/{domain}:disableMigration", operationId: "managedidentities.projects.locations.global.domains.disableMigration" },
  { method: "POST", path: "/v1alpha1/{domain}:domainJoinMachine", operationId: "managedidentities.projects.locations.global.domains.domainJoinMachine" },
  { method: "POST", path: "/v1alpha1/{domain}:enableMigration", operationId: "managedidentities.projects.locations.global.domains.enableMigration" },
  { method: "POST", path: "/v1alpha1/{domain}:extendSchema", operationId: "managedidentities.projects.locations.global.domains.extendSchema" },
  { method: "DELETE", path: "/v1alpha1/{name}", operationId: "managedidentities.projects.locations.global.peerings.delete" },
  { method: "GET", path: "/v1alpha1/{name}", operationId: "managedidentities.projects.locations.global.peerings.get" },
  { method: "PATCH", path: "/v1alpha1/{name}", operationId: "managedidentities.projects.locations.global.peerings.patch" },
  { method: "GET", path: "/v1alpha1/{name}/ldapssettings", operationId: "managedidentities.projects.locations.global.domains.getLdapssettings" },
  { method: "PATCH", path: "/v1alpha1/{name}/ldapssettings", operationId: "managedidentities.projects.locations.global.domains.updateLdapssettings" },
  { method: "GET", path: "/v1alpha1/{name}/locations", operationId: "managedidentities.projects.locations.list" },
  { method: "GET", path: "/v1alpha1/{name}/operations", operationId: "managedidentities.projects.locations.global.operations.list" },
  { method: "POST", path: "/v1alpha1/{name}:attachTrust", operationId: "managedidentities.projects.locations.global.domains.attachTrust" },
  { method: "POST", path: "/v1alpha1/{name}:cancel", operationId: "managedidentities.projects.locations.global.operations.cancel" },
  { method: "POST", path: "/v1alpha1/{name}:detachTrust", operationId: "managedidentities.projects.locations.global.domains.detachTrust" },
  { method: "POST", path: "/v1alpha1/{name}:reconfigureTrust", operationId: "managedidentities.projects.locations.global.domains.reconfigureTrust" },
  { method: "POST", path: "/v1alpha1/{name}:resetAdminPassword", operationId: "managedidentities.projects.locations.global.domains.resetAdminPassword" },
  { method: "POST", path: "/v1alpha1/{name}:restore", operationId: "managedidentities.projects.locations.global.domains.restore" },
  { method: "POST", path: "/v1alpha1/{name}:validateTrust", operationId: "managedidentities.projects.locations.global.domains.validateTrust" },
  { method: "GET", path: "/v1alpha1/{parent}/backups", operationId: "managedidentities.projects.locations.global.domains.backups.list" },
  { method: "POST", path: "/v1alpha1/{parent}/backups", operationId: "managedidentities.projects.locations.global.domains.backups.create" },
  { method: "GET", path: "/v1alpha1/{parent}/domains", operationId: "managedidentities.projects.locations.global.domains.list" },
  { method: "POST", path: "/v1alpha1/{parent}/domains", operationId: "managedidentities.projects.locations.global.domains.create" },
  { method: "GET", path: "/v1alpha1/{parent}/peerings", operationId: "managedidentities.projects.locations.global.peerings.list" },
  { method: "POST", path: "/v1alpha1/{parent}/peerings", operationId: "managedidentities.projects.locations.global.peerings.create" },
  { method: "GET", path: "/v1alpha1/{parent}/sqlIntegrations", operationId: "managedidentities.projects.locations.global.domains.sqlIntegrations.list" },
  { method: "GET", path: "/v1alpha1/{resource}:getIamPolicy", operationId: "managedidentities.projects.locations.global.peerings.getIamPolicy" },
  { method: "POST", path: "/v1alpha1/{resource}:setIamPolicy", operationId: "managedidentities.projects.locations.global.peerings.setIamPolicy" },
  { method: "POST", path: "/v1alpha1/{resource}:testIamPermissions", operationId: "managedidentities.projects.locations.global.peerings.testIamPermissions" },
];

/** Long-running operation envelope (`google.longrunning.Operation`). */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: Status;
}

/** `google.rpc.Status` error model. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A generic empty message. */
export interface Empty extends JsonObject {
  [key: string]: unknown;
}

/** Response of `domains.checkMigrationPermission`. */
export interface CheckMigrationPermissionResponse {
  state?: "STATE_UNSPECIFIED" | "DISABLED" | "ENABLED" | "NEEDS_MAINTENANCE";
  onpremDomains?: OnPremDomainSidDetails[];
}

/** SID filtering details for an on-prem domain. */
export interface OnPremDomainSidDetails {
  name?: string;
  sidFilteringState?: "SID_FILTERING_STATE_UNSPECIFIED" | "ENABLED" | "DISABLED";
}

/** Response of `domains.domainJoinMachine`. */
export interface DomainJoinMachineResponse {
  domainJoinBlob?: string;
}

/** Response of `domains.resetAdminPassword`. */
export interface ResetAdminPasswordResponse {
  password?: string;
}

/** A Managed Microsoft AD backup. */
export interface Backup {
  name?: string;
  description?: string;
  labels?: Record<string, string>;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "ACTIVE" | "FAILED" | "DELETING";
  statusMessage?: string;
  type?: "TYPE_UNSPECIFIED" | "ON_DEMAND" | "SCHEDULED" | "SCHEMA_EXTENSION";
  createTime?: string;
  updateTime?: string;
}

/** A Managed Microsoft AD domain. */
export interface Domain {
  name?: string;
  fqdn?: string;
  labels?: Record<string, string>;
  locations?: string[];
  authorizedNetworks?: string[];
  reservedIpRange?: string;
  managedIdentitiesAdminName?: string;
  auditLogsEnabled?: boolean;
  state?: string;
  statusMessage?: string;
  trusts?: Trust[];
  createTime?: string;
  updateTime?: string;
}

/** A domain trust relationship. */
export interface Trust {
  targetDomainName?: string;
  targetDnsIpAddresses?: string[];
  trustDirection?: "TRUST_DIRECTION_UNSPECIFIED" | "INBOUND" | "OUTBOUND" | "BIDIRECTIONAL";
  trustHandshakeSecret?: string;
  trustType?: "TRUST_TYPE_UNSPECIFIED" | "FOREST" | "EXTERNAL";
  selectiveAuthentication?: boolean;
  state?: string;
  stateDescription?: string;
  createTime?: string;
  updateTime?: string;
  lastKnownTrustConnectedHeartbeatTime?: string;
}

/** A Managed Microsoft AD peering. */
export interface Peering {
  name?: string;
  authorizedNetwork?: string;
  domainResource?: string;
  labels?: Record<string, string>;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "CONNECTED" | "DISCONNECTED" | "DELETING";
  statusMessage?: string;
  createTime?: string;
  updateTime?: string;
}

/** LDAPS settings of a domain. */
export interface LdapsSettings {
  name?: string;
  certificate?: Certificate;
  certificatePassword?: string;
  certificatePfx?: string;
  state?: "STATE_UNSPECIFIED" | "UPDATING" | "ACTIVE" | "FAILED";
  updateTime?: string;
}

/** Certificate used to configure LDAPS. */
export interface Certificate {
  subject?: string;
  subjectAlternativeName?: string[];
  thumbprint?: string;
  expireTime?: string;
  issuingCertificate?: Certificate;
}

/** An SQL instance integrated with AD. */
export interface SqlIntegration {
  name?: string;
  sqlInstance?: string;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "DELETING" | "READY";
  createTime?: string;
  updateTime?: string;
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Response of `projects.locations.list`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of `operations.list`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Response of `backups.list`. */
export interface ListBackupsResponse {
  backups?: Backup[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response of `domains.list`. */
export interface ListDomainsResponse {
  domains?: Domain[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response of `peerings.list`. */
export interface ListPeeringsResponse {
  peerings?: Peering[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response of `sqlIntegrations.list`. */
export interface ListSqlIntegrationsResponse {
  sqlIntegrations?: SqlIntegration[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** An IAM policy. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  etag?: string;
}

/** One IAM role binding. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** A Common Expression Language expression. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Response of `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Percent-encode a resource-name path parameter segment by segment so that
 * legitimate nested resource names (`projects/p/locations/global`) keep their
 * separators while traversal, control characters and empty segments are
 * rejected.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  return segments
    .map((segment) => {
      if (segment.length === 0 || DOT_SEGMENT.test(segment)) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Managed Service for Microsoft Active Directory API.
 *
 * Every method accepts {@link RequestOptions} carrying the query string, the
 * JSON body and an optional abort signal.
 *
 * @example
 * const client = new ManagedIdentitiesClient({ accessToken });
 * const domains = await client.listDomains("projects/demo/locations/global");
 */
export class ManagedIdentitiesClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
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
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id with path, query and body inputs. */
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** Low-level request helper used by {@link call} and the typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);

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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.status);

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

    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private invoke<T>(
    operationId: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<T> {
    return this.call<T>(operationId, {
      path: pathParams,
      query: options.query,
      body: options.body,
      signal: options.signal,
    });
  }

  /** `POST /v1alpha1/{domain}:checkMigrationPermission`. */
  checkMigrationPermission(domain: string, options: RequestOptions = {}): Promise<CheckMigrationPermissionResponse> {
    return this.invoke<CheckMigrationPermissionResponse>("managedidentities.projects.locations.global.domains.checkMigrationPermission", { domain }, options);
  }

  /** `POST /v1alpha1/{domain}:disableMigration`. */
  disableMigration(domain: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.disableMigration", { domain }, options);
  }

  /** `POST /v1alpha1/{domain}:domainJoinMachine`. */
  domainJoinMachine(domain: string, options: RequestOptions = {}): Promise<DomainJoinMachineResponse> {
    return this.invoke<DomainJoinMachineResponse>("managedidentities.projects.locations.global.domains.domainJoinMachine", { domain }, options);
  }

  /** `POST /v1alpha1/{domain}:enableMigration`. */
  enableMigration(domain: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.enableMigration", { domain }, options);
  }

  /** `POST /v1alpha1/{domain}:extendSchema`. */
  extendSchema(domain: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.extendSchema", { domain }, options);
  }

  /** `DELETE /v1alpha1/{name}` (deletes a peering). */
  deletePeering(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.peerings.delete", { name }, options);
  }

  /** `GET /v1alpha1/{name}` (gets a peering). */
  getPeering(name: string, options: RequestOptions = {}): Promise<Peering> {
    return this.invoke<Peering>("managedidentities.projects.locations.global.peerings.get", { name }, options);
  }

  /** `PATCH /v1alpha1/{name}` (updates peering labels). */
  patchPeering(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.peerings.patch", { name }, options);
  }

  /** `GET /v1alpha1/{name}/ldapssettings`. */
  getLdapsSettings(name: string, options: RequestOptions = {}): Promise<LdapsSettings> {
    return this.invoke<LdapsSettings>("managedidentities.projects.locations.global.domains.getLdapssettings", { name }, options);
  }

  /** `PATCH /v1alpha1/{name}/ldapssettings`. */
  updateLdapsSettings(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.updateLdapssettings", { name }, options);
  }

  /** `GET /v1alpha1/{name}/locations`. */
  listLocations(name: string, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.invoke<ListLocationsResponse>("managedidentities.projects.locations.list", { name }, options);
  }

  /** `GET /v1alpha1/{name}/operations`. */
  listOperations(name: string, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.invoke<ListOperationsResponse>("managedidentities.projects.locations.global.operations.list", { name }, options);
  }

  /** `POST /v1alpha1/{name}:attachTrust`. */
  attachTrust(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.attachTrust", { name }, options);
  }

  /** `POST /v1alpha1/{name}:cancel`. */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.invoke<Empty>("managedidentities.projects.locations.global.operations.cancel", { name }, options);
  }

  /** `POST /v1alpha1/{name}:detachTrust`. */
  detachTrust(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.detachTrust", { name }, options);
  }

  /** `POST /v1alpha1/{name}:reconfigureTrust`. */
  reconfigureTrust(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.reconfigureTrust", { name }, options);
  }

  /** `POST /v1alpha1/{name}:resetAdminPassword`. */
  resetAdminPassword(name: string, options: RequestOptions = {}): Promise<ResetAdminPasswordResponse> {
    return this.invoke<ResetAdminPasswordResponse>("managedidentities.projects.locations.global.domains.resetAdminPassword", { name }, options);
  }

  /** `POST /v1alpha1/{name}:restore`. */
  restoreDomain(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.restore", { name }, options);
  }

  /** `POST /v1alpha1/{name}:validateTrust`. */
  validateTrust(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.validateTrust", { name }, options);
  }

  /** `GET /v1alpha1/{parent}/backups`. */
  listBackups(parent: string, options: RequestOptions = {}): Promise<ListBackupsResponse> {
    return this.invoke<ListBackupsResponse>("managedidentities.projects.locations.global.domains.backups.list", { parent }, options);
  }

  /** `POST /v1alpha1/{parent}/backups`. */
  createBackup(parent: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.backups.create", { parent }, options);
  }

  /** `GET /v1alpha1/{parent}/domains`. */
  listDomains(parent: string, options: RequestOptions = {}): Promise<ListDomainsResponse> {
    return this.invoke<ListDomainsResponse>("managedidentities.projects.locations.global.domains.list", { parent }, options);
  }

  /** `POST /v1alpha1/{parent}/domains`. */
  createDomain(parent: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.domains.create", { parent }, options);
  }

  /** `GET /v1alpha1/{parent}/peerings`. */
  listPeerings(parent: string, options: RequestOptions = {}): Promise<ListPeeringsResponse> {
    return this.invoke<ListPeeringsResponse>("managedidentities.projects.locations.global.peerings.list", { parent }, options);
  }

  /** `POST /v1alpha1/{parent}/peerings`. */
  createPeering(parent: string, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>("managedidentities.projects.locations.global.peerings.create", { parent }, options);
  }

  /** `GET /v1alpha1/{parent}/sqlIntegrations`. */
  listSqlIntegrations(parent: string, options: RequestOptions = {}): Promise<ListSqlIntegrationsResponse> {
    return this.invoke<ListSqlIntegrationsResponse>("managedidentities.projects.locations.global.domains.sqlIntegrations.list", { parent }, options);
  }

  /** `GET /v1alpha1/{resource}:getIamPolicy`. */
  getIamPolicy(resource: string, options: RequestOptions = {}): Promise<Policy> {
    return this.invoke<Policy>("managedidentities.projects.locations.global.peerings.getIamPolicy", { resource }, options);
  }

  /** `POST /v1alpha1/{resource}:setIamPolicy`. */
  setIamPolicy(resource: string, options: RequestOptions = {}): Promise<Policy> {
    return this.invoke<Policy>("managedidentities.projects.locations.global.peerings.setIamPolicy", { resource }, options);
  }

  /** `POST /v1alpha1/{resource}:testIamPermissions`. */
  testIamPermissions(resource: string, options: RequestOptions = {}): Promise<TestIamPermissionsResponse> {
    return this.invoke<TestIamPermissionsResponse>("managedidentities.projects.locations.global.peerings.testIamPermissions", { resource }, options);
  }
}

/** Convenience factory mirroring `new ManagedIdentitiesClient(options)`. */
export function createClient(options: ClientOptions = {}): ManagedIdentitiesClient {
  return new ManagedIdentitiesClient(options);
}
