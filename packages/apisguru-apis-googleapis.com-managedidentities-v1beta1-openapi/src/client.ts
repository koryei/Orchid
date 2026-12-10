/**
 * Zero-dependency TypeScript SDK for the Managed Service for Microsoft Active
 * Directory API (v1beta1), generated from
 * `specs/valid/apisguru-apis-googleapis.com-managedidentities-v1beta1-openapi.json`.
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1beta1/{domain}:checkMigrationPermission", operationId: "managedidentities.projects.locations.global.domains.checkMigrationPermission" },
  { method: "POST", path: "/v1beta1/{domain}:disableMigration", operationId: "managedidentities.projects.locations.global.domains.disableMigration" },
  { method: "POST", path: "/v1beta1/{domain}:domainJoinMachine", operationId: "managedidentities.projects.locations.global.domains.domainJoinMachine" },
  { method: "POST", path: "/v1beta1/{domain}:enableMigration", operationId: "managedidentities.projects.locations.global.domains.enableMigration" },
  { method: "POST", path: "/v1beta1/{domain}:extendSchema", operationId: "managedidentities.projects.locations.global.domains.extendSchema" },
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "managedidentities.projects.locations.global.peerings.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "managedidentities.projects.locations.global.peerings.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "managedidentities.projects.locations.global.peerings.patch" },
  { method: "GET", path: "/v1beta1/{name}/ldapssettings", operationId: "managedidentities.projects.locations.global.domains.getLdapssettings" },
  { method: "PATCH", path: "/v1beta1/{name}/ldapssettings", operationId: "managedidentities.projects.locations.global.domains.updateLdapssettings" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "managedidentities.projects.locations.list" },
  { method: "POST", path: "/v1beta1/{name}:attachTrust", operationId: "managedidentities.projects.locations.global.domains.attachTrust" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "managedidentities.projects.locations.global.operations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:detachTrust", operationId: "managedidentities.projects.locations.global.domains.detachTrust" },
  { method: "POST", path: "/v1beta1/{name}:reconfigureTrust", operationId: "managedidentities.projects.locations.global.domains.reconfigureTrust" },
  { method: "POST", path: "/v1beta1/{name}:resetAdminPassword", operationId: "managedidentities.projects.locations.global.domains.resetAdminPassword" },
  { method: "POST", path: "/v1beta1/{name}:restore", operationId: "managedidentities.projects.locations.global.domains.restore" },
  { method: "POST", path: "/v1beta1/{name}:validateTrust", operationId: "managedidentities.projects.locations.global.domains.validateTrust" },
  { method: "GET", path: "/v1beta1/{parent}/backups", operationId: "managedidentities.projects.locations.global.domains.backups.list" },
  { method: "POST", path: "/v1beta1/{parent}/backups", operationId: "managedidentities.projects.locations.global.domains.backups.create" },
  { method: "GET", path: "/v1beta1/{parent}/domains", operationId: "managedidentities.projects.locations.global.domains.list" },
  { method: "POST", path: "/v1beta1/{parent}/domains", operationId: "managedidentities.projects.locations.global.domains.create" },
  { method: "GET", path: "/v1beta1/{parent}/peerings", operationId: "managedidentities.projects.locations.global.peerings.list" },
  { method: "POST", path: "/v1beta1/{parent}/peerings", operationId: "managedidentities.projects.locations.global.peerings.create" },
  { method: "GET", path: "/v1beta1/{parent}/sqlIntegrations", operationId: "managedidentities.projects.locations.global.domains.sqlIntegrations.list" },
  { method: "GET", path: "/v1beta1/{resource}:getIamPolicy", operationId: "managedidentities.projects.locations.global.peerings.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "managedidentities.projects.locations.global.peerings.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "managedidentities.projects.locations.global.peerings.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loosely typed JSON object as returned by the Managed AD API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** A JSON value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Represents a managed Microsoft Active Directory domain (`Domain`). */
