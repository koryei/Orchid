/**
 * Zero-dependency TypeScript SDK for the Google Admin SDK Directory API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} mirrors every `(METHOD, path)` operation of
 * `specs/valid/apisguru-apis-googleapis.com-admin-directory_v1-openapi.json`.
 */
import type {
  Alias,
  Aliases,
  Asp,
  Asps,
  BatchChangeChromeOsDeviceStatusRequest,
  BatchChangeChromeOsDeviceStatusResponse,
  BatchCreatePrintersRequest,
  BatchCreatePrintersResponse,
  BatchCreatePrintServersRequest,
  BatchCreatePrintServersResponse,
  BatchDeletePrintersRequest,
  BatchDeletePrintersResponse,
  BatchDeletePrintServersRequest,
  BatchDeletePrintServersResponse,
  Building,
  Buildings,
  CalendarResource,
  CalendarResources,
  Channel,
  ChromeOsDevice,
  ChromeOsDeviceAction,
  ChromeOsDevices,
  ChromeOsMoveDevicesToOu,
  Customer,
  DirectoryChromeosdevicesCommand,
  DirectoryChromeosdevicesIssueCommandRequest,
  DirectoryChromeosdevicesIssueCommandResponse,
  DomainAlias,
  DomainAliases,
  Domains,
  Domains2,
  Empty,
  Feature,
  FeatureRename,
  Features,
  Group,
  Groups,
  ListPrinterModelsResponse,
  ListPrintersResponse,
  ListPrintServersResponse,
  Member,
  Members,
  MembersHasMember,
  MobileDevice,
  MobileDeviceAction,
  MobileDevices,
  OrgUnit,
  OrgUnits,
  PrintServer,
  Printer,
  Privileges,
  Role,
  RoleAssignment,
  RoleAssignments,
  Roles,
  Schema,
  Schemas,
  Token,
  Tokens,
  User,
  UserMakeAdmin,
  UserPhoto,
  UserUndelete,
  Users,
  VerificationCodes,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Scalar query-parameter values; `undefined` entries are dropped. */
export type QueryValue = string | number | boolean | undefined;

/** Query string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Path template parameters keyed by their `{name}` placeholder. */
export type PathParams = Record<string, string | number | boolean>;

/** Per-request options accepted by {@link DirectoryClient.request}. */
export interface RequestOptions {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Configuration for {@link DirectoryClient}. */
export interface DirectoryClientOptions {
  /** API root, defaults to `https://admin.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 bearer token. */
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

/** Error thrown for any non-2xx response or transport failure. */
export class DirectoryApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DirectoryApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://admin.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a single path parameter. Slashes are preserved segment by segment
 * (Google resource names embed them) while empty, `.` and `..` segments are
 * rejected to block path traversal.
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
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the configured origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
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
  if (err instanceof DirectoryApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Typed client for the Google Admin SDK Directory API v1.
 *
 * ```ts
 * const client = new DirectoryClient({ token: process.env.GOOGLE_TOKEN });
 * const { users } = await client.usersList({ domain: "example.com" });
 * ```
 */
export class DirectoryClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: DirectoryClientOptions = {}) {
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
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof DirectoryApiError && err.retryAfterMs !== undefined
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
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new DirectoryApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Sends a request expecting an empty response body. */
  private async requestVoid(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(method, pathTemplate, opts);
  }

  // ---- chromeosdevices ----------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customerId}/devices/chromeos` - Retrieves a paginated list of Chrome OS devices. */
  chromeosList(
    customerId: string,
    query: {
      includeChildOrgunits?: boolean;
      maxResults?: number;
      orderBy?: string;
      orgUnitPath?: string;
      pageToken?: string;
      projection?: string;
      query?: string;
      sortOrder?: string;
    } = {}
  ): Promise<ChromeOsDevices> {
    return this.request("GET", "/admin/directory/v1/customer/{customerId}/devices/chromeos", {
      pathParams: { customerId },
      query,
    });
  }

  /** `POST /admin/directory/v1/customer/{customerId}/devices/chromeos/moveDevicesToOu` - Moves devices to an organizational unit. */
  async chromeosMoveDevicesToOu(
    customerId: string,
    orgUnitPath: string,
    body: ChromeOsMoveDevicesToOu
  ): Promise<void> {
    await this.requestVoid("POST", "/admin/directory/v1/customer/{customerId}/devices/chromeos/moveDevicesToOu", {
      pathParams: { customerId },
      query: { orgUnitPath },
      body,
    });
  }

  /** `GET /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}` - Retrieves a Chrome OS device. */
  chromeosGet(customerId: string, deviceId: string, query: { projection?: string } = {}): Promise<ChromeOsDevice> {
    return this.request("GET", "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}", {
      pathParams: { customerId, deviceId },
      query,
    });
  }

  /** `PATCH /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}` - Patches a device. */
  chromeosPatch(
    customerId: string,
    deviceId: string,
    body: ChromeOsDevice,
    query: { projection?: string } = {}
  ): Promise<ChromeOsDevice> {
    return this.request("PATCH", "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}", {
      pathParams: { customerId, deviceId },
      query,
      body,
    });
  }

  /** `PUT /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}` - Updates a device. */
  chromeosUpdate(
    customerId: string,
    deviceId: string,
    body: ChromeOsDevice,
    query: { projection?: string } = {}
  ): Promise<ChromeOsDevice> {
    return this.request("PUT", "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}", {
      pathParams: { customerId, deviceId },
      query,
      body,
    });
  }

  /** `GET .../chromeos/{deviceId}/commands/{commandId}` - Gets command data issued to a device. */
  commandsGet(customerId: string, deviceId: string, commandId: string): Promise<DirectoryChromeosdevicesCommand> {
    return this.request(
      "GET",
      "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}/commands/{commandId}",
      { pathParams: { customerId, deviceId, commandId } }
    );
  }

  /** `POST .../chromeos/{deviceId}:issueCommand` - Issues a command for the device to execute. */
  chromeosIssueCommand(
    customerId: string,
    deviceId: string,
    body: DirectoryChromeosdevicesIssueCommandRequest
  ): Promise<DirectoryChromeosdevicesIssueCommandResponse> {
    return this.request(
      "POST",
      "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}:issueCommand",
      { pathParams: { customerId, deviceId }, body }
    );
  }

  /** `POST .../chromeos/{resourceId}/action` - Takes an action that affects a Chrome OS device. */
  async chromeosAction(customerId: string, resourceId: string, body: ChromeOsDeviceAction): Promise<void> {
    await this.requestVoid(
      "POST",
      "/admin/directory/v1/customer/{customerId}/devices/chromeos/{resourceId}/action",
      { pathParams: { customerId, resourceId }, body }
    );
  }

  /** `POST .../chromeos:batchChangeStatus` - Changes the status of a batch of ChromeOS devices. */
  chromeosBatchChangeStatus(
    customerId: string,
    body: BatchChangeChromeOsDeviceStatusRequest
  ): Promise<BatchChangeChromeOsDeviceStatusResponse> {
    return this.request(
      "POST",
      "/admin/directory/v1/customer/{customerId}/devices/chromeos:batchChangeStatus",
      { pathParams: { customerId }, body }
    );
  }

  // ---- mobiledevices ------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customerId}/devices/mobile` - Retrieves a paginated list of mobile devices. */
  mobiledevicesList(
    customerId: string,
    query: {
      maxResults?: number;
      orderBy?: string;
      pageToken?: string;
      projection?: string;
      query?: string;
      sortOrder?: string;
    } = {}
  ): Promise<MobileDevices> {
    return this.request("GET", "/admin/directory/v1/customer/{customerId}/devices/mobile", {
      pathParams: { customerId },
      query,
    });
  }

  /** `DELETE /admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}` - Removes a mobile device. */
  async mobiledevicesDelete(customerId: string, resourceId: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}", {
      pathParams: { customerId, resourceId },
    });
  }

  /** `GET /admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}` - Retrieves a mobile device. */
  mobiledevicesGet(
    customerId: string,
    resourceId: string,
    query: { projection?: string } = {}
  ): Promise<MobileDevice> {
    return this.request("GET", "/admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}", {
      pathParams: { customerId, resourceId },
      query,
    });
  }

  /** `POST .../mobile/{resourceId}/action` - Takes an action that affects a mobile device. */
  async mobiledevicesAction(customerId: string, resourceId: string, body: MobileDeviceAction): Promise<void> {
    await this.requestVoid(
      "POST",
      "/admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}/action",
      { pathParams: { customerId, resourceId }, body }
    );
  }

  // ---- orgunits -----------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customerId}/orgunits` - Retrieves all organizational units. */
  orgunitsList(
    customerId: string,
    query: { orgUnitPath?: string; type?: string } = {}
  ): Promise<OrgUnits> {
    return this.request("GET", "/admin/directory/v1/customer/{customerId}/orgunits", {
      pathParams: { customerId },
      query,
    });
  }

  /** `POST /admin/directory/v1/customer/{customerId}/orgunits` - Adds an organizational unit. */
  orgunitsInsert(customerId: string, body: OrgUnit): Promise<OrgUnit> {
    return this.request("POST", "/admin/directory/v1/customer/{customerId}/orgunits", {
      pathParams: { customerId },
      body,
    });
  }

  /** `DELETE /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Removes an organizational unit. */
  async orgunitsDelete(customerId: string, orgUnitPath: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}", {
      pathParams: { customerId, orgUnitPath },
    });
  }

  /** `GET /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Retrieves an organizational unit. */
  orgunitsGet(customerId: string, orgUnitPath: string): Promise<OrgUnit> {
    return this.request("GET", "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}", {
      pathParams: { customerId, orgUnitPath },
    });
  }

  /** `PATCH /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Patches an organizational unit. */
  orgunitsPatch(customerId: string, orgUnitPath: string, body: OrgUnit): Promise<OrgUnit> {
    return this.request("PATCH", "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}", {
      pathParams: { customerId, orgUnitPath },
      body,
    });
  }

  /** `PUT /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Updates an organizational unit. */
  orgunitsUpdate(customerId: string, orgUnitPath: string, body: OrgUnit): Promise<OrgUnit> {
    return this.request("PUT", "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}", {
      pathParams: { customerId, orgUnitPath },
      body,
    });
  }

  // ---- schemas ------------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customerId}/schemas` - Retrieves all schemas for a customer. */
  schemasList(customerId: string): Promise<Schemas> {
    return this.request("GET", "/admin/directory/v1/customer/{customerId}/schemas", {
      pathParams: { customerId },
    });
  }

  /** `POST /admin/directory/v1/customer/{customerId}/schemas` - Creates a schema. */
  schemasInsert(customerId: string, body: Schema): Promise<Schema> {
    return this.request("POST", "/admin/directory/v1/customer/{customerId}/schemas", {
      pathParams: { customerId },
      body,
    });
  }

  /** `DELETE /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Deletes a schema. */
  async schemasDelete(customerId: string, schemaKey: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}", {
      pathParams: { customerId, schemaKey },
    });
  }

  /** `GET /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Retrieves a schema. */
  schemasGet(customerId: string, schemaKey: string): Promise<Schema> {
    return this.request("GET", "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}", {
      pathParams: { customerId, schemaKey },
    });
  }

  /** `PATCH /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Patches a schema. */
  schemasPatch(customerId: string, schemaKey: string, body: Schema): Promise<Schema> {
    return this.request("PATCH", "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}", {
      pathParams: { customerId, schemaKey },
      body,
    });
  }

  /** `PUT /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Updates a schema. */
  schemasUpdate(customerId: string, schemaKey: string, body: Schema): Promise<Schema> {
    return this.request("PUT", "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}", {
      pathParams: { customerId, schemaKey },
      body,
    });
  }

  // ---- domainAliases ------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/domainaliases` - Lists the domain aliases of the customer. */
  domainAliasesList(customer: string, query: { parentDomainName?: string } = {}): Promise<DomainAliases> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/domainaliases", {
      pathParams: { customer },
      query,
    });
  }

  /** `POST /admin/directory/v1/customer/{customer}/domainaliases` - Inserts a domain alias. */
  domainAliasesInsert(customer: string, body: DomainAlias): Promise<DomainAlias> {
    return this.request("POST", "/admin/directory/v1/customer/{customer}/domainaliases", {
      pathParams: { customer },
      body,
    });
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}` - Deletes a domain alias. */
  async domainAliasesDelete(customer: string, domainAliasName: string): Promise<void> {
    await this.requestVoid(
      "DELETE",
      "/admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}",
      { pathParams: { customer, domainAliasName } }
    );
  }

  /** `GET /admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}` - Retrieves a domain alias. */
  domainAliasesGet(customer: string, domainAliasName: string): Promise<DomainAlias> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}", {
      pathParams: { customer, domainAliasName },
    });
  }

  // ---- domains ------------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/domains` - Lists the domains of the customer. */
  domainsList(customer: string): Promise<Domains2> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/domains", {
      pathParams: { customer },
    });
  }

  /** `POST /admin/directory/v1/customer/{customer}/domains` - Inserts a domain of the customer. */
  domainsInsert(customer: string, body: Domains): Promise<Domains> {
    return this.request("POST", "/admin/directory/v1/customer/{customer}/domains", {
      pathParams: { customer },
      body,
    });
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/domains/{domainName}` - Deletes a domain. */
  async domainsDelete(customer: string, domainName: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/customer/{customer}/domains/{domainName}", {
      pathParams: { customer, domainName },
    });
  }

  /** `GET /admin/directory/v1/customer/{customer}/domains/{domainName}` - Retrieves a domain. */
  domainsGet(customer: string, domainName: string): Promise<Domains> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/domains/{domainName}", {
      pathParams: { customer, domainName },
    });
  }

  // ---- resources: buildings -----------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/resources/buildings` - Retrieves a list of buildings. */
  buildingsList(customer: string, query: { maxResults?: number; pageToken?: string } = {}): Promise<Buildings> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/resources/buildings", {
      pathParams: { customer },
      query,
    });
  }

  /** `POST /admin/directory/v1/customer/{customer}/resources/buildings` - Inserts a building. */
  buildingsInsert(
    customer: string,
    body: Building,
    query: { coordinatesSource?: string } = {}
  ): Promise<Building> {
    return this.request("POST", "/admin/directory/v1/customer/{customer}/resources/buildings", {
      pathParams: { customer },
      query,
      body,
    });
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Deletes a building. */
  async buildingsDelete(customer: string, buildingId: string): Promise<void> {
    await this.requestVoid(
      "DELETE",
      "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}",
      { pathParams: { customer, buildingId } }
    );
  }

  /** `GET /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Retrieves a building. */
  buildingsGet(customer: string, buildingId: string): Promise<Building> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}", {
      pathParams: { customer, buildingId },
    });
  }

  /** `PATCH /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Patches a building. */
  buildingsPatch(
    customer: string,
    buildingId: string,
    body: Building,
    query: { coordinatesSource?: string } = {}
  ): Promise<Building> {
    return this.request("PATCH", "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}", {
      pathParams: { customer, buildingId },
      query,
      body,
    });
  }

  /** `PUT /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Updates a building. */
  buildingsUpdate(
    customer: string,
    buildingId: string,
    body: Building,
    query: { coordinatesSource?: string } = {}
  ): Promise<Building> {
    return this.request("PUT", "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}", {
      pathParams: { customer, buildingId },
      query,
      body,
    });
  }

  // ---- resources: calendars -----------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/resources/calendars` - Retrieves a list of calendar resources. */
  calendarsList(
    customer: string,
    query: { maxResults?: number; orderBy?: string; pageToken?: string; query?: string } = {}
  ): Promise<CalendarResources> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/resources/calendars", {
      pathParams: { customer },
      query,
    });
  }

  /** `POST /admin/directory/v1/customer/{customer}/resources/calendars` - Inserts a calendar resource. */
  calendarsInsert(customer: string, body: CalendarResource): Promise<CalendarResource> {
    return this.request("POST", "/admin/directory/v1/customer/{customer}/resources/calendars", {
      pathParams: { customer },
      body,
    });
  }

  /** `DELETE .../resources/calendars/{calendarResourceId}` - Deletes a calendar resource. */
  async calendarsDelete(customer: string, calendarResourceId: string): Promise<void> {
    await this.requestVoid(
      "DELETE",
      "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}",
      { pathParams: { customer, calendarResourceId } }
    );
  }

  /** `GET .../resources/calendars/{calendarResourceId}` - Retrieves a calendar resource. */
  calendarsGet(customer: string, calendarResourceId: string): Promise<CalendarResource> {
    return this.request(
      "GET",
      "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}",
      { pathParams: { customer, calendarResourceId } }
    );
  }

  /** `PATCH .../resources/calendars/{calendarResourceId}` - Patches a calendar resource. */
  calendarsPatch(customer: string, calendarResourceId: string, body: CalendarResource): Promise<CalendarResource> {
    return this.request(
      "PATCH",
      "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}",
      { pathParams: { customer, calendarResourceId }, body }
    );
  }

  /** `PUT .../resources/calendars/{calendarResourceId}` - Updates a calendar resource. */
  calendarsUpdate(customer: string, calendarResourceId: string, body: CalendarResource): Promise<CalendarResource> {
    return this.request(
      "PUT",
      "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}",
      { pathParams: { customer, calendarResourceId }, body }
    );
  }

  // ---- resources: features ------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/resources/features` - Retrieves a list of features. */
  featuresList(customer: string, query: { maxResults?: number; pageToken?: string } = {}): Promise<Features> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/resources/features", {
      pathParams: { customer },
      query,
    });
  }

  /** `POST /admin/directory/v1/customer/{customer}/resources/features` - Inserts a feature. */
  featuresInsert(customer: string, body: Feature): Promise<Feature> {
    return this.request("POST", "/admin/directory/v1/customer/{customer}/resources/features", {
      pathParams: { customer },
      body,
    });
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Deletes a feature. */
  async featuresDelete(customer: string, featureKey: string): Promise<void> {
    await this.requestVoid(
      "DELETE",
      "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}",
      { pathParams: { customer, featureKey } }
    );
  }

  /** `GET /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Retrieves a feature. */
  featuresGet(customer: string, featureKey: string): Promise<Feature> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}", {
      pathParams: { customer, featureKey },
    });
  }

  /** `PATCH /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Patches a feature. */
  featuresPatch(customer: string, featureKey: string, body: Feature): Promise<Feature> {
    return this.request("PATCH", "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}", {
      pathParams: { customer, featureKey },
      body,
    });
  }

  /** `PUT /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Updates a feature. */
  featuresUpdate(customer: string, featureKey: string, body: Feature): Promise<Feature> {
    return this.request("PUT", "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}", {
      pathParams: { customer, featureKey },
      body,
    });
  }

  /** `POST .../resources/features/{oldName}/rename` - Renames a feature. */
  async featuresRename(customer: string, oldName: string, body: FeatureRename): Promise<void> {
    await this.requestVoid(
      "POST",
      "/admin/directory/v1/customer/{customer}/resources/features/{oldName}/rename",
      { pathParams: { customer, oldName }, body }
    );
  }

  // ---- roleAssignments ----------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/roleassignments` - Retrieves a paginated list of roleAssignments. */
  roleAssignmentsList(
    customer: string,
    query: {
      includeIndirectRoleAssignments?: boolean;
      maxResults?: number;
      pageToken?: string;
      roleId?: string;
      userKey?: string;
    } = {}
  ): Promise<RoleAssignments> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/roleassignments", {
      pathParams: { customer },
      query,
    });
  }

  /** `POST /admin/directory/v1/customer/{customer}/roleassignments` - Creates a role assignment. */
  roleAssignmentsInsert(customer: string, body: RoleAssignment): Promise<RoleAssignment> {
    return this.request("POST", "/admin/directory/v1/customer/{customer}/roleassignments", {
      pathParams: { customer },
      body,
    });
  }

  /** `DELETE .../roleassignments/{roleAssignmentId}` - Deletes a role assignment. */
  async roleAssignmentsDelete(customer: string, roleAssignmentId: string): Promise<void> {
    await this.requestVoid(
      "DELETE",
      "/admin/directory/v1/customer/{customer}/roleassignments/{roleAssignmentId}",
      { pathParams: { customer, roleAssignmentId } }
    );
  }

  /** `GET .../roleassignments/{roleAssignmentId}` - Retrieves a role assignment. */
  roleAssignmentsGet(customer: string, roleAssignmentId: string): Promise<RoleAssignment> {
    return this.request(
      "GET",
      "/admin/directory/v1/customer/{customer}/roleassignments/{roleAssignmentId}",
      { pathParams: { customer, roleAssignmentId } }
    );
  }

  // ---- roles --------------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/roles` - Retrieves a paginated list of all roles. */
  rolesList(
    customer: string,
    query: { maxResults?: number; pageToken?: string } = {}
  ): Promise<Roles> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/roles", {
      pathParams: { customer },
      query,
    });
  }

  /** `POST /admin/directory/v1/customer/{customer}/roles` - Creates a role. */
  rolesInsert(customer: string, body: Role): Promise<Role> {
    return this.request("POST", "/admin/directory/v1/customer/{customer}/roles", {
      pathParams: { customer },
      body,
    });
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/roles/{roleId}` - Deletes a role. */
  async rolesDelete(customer: string, roleId: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/customer/{customer}/roles/{roleId}", {
      pathParams: { customer, roleId },
    });
  }

  /** `GET /admin/directory/v1/customer/{customer}/roles/{roleId}` - Retrieves a role. */
  rolesGet(customer: string, roleId: string): Promise<Role> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/roles/{roleId}", {
      pathParams: { customer, roleId },
    });
  }

  /** `PATCH /admin/directory/v1/customer/{customer}/roles/{roleId}` - Patches a role. */
  rolesPatch(customer: string, roleId: string, body: Role): Promise<Role> {
    return this.request("PATCH", "/admin/directory/v1/customer/{customer}/roles/{roleId}", {
      pathParams: { customer, roleId },
      body,
    });
  }

  /** `PUT /admin/directory/v1/customer/{customer}/roles/{roleId}` - Updates a role. */
  rolesUpdate(customer: string, roleId: string, body: Role): Promise<Role> {
    return this.request("PUT", "/admin/directory/v1/customer/{customer}/roles/{roleId}", {
      pathParams: { customer, roleId },
      body,
    });
  }

  // ---- privileges ---------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/roles/ALL/privileges` - Retrieves all privileges for a customer. */
  privilegesList(customer: string): Promise<Privileges> {
    return this.request("GET", "/admin/directory/v1/customer/{customer}/roles/ALL/privileges", {
      pathParams: { customer },
    });
  }

  // ---- customers ----------------------------------------------------------

  /** `GET /admin/directory/v1/customers/{customerKey}` - Retrieves a customer. */
  customersGet(customerKey: string): Promise<Customer> {
    return this.request("GET", "/admin/directory/v1/customers/{customerKey}", {
      pathParams: { customerKey },
    });
  }

  /** `PATCH /admin/directory/v1/customers/{customerKey}` - Patches a customer. */
  customersPatch(customerKey: string, body: Customer): Promise<Customer> {
    return this.request("PATCH", "/admin/directory/v1/customers/{customerKey}", {
      pathParams: { customerKey },
      body,
    });
  }

  /** `PUT /admin/directory/v1/customers/{customerKey}` - Updates a customer. */
  customersUpdate(customerKey: string, body: Customer): Promise<Customer> {
    return this.request("PUT", "/admin/directory/v1/customers/{customerKey}", {
      pathParams: { customerKey },
      body,
    });
  }

  // ---- groups -------------------------------------------------------------

  /** `GET /admin/directory/v1/groups` - Retrieves all groups of a domain or user. */
  groupsList(
    query: {
      customer?: string;
      domain?: string;
      maxResults?: number;
      orderBy?: string;
      pageToken?: string;
      query?: string;
      sortOrder?: string;
      userKey?: string;
    } = {}
  ): Promise<Groups> {
    return this.request("GET", "/admin/directory/v1/groups", { query });
  }

  /** `POST /admin/directory/v1/groups` - Creates a group. */
  groupsInsert(body: Group): Promise<Group> {
    return this.request("POST", "/admin/directory/v1/groups", { body });
  }

  /** `DELETE /admin/directory/v1/groups/{groupKey}` - Deletes a group. */
  async groupsDelete(groupKey: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/groups/{groupKey}", { pathParams: { groupKey } });
  }

  /** `GET /admin/directory/v1/groups/{groupKey}` - Retrieves a group's properties. */
  groupsGet(groupKey: string): Promise<Group> {
    return this.request("GET", "/admin/directory/v1/groups/{groupKey}", { pathParams: { groupKey } });
  }

  /** `PATCH /admin/directory/v1/groups/{groupKey}` - Patches a group. */
  groupsPatch(groupKey: string, body: Group): Promise<Group> {
    return this.request("PATCH", "/admin/directory/v1/groups/{groupKey}", { pathParams: { groupKey }, body });
  }

  /** `PUT /admin/directory/v1/groups/{groupKey}` - Updates a group. */
  groupsUpdate(groupKey: string, body: Group): Promise<Group> {
    return this.request("PUT", "/admin/directory/v1/groups/{groupKey}", { pathParams: { groupKey }, body });
  }

  // ---- groups.aliases -----------------------------------------------------

  /** `GET /admin/directory/v1/groups/{groupKey}/aliases` - Lists all aliases for a group. */
  groupAliasesList(groupKey: string): Promise<Aliases> {
    return this.request("GET", "/admin/directory/v1/groups/{groupKey}/aliases", { pathParams: { groupKey } });
  }

  /** `POST /admin/directory/v1/groups/{groupKey}/aliases` - Adds an alias for the group. */
  groupAliasesInsert(groupKey: string, body: Alias): Promise<Alias> {
    return this.request("POST", "/admin/directory/v1/groups/{groupKey}/aliases", {
      pathParams: { groupKey },
      body,
    });
  }

  /** `DELETE /admin/directory/v1/groups/{groupKey}/aliases/{alias}` - Removes an alias. */
  async groupAliasesDelete(groupKey: string, alias: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/groups/{groupKey}/aliases/{alias}", {
      pathParams: { groupKey, alias },
    });
  }

  // ---- members ------------------------------------------------------------

  /** `GET /admin/directory/v1/groups/{groupKey}/hasMember/{memberKey}` - Checks group membership. */
  membersHasMember(groupKey: string, memberKey: string): Promise<MembersHasMember> {
    return this.request("GET", "/admin/directory/v1/groups/{groupKey}/hasMember/{memberKey}", {
      pathParams: { groupKey, memberKey },
    });
  }

  /** `GET /admin/directory/v1/groups/{groupKey}/members` - Retrieves a paginated list of group members. */
  membersList(
    groupKey: string,
    query: { includeDerivedMembership?: boolean; maxResults?: number; pageToken?: string; roles?: string } = {}
  ): Promise<Members> {
    return this.request("GET", "/admin/directory/v1/groups/{groupKey}/members", {
      pathParams: { groupKey },
      query,
    });
  }

  /** `POST /admin/directory/v1/groups/{groupKey}/members` - Adds a user to the group. */
  membersInsert(groupKey: string, body: Member): Promise<Member> {
    return this.request("POST", "/admin/directory/v1/groups/{groupKey}/members", {
      pathParams: { groupKey },
      body,
    });
  }

  /** `DELETE /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Removes a member. */
  async membersDelete(groupKey: string, memberKey: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/groups/{groupKey}/members/{memberKey}", {
      pathParams: { groupKey, memberKey },
    });
  }

  /** `GET /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Retrieves a group member. */
  membersGet(groupKey: string, memberKey: string): Promise<Member> {
    return this.request("GET", "/admin/directory/v1/groups/{groupKey}/members/{memberKey}", {
      pathParams: { groupKey, memberKey },
    });
  }

  /** `PATCH /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Patches a membership. */
  membersPatch(groupKey: string, memberKey: string, body: Member): Promise<Member> {
    return this.request("PATCH", "/admin/directory/v1/groups/{groupKey}/members/{memberKey}", {
      pathParams: { groupKey, memberKey },
      body,
    });
  }

  /** `PUT /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Updates a membership. */
  membersUpdate(groupKey: string, memberKey: string, body: Member): Promise<Member> {
    return this.request("PUT", "/admin/directory/v1/groups/{groupKey}/members/{memberKey}", {
      pathParams: { groupKey, memberKey },
      body,
    });
  }

  // ---- users --------------------------------------------------------------

  /** `GET /admin/directory/v1/users` - Retrieves a paginated list of users. */
  usersList(
    query: {
      customFieldMask?: string;
      customer?: string;
      domain?: string;
      event?: string;
      maxResults?: number;
      orderBy?: string;
      pageToken?: string;
      projection?: string;
      query?: string;
      showDeleted?: string;
      sortOrder?: string;
      viewType?: string;
    } = {}
  ): Promise<Users> {
    return this.request("GET", "/admin/directory/v1/users", { query });
  }

  /** `POST /admin/directory/v1/users` - Creates a user. */
  usersInsert(body: User, query: { resolveConflictAccount?: boolean } = {}): Promise<User> {
    return this.request("POST", "/admin/directory/v1/users", { query, body });
  }

  /** `POST /admin/directory/v1/users/watch` - Watches for changes in users list. */
  usersWatch(
    body: Channel,
    query: {
      customFieldMask?: string;
      customer?: string;
      domain?: string;
      event?: string;
      maxResults?: number;
      orderBy?: string;
      pageToken?: string;
      projection?: string;
      query?: string;
      showDeleted?: string;
      sortOrder?: string;
      viewType?: string;
    } = {}
  ): Promise<Channel> {
    return this.request("POST", "/admin/directory/v1/users/watch", { query, body });
  }

  /** `DELETE /admin/directory/v1/users/{userKey}` - Deletes a user. */
  async usersDelete(userKey: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/users/{userKey}", { pathParams: { userKey } });
  }

  /** `GET /admin/directory/v1/users/{userKey}` - Retrieves a user. */
  usersGet(
    userKey: string,
    query: { customFieldMask?: string; projection?: string; viewType?: string } = {}
  ): Promise<User> {
    return this.request("GET", "/admin/directory/v1/users/{userKey}", { pathParams: { userKey }, query });
  }

  /** `PATCH /admin/directory/v1/users/{userKey}` - Patches a user. */
  usersPatch(userKey: string, body: User): Promise<User> {
    return this.request("PATCH", "/admin/directory/v1/users/{userKey}", { pathParams: { userKey }, body });
  }

  /** `PUT /admin/directory/v1/users/{userKey}` - Updates a user. */
  usersUpdate(userKey: string, body: User): Promise<User> {
    return this.request("PUT", "/admin/directory/v1/users/{userKey}", { pathParams: { userKey }, body });
  }

  // ---- users.aliases ------------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/aliases` - Lists all aliases for a user. */
  userAliasesList(userKey: string, query: { event?: string } = {}): Promise<Aliases> {
    return this.request("GET", "/admin/directory/v1/users/{userKey}/aliases", { pathParams: { userKey }, query });
  }

  /** `POST /admin/directory/v1/users/{userKey}/aliases` - Adds an alias. */
  userAliasesInsert(userKey: string, body: Alias): Promise<Alias> {
    return this.request("POST", "/admin/directory/v1/users/{userKey}/aliases", { pathParams: { userKey }, body });
  }

  /** `POST /admin/directory/v1/users/{userKey}/aliases/watch` - Watches for alias changes. */
  userAliasesWatch(userKey: string, body: Channel, query: { event?: string } = {}): Promise<Channel> {
    return this.request("POST", "/admin/directory/v1/users/{userKey}/aliases/watch", {
      pathParams: { userKey },
      query,
      body,
    });
  }

  /** `DELETE /admin/directory/v1/users/{userKey}/aliases/{alias}` - Removes an alias. */
  async userAliasesDelete(userKey: string, alias: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/users/{userKey}/aliases/{alias}", {
      pathParams: { userKey, alias },
    });
  }

  // ---- asps ---------------------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/asps` - Lists the ASPs issued by a user. */
  aspsList(userKey: string): Promise<Asps> {
    return this.request("GET", "/admin/directory/v1/users/{userKey}/asps", { pathParams: { userKey } });
  }

  /** `DELETE /admin/directory/v1/users/{userKey}/asps/{codeId}` - Deletes an ASP. */
  async aspsDelete(userKey: string, codeId: number): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/users/{userKey}/asps/{codeId}", {
      pathParams: { userKey, codeId },
    });
  }

  /** `GET /admin/directory/v1/users/{userKey}/asps/{codeId}` - Gets an ASP. */
  aspsGet(userKey: string, codeId: number): Promise<Asp> {
    return this.request("GET", "/admin/directory/v1/users/{userKey}/asps/{codeId}", {
      pathParams: { userKey, codeId },
    });
  }

  // ---- users.makeAdmin ----------------------------------------------------

  /** `POST /admin/directory/v1/users/{userKey}/makeAdmin` - Makes a user a super administrator. */
  async usersMakeAdmin(userKey: string, body: UserMakeAdmin): Promise<void> {
    await this.requestVoid("POST", "/admin/directory/v1/users/{userKey}/makeAdmin", {
      pathParams: { userKey },
      body,
    });
  }

  // ---- users.photos -------------------------------------------------------

  /** `DELETE /admin/directory/v1/users/{userKey}/photos/thumbnail` - Removes the user's photo. */
  async usersPhotosDelete(userKey: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/users/{userKey}/photos/thumbnail", {
      pathParams: { userKey },
    });
  }

  /** `GET /admin/directory/v1/users/{userKey}/photos/thumbnail` - Retrieves the user's photo. */
  usersPhotosGet(userKey: string): Promise<UserPhoto> {
    return this.request("GET", "/admin/directory/v1/users/{userKey}/photos/thumbnail", {
      pathParams: { userKey },
    });
  }

  /** `PATCH /admin/directory/v1/users/{userKey}/photos/thumbnail` - Adds a photo (patch semantics). */
  usersPhotosPatch(userKey: string, body: UserPhoto): Promise<UserPhoto> {
    return this.request("PATCH", "/admin/directory/v1/users/{userKey}/photos/thumbnail", {
      pathParams: { userKey },
      body,
    });
  }

  /** `PUT /admin/directory/v1/users/{userKey}/photos/thumbnail` - Adds a photo for the user. */
  usersPhotosUpdate(userKey: string, body: UserPhoto): Promise<UserPhoto> {
    return this.request("PUT", "/admin/directory/v1/users/{userKey}/photos/thumbnail", {
      pathParams: { userKey },
      body,
    });
  }

  // ---- users.signOut ------------------------------------------------------

  /** `POST /admin/directory/v1/users/{userKey}/signOut` - Signs a user out of all sessions. */
  async usersSignOut(userKey: string): Promise<void> {
    await this.requestVoid("POST", "/admin/directory/v1/users/{userKey}/signOut", { pathParams: { userKey } });
  }

  // ---- tokens -------------------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/tokens` - Returns the tokens a user has issued. */
  tokensList(userKey: string): Promise<Tokens> {
    return this.request("GET", "/admin/directory/v1/users/{userKey}/tokens", { pathParams: { userKey } });
  }

  /** `DELETE /admin/directory/v1/users/{userKey}/tokens/{clientId}` - Deletes tokens for an application. */
  async tokensDelete(userKey: string, clientId: string): Promise<void> {
    await this.requestVoid("DELETE", "/admin/directory/v1/users/{userKey}/tokens/{clientId}", {
      pathParams: { userKey, clientId },
    });
  }

  /** `GET /admin/directory/v1/users/{userKey}/tokens/{clientId}` - Gets an access token. */
  tokensGet(userKey: string, clientId: string): Promise<Token> {
    return this.request("GET", "/admin/directory/v1/users/{userKey}/tokens/{clientId}", {
      pathParams: { userKey, clientId },
    });
  }

  // ---- twoStepVerification -----------------------------------------------

  /** `POST .../twoStepVerification/turnOff` - Turns off 2-Step Verification for a user. */
  async twoStepVerificationTurnOff(userKey: string): Promise<void> {
    await this.requestVoid("POST", "/admin/directory/v1/users/{userKey}/twoStepVerification/turnOff", {
      pathParams: { userKey },
    });
  }

  // ---- users.undelete -----------------------------------------------------

  /** `POST /admin/directory/v1/users/{userKey}/undelete` - Undeletes a deleted user. */
  async usersUndelete(userKey: string, body: UserUndelete): Promise<void> {
    await this.requestVoid("POST", "/admin/directory/v1/users/{userKey}/undelete", {
      pathParams: { userKey },
      body,
    });
  }

  // ---- verificationCodes --------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/verificationCodes` - Lists backup verification codes. */
  verificationCodesList(userKey: string): Promise<VerificationCodes> {
    return this.request("GET", "/admin/directory/v1/users/{userKey}/verificationCodes", {
      pathParams: { userKey },
    });
  }

  /** `POST .../verificationCodes/generate` - Generates new backup verification codes. */
  async verificationCodesGenerate(userKey: string): Promise<void> {
    await this.requestVoid("POST", "/admin/directory/v1/users/{userKey}/verificationCodes/generate", {
      pathParams: { userKey },
    });
  }

  /** `POST .../verificationCodes/invalidate` - Invalidates the current backup verification codes. */
  async verificationCodesInvalidate(userKey: string): Promise<void> {
    await this.requestVoid("POST", "/admin/directory/v1/users/{userKey}/verificationCodes/invalidate", {
      pathParams: { userKey },
    });
  }

  // ---- print servers ------------------------------------------------------

  /** `DELETE /admin/directory/v1/{name}` - Deletes a print server. */
  async printServersDelete(name: string): Promise<Empty> {
    return this.request("DELETE", "/admin/directory/v1/{name}", { pathParams: { name } });
  }

  /** `GET /admin/directory/v1/{name}` - Returns a print server's configuration. */
  printServersGet(name: string): Promise<PrintServer> {
    return this.request("GET", "/admin/directory/v1/{name}", { pathParams: { name } });
  }

  /** `PATCH /admin/directory/v1/{name}` - Updates a print server's configuration. */
  printServersPatch(
    name: string,
    body: PrintServer,
    query: { updateMask?: string } = {}
  ): Promise<PrintServer> {
    return this.request("PATCH", "/admin/directory/v1/{name}", { pathParams: { name }, query, body });
  }

  /** `GET /admin/directory/v1/{parent}/chrome/printServers` - Lists print server configurations. */
  printServersList(
    parent: string,
    query: {
      filter?: string;
      orderBy?: string;
      orgUnitId?: string;
      pageSize?: number;
      pageToken?: string;
    } = {}
  ): Promise<ListPrintServersResponse> {
    return this.request("GET", "/admin/directory/v1/{parent}/chrome/printServers", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printServers` - Creates a print server. */
  printServersCreate(parent: string, body: PrintServer): Promise<PrintServer> {
    return this.request("POST", "/admin/directory/v1/{parent}/chrome/printServers", {
      pathParams: { parent },
      body,
    });
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printServers:batchCreatePrintServers` - Creates multiple print servers. */
  printServersBatchCreate(
    parent: string,
    body: BatchCreatePrintServersRequest
  ): Promise<BatchCreatePrintServersResponse> {
    return this.request("POST", "/admin/directory/v1/{parent}/chrome/printServers:batchCreatePrintServers", {
      pathParams: { parent },
      body,
    });
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printServers:batchDeletePrintServers` - Deletes multiple print servers. */
  printServersBatchDelete(
    parent: string,
    body: BatchDeletePrintServersRequest
  ): Promise<BatchDeletePrintServersResponse> {
    return this.request("POST", "/admin/directory/v1/{parent}/chrome/printServers:batchDeletePrintServers", {
      pathParams: { parent },
      body,
    });
  }

  // ---- printers -----------------------------------------------------------

  /** `GET /admin/directory/v1/{parent}/chrome/printers` - Lists printer configs. */
  printersList(
    parent: string,
    query: {
      filter?: string;
      orderBy?: string;
      orgUnitId?: string;
      pageSize?: number;
      pageToken?: string;
    } = {}
  ): Promise<ListPrintersResponse> {
    return this.request("GET", "/admin/directory/v1/{parent}/chrome/printers", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printers` - Creates a printer under an organizational unit. */
  printersCreate(parent: string, body: Printer): Promise<Printer> {
    return this.request("POST", "/admin/directory/v1/{parent}/chrome/printers", {
      pathParams: { parent },
      body,
    });
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printers:batchCreatePrinters` - Creates printers in batch. */
  printersBatchCreate(parent: string, body: BatchCreatePrintersRequest): Promise<BatchCreatePrintersResponse> {
    return this.request("POST", "/admin/directory/v1/{parent}/chrome/printers:batchCreatePrinters", {
      pathParams: { parent },
      body,
    });
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printers:batchDeletePrinters` - Deletes printers in batch. */
  printersBatchDelete(parent: string, body: BatchDeletePrintersRequest): Promise<BatchDeletePrintersResponse> {
    return this.request("POST", "/admin/directory/v1/{parent}/chrome/printers:batchDeletePrinters", {
      pathParams: { parent },
      body,
    });
  }

  /** `GET /admin/directory/v1/{parent}/chrome/printers:listPrinterModels` - Lists the supported printer models. */
  printersListPrinterModels(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListPrinterModelsResponse> {
    return this.request("GET", "/admin/directory/v1/{parent}/chrome/printers:listPrinterModels", {
      pathParams: { parent },
      query,
    });
  }

  // ---- channels -----------------------------------------------------------

  /** `POST /admin/directory_v1/channels/stop` - Stops watching resources through this channel. */
  async channelsStop(body: Channel): Promise<void> {
    await this.requestVoid("POST", "/admin/directory_v1/channels/stop", { body });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/admin/directory/v1/customer/{customerId}/devices/chromeos", operationId: "directory.chromeosdevices.list" },
  { method: "POST", path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/moveDevicesToOu", operationId: "directory.chromeosdevices.moveDevicesToOu" },
  { method: "GET", path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}", operationId: "directory.chromeosdevices.get" },
  { method: "PATCH", path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}", operationId: "directory.chromeosdevices.patch" },
  { method: "PUT", path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}", operationId: "directory.chromeosdevices.update" },
  { method: "GET", path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}/commands/{commandId}", operationId: "admin.customer.devices.chromeos.commands.get" },
  { method: "POST", path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}:issueCommand", operationId: "admin.customer.devices.chromeos.issueCommand" },
  { method: "POST", path: "/admin/directory/v1/customer/{customerId}/devices/chromeos/{resourceId}/action", operationId: "directory.chromeosdevices.action" },
  { method: "POST", path: "/admin/directory/v1/customer/{customerId}/devices/chromeos:batchChangeStatus", operationId: "admin.customer.devices.chromeos.batchChangeStatus" },
  { method: "GET", path: "/admin/directory/v1/customer/{customerId}/devices/mobile", operationId: "directory.mobiledevices.list" },
  { method: "DELETE", path: "/admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}", operationId: "directory.mobiledevices.delete" },
  { method: "GET", path: "/admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}", operationId: "directory.mobiledevices.get" },
  { method: "POST", path: "/admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}/action", operationId: "directory.mobiledevices.action" },
  { method: "GET", path: "/admin/directory/v1/customer/{customerId}/orgunits", operationId: "directory.orgunits.list" },
  { method: "POST", path: "/admin/directory/v1/customer/{customerId}/orgunits", operationId: "directory.orgunits.insert" },
  { method: "DELETE", path: "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}", operationId: "directory.orgunits.delete" },
  { method: "GET", path: "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}", operationId: "directory.orgunits.get" },
  { method: "PATCH", path: "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}", operationId: "directory.orgunits.patch" },
  { method: "PUT", path: "/admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}", operationId: "directory.orgunits.update" },
  { method: "GET", path: "/admin/directory/v1/customer/{customerId}/schemas", operationId: "directory.schemas.list" },
  { method: "POST", path: "/admin/directory/v1/customer/{customerId}/schemas", operationId: "directory.schemas.insert" },
  { method: "DELETE", path: "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}", operationId: "directory.schemas.delete" },
  { method: "GET", path: "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}", operationId: "directory.schemas.get" },
  { method: "PATCH", path: "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}", operationId: "directory.schemas.patch" },
  { method: "PUT", path: "/admin/directory/v1/customer/{customerId}/schemas/{schemaKey}", operationId: "directory.schemas.update" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/domainaliases", operationId: "directory.domainAliases.list" },
  { method: "POST", path: "/admin/directory/v1/customer/{customer}/domainaliases", operationId: "directory.domainAliases.insert" },
  { method: "DELETE", path: "/admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}", operationId: "directory.domainAliases.delete" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}", operationId: "directory.domainAliases.get" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/domains", operationId: "directory.domains.list" },
  { method: "POST", path: "/admin/directory/v1/customer/{customer}/domains", operationId: "directory.domains.insert" },
  { method: "DELETE", path: "/admin/directory/v1/customer/{customer}/domains/{domainName}", operationId: "directory.domains.delete" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/domains/{domainName}", operationId: "directory.domains.get" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/resources/buildings", operationId: "directory.resources.buildings.list" },
  { method: "POST", path: "/admin/directory/v1/customer/{customer}/resources/buildings", operationId: "directory.resources.buildings.insert" },
  { method: "DELETE", path: "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}", operationId: "directory.resources.buildings.delete" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}", operationId: "directory.resources.buildings.get" },
  { method: "PATCH", path: "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}", operationId: "directory.resources.buildings.patch" },
  { method: "PUT", path: "/admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}", operationId: "directory.resources.buildings.update" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/resources/calendars", operationId: "directory.resources.calendars.list" },
  { method: "POST", path: "/admin/directory/v1/customer/{customer}/resources/calendars", operationId: "directory.resources.calendars.insert" },
  { method: "DELETE", path: "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}", operationId: "directory.resources.calendars.delete" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}", operationId: "directory.resources.calendars.get" },
  { method: "PATCH", path: "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}", operationId: "directory.resources.calendars.patch" },
  { method: "PUT", path: "/admin/directory/v1/customer/{customer}/resources/calendars/{calendarResourceId}", operationId: "directory.resources.calendars.update" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/resources/features", operationId: "directory.resources.features.list" },
  { method: "POST", path: "/admin/directory/v1/customer/{customer}/resources/features", operationId: "directory.resources.features.insert" },
  { method: "DELETE", path: "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}", operationId: "directory.resources.features.delete" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}", operationId: "directory.resources.features.get" },
  { method: "PATCH", path: "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}", operationId: "directory.resources.features.patch" },
  { method: "PUT", path: "/admin/directory/v1/customer/{customer}/resources/features/{featureKey}", operationId: "directory.resources.features.update" },
  { method: "POST", path: "/admin/directory/v1/customer/{customer}/resources/features/{oldName}/rename", operationId: "directory.resources.features.rename" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/roleassignments", operationId: "directory.roleAssignments.list" },
  { method: "POST", path: "/admin/directory/v1/customer/{customer}/roleassignments", operationId: "directory.roleAssignments.insert" },
  { method: "DELETE", path: "/admin/directory/v1/customer/{customer}/roleassignments/{roleAssignmentId}", operationId: "directory.roleAssignments.delete" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/roleassignments/{roleAssignmentId}", operationId: "directory.roleAssignments.get" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/roles", operationId: "directory.roles.list" },
  { method: "POST", path: "/admin/directory/v1/customer/{customer}/roles", operationId: "directory.roles.insert" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/roles/ALL/privileges", operationId: "directory.privileges.list" },
  { method: "DELETE", path: "/admin/directory/v1/customer/{customer}/roles/{roleId}", operationId: "directory.roles.delete" },
  { method: "GET", path: "/admin/directory/v1/customer/{customer}/roles/{roleId}", operationId: "directory.roles.get" },
  { method: "PATCH", path: "/admin/directory/v1/customer/{customer}/roles/{roleId}", operationId: "directory.roles.patch" },
  { method: "PUT", path: "/admin/directory/v1/customer/{customer}/roles/{roleId}", operationId: "directory.roles.update" },
  { method: "GET", path: "/admin/directory/v1/customers/{customerKey}", operationId: "directory.customers.get" },
  { method: "PATCH", path: "/admin/directory/v1/customers/{customerKey}", operationId: "directory.customers.patch" },
  { method: "PUT", path: "/admin/directory/v1/customers/{customerKey}", operationId: "directory.customers.update" },
  { method: "GET", path: "/admin/directory/v1/groups", operationId: "directory.groups.list" },
  { method: "POST", path: "/admin/directory/v1/groups", operationId: "directory.groups.insert" },
  { method: "DELETE", path: "/admin/directory/v1/groups/{groupKey}", operationId: "directory.groups.delete" },
  { method: "GET", path: "/admin/directory/v1/groups/{groupKey}", operationId: "directory.groups.get" },
  { method: "PATCH", path: "/admin/directory/v1/groups/{groupKey}", operationId: "directory.groups.patch" },
  { method: "PUT", path: "/admin/directory/v1/groups/{groupKey}", operationId: "directory.groups.update" },
  { method: "GET", path: "/admin/directory/v1/groups/{groupKey}/aliases", operationId: "directory.groups.aliases.list" },
  { method: "POST", path: "/admin/directory/v1/groups/{groupKey}/aliases", operationId: "directory.groups.aliases.insert" },
  { method: "DELETE", path: "/admin/directory/v1/groups/{groupKey}/aliases/{alias}", operationId: "directory.groups.aliases.delete" },
  { method: "GET", path: "/admin/directory/v1/groups/{groupKey}/hasMember/{memberKey}", operationId: "directory.members.hasMember" },
  { method: "GET", path: "/admin/directory/v1/groups/{groupKey}/members", operationId: "directory.members.list" },
  { method: "POST", path: "/admin/directory/v1/groups/{groupKey}/members", operationId: "directory.members.insert" },
  { method: "DELETE", path: "/admin/directory/v1/groups/{groupKey}/members/{memberKey}", operationId: "directory.members.delete" },
  { method: "GET", path: "/admin/directory/v1/groups/{groupKey}/members/{memberKey}", operationId: "directory.members.get" },
  { method: "PATCH", path: "/admin/directory/v1/groups/{groupKey}/members/{memberKey}", operationId: "directory.members.patch" },
  { method: "PUT", path: "/admin/directory/v1/groups/{groupKey}/members/{memberKey}", operationId: "directory.members.update" },
  { method: "GET", path: "/admin/directory/v1/users", operationId: "directory.users.list" },
  { method: "POST", path: "/admin/directory/v1/users", operationId: "directory.users.insert" },
  { method: "POST", path: "/admin/directory/v1/users/watch", operationId: "directory.users.watch" },
  { method: "DELETE", path: "/admin/directory/v1/users/{userKey}", operationId: "directory.users.delete" },
  { method: "GET", path: "/admin/directory/v1/users/{userKey}", operationId: "directory.users.get" },
  { method: "PATCH", path: "/admin/directory/v1/users/{userKey}", operationId: "directory.users.patch" },
  { method: "PUT", path: "/admin/directory/v1/users/{userKey}", operationId: "directory.users.update" },
  { method: "GET", path: "/admin/directory/v1/users/{userKey}/aliases", operationId: "directory.users.aliases.list" },
  { method: "POST", path: "/admin/directory/v1/users/{userKey}/aliases", operationId: "directory.users.aliases.insert" },
  { method: "POST", path: "/admin/directory/v1/users/{userKey}/aliases/watch", operationId: "directory.users.aliases.watch" },
  { method: "DELETE", path: "/admin/directory/v1/users/{userKey}/aliases/{alias}", operationId: "directory.users.aliases.delete" },
  { method: "GET", path: "/admin/directory/v1/users/{userKey}/asps", operationId: "directory.asps.list" },
  { method: "DELETE", path: "/admin/directory/v1/users/{userKey}/asps/{codeId}", operationId: "directory.asps.delete" },
  { method: "GET", path: "/admin/directory/v1/users/{userKey}/asps/{codeId}", operationId: "directory.asps.get" },
  { method: "POST", path: "/admin/directory/v1/users/{userKey}/makeAdmin", operationId: "directory.users.makeAdmin" },
  { method: "DELETE", path: "/admin/directory/v1/users/{userKey}/photos/thumbnail", operationId: "directory.users.photos.delete" },
  { method: "GET", path: "/admin/directory/v1/users/{userKey}/photos/thumbnail", operationId: "directory.users.photos.get" },
  { method: "PATCH", path: "/admin/directory/v1/users/{userKey}/photos/thumbnail", operationId: "directory.users.photos.patch" },
  { method: "PUT", path: "/admin/directory/v1/users/{userKey}/photos/thumbnail", operationId: "directory.users.photos.update" },
  { method: "POST", path: "/admin/directory/v1/users/{userKey}/signOut", operationId: "directory.users.signOut" },
  { method: "GET", path: "/admin/directory/v1/users/{userKey}/tokens", operationId: "directory.tokens.list" },
  { method: "DELETE", path: "/admin/directory/v1/users/{userKey}/tokens/{clientId}", operationId: "directory.tokens.delete" },
  { method: "GET", path: "/admin/directory/v1/users/{userKey}/tokens/{clientId}", operationId: "directory.tokens.get" },
  { method: "POST", path: "/admin/directory/v1/users/{userKey}/twoStepVerification/turnOff", operationId: "directory.twoStepVerification.turnOff" },
  { method: "POST", path: "/admin/directory/v1/users/{userKey}/undelete", operationId: "directory.users.undelete" },
  { method: "GET", path: "/admin/directory/v1/users/{userKey}/verificationCodes", operationId: "directory.verificationCodes.list" },
  { method: "POST", path: "/admin/directory/v1/users/{userKey}/verificationCodes/generate", operationId: "directory.verificationCodes.generate" },
  { method: "POST", path: "/admin/directory/v1/users/{userKey}/verificationCodes/invalidate", operationId: "directory.verificationCodes.invalidate" },
  { method: "DELETE", path: "/admin/directory/v1/{name}", operationId: "admin.customers.chrome.printServers.delete" },
  { method: "GET", path: "/admin/directory/v1/{name}", operationId: "admin.customers.chrome.printServers.get" },
  { method: "PATCH", path: "/admin/directory/v1/{name}", operationId: "admin.customers.chrome.printServers.patch" },
  { method: "GET", path: "/admin/directory/v1/{parent}/chrome/printServers", operationId: "admin.customers.chrome.printServers.list" },
  { method: "POST", path: "/admin/directory/v1/{parent}/chrome/printServers", operationId: "admin.customers.chrome.printServers.create" },
  { method: "POST", path: "/admin/directory/v1/{parent}/chrome/printServers:batchCreatePrintServers", operationId: "admin.customers.chrome.printServers.batchCreatePrintServers" },
  { method: "POST", path: "/admin/directory/v1/{parent}/chrome/printServers:batchDeletePrintServers", operationId: "admin.customers.chrome.printServers.batchDeletePrintServers" },
  { method: "GET", path: "/admin/directory/v1/{parent}/chrome/printers", operationId: "admin.customers.chrome.printers.list" },
  { method: "POST", path: "/admin/directory/v1/{parent}/chrome/printers", operationId: "admin.customers.chrome.printers.create" },
  { method: "POST", path: "/admin/directory/v1/{parent}/chrome/printers:batchCreatePrinters", operationId: "admin.customers.chrome.printers.batchCreatePrinters" },
  { method: "POST", path: "/admin/directory/v1/{parent}/chrome/printers:batchDeletePrinters", operationId: "admin.customers.chrome.printers.batchDeletePrinters" },
  { method: "GET", path: "/admin/directory/v1/{parent}/chrome/printers:listPrinterModels", operationId: "admin.customers.chrome.printers.listPrinterModels" },
  { method: "POST", path: "/admin/directory_v1/channels/stop", operationId: "admin.channels.stop" },
];
