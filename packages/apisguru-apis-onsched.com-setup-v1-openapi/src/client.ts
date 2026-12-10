/**
 * Zero-dependency TypeScript SDK for the OnSched Setup API
 * (`apisguru-apis-onsched.com-setup-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Arbitrary JSON payload accepted or returned by the API. */
export type JsonValue = JsonObject | JsonValue[] | string | number | boolean | null;

/** JSON object with string keys. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Request body accepted by the SDK (any JSON-serialisable value). */
export type RequestBody = unknown;

/** Per-operation parameter bag: path params, query params and body. */
export interface OperationParams {
  /** Values substituted into `{placeholder}` path segments. */
  path?: Record<string, PathValue>;
  /** Values appended to the query string (skipped when undefined/null/empty). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: RequestBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://sandbox-api.onsched.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, values: Record<string, PathValue> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
    const value = values?.[rawName];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${rawName}`);
    }
    return encodeURIComponent(String(value));
  });
}

function buildQuery(query: Record<string, QueryValue> | undefined, url: URL): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Typed client for the OnSched Setup API.
 *
 * The generic {@link OrchidClient.call} method reaches every operation in
 * {@link SDK_ENDPOINTS}; the named helpers are thin typed wrappers over it.
 */
export class OrchidClient {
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    buildQuery(query, url);
    return url;
  }

