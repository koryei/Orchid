/**
 * Zero-dependency TypeScript SDK for the Personio Personnel Data API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default response envelope shared by most Personio endpoints. */
export interface ResponseEnvelope<TData = Record<string, unknown>> {
  data?: TData;
  success?: boolean;
}

export interface ErrorBody {
  code?: number;
  message?: string;
  error_data?: string;
  detailed_message?: Array<Record<string, unknown>>;
}

export interface ErrorEnvelope {
  error?: ErrorBody;
  success?: boolean;
}

export interface AttendanceAttributes {
  break?: number;
  comment?: string;
  date?: string;
  employee?: number;
  end_time?: string;
  is_holiday?: boolean;
  is_on_time_off?: boolean;
  start_time?: string;
  updated_at?: string;
}

export interface AttendancePeriod {
  attributes?: AttendanceAttributes;
  id?: number;
  type?: string;
}

export interface AttendancePeriodsResponse extends ResponseEnvelope<AttendancePeriod[]> {
  limit?: number;
  offset?: number;
}

export interface NewAttendancePeriod {
  break: number;
  comment: string;
  date: string;
  employee: number;
  end_time: string;
  start_time: string;
}

export interface NewAttendancePeriodRequest {
  attendances: NewAttendancePeriod[];
}

export interface NewAttendancePeriodResponse
  extends ResponseEnvelope<{ id?: number[]; message?: string }> {}

export interface UpdateAttendancePeriodRequest {
  break?: number;
  comment?: string;
  date?: string;
  end_time?: string;
  start_time?: string;
}

export interface Attribute {
  label?: string;
  value?: unknown;
}

export interface Employee {
  attributes?: Attribute[];
  type?: string;
}

export interface EmployeesResponse extends ResponseEnvelope<Employee[]> {}

export interface EmployeeResponse extends ResponseEnvelope<Employee> {}

export interface CreateEmployeeRequest {
  "employee[email]": string;
  "employee[first_name]": string;
  "employee[last_name]": string;
  "employee[department]"?: string;
  "employee[gender]"?: "male" | "female" | "diverse";
  "employee[hire_date]"?: string;
  "employee[position]"?: string;
  "employee[weekly_hours]"?: number;
}

export interface CreateEmployeeResponse extends ResponseEnvelope<{ id?: number; message?: string }> {}

export interface TimeOffTypeResource {
  attributes?: { name?: string };
  id?: number;
  type?: string;
}

export interface TimeOffTypesResponse {
  data?: TimeOffTypeResource[];
  success?: boolean;
}

export interface TimeOffPeriod {
  attributes?: Record<string, unknown>;
  type?: string;
}

export interface AbsencePeriodsResponse extends ResponseEnvelope<TimeOffPeriod[]> {}

export interface AbsencePeriodResponse extends ResponseEnvelope<TimeOffPeriod> {}

export interface CreateTimeOffPeriodRequest {
  comment?: string;
  employee_id: number;
  end_date: string;
  half_day_end: boolean;
  half_day_start: boolean;
  start_date: string;
  time_off_type_id: number;
}

export interface CreateTimeOffPeriodResponse {
  data?: {
    attributes?: Record<string, unknown>;
    type?: string;
  };
  success?: boolean;
}

export interface ListAttendancesParams {
  start_date: string;
  end_date: string;
  updated_from?: string;
  updated_to?: string;
  employees?: number[];
  limit?: number;
  offset?: number;
}

export interface ListTimeOffsParams {
  start_date?: string;
  end_date?: string;
  updated_from?: string;
  updated_to?: string;
  employees?: number[];
  limit?: number;
  offset?: number;
}

export interface PaginationParams {
  limit?: number;
  offset?: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  /** Personio API token sent as `Authorization: Bearer <token>`. */
  token?: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/company/attendances", operationId: "getCompanyAttendances" },
  { method: "POST", path: "/company/attendances", operationId: "postCompanyAttendances" },
  { method: "DELETE", path: "/company/attendances/{id}", operationId: "deleteCompanyAttendancesId" },
  { method: "PATCH", path: "/company/attendances/{id}", operationId: "patchCompanyAttendancesId" },
  { method: "GET", path: "/company/employees", operationId: "getCompanyEmployees" },
  { method: "POST", path: "/company/employees", operationId: "postCompanyEmployees" },
  { method: "GET", path: "/company/employees/{employee_id}", operationId: "getCompanyEmployeesEmployeeId" },
  {
    method: "GET",
    path: "/company/employees/{employee_id}/profile-picture/{width}",
    operationId: "getCompanyEmployeesEmployeeIdProfilePictureWidth",
  },
  { method: "GET", path: "/company/time-off-types", operationId: "getCompanyTimeOffTypes" },
  { method: "GET", path: "/company/time-offs", operationId: "getCompanyTimeOffs" },
  { method: "POST", path: "/company/time-offs", operationId: "postCompanyTimeOffs" },
  { method: "DELETE", path: "/company/time-offs/{id}", operationId: "deleteCompanyTimeOffsId" },
  { method: "GET", path: "/company/time-offs/{id}", operationId: "getCompanyTimeOffsId" },
];

