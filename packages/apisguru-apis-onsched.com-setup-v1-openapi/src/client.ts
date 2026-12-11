/**
 * Zero-dependency TypeScript SDK for the OnSched Setup API
 * (`apisguru-apis-onsched.com-setup-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in {@link ENDPOINT_TABLE}; the named
 * helpers, {@link SDK_ENDPOINTS} and the MCP tools are all derived from it.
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
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: RequestBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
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
const RETRYABLE = new Set([429, 502, 503, 504]);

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

/** Typed client for the OnSched Setup API. */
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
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
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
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

/** Named helpers installed on the prototype from the endpoint table. */
export interface OrchidClient {
  listAppointments(query?: Record<string, QueryValue>, options?: RequestOptions): Promise<JsonObject>;
  getCompany(options?: RequestOptions): Promise<JsonObject>;
  getCustomer(id: PathValue): Promise<JsonObject>;
  deleteBusinessUser(id: PathValue): Promise<unknown>;
  getEmailTemplate(templateName: PathValue): Promise<JsonObject>;
  listLocations(query?: Record<string, QueryValue>, options?: RequestOptions): Promise<JsonObject>;
  getLocation(id: PathValue, options?: RequestOptions): Promise<JsonObject>;
  updateLocation(
    id: PathValue,
    body: RequestBody,
    query?: Record<string, QueryValue>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  getResource(id: PathValue, query?: Record<string, QueryValue>): Promise<JsonObject>;
  getService(id: PathValue): Promise<JsonObject>;
}

type NamedMethod = (this: OrchidClient, ...args: unknown[]) => unknown;

function isRequestOptions(value: unknown): value is RequestOptions {
  return typeof value === "object" && value !== null && "signal" in value;
}

function namedMethod(endpoint: EndpointSpec): NamedMethod {
  const placeholders = [...endpoint.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
  const acceptsBody = endpoint.method !== "GET" && endpoint.method !== "HEAD";
  return function (this: OrchidClient, ...args: unknown[]): unknown {
    const path: Record<string, PathValue> = {};
    for (let index = 0; index < placeholders.length; index += 1) {
      path[placeholders[index] ?? ""] = args[index] as PathValue;
    }
    let cursor = placeholders.length;
    const params: OperationParams = { path };
    if (acceptsBody && cursor < args.length) {
      params.body = args[cursor];
      cursor += 1;
    }
    const candidate = args[cursor];
    if (candidate !== undefined && !isRequestOptions(candidate)) {
      params.query = candidate as Record<string, QueryValue>;
      cursor += 1;
    }
    return this.call(endpoint.method, endpoint.path, params, (args[cursor] ?? {}) as RequestOptions);
  };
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

const NAMED = OrchidClient.prototype as unknown as Record<string, NamedMethod>;
for (const endpoint of SDK_ENDPOINTS) {
  NAMED[endpoint.operationId] = namedMethod(endpoint);
}
