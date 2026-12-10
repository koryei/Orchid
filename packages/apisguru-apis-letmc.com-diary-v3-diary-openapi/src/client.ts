/**
 * Zero-dependency TypeScript SDK for the agentOS Diary API
 * (`apisguru-apis-letmc.com-diary-v3-diary-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v3/diary/{shortName}/allocations", operationId: "DiaryController_GetAllocations" },
  { method: "DELETE", path: "/v3/diary/{shortName}/appointment", operationId: "DiaryController_DeleteAppointment" },
  { method: "GET", path: "/v3/diary/{shortName}/appointment", operationId: "DiaryController_GetAppointment" },
  { method: "POST", path: "/v3/diary/{shortName}/appointment", operationId: "DiaryController_PostAppointment" },
  { method: "PUT", path: "/v3/diary/{shortName}/appointment", operationId: "DiaryController_PutAppointment" },
  { method: "POST", path: "/v3/diary/{shortName}/appointment/feedback", operationId: "DiaryController_AddFeedback" },
  {
    method: "PATCH",
    path: "/v3/diary/{shortName}/appointment/{appointmentID}/cancel",
    operationId: "DiaryController_CancelAppointment",
  },
  {
    method: "GET",
    path: "/v3/diary/{shortName}/appointmentsbetweendates",
    operationId: "DiaryController_GetAppointmentsBetweenDates",
  },
  { method: "GET", path: "/v3/diary/{shortName}/appointmenttypes", operationId: "DiaryController_GetAppointmentTypes" },
  { method: "GET", path: "/v3/diary/{shortName}/company/branches", operationId: "CompanyController_GetBranches" },
  { method: "GET", path: "/v3/diary/{shortName}/company/branches/{branchID}", operationId: "CompanyController_GetBranch" },
  {
    method: "GET",
    path: "/v3/diary/{shortName}/recurringappointment",
    operationId: "DiaryController_GetRecurringAppointments",
  },
  { method: "GET", path: "/v3/diary/{shortname}/{branchID}/guest/search", operationId: "DiaryController_SearchGuest" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameter value, including exploded array parameters. */
export type QueryInput = QueryValue | readonly string[];

/** Represents a viewing booking slot. */
export interface DiaryBookingModel {
  readonly Start?: string;
  readonly End?: string;
  readonly StaffID?: string;
  readonly StaffName?: string;
}

/** Represents a single diary appointment for a staff member. */
export interface DiaryAppointmentModel {
  readonly OID?: string;
  readonly ETag?: string;
  readonly AppointmentType?: string;
  readonly Cancelled?: boolean;
  readonly Comment?: string;
  readonly CreatedAt?: string;
  readonly CreatedBy?: string;
  readonly Start?: string;
  readonly End?: string;
  readonly RemindAt?: string;
  readonly RemindBefore?: string;
  readonly Recurrence?: number;
  readonly RecurrenceType?: string;
  readonly NextRecurringDate?: string;
  readonly Staff?: string;
  readonly Subject?: string;
  readonly LinkedGuest?: readonly LinkedGuestModel[];
  readonly LinkedProperties?: readonly LinkedPropertiesModel[];
}

/** Holds information on guests. */
export interface LinkedGuestModel {
  readonly OID?: string;
  readonly Name?: string;
  readonly Email?: string;
  readonly Mobile?: string;
  readonly GlobalReference?: string;
  readonly CreatedAt?: string;
}

/** Holds information on linked properties. */
export interface LinkedPropertiesModel {
  readonly OID?: string;
  readonly ETag?: string;
  readonly Address1?: string;
  readonly Address2?: string;
  readonly Address3?: string;
  readonly Address4?: string;
  readonly AddressFlatRoomNumber?: string;
  readonly AddressNumber?: string;
  readonly Postcode?: string;
}

/** Represents a diary appointment type. */
export interface DiaryAppointmentTypeModel {
  readonly OID?: string;
  readonly ETag?: string;
  readonly Name?: string;
  readonly SystemType?: string;
}

/** Defines a single branch of a client. */
export interface AdvertisingBranchModel {
  readonly OID?: string;
  readonly ETag?: string;
  readonly Name?: string;
  readonly CompanyName?: string;
  readonly Address1?: string;
  readonly Address2?: string;
  readonly Address3?: string;
  readonly Address4?: string;
  readonly County?: string;
  readonly Postcode?: string;
  readonly EMailAddress?: string;
  readonly FaxPhone?: string;
  readonly LandPhone?: string;
  readonly WebAddress?: string;
}

/** Hypermedia link class. */
export interface BaseHypermediaLink {
  readonly Href?: string;
  readonly Method?: string;
  readonly Relationship?: string;
}

/** Guest diary parameters model. */
export interface GuestDiaryParametersModel {
  readonly OID?: string;
  readonly Forename?: string;
  readonly Surname?: string;
  readonly EmailAddress?: string;
  readonly ContactMobile?: string;
}