const DEFAULT_BASE_URL = "https://api.personio.de/v1";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathSegment(value: string | number): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(text);
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | boolean | Array<string | number> | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class PersonioClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.token !== undefined) {
      headers["Authorization"] = `Bearer ${options.token}`;
    }
    this.headers = headers;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private buildHeaders(extra: Record<string, string> = {}): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(extra)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    options: {
      query?: Record<string, string | number | boolean | Array<string | number> | undefined>;
      body?: unknown;
      form?: Record<string, string | number | undefined>;
      accept?: string;
      raw?: boolean;
    } = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    const extraHeaders: Record<string, string> = {};
    let payload: string | undefined;

    if (options.form !== undefined) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(options.form)) {
        if (value === undefined) continue;
        params.set(key, String(value));
      }
      payload = params.toString();
      extraHeaders["Content-Type"] = "application/x-www-form-urlencoded";
    } else if (options.body !== undefined) {
      payload = JSON.stringify(options.body);
      extraHeaders["Content-Type"] = "application/json";
    }
    if (options.accept) {
      extraHeaders["Accept"] = options.accept;
    }

    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = this.buildHeaders(extraHeaders);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        if (options.raw) {
          if (!response.ok) {
            throw new ApiError(`HTTP ${response.status}`, response.status, await response.text());
          }
          return (await response.arrayBuffer()) as T;
        }
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** List attendance periods (GET /company/attendances). */
  listAttendances(params: ListAttendancesParams): Promise<AttendancePeriodsResponse> {
    return this.request<AttendancePeriodsResponse>("GET", "/company/attendances", {
      query: {
        start_date: params.start_date,
        end_date: params.end_date,
        updated_from: params.updated_from,
        updated_to: params.updated_to,
        employees: params.employees,
        limit: params.limit,
        offset: params.offset,
      },
    });
  }

  /** Create attendance periods (POST /company/attendances). */
  createAttendances(body: NewAttendancePeriodRequest): Promise<NewAttendancePeriodResponse> {
    return this.request<NewAttendancePeriodResponse>("POST", "/company/attendances", { body });
  }

  /** Delete an attendance period (DELETE /company/attendances/{id}). */
  deleteAttendance(id: number): Promise<ResponseEnvelope> {
    return this.request<ResponseEnvelope>("DELETE", `/company/attendances/${encodePathSegment(id)}`);
  }

  /** Update an attendance period (PATCH /company/attendances/{id}). */
  updateAttendance(id: number, body: UpdateAttendancePeriodRequest): Promise<ResponseEnvelope> {
    return this.request<ResponseEnvelope>("PATCH", `/company/attendances/${encodePathSegment(id)}`, {
      body,
    });
  }

  /** List employees (GET /company/employees). */
  listEmployees(): Promise<EmployeesResponse> {
    return this.request<EmployeesResponse>("GET", "/company/employees");
  }

  /** Create an employee (POST /company/employees). */
  createEmployee(body: CreateEmployeeRequest): Promise<CreateEmployeeResponse> {
    const form: Record<string, string | number | undefined> = {
      "employee[email]": body["employee[email]"],
      "employee[first_name]": body["employee[first_name]"],
      "employee[last_name]": body["employee[last_name]"],
      "employee[department]": body["employee[department]"],
      "employee[gender]": body["employee[gender]"],
      "employee[hire_date]": body["employee[hire_date]"],
      "employee[position]": body["employee[position]"],
      "employee[weekly_hours]": body["employee[weekly_hours]"],
    };
    return this.request<CreateEmployeeResponse>("POST", "/company/employees", { form });
  }

  /** Show employee by ID (GET /company/employees/{employee_id}). */
  getEmployee(employeeId: number): Promise<EmployeeResponse> {
    return this.request<EmployeeResponse>("GET", `/company/employees/${encodePathSegment(employeeId)}`);
  }

  /** Show employee profile picture (GET /company/employees/{employee_id}/profile-picture/{width}). */
  async getEmployeeProfilePicture(employeeId: number, width: number): Promise<ArrayBuffer> {
    const path = `/company/employees/${encodePathSegment(employeeId)}/profile-picture/${encodePathSegment(width)}`;
    return this.request<ArrayBuffer>("GET", path, { accept: "image/png", raw: true });
  }

  /** List available time-off types (GET /company/time-off-types). */
  listTimeOffTypes(params: PaginationParams = {}): Promise<TimeOffTypesResponse> {
    return this.request<TimeOffTypesResponse>("GET", "/company/time-off-types", {
      query: { limit: params.limit, offset: params.offset },
    });
  }

  /** List absence periods (GET /company/time-offs). */
  listTimeOffs(params: ListTimeOffsParams = {}): Promise<AbsencePeriodsResponse> {
    return this.request<AbsencePeriodsResponse>("GET", "/company/time-offs", {
      query: {
        start_date: params.start_date,
        end_date: params.end_date,
        updated_from: params.updated_from,
        updated_to: params.updated_to,
        employees: params.employees,
        limit: params.limit,
        offset: params.offset,
      },
    });
  }

  /** Create an absence period (POST /company/time-offs). */
  createTimeOff(body: CreateTimeOffPeriodRequest): Promise<CreateTimeOffPeriodResponse> {
    return this.request<CreateTimeOffPeriodResponse>("POST", "/company/time-offs", { body });
  }

  /** Delete an absence period (DELETE /company/time-offs/{id}). */
  deleteTimeOff(id: number): Promise<ResponseEnvelope> {
    return this.request<ResponseEnvelope>("DELETE", `/company/time-offs/${encodePathSegment(id)}`);
  }

  /** Show an absence period (GET /company/time-offs/{id}). */
  getTimeOff(id: number): Promise<AbsencePeriodResponse> {
    return this.request<AbsencePeriodResponse>("GET", `/company/time-offs/${encodePathSegment(id)}`);
  }
}

export function createClient(options: ClientOptions = {}): PersonioClient {
  return new PersonioClient(options);
}
