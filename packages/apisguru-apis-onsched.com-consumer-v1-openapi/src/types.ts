/**
 * Public type surface of the OnSched Consumer SDK.
 *
 * Everything in this module is a type alias or interface, so it disappears at
 * build time: `client.ts` re-exports it for consumers while the emitted
 * JavaScript stays free of any of this weight.
 */

/** One OpenAPI operation exposed by this SDK. */
export type EndpointSpec = {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
};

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

/** Unavailability explanation envelope. */
export type UnavailableTimes = {
  object?: string;
  url?: string;
  unavailableTimes?: UnavailableTime[];
};

/** Constructor options for the SDK client. */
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
