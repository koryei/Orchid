/**
 * Zero-dependency TypeScript SDK for the Apideck HRIS API
 * (`apisguru-apis-apideck.com-hris-10.0.0-openapi`).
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
  { method: "GET", path: "/hris/companies", operationId: "companiesAll" },
  { method: "POST", path: "/hris/companies", operationId: "companiesAdd" },
  { method: "DELETE", path: "/hris/companies/{id}", operationId: "companiesDelete" },
  { method: "GET", path: "/hris/companies/{id}", operationId: "companiesOne" },
  { method: "PATCH", path: "/hris/companies/{id}", operationId: "companiesUpdate" },
  { method: "GET", path: "/hris/departments", operationId: "departmentsAll" },
  { method: "POST", path: "/hris/departments", operationId: "departmentsAdd" },
  { method: "DELETE", path: "/hris/departments/{id}", operationId: "departmentsDelete" },
  { method: "GET", path: "/hris/departments/{id}", operationId: "departmentsOne" },
  { method: "PATCH", path: "/hris/departments/{id}", operationId: "departmentsUpdate" },
  { method: "GET", path: "/hris/employees", operationId: "employeesAll" },
  { method: "POST", path: "/hris/employees", operationId: "employeesAdd" },
  { method: "DELETE", path: "/hris/employees/{id}", operationId: "employeesDelete" },
  { method: "GET", path: "/hris/employees/{id}", operationId: "employeesOne" },
  { method: "PATCH", path: "/hris/employees/{id}", operationId: "employeesUpdate" },
  { method: "GET", path: "/hris/payrolls", operationId: "payrollsAll" },
  {
    method: "GET",
    path: "/hris/payrolls/employees/{employee_id}",
    operationId: "employeePayrollsAll",
  },
  {
    method: "GET",
    path: "/hris/payrolls/employees/{employee_id}/payrolls/{payroll_id}",
    operationId: "employeePayrollsOne",
  },
  { method: "GET", path: "/hris/payrolls/{payroll_id}", operationId: "payrollsOne" },
  {
    method: "GET",
    path: "/hris/schedules/employees/{employee_id}",
    operationId: "employeeSchedulesAll",
  },
  { method: "GET", path: "/hris/time-off-requests", operationId: "timeOffRequestsAll" },
  { method: "POST", path: "/hris/time-off-requests", operationId: "timeOffRequestsAdd" },
  { method: "DELETE", path: "/hris/time-off-requests/{id}", operationId: "timeOffRequestsDelete" },
  { method: "GET", path: "/hris/time-off-requests/{id}", operationId: "timeOffRequestsOne" },
  { method: "PATCH", path: "/hris/time-off-requests/{id}", operationId: "timeOffRequestsUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query object: plain values plus `deepObject` style nested filters. */
export type QueryParams = Readonly<Record<string, QueryValue | Readonly<Record<string, QueryValue>>>>;

/** Path template values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** JSON object shape shared by the loosely typed OpenAPI payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Filter accepted by the list operations (`filter` deepObject). */
export type ListFilter = Readonly<Record<string, QueryValue>>;

/** An Apideck resource record. */
export interface HrisRecord extends JsonObject {
  readonly id?: string;
}

/** Standard Apideck response envelope. */
export interface ApideckResponse<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly service?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly data?: T;
  readonly meta?: JsonObject;
  readonly links?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Apideck application id sent as `x-apideck-app-id`. */
  appId?: string;
  /** Apideck API key sent as a bearer `Authorization` header. */
  apiKey?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  consumerId?: string;
  /** Downstream service id sent as `x-apideck-service-id`. */
  serviceId?: string;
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

/** Parameters shared by every single-record operation. */
export interface IdParams {
  readonly id: string;
}

/** Parameters shared by every list operation. */
export interface ListParams {
  readonly raw?: boolean;
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly fields?: string | null;
  readonly filter?: ListFilter;
  readonly passThrough?: ListFilter;
}

/** Parameters for `POST`, `PATCH` and `DELETE` operations. */
export interface MutationParams extends IdParams {
  readonly body?: JsonObject;
  readonly raw?: boolean;
}

/** Parameters for `POST` operations (no path id). */
export interface CreateParams {
  readonly body: JsonObject;
  readonly raw?: boolean;
}

/** Parameters for `GET /hris/payrolls/employees/{employee_id}`. */
export interface EmployeePayrollsParams extends ListParams {
  readonly employeeId: string;
}