export interface Domain extends JsonObject {
  readonly name?: string;
  readonly labels?: Record<string, string>;
  readonly authorizedNetworks?: readonly string[];
  readonly reservedIpRange?: string;
  readonly locations?: readonly string[];
  readonly admin?: string;
  readonly fqdn?: string;
  readonly state?: string;
  readonly statusMessage?: string;
  readonly auditLogsEnabled?: boolean;
  readonly trusts?: readonly Trust[];
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** Represents a relationship of trust between two domains (`Trust`). */
export interface Trust extends JsonObject {
  readonly targetDomainName?: string;
  readonly targetDnsIpAddresses?: readonly string[];
  readonly trustDirection?: string;
  readonly trustType?: string;
  readonly trustHandshakeSecret?: string;
  readonly selectiveAuthentication?: boolean;
  readonly state?: string;
  readonly stateDescription?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly lastTrustHeartbeatTime?: string;
}

/** Represents a Managed Microsoft Identities backup (`Backup`). */
export interface Backup extends JsonObject {
  readonly name?: string;
  readonly labels?: Record<string, string>;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly state?: string;
  readonly statusMessage?: string;
  readonly type?: string;
  readonly description?: string;
}

/** Represents a Managed Microsoft Identities Peering (`Peering`). */
export interface Peering extends JsonObject {
  readonly name?: string;
  readonly labels?: Record<string, string>;
  readonly authorizedNetwork?: string;
  readonly domainResource?: string;
  readonly state?: string;
  readonly statusMessage?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** LDAPS settings of a domain (`LDAPSSettings`). */
export interface LdapsSettings extends JsonObject {
  readonly name?: string;
  readonly certificate?: JsonObject;
  readonly certificatePassword?: string;
  readonly certificatePfx?: string;
  readonly state?: string;
  readonly updateTime?: string;
}

/** Represents the SQL instance integrated with AD (`SqlIntegration`). */
export interface SqlIntegration extends JsonObject {
  readonly name?: string;
  readonly sqlInstance?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly state?: string;
}

/** A resource that represents a Google Cloud location (`Location`). */
export interface Location extends JsonObject {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonObject;
}

/** This resource represents a long-running operation (`Operation`). */
export interface Operation extends JsonObject {
  readonly name?: string;
  readonly metadata?: JsonObject;
  readonly done?: boolean;
  readonly error?: JsonObject;
  readonly response?: JsonObject;
}

/** An Identity and Access Management policy (`Policy`). */
export interface Policy extends JsonObject {
  readonly version?: number;
  readonly bindings?: readonly JsonObject[];
  readonly etag?: string;
}

/** Permissions a caller holds on a resource. */
export interface TestIamPermissionsResponse extends JsonObject {
  readonly permissions?: readonly string[];
}

/** Generic paginated list envelope. */
export interface ListResponse<T> extends JsonObject {
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
  readonly [key: string]: unknown | T;
}

/** Constructor options for {@link ManagedIdentitiesClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Per-call options: optional query parameters and an abort signal. */
export interface CallOptions {
  /** Extra query-string parameters (e.g. `filter`, `pageSize`, `alt`). */
  readonly query?: Record<string, QueryValue>;
  /** Caller owned abort signal forwarded to the request. */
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

const DEFAULT_BASE_URL = "https://managedidentities.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(raw: PathValue): string {
  const value = String(raw);
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === ".." || segment.includes("\\")) {
        throw new Error(`Unsafe path parameter: ${value}`);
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
 * Typed client for the Managed Service for Microsoft Active Directory API.
 *
 * @example
 * const client = new ManagedIdentitiesClient();
 * const domains = await client.domainsList("projects/p/locations/global");
 */
export class ManagedIdentitiesClient {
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
      return encodePathValue(value);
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

  private async call<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    options: CallOptions,
    body?: unknown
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
        headers.set("Accept", "application/json");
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

  /** `POST /v1beta1/{domain}:checkMigrationPermission` */
  async checkMigrationPermission(domain: string, body: JsonObject = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v1beta1/{domain}:checkMigrationPermission", { domain }, options, body);
  }

  /** `POST /v1beta1/{domain}:disableMigration` */
  async disableMigration(domain: string, body: JsonObject = {}, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{domain}:disableMigration", { domain }, options, body);
  }

  /** `POST /v1beta1/{domain}:domainJoinMachine` */
  async domainJoinMachine(domain: string, body: JsonObject = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v1beta1/{domain}:domainJoinMachine", { domain }, options, body);
  }

  /** `POST /v1beta1/{domain}:enableMigration` */
  async enableMigration(domain: string, body: JsonObject = {}, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{domain}:enableMigration", { domain }, options, body);
  }

  /** `POST /v1beta1/{domain}:extendSchema` */
  async extendSchema(domain: string, body: JsonObject = {}, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{domain}:extendSchema", { domain }, options, body);
  }

  /** `DELETE /v1beta1/{name}` — deletes the identified Peering. */
  async peeringsDelete(name: string, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("DELETE", "/v1beta1/{name}", { name }, options);
  }

  /** `GET /v1beta1/{name}` — gets details of a single Peering. */
  async peeringsGet(name: string, options: CallOptions = {}): Promise<Peering> {
    return this.call<Peering>("GET", "/v1beta1/{name}", { name }, options);
  }

  /** `PATCH /v1beta1/{name}` — updates the labels for the specified Peering. */
  async peeringsPatch(name: string, body: Peering, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("PATCH", "/v1beta1/{name}", { name }, options, body);
  }

  /** `GET /v1beta1/{name}/ldapssettings` — gets the domain LDAPS settings. */
  async getLdapssettings(name: string, options: CallOptions = {}): Promise<LdapsSettings> {
    return this.call<LdapsSettings>("GET", "/v1beta1/{name}/ldapssettings", { name }, options);
  }

  /** `PATCH /v1beta1/{name}/ldapssettings` — patches a single LDAPS settings. */
  async updateLdapssettings(name: string, body: LdapsSettings, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("PATCH", "/v1beta1/{name}/ldapssettings", { name }, options, body);
  }

  /** `GET /v1beta1/{name}/locations` — lists supported locations. */
  async locationsList(name: string, options: CallOptions = {}): Promise<ListResponse<Location>> {
    return this.call<ListResponse<Location>>("GET", "/v1beta1/{name}/locations", { name }, options);
  }

  /** `POST /v1beta1/{name}:attachTrust` — adds an AD trust to a domain. */
  async attachTrust(name: string, body: JsonObject, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{name}:attachTrust", { name }, options, body);
  }

  /** `POST /v1beta1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async operationsCancel(name: string, body: JsonObject = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v1beta1/{name}:cancel", { name }, options, body);
  }

  /** `POST /v1beta1/{name}:detachTrust` — removes an AD trust. */
  async detachTrust(name: string, body: JsonObject, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{name}:detachTrust", { name }, options, body);
  }

  /** `POST /v1beta1/{name}:reconfigureTrust` — updates the DNS conditional forwarder. */
  async reconfigureTrust(name: string, body: JsonObject, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{name}:reconfigureTrust", { name }, options, body);
  }

  /** `POST /v1beta1/{name}:resetAdminPassword` — resets a domain administrator password. */
  async resetAdminPassword(name: string, body: JsonObject = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v1beta1/{name}:resetAdminPassword", { name }, options, body);
  }

  /** `POST /v1beta1/{name}:restore` — restores the domain mentioned in the request. */
  async restore(name: string, body: JsonObject, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{name}:restore", { name }, options, body);
  }

  /** `POST /v1beta1/{name}:validateTrust` — validates a trust state. */
  async validateTrust(name: string, body: JsonObject, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{name}:validateTrust", { name }, options, body);
  }

  /** `GET /v1beta1/{parent}/backups` — lists Backup in a given project. */
  async backupsList(parent: string, options: CallOptions = {}): Promise<ListResponse<Backup>> {
    return this.call<ListResponse<Backup>>("GET", "/v1beta1/{parent}/backups", { parent }, options);
  }

  /** `POST /v1beta1/{parent}/backups` — creates a Backup for a domain. */
  async backupsCreate(parent: string, body: Backup, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{parent}/backups", { parent }, options, body);
  }

  /** `GET /v1beta1/{parent}/domains` — lists domains in a project. */
  async domainsList(parent: string, options: CallOptions = {}): Promise<ListResponse<Domain>> {
    return this.call<ListResponse<Domain>>("GET", "/v1beta1/{parent}/domains", { parent }, options);
  }

  /** `POST /v1beta1/{parent}/domains` — creates a Microsoft AD domain. */
  async domainsCreate(parent: string, body: Domain, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{parent}/domains", { parent }, options, body);
  }

  /** `GET /v1beta1/{parent}/peerings` — lists Peerings in a given project. */
  async peeringsList(parent: string, options: CallOptions = {}): Promise<ListResponse<Peering>> {
    return this.call<ListResponse<Peering>>("GET", "/v1beta1/{parent}/peerings", { parent }, options);
  }

  /** `POST /v1beta1/{parent}/peerings` — creates a Peering for Managed AD instance. */
  async peeringsCreate(parent: string, body: Peering, options: CallOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{parent}/peerings", { parent }, options, body);
  }

  /** `GET /v1beta1/{parent}/sqlIntegrations` — lists SqlIntegrations in a given domain. */
  async sqlIntegrationsList(parent: string, options: CallOptions = {}): Promise<ListResponse<SqlIntegration>> {
    return this.call<ListResponse<SqlIntegration>>("GET", "/v1beta1/{parent}/sqlIntegrations", { parent }, options);
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` — gets the access control policy for a resource. */
  async getIamPolicy(resource: string, options: CallOptions = {}): Promise<Policy> {
    return this.call<Policy>("GET", "/v1beta1/{resource}:getIamPolicy", { resource }, options);
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` — sets the access control policy on a resource. */
  async setIamPolicy(resource: string, body: JsonObject, options: CallOptions = {}): Promise<Policy> {
    return this.call<Policy>("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, options, body);
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` — returns caller permissions on a resource. */
  async testIamPermissions(resource: string, body: JsonObject, options: CallOptions = {}): Promise<TestIamPermissionsResponse> {
    return this.call<TestIamPermissionsResponse>("POST", "/v1beta1/{resource}:testIamPermissions", { resource }, options, body);
  }
}

/** Convenience factory mirroring `new ManagedIdentitiesClient(options)`. */
export function createClient(options: ClientOptions = {}): ManagedIdentitiesClient {
  return new ManagedIdentitiesClient(options);
}