  /** Execute any operation in {@link SDK_ENDPOINTS}. */
  async call<T = unknown>(
    method: string,
    pathTemplate: string,
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, params.path);
    const url = this.buildUrl(path, params.query);
    const upperMethod = method.toUpperCase();
    const hasBody = params.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD";
    return this.request<T>(upperMethod, path, url, hasBody ? params.body : undefined, options);
  }

  /** `GET /setup/v1/appointments` — List Appointments. */
  listAppointments(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/appointments", { query }, options);
  }

  /** `GET /setup/v1/appointments/{id}` — Get Appointment. */
  getAppointment(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/appointments/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/appointments/{id}/reassign/resource/{resourceId}` — Reassign Appointment. */
  reassignAppointment(
    id: PathValue,
    resourceId: PathValue,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "PUT",
      "/setup/v1/appointments/{id}/reassign/resource/{resourceId}",
      { path: { id, resourceId } },
      options
    );
  }

  /** `GET /setup/v1/businessusers` — List Users. */
  listBusinessUsers(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/businessusers", { query }, options);
  }

  /** `POST /setup/v1/businessusers` — Create User. */
  createBusinessUser(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/businessusers", { body }, options);
  }

  /** `GET /setup/v1/businessusers/permissions` — List User Permissions. */
  listBusinessUserPermissions(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/businessusers/permissions", { query }, options);
  }

  /** `GET /setup/v1/businessusers/{email}/companies` — List User Companies. */
  listBusinessUserCompanies(
    email: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/businessusers/{email}/companies", { path: { email }, query }, options);
  }

  /** `DELETE /setup/v1/businessusers/{id}` — Delete User. */
  deleteBusinessUser(id: PathValue, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DELETE", "/setup/v1/businessusers/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/businessusers/{id}` — Get User. */
  getBusinessUser(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/businessusers/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/businessusers/{id}` — Update User. */
  updateBusinessUser(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/businessusers/{id}", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/calendars` — List Calendars. */
  listCalendars(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/calendars", { query }, options);
  }

  /** `POST /setup/v1/calendars` — DEPRECATING: Create. */
  createCalendar(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/calendars", { body }, options);
  }

  /** `DELETE /setup/v1/calendars/block/{id}` — Delete Calendar Block. */
  deleteCalendarBlock(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/calendars/block/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/calendars/block/{id}` — Update Calendar Block. */
  updateCalendarBlock(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/calendars/block/{id}", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/calendars/blocks/{id}` — Get Calendar Block. */
  getCalendarBlock(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/calendars/blocks/{id}", { path: { id } }, options);
  }

  /** `DELETE /setup/v1/calendars/{id}` — Delete Calendar. */
  deleteCalendar(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/calendars/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/calendars/{id}` — Get Calendar. */
  getCalendar(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/calendars/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/calendars/{id}` — Update Calendar. */
  updateCalendar(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/calendars/{id}", { path: { id }, body }, options);
  }

  /** `POST /setup/v1/calendars/{id}/block` — Create Calendar Block. */
  createCalendarBlock(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/calendars/{id}/block", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/calendars/{id}/blocks` — List Calendar Blocks. */
  listCalendarBlocks(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/calendars/{id}/blocks", { path: { id }, query }, options);
  }

  /** `PUT /setup/v1/calendars/{id}/recover` — Recover Calendar. */
  recoverCalendar(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/calendars/{id}/recover", { path: { id } }, options);
  }

  /** `GET /setup/v1/calendars/{id}/services` — List Calendar Services. */
  listCalendarServices(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/calendars/{id}/services", { path: { id }, query }, options);
  }

  /** `GET /setup/v1/companies` — Get Company. */
  getCompany(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/companies", {}, options);
  }

  /** `POST /setup/v1/companies` — Create Company. */
  createCompany(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/companies", { body }, options);
  }

  /** `PUT /setup/v1/companies` — Update Company. */
  updateCompany(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/companies", { body }, options);
  }

  /** `GET /setup/v1/companies/domains` — List Company Domains. */
  listCompanyDomains(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/companies/domains", {}, options);
  }

  /** `POST /setup/v1/companies/domains` — Create Company Domain. */
  createCompanyDomain(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/companies/domains", { body }, options);
  }

  /** `DELETE /setup/v1/companies/domains/{id}` — Delete Company Domain. */
  deleteCompanyDomain(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/companies/domains/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/companies/domains/{id}` — Get Company Domain. */
  getCompanyDomain(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/companies/domains/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/companies/domains/{id}` — Update Company Domain. */
  updateCompanyDomain(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/companies/domains/{id}", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/companies/email/templates` — List Email Templates. */
  listEmailTemplates(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/companies/email/templates", {}, options);
  }

  /** `DELETE /setup/v1/companies/email/templates/master` — Delete Master Template Settings. */
  deleteMasterTemplateSettings(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/companies/email/templates/master", {}, options);
  }

  /** `GET /setup/v1/companies/email/templates/master` — Get Master Template Settings. */
  getMasterTemplateSettings(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/companies/email/templates/master", {}, options);
  }

  /** `POST /setup/v1/companies/email/templates/master` — Create Master Template Settings. */
  createMasterTemplateSettings(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/companies/email/templates/master", { body }, options);
  }

  /** `GET /setup/v1/companies/email/templates/{templateName}` — Get Email Template. */
  getEmailTemplate(templateName: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call(
      "GET",
      "/setup/v1/companies/email/templates/{templateName}",
      { path: { templateName } },
      options
    );
  }

  /** `GET /setup/v1/companies/regions` — List Regions. */
  listRegions(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/companies/regions", { query }, options);
  }

  /** `POST /setup/v1/companies/regions` — Create Region. */
  createRegion(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/companies/regions", { body }, options);
  }

  /** `DELETE /setup/v1/companies/regions/{id}` — Delete Region. */
  deleteRegion(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/companies/regions/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/companies/regions/{id}` — Get Region. */
  getRegion(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/companies/regions/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/companies/regions/{id}` — Update Region. */
  updateRegion(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/companies/regions/{id}", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/companies/timezones/{date}` — List Time Zones. */
  listTimezones(date: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/companies/timezones/{date}", { path: { date } }, options);
  }

  /** `GET /setup/v1/customers` — List Customers. */
  listCustomers(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/customers", { query }, options);
  }

  /** `GET /setup/v1/customers/{id}` — Get Customer. */
  getCustomer(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/customers/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/customers/{id}/privacy` — Get Customer Data. */
  getCustomerPrivacy(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/customers/{id}/privacy", { path: { id } }, options);
  }

  /** `GET /setup/v1/locations` — List Locations. */
  listLocations(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/locations", { query }, options);
  }

  /** `POST /setup/v1/locations` — Create Location. */
  createLocation(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/locations", { body }, options);
  }

  /** `POST /setup/v1/locations/bulk` — Create Locations Bulk. */
  createLocationsBulk(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.call("POST", "/setup/v1/locations/bulk", { body }, options);
  }

  /** `DELETE /setup/v1/locations/services/{id}` — Unlink Service. */
  unlinkLocationService(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/locations/services/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/locations/services/{id}` — Get Linked Service. */
  getLocationService(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/locations/services/{id}", { path: { id } }, options);
  }

  /** `DELETE /setup/v1/locations/{id}` — Delete Location. */
  deleteLocation(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/locations/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/locations/{id}` — Get Location. */
  getLocation(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/locations/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/locations/{id}` — Update Location. */
  updateLocation(
    id: PathValue,
    body: RequestBody,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/locations/{id}", { path: { id }, query, body }, options);
  }

  /** `GET /setup/v1/locations/{id}/appointmentreminders` — Get Reminders. */
  getLocationReminders(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/locations/{id}/appointmentreminders", { path: { id } }, options);
  }

  /** `PUT /setup/v1/locations/{id}/appointmentreminders` — Update Reminders. */
  updateLocationReminders(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/locations/{id}/appointmentreminders", { path: { id }, body }, options);
  }

  /** `DELETE /setup/v1/locations/{id}/deleteallimages` — Delete All Location Images. */
  deleteAllLocationImages(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.call("DELETE", "/setup/v1/locations/{id}/deleteallimages", { path: { id }, query }, options);
  }

  /** `DELETE /setup/v1/locations/{id}/deleteimage` — Delete Location Image. */
  deleteLocationImage(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/locations/{id}/deleteimage", { path: { id } }, options);
  }

  /** `GET /setup/v1/locations/{id}/email/templates` — List Email Templates. */
  listLocationEmailTemplates(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/locations/{id}/email/templates", { path: { id } }, options);
  }

  /** `POST /setup/v1/locations/{id}/email/templates` — Create Custom Template. */
  createLocationEmailTemplate(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/locations/{id}/email/templates", { path: { id }, body }, options);
  }

  /** `DELETE /setup/v1/locations/{id}/email/templates/master` — Delete Master Template Settings. */
  deleteLocationMasterTemplateSettings(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/locations/{id}/email/templates/master", { path: { id } }, options);
  }

  /** `GET /setup/v1/locations/{id}/email/templates/master` — Get Master Template Settings. */
  getLocationMasterTemplateSettings(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/locations/{id}/email/templates/master", { path: { id } }, options);
  }

  /** `POST /setup/v1/locations/{id}/email/templates/master` — Create Master Template Settings. */
  createLocationMasterTemplateSettings(
    id: PathValue,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/locations/{id}/email/templates/master", { path: { id }, body }, options);
  }

  /** `DELETE /setup/v1/locations/{id}/email/templates/{templateName}` — Delete Custom Template. */
  deleteLocationEmailTemplate(
    id: PathValue,
    templateName: PathValue,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "DELETE",
      "/setup/v1/locations/{id}/email/templates/{templateName}",
      { path: { id, templateName } },
      options
    );
  }

  /** `GET /setup/v1/locations/{id}/email/templates/{templateName}` — Get Email Template. */
  getLocationEmailTemplate(
    id: PathValue,
    templateName: PathValue,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "GET",
      "/setup/v1/locations/{id}/email/templates/{templateName}",
      { path: { id, templateName } },
      options
    );
  }

  /** `DELETE /setup/v1/locations/{id}/google/service/account` — Delete Google Cal Access. */
  deleteGoogleServiceAccount(id: PathValue, options: RequestOptions = {}): Promise<unknown> {
    return this.call("DELETE", "/setup/v1/locations/{id}/google/service/account", { path: { id } }, options);
  }

  /** `POST /setup/v1/locations/{id}/google/service/account` — Create Google Cal Access. */
  createGoogleServiceAccount(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/locations/{id}/google/service/account", { path: { id }, body }, options);
  }

  /** `PUT /setup/v1/locations/{id}/holidays/{holidayId}/{closed}` — Update Location Holidays. */
  updateLocationHolidays(
    id: PathValue,
    holidayId: PathValue,
    closed: PathValue,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "PUT",
      "/setup/v1/locations/{id}/holidays/{holidayId}/{closed}",
      { path: { id, holidayId, closed } },
      options
    );
  }

  /** `PUT /setup/v1/locations/{id}/recover` — Recover Location. */
  recoverLocation(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/locations/{id}/recover", { path: { id } }, options);
  }

  /** `DELETE /setup/v1/locations/{id}/services` — Delete Linked Services. */
  deleteLocationServices(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/locations/{id}/services", { path: { id } }, options);
  }

  /** `GET /setup/v1/locations/{id}/services` — List Location Linked Services. */
  listLocationServices(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/locations/{id}/services", { path: { id }, query }, options);
  }

  /** `POST /setup/v1/locations/{id}/services` — Create Linked Service. */
  createLocationService(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/locations/{id}/services", { path: { id }, body }, options);
  }

  /** `PUT /setup/v1/locations/{id}/settings/scope/{settingsScope}` — Update Location Scope. */
  updateLocationSettingsScope(
    id: PathValue,
    settingsScope: PathValue,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "PUT",
      "/setup/v1/locations/{id}/settings/scope/{settingsScope}",
      { path: { id, settingsScope } },
      options
    );
  }

  /** `POST /setup/v1/locations/{id}/uploadimage` — Upload Location Image. */
  uploadLocationImage(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/locations/{id}/uploadimage", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/resourcegroups` — List Resource Groups. */
  listResourceGroups(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/resourcegroups", { query }, options);
  }

  /** `POST /setup/v1/resourcegroups` — Create Resource Group. */
  createResourceGroup(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/resourcegroups", { body }, options);
  }

  /** `DELETE /setup/v1/resourcegroups/{id}` — Delete Resource Group. */
  deleteResourceGroup(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/resourcegroups/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/resourcegroups/{id}` — Get Resource Group. */
  getResourceGroup(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/resourcegroups/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/resourcegroups/{id}` — Update Resource Group. */
  updateResourceGroup(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/resourcegroups/{id}", { path: { id }, body }, options);
  }

  /** `PUT /setup/v1/resourcegroups/{id}/recover` — Recover Resource Group. */
  recoverResourceGroup(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/resourcegroups/{id}/recover", { path: { id } }, options);
  }

  /** `GET /setup/v1/resources` — List Resources. */
  listResources(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/resources", { query }, options);
  }

  /** `POST /setup/v1/resources` — Create Resource. */
  createResource(
    body: RequestBody,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/resources", { query, body }, options);
  }

  /** `DELETE /setup/v1/resources/allocations/{id}` — Delete Allocation. */
  deleteResourceAllocation(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/resources/allocations/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/resources/allocations/{id}` — Get Allocation. */
  getResourceAllocation(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/resources/allocations/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/resources/allocations/{id}` — Update Allocation. */
  updateResourceAllocation(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/resources/allocations/{id}", { path: { id }, body }, options);
  }

  /** `DELETE /setup/v1/resources/block/{id}` — Delete Block. */
  deleteResourceBlock(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/resources/block/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/resources/block/{id}` — Update Block. */
  updateResourceBlock(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/resources/block/{id}", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/resources/blocks/{id}` — Get Block. */
  getResourceBlock(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/resources/blocks/{id}", { path: { id } }, options);
  }

  /** `POST /setup/v1/resources/bulk` — Create Resources Bulk. */
  createResourcesBulk(
    body: RequestBody,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.call("POST", "/setup/v1/resources/bulk", { query, body }, options);
  }

  /** `PUT /setup/v1/resources/bulk` — Update Resources Bulk. */
  updateResourcesBulk(
    body: RequestBody,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.call("PUT", "/setup/v1/resources/bulk", { query, body }, options);
  }

  /** `GET /setup/v1/resources/timezones` — Get Time Zones. */
  listResourceTimezones(options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/resources/timezones", {}, options);
  }

  /** `DELETE /setup/v1/resources/{id}` — Delete Resource. */
  deleteResource(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/resources/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/resources/{id}` — Get Resource. */
  getResource(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/resources/{id}", { path: { id }, query }, options);
  }

  /** `PUT /setup/v1/resources/{id}` — Update Resource. */
  updateResource(
    id: PathValue,
    body: RequestBody,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/resources/{id}", { path: { id }, query, body }, options);
  }

  /** `GET /setup/v1/resources/{id}/allocations` — List Resource Allocations. */
  listResourceAllocations(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/resources/{id}/allocations", { path: { id }, query }, options);
  }

  /** `POST /setup/v1/resources/{id}/allocations` — Create Allocation. */
  createResourceAllocation(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/resources/{id}/allocations", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/resources/{id}/availability` — List Weekly Availability. */
  getResourceAvailability(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/resources/{id}/availability", { path: { id } }, options);
  }

  /** `PUT /setup/v1/resources/{id}/availability` — Update Weekly Availability. */
  updateResourceAvailability(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/resources/{id}/availability", { path: { id }, body }, options);
  }

  /** `POST /setup/v1/resources/{id}/block` — Create Block. */
  createResourceBlock(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/resources/{id}/block", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/resources/{id}/blocks` — List Resource Blocks. */
  listResourceBlocks(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/resources/{id}/blocks", { path: { id }, query }, options);
  }

  /** `GET /setup/v1/resources/{id}/calendar/auth/google/{googleEmailAddress}` — Get Resource Google URL. */
  getResourceGoogleAuthUrl(
    id: PathValue,
    googleEmailAddress: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "GET",
      "/setup/v1/resources/{id}/calendar/auth/google/{googleEmailAddress}",
      { path: { id, googleEmailAddress }, query },
      options
    );
  }

  /** `GET /setup/v1/resources/{id}/calendar/auth/outlook/{outlookEmailAddress}` — Get Resource Outlook URL. */
  getResourceOutlookAuthUrl(
    id: PathValue,
    outlookEmailAddress: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "GET",
      "/setup/v1/resources/{id}/calendar/auth/outlook/{outlookEmailAddress}",
      { path: { id, outlookEmailAddress }, query },
      options
    );
  }

  /** `DELETE /setup/v1/resources/{id}/deleteimage` — Delete Resource Image. */
  deleteResourceImage(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/resources/{id}/deleteimage", { path: { id } }, options);
  }

  /** `PUT /setup/v1/resources/{id}/reassign/appointments/{resourceId}` — Reassign Resource. */
  reassignResourceAppointments(
    id: PathValue,
    resourceId: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.call(
      "PUT",
      "/setup/v1/resources/{id}/reassign/appointments/{resourceId}",
      { path: { id, resourceId }, query },
      options
    );
  }

  /** `PUT /setup/v1/resources/{id}/recover` — Recover Resource. */
  recoverResource(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/resources/{id}/recover", { path: { id }, query }, options);
  }

  /** `DELETE /setup/v1/resources/{id}/services` — Delete Linked Services. */
  deleteResourceServices(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/resources/{id}/services", { path: { id } }, options);
  }

  /** `POST /setup/v1/resources/{id}/services` — Create Linked Services. */
  createResourceServices(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/resources/{id}/services", { path: { id }, body }, options);
  }

  /** `PUT /setup/v1/resources/{id}/services` — Update Linked Services. */
  updateResourceServices(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/resources/{id}/services", { path: { id }, body }, options);
  }

  /** `POST /setup/v1/resources/{id}/uploadimage` — Upload Resource Image. */
  uploadResourceImage(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/resources/{id}/uploadimage", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/servicegroups` — List Service Groups. */
  listServiceGroups(
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/servicegroups", { query }, options);
  }

  /** `POST /setup/v1/servicegroups` — Create Service Group. */
  createServiceGroup(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/servicegroups", { body }, options);
  }

  /** `DELETE /setup/v1/servicegroups/{id}` — Delete Service Group. */
  deleteServiceGroup(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/servicegroups/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/servicegroups/{id}` — Get Service Group. */
  getServiceGroup(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/servicegroups/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/servicegroups/{id}` — Update Service Group. */
  updateServiceGroup(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/servicegroups/{id}", { path: { id }, body }, options);
  }

  /** `PUT /setup/v1/servicegroups/{id}/recover` — Recover Service Group. */
  recoverServiceGroup(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/servicegroups/{id}/recover", { path: { id } }, options);
  }

  /** `GET /setup/v1/services` — List Services. */
  listServices(query: Record<string, QueryValue> = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/services", { query }, options);
  }

  /** `POST /setup/v1/services` — Create Service. */
  createService(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/services", { body }, options);
  }

  /** `DELETE /setup/v1/services/allocations/{id}` — Delete Allocation. */
  deleteServiceAllocation(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/services/allocations/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/services/allocations/{id}` — Get Allocation. */
  getServiceAllocation(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/services/allocations/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/services/allocations/{id}` — Update Allocation. */
  updateServiceAllocation(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/services/allocations/{id}", { path: { id }, body }, options);
  }

  /** `DELETE /setup/v1/services/block/{id}` — Delete Block. */
  deleteServiceBlock(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/services/block/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/services/block/{id}` — Update Block. */
  updateServiceBlock(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/services/block/{id}", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/services/blocks/{id}` — Get Block. */
  getServiceBlock(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/services/blocks/{id}", { path: { id } }, options);
  }

  /** `POST /setup/v1/services/calendar` — Link Service to Calendar. */
  linkServiceCalendar(body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/services/calendar", { body }, options);
  }

  /** `DELETE /setup/v1/services/calendar/{id}` — Delete Service Links. */
  deleteServiceCalendarLinks(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/services/calendar/{id}", { path: { id } }, options);
  }

  /** `DELETE /setup/v1/services/{id}` — Delete Service. */
  deleteService(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/services/{id}", { path: { id } }, options);
  }

  /** `GET /setup/v1/services/{id}` — Get Service. */
  getService(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/services/{id}", { path: { id } }, options);
  }

  /** `PUT /setup/v1/services/{id}` — Update Service. */
  updateService(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/services/{id}", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/services/{id}/allocations` — List Service Allocations. */
  listServiceAllocations(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/services/{id}/allocations", { path: { id }, query }, options);
  }

  /** `POST /setup/v1/services/{id}/allocations` — Create Allocation. */
  createServiceAllocation(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/services/{id}/allocations", { path: { id }, body }, options);
  }

  /** `POST /setup/v1/services/{id}/allocations/bulk` — Create Allocations Bulk. */
  createServiceAllocationsBulk(
    id: PathValue,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.call("POST", "/setup/v1/services/{id}/allocations/bulk", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/services/{id}/availability` — Get Weekly Availability. */
  getServiceAvailability(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/services/{id}/availability", { path: { id } }, options);
  }

  /** `PUT /setup/v1/services/{id}/availability` — Update Weekly Availability. */
  updateServiceAvailability(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/services/{id}/availability", { path: { id }, body }, options);
  }

  /** `POST /setup/v1/services/{id}/block` — Create Block. */
  createServiceBlock(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/services/{id}/block", { path: { id }, body }, options);
  }

  /** `GET /setup/v1/services/{id}/blocks` — List Service Blocks. */
  listServiceBlocks(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/services/{id}/blocks", { path: { id }, query }, options);
  }

  /** `GET /setup/v1/services/{id}/calendar` — Get Linked Calendar. */
  getServiceCalendar(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/services/{id}/calendar", { path: { id }, query }, options);
  }

  /** `DELETE /setup/v1/services/{id}/deleteimage` — Delete Service Image. */
  deleteServiceImage(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("DELETE", "/setup/v1/services/{id}/deleteimage", { path: { id } }, options);
  }

  /** `PUT /setup/v1/services/{id}/recover` — Recover Service. */
  recoverService(id: PathValue, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("PUT", "/setup/v1/services/{id}/recover", { path: { id } }, options);
  }

  /** `GET /setup/v1/services/{id}/resources` — List Resources for Service. */
  listServiceResources(
    id: PathValue,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call("GET", "/setup/v1/services/{id}/resources", { path: { id }, query }, options);
  }

  /** `POST /setup/v1/services/{id}/uploadimage` — Upload Service Image. */
  uploadServiceImage(id: PathValue, body: RequestBody, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call("POST", "/setup/v1/services/{id}/uploadimage", { path: { id }, body }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    url: URL,
    body: RequestBody,
    options: RequestOptions
  ): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw lastError ?? new Error(`Request aborted: ${method} ${path}`);
      }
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
        if (this.accessToken) {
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
        if (options.signal?.aborted) {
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

/** Compact operation table: `"<METHOD> <path> <operationId>"` per OpenAPI operation. */
const ENDPOINT_TABLE: readonly string[] = [
  "GET /setup/v1/appointments listAppointments",
  "GET /setup/v1/appointments/{id} getAppointment",
  "PUT /setup/v1/appointments/{id}/reassign/resource/{resourceId} reassignAppointment",
  "GET /setup/v1/businessusers listBusinessUsers",
  "POST /setup/v1/businessusers createBusinessUser",
  "GET /setup/v1/businessusers/permissions listBusinessUserPermissions",
  "GET /setup/v1/businessusers/{email}/companies listBusinessUserCompanies",
  "DELETE /setup/v1/businessusers/{id} deleteBusinessUser",
  "GET /setup/v1/businessusers/{id} getBusinessUser",
  "PUT /setup/v1/businessusers/{id} updateBusinessUser",
  "GET /setup/v1/calendars listCalendars",
  "POST /setup/v1/calendars createCalendar",
  "DELETE /setup/v1/calendars/block/{id} deleteCalendarBlock",
  "PUT /setup/v1/calendars/block/{id} updateCalendarBlock",
  "GET /setup/v1/calendars/blocks/{id} getCalendarBlock",
  "DELETE /setup/v1/calendars/{id} deleteCalendar",
  "GET /setup/v1/calendars/{id} getCalendar",
  "PUT /setup/v1/calendars/{id} updateCalendar",
  "POST /setup/v1/calendars/{id}/block createCalendarBlock",
  "GET /setup/v1/calendars/{id}/blocks listCalendarBlocks",
  "PUT /setup/v1/calendars/{id}/recover recoverCalendar",
  "GET /setup/v1/calendars/{id}/services listCalendarServices",
  "GET /setup/v1/companies getCompany",
  "POST /setup/v1/companies createCompany",
  "PUT /setup/v1/companies updateCompany",
  "GET /setup/v1/companies/domains listCompanyDomains",
  "POST /setup/v1/companies/domains createCompanyDomain",
  "DELETE /setup/v1/companies/domains/{id} deleteCompanyDomain",
  "GET /setup/v1/companies/domains/{id} getCompanyDomain",
  "PUT /setup/v1/companies/domains/{id} updateCompanyDomain",
  "GET /setup/v1/companies/email/templates listEmailTemplates",
  "DELETE /setup/v1/companies/email/templates/master deleteMasterTemplateSettings",
  "GET /setup/v1/companies/email/templates/master getMasterTemplateSettings",
  "POST /setup/v1/companies/email/templates/master createMasterTemplateSettings",
  "GET /setup/v1/companies/email/templates/{templateName} getEmailTemplate",
  "GET /setup/v1/companies/regions listRegions",
  "POST /setup/v1/companies/regions createRegion",
  "DELETE /setup/v1/companies/regions/{id} deleteRegion",
  "GET /setup/v1/companies/regions/{id} getRegion",
  "PUT /setup/v1/companies/regions/{id} updateRegion",
  "GET /setup/v1/companies/timezones/{date} listTimezones",
  "GET /setup/v1/customers listCustomers",
  "GET /setup/v1/customers/{id} getCustomer",
  "GET /setup/v1/customers/{id}/privacy getCustomerPrivacy",
  "GET /setup/v1/locations listLocations",
  "POST /setup/v1/locations createLocation",
  "POST /setup/v1/locations/bulk createLocationsBulk",
  "DELETE /setup/v1/locations/services/{id} unlinkLocationService",
  "GET /setup/v1/locations/services/{id} getLocationService",
  "DELETE /setup/v1/locations/{id} deleteLocation",
  "GET /setup/v1/locations/{id} getLocation",
  "PUT /setup/v1/locations/{id} updateLocation",
  "GET /setup/v1/locations/{id}/appointmentreminders getLocationReminders",
  "PUT /setup/v1/locations/{id}/appointmentreminders updateLocationReminders",
  "DELETE /setup/v1/locations/{id}/deleteallimages deleteAllLocationImages",
  "DELETE /setup/v1/locations/{id}/deleteimage deleteLocationImage",
  "GET /setup/v1/locations/{id}/email/templates listLocationEmailTemplates",
  "POST /setup/v1/locations/{id}/email/templates createLocationEmailTemplate",
  "DELETE /setup/v1/locations/{id}/email/templates/master deleteLocationMasterTemplateSettings",
  "GET /setup/v1/locations/{id}/email/templates/master getLocationMasterTemplateSettings",
  "POST /setup/v1/locations/{id}/email/templates/master createLocationMasterTemplateSettings",
  "DELETE /setup/v1/locations/{id}/email/templates/{templateName} deleteLocationEmailTemplate",
  "GET /setup/v1/locations/{id}/email/templates/{templateName} getLocationEmailTemplate",
  "DELETE /setup/v1/locations/{id}/google/service/account deleteGoogleServiceAccount",
  "POST /setup/v1/locations/{id}/google/service/account createGoogleServiceAccount",
  "PUT /setup/v1/locations/{id}/holidays/{holidayId}/{closed} updateLocationHolidays",
  "PUT /setup/v1/locations/{id}/recover recoverLocation",
  "DELETE /setup/v1/locations/{id}/services deleteLocationServices",
  "GET /setup/v1/locations/{id}/services listLocationServices",
  "POST /setup/v1/locations/{id}/services createLocationService",
  "PUT /setup/v1/locations/{id}/settings/scope/{settingsScope} updateLocationSettingsScope",
  "POST /setup/v1/locations/{id}/uploadimage uploadLocationImage",
  "GET /setup/v1/resourcegroups listResourceGroups",
  "POST /setup/v1/resourcegroups createResourceGroup",
  "DELETE /setup/v1/resourcegroups/{id} deleteResourceGroup",
  "GET /setup/v1/resourcegroups/{id} getResourceGroup",
  "PUT /setup/v1/resourcegroups/{id} updateResourceGroup",
  "PUT /setup/v1/resourcegroups/{id}/recover recoverResourceGroup",
  "GET /setup/v1/resources listResources",
  "POST /setup/v1/resources createResource",
  "DELETE /setup/v1/resources/allocations/{id} deleteResourceAllocation",
  "GET /setup/v1/resources/allocations/{id} getResourceAllocation",
  "PUT /setup/v1/resources/allocations/{id} updateResourceAllocation",
  "DELETE /setup/v1/resources/block/{id} deleteResourceBlock",
  "PUT /setup/v1/resources/block/{id} updateResourceBlock",
  "GET /setup/v1/resources/blocks/{id} getResourceBlock",
  "POST /setup/v1/resources/bulk createResourcesBulk",
  "PUT /setup/v1/resources/bulk updateResourcesBulk",
  "GET /setup/v1/resources/timezones listResourceTimezones",
  "DELETE /setup/v1/resources/{id} deleteResource",
  "GET /setup/v1/resources/{id} getResource",
  "PUT /setup/v1/resources/{id} updateResource",
  "GET /setup/v1/resources/{id}/allocations listResourceAllocations",
  "POST /setup/v1/resources/{id}/allocations createResourceAllocation",
  "GET /setup/v1/resources/{id}/availability getResourceAvailability",
  "PUT /setup/v1/resources/{id}/availability updateResourceAvailability",
  "POST /setup/v1/resources/{id}/block createResourceBlock",
  "GET /setup/v1/resources/{id}/blocks listResourceBlocks",
  "GET /setup/v1/resources/{id}/calendar/auth/google/{googleEmailAddress} getResourceGoogleAuthUrl",
  "GET /setup/v1/resources/{id}/calendar/auth/outlook/{outlookEmailAddress} getResourceOutlookAuthUrl",
  "DELETE /setup/v1/resources/{id}/deleteimage deleteResourceImage",
  "PUT /setup/v1/resources/{id}/reassign/appointments/{resourceId} reassignResourceAppointments",
  "PUT /setup/v1/resources/{id}/recover recoverResource",
  "DELETE /setup/v1/resources/{id}/services deleteResourceServices",
  "POST /setup/v1/resources/{id}/services createResourceServices",
  "PUT /setup/v1/resources/{id}/services updateResourceServices",
  "POST /setup/v1/resources/{id}/uploadimage uploadResourceImage",
  "GET /setup/v1/servicegroups listServiceGroups",
  "POST /setup/v1/servicegroups createServiceGroup",
  "DELETE /setup/v1/servicegroups/{id} deleteServiceGroup",
  "GET /setup/v1/servicegroups/{id} getServiceGroup",
  "PUT /setup/v1/servicegroups/{id} updateServiceGroup",
  "PUT /setup/v1/servicegroups/{id}/recover recoverServiceGroup",
  "GET /setup/v1/services listServices",
  "POST /setup/v1/services createService",
  "DELETE /setup/v1/services/allocations/{id} deleteServiceAllocation",
  "GET /setup/v1/services/allocations/{id} getServiceAllocation",
  "PUT /setup/v1/services/allocations/{id} updateServiceAllocation",
  "DELETE /setup/v1/services/block/{id} deleteServiceBlock",
  "PUT /setup/v1/services/block/{id} updateServiceBlock",
  "GET /setup/v1/services/blocks/{id} getServiceBlock",
  "POST /setup/v1/services/calendar linkServiceCalendar",
  "DELETE /setup/v1/services/calendar/{id} deleteServiceCalendarLinks",
  "DELETE /setup/v1/services/{id} deleteService",
  "GET /setup/v1/services/{id} getService",
  "PUT /setup/v1/services/{id} updateService",
  "GET /setup/v1/services/{id}/allocations listServiceAllocations",
  "POST /setup/v1/services/{id}/allocations createServiceAllocation",
  "POST /setup/v1/services/{id}/allocations/bulk createServiceAllocationsBulk",
  "GET /setup/v1/services/{id}/availability getServiceAvailability",
  "PUT /setup/v1/services/{id}/availability updateServiceAvailability",
  "POST /setup/v1/services/{id}/block createServiceBlock",
  "GET /setup/v1/services/{id}/blocks listServiceBlocks",
  "GET /setup/v1/services/{id}/calendar getServiceCalendar",
  "DELETE /setup/v1/services/{id}/deleteimage deleteServiceImage",
  "PUT /setup/v1/services/{id}/recover recoverService",
  "GET /setup/v1/services/{id}/resources listServiceResources",
  "POST /setup/v1/services/{id}/uploadimage uploadServiceImage",
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map((entry): EndpointSpec => {
  const first = entry.indexOf(" ");
  const last = entry.lastIndexOf(" ");
  return {
    method: entry.slice(0, first),
    path: entry.slice(first + 1, last),
    operationId: entry.slice(last + 1),
  };
});