/** Parameters for `GET .../employees/{employee_id}/payrolls/{payroll_id}`. */
export interface EmployeePayrollParams extends EmployeePayrollsParams {
  readonly payrollId: string;
}

/** Parameters for `GET /hris/payrolls/{payroll_id}`. */
export interface PayrollParams {
  readonly payrollId: string;
  readonly raw?: boolean;
  readonly fields?: string | null;
}

/** Parameters for `GET /hris/schedules/employees/{employee_id}`. */
export interface EmployeeSchedulesParams extends ListParams {
  readonly employeeId: string;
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

const DEFAULT_BASE_URL = "https://unify.apideck.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: JsonObject;
  readonly signal?: AbortSignal;
}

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

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "object") {
      for (const [subKey, subValue] of Object.entries(value)) {
        if (subValue === undefined || subValue === null || subValue === "") {
          continue;
        }
        url.searchParams.set(`${key}[${subKey}]`, String(subValue));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function listQuery(params: ListParams): QueryParams {
  return {
    raw: params.raw,
    cursor: params.cursor,
    limit: params.limit,
    fields: params.fields,
    filter: params.filter,
    pass_through: params.passThrough,
  };
}

/**
 * Typed client for the Apideck HRIS API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIDECK_KEY, appId: "app" });
 * const employees = await client.employeesAll({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly serviceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.apiKey = options.apiKey;
    this.consumerId = options.consumerId;
    this.serviceId = options.serviceId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /hris/companies` — list companies. */
  companiesAll(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly HrisRecord[]>> {
    return this.requestJson("GET", "/hris/companies", {
      query: listQuery(params),
      signal: options.signal,
    });
  }

  /** `POST /hris/companies` — create a company. */
  companiesAdd(
    params: CreateParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("POST", "/hris/companies", {
      query: { raw: params.raw },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /hris/companies/{id}` — delete a company. */
  companiesDelete(
    params: IdParams & { raw?: boolean },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("DELETE", "/hris/companies/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      signal: options.signal,
    });
  }

  /** `GET /hris/companies/{id}` — get one company. */
  companiesOne(
    params: IdParams & { raw?: boolean; fields?: string | null },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("GET", "/hris/companies/{id}", {
      path: { id: params.id },
      query: { raw: params.raw, fields: params.fields },
      signal: options.signal,
    });
  }

  /** `PATCH /hris/companies/{id}` — update a company. */
  companiesUpdate(
    params: MutationParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("PATCH", "/hris/companies/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /hris/departments` — list departments. */
  departmentsAll(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly HrisRecord[]>> {
    return this.requestJson("GET", "/hris/departments", {
      query: listQuery(params),
      signal: options.signal,
    });
  }

  /** `POST /hris/departments` — create a department. */
  departmentsAdd(
    params: CreateParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("POST", "/hris/departments", {
      query: { raw: params.raw },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /hris/departments/{id}` — delete a department. */
  departmentsDelete(
    params: IdParams & { raw?: boolean },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("DELETE", "/hris/departments/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      signal: options.signal,
    });
  }

  /** `GET /hris/departments/{id}` — get one department. */
  departmentsOne(
    params: IdParams & { raw?: boolean; fields?: string | null },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("GET", "/hris/departments/{id}", {
      path: { id: params.id },
      query: { raw: params.raw, fields: params.fields },
      signal: options.signal,
    });
  }

  /** `PATCH /hris/departments/{id}` — update a department. */
  departmentsUpdate(
    params: MutationParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("PATCH", "/hris/departments/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /hris/employees` — list employees. */
  employeesAll(
    params: ListParams & { sort?: ListFilter } = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly HrisRecord[]>> {
    return this.requestJson("GET", "/hris/employees", {
      query: { ...listQuery(params), sort: params.sort },
      signal: options.signal,
    });
  }

  /** `POST /hris/employees` — create an employee. */
  employeesAdd(
    params: CreateParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("POST", "/hris/employees", {
      query: { raw: params.raw },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /hris/employees/{id}` — delete an employee. */
  employeesDelete(
    params: IdParams & { raw?: boolean },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("DELETE", "/hris/employees/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      signal: options.signal,
    });
  }

  /** `GET /hris/employees/{id}` — get one employee. */
  employeesOne(
    params: IdParams & { raw?: boolean; fields?: string | null },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("GET", "/hris/employees/{id}", {
      path: { id: params.id },
      query: { raw: params.raw, fields: params.fields },
      signal: options.signal,
    });
  }

  /** `PATCH /hris/employees/{id}` — update an employee. */
  employeesUpdate(
    params: MutationParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("PATCH", "/hris/employees/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET /hris/payrolls` — list payrolls. */
  payrollsAll(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly HrisRecord[]>> {
    return this.requestJson("GET", "/hris/payrolls", {
      query: listQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /hris/payrolls/employees/{employee_id}` — list payrolls for one employee. */
  employeePayrollsAll(
    params: EmployeePayrollsParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly HrisRecord[]>> {
    return this.requestJson("GET", "/hris/payrolls/employees/{employee_id}", {
      path: { employee_id: params.employeeId },
      query: listQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /hris/payrolls/employees/{employee_id}/payrolls/{payroll_id}` — one employee payroll. */
  employeePayrollsOne(
    params: EmployeePayrollParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson(
      "GET",
      "/hris/payrolls/employees/{employee_id}/payrolls/{payroll_id}",
      {
        path: { employee_id: params.employeeId, payroll_id: params.payrollId },
        query: listQuery(params),
        signal: options.signal,
      }
    );
  }

  /** `GET /hris/payrolls/{payroll_id}` — get one payroll. */
  payrollsOne(
    params: PayrollParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("GET", "/hris/payrolls/{payroll_id}", {
      path: { payroll_id: params.payrollId },
      query: { raw: params.raw, fields: params.fields },
      signal: options.signal,
    });
  }

  /** `GET /hris/schedules/employees/{employee_id}` — list schedules for one employee. */
  employeeSchedulesAll(
    params: EmployeeSchedulesParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("GET", "/hris/schedules/employees/{employee_id}", {
      path: { employee_id: params.employeeId },
      query: listQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /hris/time-off-requests` — list time off requests. */
  timeOffRequestsAll(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ApideckResponse<readonly HrisRecord[]>> {
    return this.requestJson("GET", "/hris/time-off-requests", {
      query: listQuery(params),
      signal: options.signal,
    });
  }

  /** `POST /hris/time-off-requests` — create a time off request. */
  timeOffRequestsAdd(
    params: CreateParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("POST", "/hris/time-off-requests", {
      query: { raw: params.raw },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE /hris/time-off-requests/{id}` — delete a time off request. */
  timeOffRequestsDelete(
    params: IdParams & { raw?: boolean },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("DELETE", "/hris/time-off-requests/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      signal: options.signal,
    });
  }

  /** `GET /hris/time-off-requests/{id}` — get one time off request. */
  timeOffRequestsOne(
    params: IdParams & { raw?: boolean; fields?: string | null },
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("GET", "/hris/time-off-requests/{id}", {
      path: { id: params.id },
      query: { raw: params.raw, fields: params.fields },
      signal: options.signal,
    });
  }

  /** `PATCH /hris/time-off-requests/{id}` — update a time off request. */
  timeOffRequestsUpdate(
    params: MutationParams,
    options: RequestOptions = {}
  ): Promise<ApideckResponse<HrisRecord>> {
    return this.requestJson("PATCH", "/hris/time-off-requests/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      body: params.body,
      signal: options.signal,
    });
  }

  private buildHeaders(accept: string): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.appId !== undefined) {
      headers.set("x-apideck-app-id", sanitizeHeaderValue(this.appId));
    }
    if (this.consumerId !== undefined) {
      headers.set("x-apideck-consumer-id", sanitizeHeaderValue(this.consumerId));
    }
    if (this.serviceId !== undefined) {
      headers.set("x-apideck-service-id", sanitizeHeaderValue(this.serviceId));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
    }
    headers.set("Accept", accept);
    return headers;
  }

  private async requestJson<T>(method: string, path: string, params: CallParams): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const response = await this.send(method, url, params.body, params.signal);
    let parsed: unknown;
    try {
      parsed = response.text.length === 0 ? undefined : JSON.parse(response.text);
    } catch {
      throw new ApiError("Malformed JSON response", 200, response.text);
    }
    return parsed as T;
  }

  private async send(
    method: string,
    url: URL,
    body: JsonObject | undefined,
    signal: AbortSignal | undefined
  ): Promise<{ text: string }> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders("application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return { text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text)
        );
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
