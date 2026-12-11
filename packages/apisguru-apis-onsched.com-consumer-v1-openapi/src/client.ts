/**
 * Zero-dependency TypeScript SDK for the OnSched Consumer API
 * (`apisguru-apis-onsched.com-consumer-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All untrusted input (path parameters, query values, headers, JSON bodies,
 * base URLs) passes through the hardening helpers in `./guard`.
 */
import {
  assertNoControlChars,
  assertSafeKey,
  assertSafeStructure,
  isDangerousKey,
  redact,
  sanitizeHeader,
} from "./guard";

/** One OpenAPI operation exposed by this SDK. */
export type EndpointSpec = {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/consumer/v1/appointments", operationId: "listAppointments" },
  { method: "POST", path: "/consumer/v1/appointments", operationId: "createAppointment" },
  { method: "GET", path: "/consumer/v1/appointments/bookingfields", operationId: "getAppointmentBookingFields" },
  { method: "GET", path: "/consumer/v1/appointments/customfields", operationId: "getAppointmentCustomFields" },
  { method: "DELETE", path: "/consumer/v1/appointments/{id}", operationId: "deleteAppointment" },
  { method: "GET", path: "/consumer/v1/appointments/{id}", operationId: "getAppointment" },
  { method: "PUT", path: "/consumer/v1/appointments/{id}/book", operationId: "bookAppointment" },
  { method: "PUT", path: "/consumer/v1/appointments/{id}/cancel", operationId: "cancelAppointment" },
  { method: "PUT", path: "/consumer/v1/appointments/{id}/confirm", operationId: "confirmAppointment" },
  { method: "PUT", path: "/consumer/v1/appointments/{id}/noshow", operationId: "setAppointmentNoShow" },
  { method: "PUT", path: "/consumer/v1/appointments/{id}/reschedule", operationId: "rescheduleAppointment" },
  { method: "PUT", path: "/consumer/v1/appointments/{id}/reserve", operationId: "reserveAppointment" },
  { method: "GET", path: "/consumer/v1/availability/{serviceId}/{startDate}/{endDate}", operationId: "getAvailability" },
  { method: "GET", path: "/consumer/v1/availability/{serviceId}/{startDate}/{endDate}/days", operationId: "getAvailableDays" },
  {
    method: "GET",
    path: "/consumer/v1/availability/{serviceId}/{startDate}/{endDate}/unavailable",
    operationId: "getUnavailableTimes",
  },
  { method: "GET", path: "/consumer/v1/customers", operationId: "listCustomers" },
  { method: "POST", path: "/consumer/v1/customers", operationId: "createCustomer" },
  { method: "GET", path: "/consumer/v1/customers/bookingfields", operationId: "getCustomerBookingFields" },
  { method: "GET", path: "/consumer/v1/customers/countries", operationId: "listCountries" },
  { method: "GET", path: "/consumer/v1/customers/customfields", operationId: "getCustomerCustomFields" },
  { method: "GET", path: "/consumer/v1/customers/states", operationId: "listStates" },
  { method: "DELETE", path: "/consumer/v1/customers/{id}", operationId: "deleteCustomer" },
  { method: "GET", path: "/consumer/v1/customers/{id}", operationId: "getCustomer" },
  { method: "PUT", path: "/consumer/v1/customers/{id}", operationId: "updateCustomer" },
  { method: "GET", path: "/consumer/v1/locations", operationId: "listLocations" },
  { method: "GET", path: "/consumer/v1/locations/{id}", operationId: "getLocation" },
  { method: "GET", path: "/consumer/v1/resourcegroups", operationId: "listResourceGroups" },
  { method: "GET", path: "/consumer/v1/resourcegroups/{id}", operationId: "getResourceGroup" },
  { method: "GET", path: "/consumer/v1/resources", operationId: "listResources" },
  { method: "GET", path: "/consumer/v1/resources/{id}", operationId: "getResource" },
  { method: "GET", path: "/consumer/v1/resources/{id}/services", operationId: "getResourceServices" },
  { method: "GET", path: "/consumer/v1/servicegroups", operationId: "listServiceGroups" },
  { method: "GET", path: "/consumer/v1/servicegroups/{id}", operationId: "getServiceGroup" },
  { method: "GET", path: "/consumer/v1/services", operationId: "listServices" },
  { method: "GET", path: "/consumer/v1/services/allocations/{id}", operationId: "getServiceAllocation" },
  { method: "GET", path: "/consumer/v1/services/{id}", operationId: "getService" },
  { method: "GET", path: "/consumer/v1/services/{id}/allocations", operationId: "listServiceAllocations" },
  { method: "GET", path: "/consumer/v1/services/{id}/resources", operationId: "listServiceResources" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Paged list envelope shared by most OnSched list endpoints. */
export type ListEnvelope<T> = {
  count?: number;
  total?: number;
  hasMore?: boolean;
  object?: string;
  url?: string;
  data?: T[];
};

/** Appointment record. */
export type Appointment = {
  id?: string;
  status?: string;
  startDateTime?: string;
  endDateTime?: string;
  serviceId?: string;
  resourceId?: string;
  customerId?: string;
  locationId?: string;
  confirmed?: boolean;
  name?: string;
  email?: string;
  [key: string]: unknown;
};

/** Customer record. */
export type Customer = {
  id?: string;
  name?: string;
  firstname?: string;
  lastname?: string;
  email?: string;
  locationId?: string;
  [key: string]: unknown;
};

/** Business location record. */
export type Location = {
  id?: string;
  name?: string;
  timezoneIana?: string;
  primaryBusiness?: boolean;
  [key: string]: unknown;
};

/** Resource record. */
export type Resource = {
  id?: string;
  name?: string;
  email?: string;
  groupId?: string;
  locationId?: string;
  [key: string]: unknown;
};

/** Service record. */
export type Service = {
  id?: string;
  name?: string;
  duration?: number;
  serviceGroupId?: number;
  description?: string;
  [key: string]: unknown;
};

/** Service group record. */
export type ServiceGroup = {
  id?: string;
  name?: string;
  description?: string;
  locationId?: string;
  [key: string]: unknown;
};

/** Resource group record. */
export type ResourceGroup = {
  id?: string;
  name?: string;
  description?: string;
  locationId?: string;
  [key: string]: unknown;
};

/** Service allocation record. */
export type ServiceAllocation = {
  id?: string;
  serviceId?: string;
  resourceId?: string;
  startDate?: string;
  startTime?: number;
  endDate?: string;
  endTime?: number;
  bookingLimit?: number;
  [key: string]: unknown;
};

/** Country record. */
export type Country = {
  code?: string;
  name?: string;
  object?: string;
};

/** State record. */
export type State = {
  code?: string;
  name?: string;
  country?: string;
  countryName?: string;
  object?: string;
};

/** Booking field definition. */
export type BookingField = {
  id?: string;
  fieldName?: string;
  fieldLabel?: string;
  fieldType?: string;
  fieldLength?: number;
  fieldRequired?: boolean;
  [key: string]: unknown;
};

/** Custom field definition. */
export type CustomFieldDefinition = {
  id?: string;
  fieldKey?: string;
  fieldLabel?: string;
  fieldType?: string;
  fieldLength?: number;
  fieldRequired?: boolean;
  [key: string]: unknown;
};

/** Availability result for a date range. */
export type Availability = {
  serviceId?: string;
  locationId?: string;
  startDate?: string;
  endDate?: string;
  timezoneName?: string;
  tzRequested?: number;
  availableDays?: JsonObject[];
  availableTimes?: JsonObject[];
  [key: string]: unknown;
};

/** Day-level availability result. */
export type AvailabilityDay = {
  serviceId?: string;
  resourceId?: string;
  tzRequested?: number;
  availableDays?: JsonObject[];
  [key: string]: unknown;
};

/** Unavailability explanation entry. */
export type UnavailableTime = {
  date?: string;
  startDateTime?: string;
  endDateTime?: string;
  reason?: string;
  reasonCode?: string;
  entityType?: string;
  [key: string]: unknown;
};

/** Constructor options for {@link OrchidClient}. */
export type ClientOptions = {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static OAuth2 bearer token. */
  accessToken?: string;
  /** Async bearer token provider (client-credentials refresh, etc.). */
  tokenProvider?: () => Promise<string> | string;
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
};

/** Per-call options. */
export type RequestOptions = {
  signal?: AbortSignal;
};

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redact(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://sandbox-api.onsched.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const MAX_RETRY_DELAY_MS = 2_000;
const ABORTED_MESSAGE = "Request aborted";

/** True when the caller signal has already fired (kept out of narrowing scopes). */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Validate a base URL: http(s) only, no embedded credentials, no control
 * characters. Returns the parsed URL so callers can compare origins.
 */
function parseBaseUrl(baseUrl: string): URL {
  assertNoControlChars(baseUrl, "base URL");
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (parsed.hostname === "") {
    throw new Error("Base URL must include a host");
  }
  return parsed;
}

function fillPath(template: string, params?: Record<string, PathValue>): string {
  if (params !== undefined) {
    for (const key of Object.keys(params)) {
      assertSafeKey(key);
    }
  }
  return template.replace(PATH_PARAM, (_match: string, key: string) => {
    const value = params?.[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const raw = String(value);
    assertNoControlChars(raw, `path parameter ${key}`);
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }
    if (
      decoded.includes("..") ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      raw.includes("..") ||
      raw.includes("/") ||
      raw.includes("\\") ||
      /%2e|%2f|%5c/i.test(raw)
    ) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
  });
}

/** Abortable backoff: rejects with `Request aborted` as soon as the signal fires. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isAborted(signal)) {
      reject(new Error(ABORTED_MESSAGE));
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onAbort = (): void => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      reject(new Error(ABORTED_MESSAGE));
    };
    timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text.slice(0, 4096));
    }
    return text;
  }
}

/** Parameters shared by every paged list endpoint. */
export type PageParams = {
  offset?: number;
  limit?: number;
};

/** Parameters of `GET /consumer/v1/appointments`. */
export type ListAppointmentsParams = PageParams & {
  locationId?: string;
  email?: string;
  lastname?: string;
  phone?: string;
  serviceId?: string;
  calendarId?: string;
  resourceId?: string;
  customerId?: string;
  serviceAllocationId?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  bookedBy?: string;
};

/** Body of `POST /consumer/v1/appointments`. */
export type AppointmentInitialInput = {
  startDateTime: string;
  endDateTime: string;
  serviceId: string;
  locationId?: string;
  resourceId?: string;
  resourceIds?: string;
  resourceGroupId?: string;
  serviceAllocationId?: string;
  customerId?: string;
  calendarId?: string;
  bookingWindowId?: string;
  travelAppointmentId?: string;
  travelTimeMins?: number;
  bookedBy?: string;
  email?: string;
  name?: string;
  phone?: string;
  phoneType?: string;
  notes?: string;
  customerMessage?: string;
  groupSize?: number;
  location?: string;
  timezoneName?: string;
  appointmentBookingFields?: { name?: string; value?: string }[];
  customerBookingFields?: { name?: string; value?: string }[];
  customFields?: Record<string, string | undefined>;
};

/** Body of `PUT /consumer/v1/appointments/{id}/book`. */
export type AppointmentBookInput = {
  email?: string;
  name?: string;
  phone?: string;
  phoneExt?: string;
  phoneType?: string;
  notes?: string;
  customerMessage?: string;
  groupSize?: number;
  appointmentBookingFields?: { name?: string; value?: string }[];
  customerBookingFields?: { name?: string; value?: string }[];
  customFields?: Record<string, string | undefined>;
};

/** Body of `PUT /consumer/v1/appointments/{id}/reserve`. */
export type AppointmentReserveInput = AppointmentBookInput;

/** Body of `PUT /consumer/v1/appointments/{id}/reschedule`. */
export type AppointmentRescheduleInput = {
  startDateTime: string;
  endDateTime: string;
  serviceId?: string;
  resourceId?: string;
  resourceIds?: string;
  travelAppointmentId?: string;
  travelTimeMins?: number;
};

/** Body of `PUT /consumer/v1/appointments/{id}/noshow`. */
export type AppointmentNoShowInput = JsonObject;

/** Parameters of `GET /consumer/v1/customers`. */
export type ListCustomersParams = PageParams & {
  locationId?: string;
  groupId?: string;
  email?: string;
  lastname?: string;
  deleted?: boolean;
};

/** Body of `POST /consumer/v1/customers`. */
export type CustomerInput = {
  email?: string;
  name?: string;
  firstname?: string;
  lastname?: string;
  locationId?: string;
  type?: number;
  notificationType?: string;
  sendLeadNotification?: boolean;
  stripeCustomerId?: string;
  address?: {
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  contact?: {
    businessPhone?: string;
    businessPhoneExt?: string;
    conferenceInfo?: string;
    homePhone?: string;
    mobilePhone?: string;
    preferredPhoneType?: string;
    skypeUsername?: string;
  };
  customFields?: Record<string, string | undefined>;
};

/** Body of `PUT /consumer/v1/customers/{id}`. */
export type CustomerUpdateInput = CustomerInput;

/** Parameters of `GET /consumer/v1/availability/{serviceId}/{startDate}/{endDate}`. */
export type AvailabilityParams = {
  startTime?: number;
  endTime?: number;
  locationId?: string;
  resourceId?: string;
  resourceGroupId?: string;
  resourceIds?: string;
  roundRobin?: string;
  duration?: number;
  interval?: number;
  timezoneName?: string;
  tzOffset?: number;
  destination?: string;
  dayAvailabilityStartDate?: string;
  dayAvailability?: number;
  firstDayAvailable?: boolean;
};

/** Parameters of `GET /consumer/v1/availability/{serviceId}/{startDate}/{endDate}/days`. */
export type AvailabilityDaysParams = {
  locationId?: string;
  resourceId?: string;
  tzOffset?: number;
};

/** Parameters of `GET /consumer/v1/availability/{serviceId}/{startDate}/{endDate}/unavailable`. */
export type UnavailableTimesParams = {
  locationId?: string;
  resourceId?: string;
  duration?: number;
  tzOffset?: number;
  skipTimePastUnavailability?: boolean;
};

/** Parameters of `GET /consumer/v1/locations`. */
export type ListLocationsParams = PageParams & {
  name?: string;
  nearestTo?: string;
  proximity?: number;
  units?: string;
  serviceId?: string;
  friendlyId?: string;
  regionId?: string;
  ignorePrimary?: boolean;
};

/** Parameters of resource group listing. */
export type ListResourceGroupsParams = PageParams & {
  locationId?: string;
  deleted?: boolean;
};

/** Parameters of resource listing. */
export type ListResourcesParams = PageParams & {
  locationId?: string;
  resourceGroupId?: number;
  email?: string;
  name?: string;
  sortOrder?: string;
};

/** Parameters of service group listing. */
export type ListServiceGroupsParams = PageParams & {
  locationId?: string;
};

/** Parameters of service listing. */
export type ListServicesParams = PageParams & {
  locationId?: string;
  serviceGroupId?: number;
  defaultService?: boolean;
  allLocations?: boolean;
  scope?: "company" | "location" | "all";
  name?: string;
  serviceId?: string;
  sortOrder?: "natural" | "name";
  sortDescending?: boolean;
};

/** Parameters of service allocation listing. */
export type ListServiceAllocationsParams = PageParams & {
  locationId?: string;
  resourceId?: string;
  startDate?: string;
  endDate?: string;
};

/** Parameters of resource-linked-services listing. */
export type ResourceServicesParams = PageParams;

/** Parameters of service-resources listing. */
export type ServiceResourcesParams = PageParams & {
  locationId?: string;
};

/** Parameters of customer custom fields. */
export type CustomerCustomFieldsParams = {
  locationId?: string;
  leadQuestions?: boolean;
};

/**
 * Typed client for the OnSched Consumer API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ONSCHED_TOKEN });
 * const availability = await client.getAvailability("42", "2024-05-01", "2024-05-07");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string> | string) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const rawBase = options.baseUrl ?? DEFAULT_BASE_URL;
    assertNoControlChars(rawBase, "base URL");
    let parsed: URL;
    try {
      parsed = new URL(rawBase);
    } catch {
      throw new Error("Invalid base URL");
    }
    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("Base URL must not embed credentials");
    }
    this.baseUrl = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      sanitizeHeader(name, value);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertNoControlChars(path, "request path");
    const base = parseBaseUrl(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isDangerousKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertNoControlChars(text, `query parameter ${key}`);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** GET /consumer/v1/appointments */
  listAppointments(params: ListAppointmentsParams = {}, options: RequestOptions = {}): Promise<ListEnvelope<Appointment>> {
    return this.send("GET", "/consumer/v1/appointments", { query: params, signal: options.signal });
  }

  /** POST /consumer/v1/appointments */
  createAppointment(
    body: AppointmentInitialInput,
    params: { completeBooking?: string } = {},
    options: RequestOptions = {}
  ): Promise<Appointment> {
    return this.send("POST", "/consumer/v1/appointments", {
      query: params,
      body,
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/appointments/bookingfields */
  getAppointmentBookingFields(
    params: { locationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send("GET", "/consumer/v1/appointments/bookingfields", { query: params, signal: options.signal });
  }

  /** GET /consumer/v1/appointments/customfields */
  getAppointmentCustomFields(
    params: { locationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send("GET", "/consumer/v1/appointments/customfields", { query: params, signal: options.signal });
  }

  /** DELETE /consumer/v1/appointments/{id} */
  deleteAppointment(id: string, options: RequestOptions = {}): Promise<Appointment> {
    return this.send("DELETE", "/consumer/v1/appointments/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/appointments/{id} */
  getAppointment(id: string, options: RequestOptions = {}): Promise<Appointment> {
    return this.send("GET", "/consumer/v1/appointments/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** PUT /consumer/v1/appointments/{id}/book */
  bookAppointment(id: string, body: AppointmentBookInput = {}, options: RequestOptions = {}): Promise<Appointment> {
    return this.send("PUT", "/consumer/v1/appointments/{id}/book", {
      pathParams: { id },
      body,
      signal: options.signal,
    });
  }

  /** PUT /consumer/v1/appointments/{id}/cancel */
  cancelAppointment(id: string, options: RequestOptions = {}): Promise<Appointment> {
    return this.send("PUT", "/consumer/v1/appointments/{id}/cancel", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** PUT /consumer/v1/appointments/{id}/confirm */
  confirmAppointment(id: number, params: { undo?: boolean } = {}, options: RequestOptions = {}): Promise<void> {
    return this.send("PUT", "/consumer/v1/appointments/{id}/confirm", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** PUT /consumer/v1/appointments/{id}/noshow */
  setAppointmentNoShow(
    id: number,
    body: AppointmentNoShowInput = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("PUT", "/consumer/v1/appointments/{id}/noshow", {
      pathParams: { id },
      body,
      signal: options.signal,
    });
  }

  /** PUT /consumer/v1/appointments/{id}/reschedule */
  rescheduleAppointment(
    id: string,
    body: AppointmentRescheduleInput,
    options: RequestOptions = {}
  ): Promise<Appointment> {
    return this.send("PUT", "/consumer/v1/appointments/{id}/reschedule", {
      pathParams: { id },
      body,
      signal: options.signal,
    });
  }

  /** PUT /consumer/v1/appointments/{id}/reserve */
  reserveAppointment(
    id: string,
    body: AppointmentReserveInput = {},
    params: { sendNotifications?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("PUT", "/consumer/v1/appointments/{id}/reserve", {
      pathParams: { id },
      query: params,
      body,
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/availability/{serviceId}/{startDate}/{endDate} */
  getAvailability(
    serviceId: string,
    startDate: string,
    endDate: string,
    params: AvailabilityParams = {},
    options: RequestOptions = {}
  ): Promise<Availability> {
    return this.send("GET", "/consumer/v1/availability/{serviceId}/{startDate}/{endDate}", {
      pathParams: { serviceId, startDate, endDate },
      query: params,
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/availability/{serviceId}/{startDate}/{endDate}/days */
  getAvailableDays(
    serviceId: string,
    startDate: string,
    endDate: string,
    params: AvailabilityDaysParams = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityDay> {
    return this.send("GET", "/consumer/v1/availability/{serviceId}/{startDate}/{endDate}/days", {
      pathParams: { serviceId, startDate, endDate },
      query: params,
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/availability/{serviceId}/{startDate}/{endDate}/unavailable */
  getUnavailableTimes(
    serviceId: string,
    startDate: string,
    endDate: string,
    params: UnavailableTimesParams = {},
    options: RequestOptions = {}
  ): Promise<{ object?: string; url?: string; unavailableTimes?: UnavailableTime[] }> {
    return this.send("GET", "/consumer/v1/availability/{serviceId}/{startDate}/{endDate}/unavailable", {
      pathParams: { serviceId, startDate, endDate },
      query: params,
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/customers */
  listCustomers(params: ListCustomersParams = {}, options: RequestOptions = {}): Promise<ListEnvelope<Customer>> {
    return this.send("GET", "/consumer/v1/customers", { query: params, signal: options.signal });
  }

  /** POST /consumer/v1/customers */
  createCustomer(body: CustomerInput, options: RequestOptions = {}): Promise<Customer> {
    return this.send("POST", "/consumer/v1/customers", { body, signal: options.signal });
  }

  /** GET /consumer/v1/customers/bookingfields */
  getCustomerBookingFields(
    params: { locationId?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send("GET", "/consumer/v1/customers/bookingfields", { query: params, signal: options.signal });
  }

  /** GET /consumer/v1/customers/countries */
  listCountries(options: RequestOptions = {}): Promise<Country[]> {
    return this.send("GET", "/consumer/v1/customers/countries", { signal: options.signal });
  }

  /** GET /consumer/v1/customers/customfields */
  getCustomerCustomFields(
    params: CustomerCustomFieldsParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send("GET", "/consumer/v1/customers/customfields", { query: params, signal: options.signal });
  }

  /** GET /consumer/v1/customers/states */
  listStates(params: { country?: string } = {}, options: RequestOptions = {}): Promise<State[]> {
    return this.send("GET", "/consumer/v1/customers/states", { query: params, signal: options.signal });
  }

  /** DELETE /consumer/v1/customers/{id} */
  deleteCustomer(id: string, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", "/consumer/v1/customers/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/customers/{id} */
  getCustomer(id: string, options: RequestOptions = {}): Promise<Customer> {
    return this.send("GET", "/consumer/v1/customers/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** PUT /consumer/v1/customers/{id} */
  updateCustomer(id: string, body: CustomerUpdateInput, options: RequestOptions = {}): Promise<void> {
    return this.send("PUT", "/consumer/v1/customers/{id}", {
      pathParams: { id },
      body,
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/locations */
  listLocations(params: ListLocationsParams = {}, options: RequestOptions = {}): Promise<ListEnvelope<Location>> {
    return this.send("GET", "/consumer/v1/locations", { query: params, signal: options.signal });
  }

  /** GET /consumer/v1/locations/{id} */
  getLocation(id: string, options: RequestOptions = {}): Promise<Location> {
    return this.send("GET", "/consumer/v1/locations/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/resourcegroups */
  listResourceGroups(
    params: ListResourceGroupsParams = {},
    options: RequestOptions = {}
  ): Promise<ListEnvelope<ResourceGroup>> {
    return this.send("GET", "/consumer/v1/resourcegroups", { query: params, signal: options.signal });
  }

  /** GET /consumer/v1/resourcegroups/{id} */
  getResourceGroup(id: string, options: RequestOptions = {}): Promise<ResourceGroup> {
    return this.send("GET", "/consumer/v1/resourcegroups/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/resources */
  listResources(params: ListResourcesParams = {}, options: RequestOptions = {}): Promise<ListEnvelope<Resource>> {
    return this.send("GET", "/consumer/v1/resources", { query: params, signal: options.signal });
  }

  /** GET /consumer/v1/resources/{id} */
  getResource(id: number, options: RequestOptions = {}): Promise<Resource> {
    return this.send("GET", "/consumer/v1/resources/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/resources/{id}/services */
  getResourceServices(
    id: number,
    params: ResourceServicesParams = {},
    options: RequestOptions = {}
  ): Promise<ListEnvelope<Service>> {
    return this.send("GET", "/consumer/v1/resources/{id}/services", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/servicegroups */
  listServiceGroups(
    params: ListServiceGroupsParams = {},
    options: RequestOptions = {}
  ): Promise<ListEnvelope<ServiceGroup>> {
    return this.send("GET", "/consumer/v1/servicegroups", { query: params, signal: options.signal });
  }

  /** GET /consumer/v1/servicegroups/{id} */
  getServiceGroup(id: number, options: RequestOptions = {}): Promise<ServiceGroup> {
    return this.send("GET", "/consumer/v1/servicegroups/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/services */
  listServices(params: ListServicesParams = {}, options: RequestOptions = {}): Promise<ListEnvelope<Service>> {
    return this.send("GET", "/consumer/v1/services", { query: params, signal: options.signal });
  }

  /** GET /consumer/v1/services/allocations/{id} */
  getServiceAllocation(id: string, options: RequestOptions = {}): Promise<ServiceAllocation> {
    return this.send("GET", "/consumer/v1/services/allocations/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/services/{id} */
  getService(id: number, options: RequestOptions = {}): Promise<Service> {
    return this.send("GET", "/consumer/v1/services/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/services/{id}/allocations */
  listServiceAllocations(
    id: string,
    params: ListServiceAllocationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListEnvelope<ServiceAllocation>> {
    return this.send("GET", "/consumer/v1/services/{id}/allocations", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /** GET /consumer/v1/services/{id}/resources */
  listServiceResources(
    id: string,
    params: ServiceResourcesParams = {},
    options: RequestOptions = {}
  ): Promise<ListEnvelope<Resource>> {
    return this.send("GET", "/consumer/v1/services/{id}/resources", {
      pathParams: { id },
      query: params,
      signal: options.signal,
    });
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight provider call so parallel requests cannot race the OAuth flow.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return this.accessToken;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = Promise.resolve(this.tokenProvider()).finally(() => {
        this.refreshInFlight = null;
      });
    }
    return this.refreshInFlight;
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    opts: {
      pathParams?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, opts.pathParams);
    const url = this.buildUrl(path, opts.query);
    const callerSignal = opts.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(callerSignal)) {
        throw new Error(ABORTED_MESSAGE);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          const safe = sanitizeHeader(key, value);
          headers.set(safe.name, safe.value);
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          const safeToken = sanitizeHeader("Authorization", token).value;
          headers.set("Authorization", `Bearer ${safeToken}`);
        }
        let bodyText: string | undefined;
        if (opts.body !== undefined) {
          assertSafeStructure(opts.body, "request body");
          headers.set("Content-Type", "application/json");
          bodyText = JSON.stringify(opts.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), callerSignal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(callerSignal)) {
          throw new Error(ABORTED_MESSAGE);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), callerSignal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    let retryAfterSeconds = 0;
    if (header !== null) {
      const numeric = Number(header);
      if (header.trim() !== "" && Number.isFinite(numeric) && numeric >= 0) {
        retryAfterSeconds = numeric;
      } else {
        const timestamp = Date.parse(header);
        if (Number.isFinite(timestamp)) {
          retryAfterSeconds = Math.max(0, (timestamp - Date.now()) / 1000);
        }
      }
    }
    if (retryAfterSeconds > 0) {
      return Math.min(retryAfterSeconds * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