/** Holds results from a paged query. */
export interface PagedResult<T> {
  readonly Count?: number;
  readonly Data?: readonly T[];
}

/** Guest diary parameters results model. */
export interface GuestDiaryParametersResultsModel extends PagedResult<GuestDiaryParametersModel> {
  readonly Links?: readonly BaseHypermediaLink[];
}

/** Submission model for appointment guest details. */
export interface DiaryGuestDetails {
  readonly OID?: string;
  readonly Forename?: string;
  readonly Surname?: string;
  readonly EmailAddress?: string;
  readonly MobilePhone?: string;
  readonly AllowMarketingCorrespondence?: boolean;
}

/** Submission model for appointment details. */
export interface DiaryAppointmentDetails {
  readonly AllocationDetails?: DiaryBookingModel;
  readonly AppointmentType?: string;
  readonly ExtraComments?: string;
  readonly Guests?: readonly DiaryGuestDetails[];
  readonly Subject?: string;
}

/** Feedback submission model. */
export interface FeedbackSubmissionModel {
  readonly AppointmentID?: string;
  readonly Feedback?: string;
  readonly PropertyID?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value for the `ApiKey` header. */
  apiKey?: string;
  /** Basic-auth username. */
  username?: string;
  /** Basic-auth password. */
  password?: string;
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

interface RequestSpec {
  readonly path: Record<string, string>;
  readonly query?: Record<string, QueryInput>;
  readonly body?: unknown;
}

const DEFAULT_BASE_URL = "https://live-api.letmc.com";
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
    return JSON.parse(text);
  } catch {
    if (ok) {
      return text;
    }
    return text;
  }
}

function encodePathValue(value: string): string {
  if (/[\r\n]/.test(value) || value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error("Invalid path parameter value");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathValue(value);
  });
}

