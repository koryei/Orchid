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

/** Shared path prefixes: each Directory resource root is written once. */
const P = {
  v1: "/admin/directory/v1",
  cid: "/admin/directory/v1/customer/{customerId}",
  c: "/admin/directory/v1/customer/{customer}",
  ck: "/admin/directory/v1/customers/{customerKey}",
  g: "/admin/directory/v1/groups",
  gk: "/admin/directory/v1/groups/{groupKey}",
  u: "/admin/directory/v1/users",
  uk: "/admin/directory/v1/users/{userKey}",
  pc: "/admin/directory/v1/{parent}/chrome",
  n: "/admin/directory/v1/{name}",
} as const;

const RETRYABLE = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://admin.googleapis.com";

function hdr(value: string): string {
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
    return RETRYABLE.has(err.status);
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

  constructor(o: DirectoryClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? DEFAULT_BASE_URL;
    this.token = o.token;
    this.getToken = o.getToken;
    this.headers = o.headers ?? {};
    this.fetchFn = o.fetch ?? globalThis.fetch;
    this.maxRetries = o.maxRetries ?? 2;
    this.baseDelayMs = o.baseDelayMs ?? 50;
    this.timeoutMs = o.timeoutMs ?? 3e4;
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
        await sleep(
          err instanceof DirectoryApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1)
        );
      }
    }
  }

  /** Positional shorthand used by every generated operation method. */
  private q<T>(m: string, p: string, pp?: PathParams, qy?: QueryParams, b?: unknown): Promise<T> {
    return this.request<T>(m, p, { pathParams: pp, query: qy, body: b });
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...opts.headers })) {
      headers.set(key, hdr(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", hdr(`Bearer ${bearer}`));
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
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new DirectoryApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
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
    return this.q("GET", `${P.cid}/devices/chromeos`, { customerId }, query);
  }

  /** `POST /admin/directory/v1/customer/{customerId}/devices/chromeos/moveDevicesToOu` - Moves devices to an organizational unit. */
  chromeosMoveDevicesToOu(
    customerId: string,
    orgUnitPath: string,
    body: ChromeOsMoveDevicesToOu
  ): Promise<void> {
    return this.q("POST", `${P.cid}/devices/chromeos/moveDevicesToOu`, { customerId }, { orgUnitPath }, body);
  }

  /** `GET /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}` - Retrieves a Chrome OS device. */
  chromeosGet(customerId: string, deviceId: string, query: { projection?: string } = {}): Promise<ChromeOsDevice> {
    return this.q("GET", `${P.cid}/devices/chromeos/{deviceId}`, { customerId, deviceId }, query);
  }

  /** `PATCH /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}` - Patches a device. */
  chromeosPatch(
    customerId: string,
    deviceId: string,
    body: ChromeOsDevice,
    query: { projection?: string } = {}
  ): Promise<ChromeOsDevice> {
    return this.q("PATCH", `${P.cid}/devices/chromeos/{deviceId}`, { customerId, deviceId }, query, body);
  }

  /** `PUT /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}` - Updates a device. */
  chromeosUpdate(
    customerId: string,
    deviceId: string,
    body: ChromeOsDevice,
    query: { projection?: string } = {}
  ): Promise<ChromeOsDevice> {
    return this.q("PUT", `${P.cid}/devices/chromeos/{deviceId}`, { customerId, deviceId }, query, body);
  }

  /** `GET .../chromeos/{deviceId}/commands/{commandId}` - Gets command data issued to a device. */
  commandsGet(customerId: string, deviceId: string, commandId: string): Promise<DirectoryChromeosdevicesCommand> {
    return this.q("GET", `${P.cid}/devices/chromeos/{deviceId}/commands/{commandId}`, {
      customerId,
      deviceId,
      commandId,
    });
  }

  /** `POST .../chromeos/{deviceId}:issueCommand` - Issues a command for the device to execute. */
  chromeosIssueCommand(
    customerId: string,
    deviceId: string,
    body: DirectoryChromeosdevicesIssueCommandRequest
  ): Promise<DirectoryChromeosdevicesIssueCommandResponse> {
    return this.q(
      "POST",
      `${P.cid}/devices/chromeos/{deviceId}:issueCommand`,
      { customerId, deviceId },
      undefined,
      body
    );
  }

  /** `POST .../chromeos/{resourceId}/action` - Takes an action that affects a Chrome OS device. */
  chromeosAction(customerId: string, resourceId: string, body: ChromeOsDeviceAction): Promise<void> {
    return this.q(
      "POST",
      `${P.cid}/devices/chromeos/{resourceId}/action`,
      { customerId, resourceId },
      undefined,
      body
    );
  }

  /** `POST .../chromeos:batchChangeStatus` - Changes the status of a batch of ChromeOS devices. */
  chromeosBatchChangeStatus(
    customerId: string,
    body: BatchChangeChromeOsDeviceStatusRequest
  ): Promise<BatchChangeChromeOsDeviceStatusResponse> {
    return this.q("POST", `${P.cid}/devices/chromeos:batchChangeStatus`, { customerId }, undefined, body);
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
    return this.q("GET", `${P.cid}/devices/mobile`, { customerId }, query);
  }

  /** `DELETE /admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}` - Removes a mobile device. */
  mobiledevicesDelete(customerId: string, resourceId: string): Promise<void> {
    return this.q("DELETE", `${P.cid}/devices/mobile/{resourceId}`, { customerId, resourceId });
  }

  /** `GET /admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}` - Retrieves a mobile device. */
  mobiledevicesGet(
    customerId: string,
    resourceId: string,
    query: { projection?: string } = {}
  ): Promise<MobileDevice> {
    return this.q("GET", `${P.cid}/devices/mobile/{resourceId}`, { customerId, resourceId }, query);
  }

  /** `POST .../mobile/{resourceId}/action` - Takes an action that affects a mobile device. */
  mobiledevicesAction(customerId: string, resourceId: string, body: MobileDeviceAction): Promise<void> {
    return this.q("POST", `${P.cid}/devices/mobile/{resourceId}/action`, { customerId, resourceId }, undefined, body);
  }

  // ---- orgunits -----------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customerId}/orgunits` - Retrieves all organizational units. */
  orgunitsList(customerId: string, query: { orgUnitPath?: string; type?: string } = {}): Promise<OrgUnits> {
    return this.q("GET", `${P.cid}/orgunits`, { customerId }, query);
  }

  /** `POST /admin/directory/v1/customer/{customerId}/orgunits` - Adds an organizational unit. */
  orgunitsInsert(customerId: string, body: OrgUnit): Promise<OrgUnit> {
    return this.q("POST", `${P.cid}/orgunits`, { customerId }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Removes an organizational unit. */
  orgunitsDelete(customerId: string, orgUnitPath: string): Promise<void> {
    return this.q("DELETE", `${P.cid}/orgunits/{orgUnitPath}`, { customerId, orgUnitPath });
  }

  /** `GET /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Retrieves an organizational unit. */
  orgunitsGet(customerId: string, orgUnitPath: string): Promise<OrgUnit> {
    return this.q("GET", `${P.cid}/orgunits/{orgUnitPath}`, { customerId, orgUnitPath });
  }

  /** `PATCH /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Patches an organizational unit. */
  orgunitsPatch(customerId: string, orgUnitPath: string, body: OrgUnit): Promise<OrgUnit> {
    return this.q("PATCH", `${P.cid}/orgunits/{orgUnitPath}`, { customerId, orgUnitPath }, undefined, body);
  }

  /** `PUT /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}` - Updates an organizational unit. */
  orgunitsUpdate(customerId: string, orgUnitPath: string, body: OrgUnit): Promise<OrgUnit> {
    return this.q("PUT", `${P.cid}/orgunits/{orgUnitPath}`, { customerId, orgUnitPath }, undefined, body);
  }

  // ---- schemas ------------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customerId}/schemas` - Retrieves all schemas for a customer. */
  schemasList(customerId: string): Promise<Schemas> {
    return this.q("GET", `${P.cid}/schemas`, { customerId });
  }

  /** `POST /admin/directory/v1/customer/{customerId}/schemas` - Creates a schema. */
  schemasInsert(customerId: string, body: Schema): Promise<Schema> {
    return this.q("POST", `${P.cid}/schemas`, { customerId }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Deletes a schema. */
  schemasDelete(customerId: string, schemaKey: string): Promise<void> {
    return this.q("DELETE", `${P.cid}/schemas/{schemaKey}`, { customerId, schemaKey });
  }

  /** `GET /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Retrieves a schema. */
  schemasGet(customerId: string, schemaKey: string): Promise<Schema> {
    return this.q("GET", `${P.cid}/schemas/{schemaKey}`, { customerId, schemaKey });
  }

  /** `PATCH /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Patches a schema. */
  schemasPatch(customerId: string, schemaKey: string, body: Schema): Promise<Schema> {
    return this.q("PATCH", `${P.cid}/schemas/{schemaKey}`, { customerId, schemaKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}` - Updates a schema. */
  schemasUpdate(customerId: string, schemaKey: string, body: Schema): Promise<Schema> {
    return this.q("PUT", `${P.cid}/schemas/{schemaKey}`, { customerId, schemaKey }, undefined, body);
  }

  // ---- domainAliases ------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/domainaliases` - Lists the domain aliases of the customer. */
  domainAliasesList(customer: string, query: { parentDomainName?: string } = {}): Promise<DomainAliases> {
    return this.q("GET", `${P.c}/domainaliases`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/domainaliases` - Inserts a domain alias. */
  domainAliasesInsert(customer: string, body: DomainAlias): Promise<DomainAlias> {
    return this.q("POST", `${P.c}/domainaliases`, { customer }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}` - Deletes a domain alias. */
  domainAliasesDelete(customer: string, domainAliasName: string): Promise<void> {
    return this.q("DELETE", `${P.c}/domainaliases/{domainAliasName}`, { customer, domainAliasName });
  }

  /** `GET /admin/directory/v1/customer/{customer}/domainaliases/{domainAliasName}` - Retrieves a domain alias. */
  domainAliasesGet(customer: string, domainAliasName: string): Promise<DomainAlias> {
    return this.q("GET", `${P.c}/domainaliases/{domainAliasName}`, { customer, domainAliasName });
  }

  // ---- domains ------------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/domains` - Lists the domains of the customer. */
  domainsList(customer: string): Promise<Domains2> {
    return this.q("GET", `${P.c}/domains`, { customer });
  }

  /** `POST /admin/directory/v1/customer/{customer}/domains` - Inserts a domain of the customer. */
  domainsInsert(customer: string, body: Domains): Promise<Domains> {
    return this.q("POST", `${P.c}/domains`, { customer }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/domains/{domainName}` - Deletes a domain. */
  domainsDelete(customer: string, domainName: string): Promise<void> {
    return this.q("DELETE", `${P.c}/domains/{domainName}`, { customer, domainName });
  }

  /** `GET /admin/directory/v1/customer/{customer}/domains/{domainName}` - Retrieves a domain. */
  domainsGet(customer: string, domainName: string): Promise<Domains> {
    return this.q("GET", `${P.c}/domains/{domainName}`, { customer, domainName });
  }

  // ---- resources: buildings -----------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/resources/buildings` - Retrieves a list of buildings. */
  buildingsList(customer: string, query: { maxResults?: number; pageToken?: string } = {}): Promise<Buildings> {
    return this.q("GET", `${P.c}/resources/buildings`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/resources/buildings` - Inserts a building. */
  buildingsInsert(
    customer: string,
    body: Building,
    query: { coordinatesSource?: string } = {}
  ): Promise<Building> {
    return this.q("POST", `${P.c}/resources/buildings`, { customer }, query, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Deletes a building. */
  buildingsDelete(customer: string, buildingId: string): Promise<void> {
    return this.q("DELETE", `${P.c}/resources/buildings/{buildingId}`, { customer, buildingId });
  }

  /** `GET /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Retrieves a building. */
  buildingsGet(customer: string, buildingId: string): Promise<Building> {
    return this.q("GET", `${P.c}/resources/buildings/{buildingId}`, { customer, buildingId });
  }

  /** `PATCH /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Patches a building. */
  buildingsPatch(
    customer: string,
    buildingId: string,
    body: Building,
    query: { coordinatesSource?: string } = {}
  ): Promise<Building> {
    return this.q("PATCH", `${P.c}/resources/buildings/{buildingId}`, { customer, buildingId }, query, body);
  }

  /** `PUT /admin/directory/v1/customer/{customer}/resources/buildings/{buildingId}` - Updates a building. */
  buildingsUpdate(
    customer: string,
    buildingId: string,
    body: Building,
    query: { coordinatesSource?: string } = {}
  ): Promise<Building> {
    return this.q("PUT", `${P.c}/resources/buildings/{buildingId}`, { customer, buildingId }, query, body);
  }

  // ---- resources: calendars -----------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/resources/calendars` - Retrieves a list of calendar resources. */
  calendarsList(
    customer: string,
    query: { maxResults?: number; orderBy?: string; pageToken?: string; query?: string } = {}
  ): Promise<CalendarResources> {
    return this.q("GET", `${P.c}/resources/calendars`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/resources/calendars` - Inserts a calendar resource. */
  calendarsInsert(customer: string, body: CalendarResource): Promise<CalendarResource> {
    return this.q("POST", `${P.c}/resources/calendars`, { customer }, undefined, body);
  }

  /** `DELETE .../resources/calendars/{calendarResourceId}` - Deletes a calendar resource. */
  calendarsDelete(customer: string, calendarResourceId: string): Promise<void> {
    return this.q("DELETE", `${P.c}/resources/calendars/{calendarResourceId}`, { customer, calendarResourceId });
  }

  /** `GET .../resources/calendars/{calendarResourceId}` - Retrieves a calendar resource. */
  calendarsGet(customer: string, calendarResourceId: string): Promise<CalendarResource> {
    return this.q("GET", `${P.c}/resources/calendars/{calendarResourceId}`, { customer, calendarResourceId });
  }

  /** `PATCH .../resources/calendars/{calendarResourceId}` - Patches a calendar resource. */
  calendarsPatch(customer: string, calendarResourceId: string, body: CalendarResource): Promise<CalendarResource> {
    return this.q(
      "PATCH",
      `${P.c}/resources/calendars/{calendarResourceId}`,
      { customer, calendarResourceId },
      undefined,
      body
    );
  }

  /** `PUT .../resources/calendars/{calendarResourceId}` - Updates a calendar resource. */
  calendarsUpdate(customer: string, calendarResourceId: string, body: CalendarResource): Promise<CalendarResource> {
    return this.q(
      "PUT",
      `${P.c}/resources/calendars/{calendarResourceId}`,
      { customer, calendarResourceId },
      undefined,
      body
    );
  }

  // ---- resources: features ------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/resources/features` - Retrieves a list of features. */
  featuresList(customer: string, query: { maxResults?: number; pageToken?: string } = {}): Promise<Features> {
    return this.q("GET", `${P.c}/resources/features`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/resources/features` - Inserts a feature. */
  featuresInsert(customer: string, body: Feature): Promise<Feature> {
    return this.q("POST", `${P.c}/resources/features`, { customer }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Deletes a feature. */
  featuresDelete(customer: string, featureKey: string): Promise<void> {
    return this.q("DELETE", `${P.c}/resources/features/{featureKey}`, { customer, featureKey });
  }

  /** `GET /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Retrieves a feature. */
  featuresGet(customer: string, featureKey: string): Promise<Feature> {
    return this.q("GET", `${P.c}/resources/features/{featureKey}`, { customer, featureKey });
  }

  /** `PATCH /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Patches a feature. */
  featuresPatch(customer: string, featureKey: string, body: Feature): Promise<Feature> {
    return this.q("PATCH", `${P.c}/resources/features/{featureKey}`, { customer, featureKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/customer/{customer}/resources/features/{featureKey}` - Updates a feature. */
  featuresUpdate(customer: string, featureKey: string, body: Feature): Promise<Feature> {
    return this.q("PUT", `${P.c}/resources/features/{featureKey}`, { customer, featureKey }, undefined, body);
  }

  /** `POST .../resources/features/{oldName}/rename` - Renames a feature. */
  featuresRename(customer: string, oldName: string, body: FeatureRename): Promise<void> {
    return this.q("POST", `${P.c}/resources/features/{oldName}/rename`, { customer, oldName }, undefined, body);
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
    return this.q("GET", `${P.c}/roleassignments`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/roleassignments` - Creates a role assignment. */
  roleAssignmentsInsert(customer: string, body: RoleAssignment): Promise<RoleAssignment> {
    return this.q("POST", `${P.c}/roleassignments`, { customer }, undefined, body);
  }

  /** `DELETE .../roleassignments/{roleAssignmentId}` - Deletes a role assignment. */
  roleAssignmentsDelete(customer: string, roleAssignmentId: string): Promise<void> {
    return this.q("DELETE", `${P.c}/roleassignments/{roleAssignmentId}`, { customer, roleAssignmentId });
  }

  /** `GET .../roleassignments/{roleAssignmentId}` - Retrieves a role assignment. */
  roleAssignmentsGet(customer: string, roleAssignmentId: string): Promise<RoleAssignment> {
    return this.q("GET", `${P.c}/roleassignments/{roleAssignmentId}`, { customer, roleAssignmentId });
  }

  // ---- roles --------------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/roles` - Retrieves a paginated list of all roles. */
  rolesList(customer: string, query: { maxResults?: number; pageToken?: string } = {}): Promise<Roles> {
    return this.q("GET", `${P.c}/roles`, { customer }, query);
  }

  /** `POST /admin/directory/v1/customer/{customer}/roles` - Creates a role. */
  rolesInsert(customer: string, body: Role): Promise<Role> {
    return this.q("POST", `${P.c}/roles`, { customer }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/customer/{customer}/roles/{roleId}` - Deletes a role. */
  rolesDelete(customer: string, roleId: string): Promise<void> {
    return this.q("DELETE", `${P.c}/roles/{roleId}`, { customer, roleId });
  }

  /** `GET /admin/directory/v1/customer/{customer}/roles/{roleId}` - Retrieves a role. */
  rolesGet(customer: string, roleId: string): Promise<Role> {
    return this.q("GET", `${P.c}/roles/{roleId}`, { customer, roleId });
  }

  /** `PATCH /admin/directory/v1/customer/{customer}/roles/{roleId}` - Patches a role. */
  rolesPatch(customer: string, roleId: string, body: Role): Promise<Role> {
    return this.q("PATCH", `${P.c}/roles/{roleId}`, { customer, roleId }, undefined, body);
  }

  /** `PUT /admin/directory/v1/customer/{customer}/roles/{roleId}` - Updates a role. */
  rolesUpdate(customer: string, roleId: string, body: Role): Promise<Role> {
    return this.q("PUT", `${P.c}/roles/{roleId}`, { customer, roleId }, undefined, body);
  }

  // ---- privileges ---------------------------------------------------------

  /** `GET /admin/directory/v1/customer/{customer}/roles/ALL/privileges` - Retrieves all privileges for a customer. */
  privilegesList(customer: string): Promise<Privileges> {
    return this.q("GET", `${P.c}/roles/ALL/privileges`, { customer });
  }

  // ---- customers ----------------------------------------------------------

  /** `GET /admin/directory/v1/customers/{customerKey}` - Retrieves a customer. */
  customersGet(customerKey: string): Promise<Customer> {
    return this.q("GET", P.ck, { customerKey });
  }

  /** `PATCH /admin/directory/v1/customers/{customerKey}` - Patches a customer. */
  customersPatch(customerKey: string, body: Customer): Promise<Customer> {
    return this.q("PATCH", P.ck, { customerKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/customers/{customerKey}` - Updates a customer. */
  customersUpdate(customerKey: string, body: Customer): Promise<Customer> {
    return this.q("PUT", P.ck, { customerKey }, undefined, body);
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
    return this.q("GET", P.g, undefined, query);
  }

  /** `POST /admin/directory/v1/groups` - Creates a group. */
  groupsInsert(body: Group): Promise<Group> {
    return this.q("POST", P.g, undefined, undefined, body);
  }

  /** `DELETE /admin/directory/v1/groups/{groupKey}` - Deletes a group. */
  groupsDelete(groupKey: string): Promise<void> {
    return this.q("DELETE", P.gk, { groupKey });
  }

  /** `GET /admin/directory/v1/groups/{groupKey}` - Retrieves a group's properties. */
  groupsGet(groupKey: string): Promise<Group> {
    return this.q("GET", P.gk, { groupKey });
  }

  /** `PATCH /admin/directory/v1/groups/{groupKey}` - Patches a group. */
  groupsPatch(groupKey: string, body: Group): Promise<Group> {
    return this.q("PATCH", P.gk, { groupKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/groups/{groupKey}` - Updates a group. */
  groupsUpdate(groupKey: string, body: Group): Promise<Group> {
    return this.q("PUT", P.gk, { groupKey }, undefined, body);
  }

  // ---- groups.aliases -----------------------------------------------------

  /** `GET /admin/directory/v1/groups/{groupKey}/aliases` - Lists all aliases for a group. */
  groupAliasesList(groupKey: string): Promise<Aliases> {
    return this.q("GET", `${P.gk}/aliases`, { groupKey });
  }

  /** `POST /admin/directory/v1/groups/{groupKey}/aliases` - Adds an alias for the group. */
  groupAliasesInsert(groupKey: string, body: Alias): Promise<Alias> {
    return this.q("POST", `${P.gk}/aliases`, { groupKey }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/groups/{groupKey}/aliases/{alias}` - Removes an alias. */
  groupAliasesDelete(groupKey: string, alias: string): Promise<void> {
    return this.q("DELETE", `${P.gk}/aliases/{alias}`, { groupKey, alias });
  }

  // ---- members ------------------------------------------------------------

  /** `GET /admin/directory/v1/groups/{groupKey}/hasMember/{memberKey}` - Checks group membership. */
  membersHasMember(groupKey: string, memberKey: string): Promise<MembersHasMember> {
    return this.q("GET", `${P.gk}/hasMember/{memberKey}`, { groupKey, memberKey });
  }

  /** `GET /admin/directory/v1/groups/{groupKey}/members` - Retrieves a paginated list of group members. */
  membersList(
    groupKey: string,
    query: { includeDerivedMembership?: boolean; maxResults?: number; pageToken?: string; roles?: string } = {}
  ): Promise<Members> {
    return this.q("GET", `${P.gk}/members`, { groupKey }, query);
  }

  /** `POST /admin/directory/v1/groups/{groupKey}/members` - Adds a user to the group. */
  membersInsert(groupKey: string, body: Member): Promise<Member> {
    return this.q("POST", `${P.gk}/members`, { groupKey }, undefined, body);
  }

  /** `DELETE /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Removes a member. */
  membersDelete(groupKey: string, memberKey: string): Promise<void> {
    return this.q("DELETE", `${P.gk}/members/{memberKey}`, { groupKey, memberKey });
  }

  /** `GET /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Retrieves a group member. */
  membersGet(groupKey: string, memberKey: string): Promise<Member> {
    return this.q("GET", `${P.gk}/members/{memberKey}`, { groupKey, memberKey });
  }

  /** `PATCH /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Patches a membership. */
  membersPatch(groupKey: string, memberKey: string, body: Member): Promise<Member> {
    return this.q("PATCH", `${P.gk}/members/{memberKey}`, { groupKey, memberKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/groups/{groupKey}/members/{memberKey}` - Updates a membership. */
  membersUpdate(groupKey: string, memberKey: string, body: Member): Promise<Member> {
    return this.q("PUT", `${P.gk}/members/{memberKey}`, { groupKey, memberKey }, undefined, body);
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
    return this.q("GET", P.u, undefined, query);
  }

  /** `POST /admin/directory/v1/users` - Creates a user. */
  usersInsert(body: User, query: { resolveConflictAccount?: boolean } = {}): Promise<User> {
    return this.q("POST", P.u, undefined, query, body);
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
    return this.q("POST", `${P.u}/watch`, undefined, query, body);
  }

  /** `DELETE /admin/directory/v1/users/{userKey}` - Deletes a user. */
  usersDelete(userKey: string): Promise<void> {
    return this.q("DELETE", P.uk, { userKey });
  }

  /** `GET /admin/directory/v1/users/{userKey}` - Retrieves a user. */
  usersGet(
    userKey: string,
    query: { customFieldMask?: string; projection?: string; viewType?: string } = {}
  ): Promise<User> {
    return this.q("GET", P.uk, { userKey }, query);
  }

  /** `PATCH /admin/directory/v1/users/{userKey}` - Patches a user. */
  usersPatch(userKey: string, body: User): Promise<User> {
    return this.q("PATCH", P.uk, { userKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/users/{userKey}` - Updates a user. */
  usersUpdate(userKey: string, body: User): Promise<User> {
    return this.q("PUT", P.uk, { userKey }, undefined, body);
  }

  // ---- users.aliases ------------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/aliases` - Lists all aliases for a user. */
  userAliasesList(userKey: string, query: { event?: string } = {}): Promise<Aliases> {
    return this.q("GET", `${P.uk}/aliases`, { userKey }, query);
  }

  /** `POST /admin/directory/v1/users/{userKey}/aliases` - Adds an alias. */
  userAliasesInsert(userKey: string, body: Alias): Promise<Alias> {
    return this.q("POST", `${P.uk}/aliases`, { userKey }, undefined, body);
  }

  /** `POST /admin/directory/v1/users/{userKey}/aliases/watch` - Watches for alias changes. */
  userAliasesWatch(userKey: string, body: Channel, query: { event?: string } = {}): Promise<Channel> {
    return this.q("POST", `${P.uk}/aliases/watch`, { userKey }, query, body);
  }

  /** `DELETE /admin/directory/v1/users/{userKey}/aliases/{alias}` - Removes an alias. */
  userAliasesDelete(userKey: string, alias: string): Promise<void> {
    return this.q("DELETE", `${P.uk}/aliases/{alias}`, { userKey, alias });
  }

  // ---- asps ---------------------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/asps` - Lists the ASPs issued by a user. */
  aspsList(userKey: string): Promise<Asps> {
    return this.q("GET", `${P.uk}/asps`, { userKey });
  }

  /** `DELETE /admin/directory/v1/users/{userKey}/asps/{codeId}` - Deletes an ASP. */
  aspsDelete(userKey: string, codeId: number): Promise<void> {
    return this.q("DELETE", `${P.uk}/asps/{codeId}`, { userKey, codeId });
  }

  /** `GET /admin/directory/v1/users/{userKey}/asps/{codeId}` - Gets an ASP. */
  aspsGet(userKey: string, codeId: number): Promise<Asp> {
    return this.q("GET", `${P.uk}/asps/{codeId}`, { userKey, codeId });
  }

  // ---- users.makeAdmin ----------------------------------------------------

  /** `POST /admin/directory/v1/users/{userKey}/makeAdmin` - Makes a user a super administrator. */
  usersMakeAdmin(userKey: string, body: UserMakeAdmin): Promise<void> {
    return this.q("POST", `${P.uk}/makeAdmin`, { userKey }, undefined, body);
  }

  // ---- users.photos -------------------------------------------------------

  /** `DELETE /admin/directory/v1/users/{userKey}/photos/thumbnail` - Removes the user's photo. */
  usersPhotosDelete(userKey: string): Promise<void> {
    return this.q("DELETE", `${P.uk}/photos/thumbnail`, { userKey });
  }

  /** `GET /admin/directory/v1/users/{userKey}/photos/thumbnail` - Retrieves the user's photo. */
  usersPhotosGet(userKey: string): Promise<UserPhoto> {
    return this.q("GET", `${P.uk}/photos/thumbnail`, { userKey });
  }

  /** `PATCH /admin/directory/v1/users/{userKey}/photos/thumbnail` - Adds a photo (patch semantics). */
  usersPhotosPatch(userKey: string, body: UserPhoto): Promise<UserPhoto> {
    return this.q("PATCH", `${P.uk}/photos/thumbnail`, { userKey }, undefined, body);
  }

  /** `PUT /admin/directory/v1/users/{userKey}/photos/thumbnail` - Adds a photo for the user. */
  usersPhotosUpdate(userKey: string, body: UserPhoto): Promise<UserPhoto> {
    return this.q("PUT", `${P.uk}/photos/thumbnail`, { userKey }, undefined, body);
  }

  // ---- users.signOut ------------------------------------------------------

  /** `POST /admin/directory/v1/users/{userKey}/signOut` - Signs a user out of all sessions. */
  usersSignOut(userKey: string): Promise<void> {
    return this.q("POST", `${P.uk}/signOut`, { userKey });
  }

  // ---- tokens -------------------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/tokens` - Returns the tokens a user has issued. */
  tokensList(userKey: string): Promise<Tokens> {
    return this.q("GET", `${P.uk}/tokens`, { userKey });
  }

  /** `DELETE /admin/directory/v1/users/{userKey}/tokens/{clientId}` - Deletes tokens for an application. */
  tokensDelete(userKey: string, clientId: string): Promise<void> {
    return this.q("DELETE", `${P.uk}/tokens/{clientId}`, { userKey, clientId });
  }

  /** `GET /admin/directory/v1/users/{userKey}/tokens/{clientId}` - Gets an access token. */
  tokensGet(userKey: string, clientId: string): Promise<Token> {
    return this.q("GET", `${P.uk}/tokens/{clientId}`, { userKey, clientId });
  }

  // ---- twoStepVerification -----------------------------------------------

  /** `POST .../twoStepVerification/turnOff` - Turns off 2-Step Verification for a user. */
  twoStepVerificationTurnOff(userKey: string): Promise<void> {
    return this.q("POST", `${P.uk}/twoStepVerification/turnOff`, { userKey });
  }

  // ---- users.undelete -----------------------------------------------------

  /** `POST /admin/directory/v1/users/{userKey}/undelete` - Undeletes a deleted user. */
  usersUndelete(userKey: string, body: UserUndelete): Promise<void> {
    return this.q("POST", `${P.uk}/undelete`, { userKey }, undefined, body);
  }

  // ---- verificationCodes --------------------------------------------------

  /** `GET /admin/directory/v1/users/{userKey}/verificationCodes` - Lists backup verification codes. */
  verificationCodesList(userKey: string): Promise<VerificationCodes> {
    return this.q("GET", `${P.uk}/verificationCodes`, { userKey });
  }

  /** `POST .../verificationCodes/generate` - Generates new backup verification codes. */
  verificationCodesGenerate(userKey: string): Promise<void> {
    return this.q("POST", `${P.uk}/verificationCodes/generate`, { userKey });
  }

  /** `POST .../verificationCodes/invalidate` - Invalidates the current backup verification codes. */
  verificationCodesInvalidate(userKey: string): Promise<void> {
    return this.q("POST", `${P.uk}/verificationCodes/invalidate`, { userKey });
  }

  // ---- print servers ------------------------------------------------------

  /** `DELETE /admin/directory/v1/{name}` - Deletes a print server. */
  printServersDelete(name: string): Promise<Empty> {
    return this.q("DELETE", P.n, { name });
  }

  /** `GET /admin/directory/v1/{name}` - Returns a print server's configuration. */
  printServersGet(name: string): Promise<PrintServer> {
    return this.q("GET", P.n, { name });
  }

  /** `PATCH /admin/directory/v1/{name}` - Updates a print server's configuration. */
  printServersPatch(name: string, body: PrintServer, query: { updateMask?: string } = {}): Promise<PrintServer> {
    return this.q("PATCH", P.n, { name }, query, body);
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
    return this.q("GET", `${P.pc}/printServers`, { parent }, query);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printServers` - Creates a print server. */
  printServersCreate(parent: string, body: PrintServer): Promise<PrintServer> {
    return this.q("POST", `${P.pc}/printServers`, { parent }, undefined, body);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printServers:batchCreatePrintServers` - Creates multiple print servers. */
  printServersBatchCreate(
    parent: string,
    body: BatchCreatePrintServersRequest
  ): Promise<BatchCreatePrintServersResponse> {
    return this.q("POST", `${P.pc}/printServers:batchCreatePrintServers`, { parent }, undefined, body);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printServers:batchDeletePrintServers` - Deletes multiple print servers. */
  printServersBatchDelete(
    parent: string,
    body: BatchDeletePrintServersRequest
  ): Promise<BatchDeletePrintServersResponse> {
    return this.q("POST", `${P.pc}/printServers:batchDeletePrintServers`, { parent }, undefined, body);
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
    return this.q("GET", `${P.pc}/printers`, { parent }, query);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printers` - Creates a printer under an organizational unit. */
  printersCreate(parent: string, body: Printer): Promise<Printer> {
    return this.q("POST", `${P.pc}/printers`, { parent }, undefined, body);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printers:batchCreatePrinters` - Creates printers in batch. */
  printersBatchCreate(parent: string, body: BatchCreatePrintersRequest): Promise<BatchCreatePrintersResponse> {
    return this.q("POST", `${P.pc}/printers:batchCreatePrinters`, { parent }, undefined, body);
  }

  /** `POST /admin/directory/v1/{parent}/chrome/printers:batchDeletePrinters` - Deletes printers in batch. */
  printersBatchDelete(parent: string, body: BatchDeletePrintersRequest): Promise<BatchDeletePrintersResponse> {
    return this.q("POST", `${P.pc}/printers:batchDeletePrinters`, { parent }, undefined, body);
  }

  /** `GET /admin/directory/v1/{parent}/chrome/printers:listPrinterModels` - Lists the supported printer models. */
  printersListPrinterModels(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListPrinterModelsResponse> {
    return this.q("GET", `${P.pc}/printers:listPrinterModels`, { parent }, query);
  }

  // ---- channels -----------------------------------------------------------

  /** `POST /admin/directory_v1/channels/stop` - Stops watching resources through this channel. */
  channelsStop(body: Channel): Promise<void> {
    return this.q("POST", "/admin/directory_v1/channels/stop", undefined, undefined, body);
  }
}

/** `[method, suffix, verb]` triples grouped under one path prefix and operation group. */
type RG = readonly [
  prefix: string,
  group: string,
  ops: ReadonlyArray<readonly [m: string, s: string, v: string]>,
];

/** Compact route table: each resource prefix and operation group is written once. */
const ROUTES: readonly RG[] = [
  [
    "/customer/{customerId}/devices/chromeos",
    "chromeosdevices",
    [
      ["GET", "", "list"],
      ["POST", "/moveDevicesToOu", "moveDevicesToOu"],
      ["GET", "/{deviceId}", "get"],
      ["PATCH", "/{deviceId}", "patch"],
      ["PUT", "/{deviceId}", "update"],
      ["GET", "/{deviceId}/commands/{commandId}", "commands.get"],
      ["POST", "/{deviceId}:issueCommand", "issueCommand"],
      ["POST", "/{resourceId}/action", "action"],
      ["POST", ":batchChangeStatus", "batchChangeStatus"],
    ],
  ],
  [
    "/customer/{customerId}/devices/mobile",
    "mobiledevices",
    [
      ["GET", "", "list"],
      ["DELETE", "/{resourceId}", "delete"],
      ["GET", "/{resourceId}", "get"],
      ["POST", "/{resourceId}/action", "action"],
    ],
  ],
  [
    "/customer/{customerId}/orgunits",
    "orgunits",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{orgUnitPath}", "delete"],
      ["GET", "/{orgUnitPath}", "get"],
      ["PATCH", "/{orgUnitPath}", "patch"],
      ["PUT", "/{orgUnitPath}", "update"],
    ],
  ],
  [
    "/customer/{customerId}/schemas",
    "schemas",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{schemaKey}", "delete"],
      ["GET", "/{schemaKey}", "get"],
      ["PATCH", "/{schemaKey}", "patch"],
      ["PUT", "/{schemaKey}", "update"],
    ],
  ],
  [
    "/customer/{customer}/domainaliases",
    "domainAliases",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{domainAliasName}", "delete"],
      ["GET", "/{domainAliasName}", "get"],
    ],
  ],
  [
    "/customer/{customer}/domains",
    "domains",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{domainName}", "delete"],
      ["GET", "/{domainName}", "get"],
    ],
  ],
  [
    "/customer/{customer}/resources/buildings",
    "buildings",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{buildingId}", "delete"],
      ["GET", "/{buildingId}", "get"],
      ["PATCH", "/{buildingId}", "patch"],
      ["PUT", "/{buildingId}", "update"],
    ],
  ],
  [
    "/customer/{customer}/resources/calendars",
    "calendars",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{calendarResourceId}", "delete"],
      ["GET", "/{calendarResourceId}", "get"],
      ["PATCH", "/{calendarResourceId}", "patch"],
      ["PUT", "/{calendarResourceId}", "update"],
    ],
  ],
  [
    "/customer/{customer}/resources/features",
    "features",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{featureKey}", "delete"],
      ["GET", "/{featureKey}", "get"],
      ["PATCH", "/{featureKey}", "patch"],
      ["PUT", "/{featureKey}", "update"],
      ["POST", "/{oldName}/rename", "rename"],
    ],
  ],
  [
    "/customer/{customer}/roleassignments",
    "roleAssignments",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{roleAssignmentId}", "delete"],
      ["GET", "/{roleAssignmentId}", "get"],
    ],
  ],
  [
    "/customer/{customer}/roles",
    "roles",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["GET", "/ALL/privileges", "privileges"],
      ["DELETE", "/{roleId}", "delete"],
      ["GET", "/{roleId}", "get"],
      ["PATCH", "/{roleId}", "patch"],
      ["PUT", "/{roleId}", "update"],
    ],
  ],
  [
    "/customers/{customerKey}",
    "customers",
    [
      ["GET", "", "get"],
      ["PATCH", "", "patch"],
      ["PUT", "", "update"],
    ],
  ],
  [
    "/groups",
    "groups",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
    ],
  ],
  [
    "/groups/{groupKey}",
    "groups",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
      ["PATCH", "", "patch"],
      ["PUT", "", "update"],
    ],
  ],
  [
    "/groups/{groupKey}/aliases",
    "groupAliases",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{alias}", "delete"],
    ],
  ],
  ["/groups/{groupKey}/hasMember/{memberKey}", "members", [["GET", "", "hasMember"]]],
  [
    "/groups/{groupKey}/members",
    "members",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{memberKey}", "delete"],
      ["GET", "/{memberKey}", "get"],
      ["PATCH", "/{memberKey}", "patch"],
      ["PUT", "/{memberKey}", "update"],
    ],
  ],
  [
    "/users",
    "users",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
    ],
  ],
  ["/users/watch", "users", [["POST", "", "watch"]]],
  [
    "/users/{userKey}",
    "users",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
      ["PATCH", "", "patch"],
      ["PUT", "", "update"],
    ],
  ],
  [
    "/users/{userKey}/aliases",
    "userAliases",
    [
      ["GET", "", "list"],
      ["POST", "", "insert"],
      ["DELETE", "/{alias}", "delete"],
    ],
  ],
  ["/users/{userKey}/aliases/watch", "userAliases", [["POST", "", "watch"]]],
  ["/users/{userKey}/asps", "asps", [["GET", "", "list"]]],
  [
    "/users/{userKey}/asps/{codeId}",
    "asps",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
    ],
  ],
  ["/users/{userKey}/makeAdmin", "users", [["POST", "", "makeAdmin"]]],
  [
    "/users/{userKey}/photos/thumbnail",
    "photos",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
      ["PATCH", "", "patch"],
      ["PUT", "", "update"],
    ],
  ],
  ["/users/{userKey}/signOut", "users", [["POST", "", "signOut"]]],
  ["/users/{userKey}/tokens", "tokens", [["GET", "", "list"]]],
  [
    "/users/{userKey}/tokens/{clientId}",
    "tokens",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
    ],
  ],
  ["/users/{userKey}/twoStepVerification/turnOff", "twoStepVerification", [["POST", "", "turnOff"]]],
  ["/users/{userKey}/undelete", "users", [["POST", "", "undelete"]]],
  ["/users/{userKey}/verificationCodes", "verificationCodes", [["GET", "", "list"]]],
  ["/users/{userKey}/verificationCodes/generate", "verificationCodes", [["POST", "", "generate"]]],
  ["/users/{userKey}/verificationCodes/invalidate", "verificationCodes", [["POST", "", "invalidate"]]],
  [
    "/{name}",
    "printServers",
    [
      ["DELETE", "", "delete"],
      ["GET", "", "get"],
      ["PATCH", "", "patch"],
    ],
  ],
  [
    "/{parent}/chrome/printServers",
    "printServers",
    [
      ["GET", "", "list"],
      ["POST", "", "create"],
      ["POST", ":batchCreatePrintServers", "batchCreate"],
      ["POST", ":batchDeletePrintServers", "batchDelete"],
    ],
  ],
  [
    "/{parent}/chrome/printers",
    "printers",
    [
      ["GET", "", "list"],
      ["POST", "", "create"],
      ["POST", ":batchCreatePrinters", "batchCreate"],
      ["POST", ":batchDeletePrinters", "batchDelete"],
      ["GET", ":listPrinterModels", "listPrinterModels"],
    ],
  ],
];

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  ...ROUTES.flatMap(([prefix, group, ops]) =>
    ops.map(([method, suffix, verb]) => ({
      method,
      path: P.v1 + prefix + suffix,
      operationId: `${group}.${verb}`,
    }))
  ),
  { method: "POST", path: "/admin/directory_v1/channels/stop", operationId: "channels.stop" },
];