/**
 * Typed client for the agentOS Diary API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.DIARY_API_KEY });
 * const branches = await client.getBranches({ shortName: "acme", offset: 0, count: 50 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryInput>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v3/diary/{shortName}/allocations` — available allocations for a date + 7 days. */
  async getAllocations(
    params: {
      shortName: string;
      preferredDate: string;
      appointmentType: string;
      lettings?: boolean;
      propertyIdentifier?: string;
      branchID?: string;
    },
    options: RequestOptions = {}
  ): Promise<DiaryBookingModel[]> {
    return this.request<DiaryBookingModel[]>(
      "GET",
      "/v3/diary/{shortName}/allocations",
      {
        path: { shortName: params.shortName },
        query: {
          preferredDate: params.preferredDate,
          appointmentType: params.appointmentType,
          lettings: params.lettings,
          propertyIdentifier: params.propertyIdentifier,
          branchID: params.branchID,
        },
      },
      options
    );
  }

  /** `GET /v3/diary/{shortName}/appointment` — appointment by ID. */
  async getAppointment(
    params: { shortName: string; appointmentID: string },
    options: RequestOptions = {}
  ): Promise<DiaryAppointmentModel> {
    return this.request<DiaryAppointmentModel>(
      "GET",
      "/v3/diary/{shortName}/appointment",
      { path: { shortName: params.shortName }, query: { appointmentID: params.appointmentID } },
      options
    );
  }

  /** `POST /v3/diary/{shortName}/appointment` — book an appointment into an allocation. */
  async postAppointment(
    params: {
      shortName: string;
      propertyIdentifier: readonly string[];
      lettings?: boolean;
      body: DiaryAppointmentDetails;
    },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      "/v3/diary/{shortName}/appointment",
      {
        path: { shortName: params.shortName },
        query: { propertyIdentifier: params.propertyIdentifier, lettings: params.lettings },
        body: params.body,
      },
      options
    );
  }

  /** `PUT /v3/diary/{shortName}/appointment` — update an appointment. */
  async putAppointment(
    params: {
      shortName: string;
      appointmentID: string;
      lettings?: boolean;
      allowMarketingCorrespondence?: boolean;
      body: DiaryAppointmentDetails;
    },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "PUT",
      "/v3/diary/{shortName}/appointment",
      {
        path: { shortName: params.shortName },
        query: {
          appointmentID: params.appointmentID,
          lettings: params.lettings,
          AllowMarketingCorrespondence: params.allowMarketingCorrespondence,
        },
        body: params.body,
      },
      options
    );
  }

  /** `DELETE /v3/diary/{shortName}/appointment` — delete an appointment. */
  async deleteAppointment(
    params: { shortName: string; appointmentID: string },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "DELETE",
      "/v3/diary/{shortName}/appointment",
      { path: { shortName: params.shortName }, query: { appointmentID: params.appointmentID } },
      options
    );
  }

  /** `POST /v3/diary/{shortName}/appointment/feedback` — submit appointment feedback. */
  async addFeedback(
    params: { shortName: string; body: FeedbackSubmissionModel },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      "/v3/diary/{shortName}/appointment/feedback",
      { path: { shortName: params.shortName }, body: params.body },
      options
    );
  }

  /** `PATCH /v3/diary/{shortName}/appointment/{appointmentID}/cancel` — cancel an appointment. */
  async cancelAppointment(
    params: { shortName: string; appointmentID: string },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "PATCH",
      "/v3/diary/{shortName}/appointment/{appointmentID}/cancel",
      { path: { shortName: params.shortName, appointmentID: params.appointmentID } },
      options
    );
  }

  /** `GET /v3/diary/{shortName}/appointmentsbetweendates` — paged appointments between dates. */
  async getAppointmentsBetweenDates(
    params: {
      shortName: string;
      branchID: string;
      startDate: string;
      endDate: string;
      appointmentTypesToSearch: readonly string[];
      offset: number;
      count: number;
    },
    options: RequestOptions = {}
  ): Promise<PagedResult<DiaryAppointmentModel>> {
    return this.request<PagedResult<DiaryAppointmentModel>>(
      "GET",
      "/v3/diary/{shortName}/appointmentsbetweendates",
      {
        path: { shortName: params.shortName },
        query: {
          branchID: params.branchID,
          startDate: params.startDate,
          endDate: params.endDate,
          appointmentTypesToSearch: params.appointmentTypesToSearch,
          offset: params.offset,
          count: params.count,
        },
      },
      options
    );
  }

  /** `GET /v3/diary/{shortName}/appointmenttypes` — paged appointment types. */
  async getAppointmentTypes(
    params: { shortName: string; offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResult<DiaryAppointmentTypeModel>> {
    return this.request<PagedResult<DiaryAppointmentTypeModel>>(
      "GET",
      "/v3/diary/{shortName}/appointmenttypes",
      {
        path: { shortName: params.shortName },
        query: { offset: params.offset, count: params.count },
      },
      options
    );
  }

  /** `GET /v3/diary/{shortName}/company/branches` — paged branches of a company. */
  async getBranches(
    params: { shortName: string; offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResult<AdvertisingBranchModel>> {
    return this.request<PagedResult<AdvertisingBranchModel>>(
      "GET",
      "/v3/diary/{shortName}/company/branches",
      {
        path: { shortName: params.shortName },
        query: { offset: params.offset, count: params.count },
      },
      options
    );
  }

  /** `GET /v3/diary/{shortName}/company/branches/{branchID}` — single branch by OID. */
  async getBranch(
    params: { shortName: string; branchID: string },
    options: RequestOptions = {}
  ): Promise<AdvertisingBranchModel> {
    return this.request<AdvertisingBranchModel>(
      "GET",
      "/v3/diary/{shortName}/company/branches/{branchID}",
      { path: { shortName: params.shortName, branchID: params.branchID } },
      options
    );
  }

  /** `GET /v3/diary/{shortName}/recurringappointment` — paged recurring appointments. */
  async getRecurringAppointments(
    params: {
      shortName: string;
      branchID: string;
      appointmentTypesToSearch: readonly string[];
      offset: number;
      count: number;
    },
    options: RequestOptions = {}
  ): Promise<PagedResult<DiaryAppointmentModel>> {
    return this.request<PagedResult<DiaryAppointmentModel>>(
      "GET",
      "/v3/diary/{shortName}/recurringappointment",
      {
        path: { shortName: params.shortName },
        query: {
          branchID: params.branchID,
          appointmentTypesToSearch: params.appointmentTypesToSearch,
          offset: params.offset,
          count: params.count,
        },
      },
      options
    );
  }

  /** `GET /v3/diary/{shortname}/{branchID}/guest/search` — match guest parameters. */
  async searchGuest(
    params: {
      shortname: string;
      branchID: string;
      forename: string;
      emailaddress: string;
      surname: string;
      offset: number;
      count: number;
    },
    options: RequestOptions = {}
  ): Promise<GuestDiaryParametersResultsModel> {
    return this.request<GuestDiaryParametersResultsModel>(
      "GET",
      "/v3/diary/{shortname}/{branchID}/guest/search",
      {
        path: { shortname: params.shortname, branchID: params.branchID },
        query: {
          forename: params.forename,
          emailaddress: params.emailaddress,
          surname: params.surname,
          offset: params.offset,
          count: params.count,
        },
      },
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    spec: RequestSpec,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, spec.path), spec.query);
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
        if (this.apiKey !== undefined) {
          headers.set("ApiKey", sanitizeHeaderValue(this.apiKey));
        }
        if (this.username !== undefined && this.password !== undefined) {
          const token = btoa(`${this.username}:${this.password}`);
          headers.set("Authorization", `Basic ${token}`);
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(spec.body);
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
