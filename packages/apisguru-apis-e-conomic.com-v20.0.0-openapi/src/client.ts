/**
 * Zero-dependency TypeScript SDK for the Visma e-conomic API
 * (`apisguru-apis-e-conomic.com-v20.0.0-openapi`).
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
  { method: "GET", path: "/activities", operationId: "GetAllActivities" },
  { method: "POST", path: "/activities", operationId: "CreateActivity" },
  { method: "PUT", path: "/activities", operationId: "UpdateActivity" },
  { method: "GET", path: "/activities/allowed", operationId: "GetAllowedActivities" },
  { method: "GET", path: "/activities/count", operationId: "GetNumberOfActivities" },
  { method: "GET", path: "/activities/paged", operationId: "GetPageOfActivities" },
  { method: "GET", path: "/activities/{number}", operationId: "GetActivityById" },
  { method: "GET", path: "/activitygroups", operationId: "GetAllActivityGroups" },
  { method: "POST", path: "/activitygroups", operationId: "CreateActivityGroup" },
  { method: "GET", path: "/activitygroups/count", operationId: "GetNumberOfActivityGroups" },
  { method: "GET", path: "/activitygroups/paged", operationId: "GetPageOfActivityGroups" },
  { method: "GET", path: "/activitygroups/{number}", operationId: "GetActivityGroupById" },
  { method: "GET", path: "/costtypegroups", operationId: "GetAllCostTypeGroups" },
  { method: "GET", path: "/costtypegroups/count", operationId: "GetNumberOfCostTypeGroups" },
  { method: "GET", path: "/costtypegroups/paged", operationId: "GetPageOfCostTypeGroups" },
  { method: "GET", path: "/costtypegroups/{number}", operationId: "GetCostTypeGroupById" },
  { method: "GET", path: "/costtypes", operationId: "GetAllCostTypes" },
  { method: "GET", path: "/costtypes/count", operationId: "GetNumberOfCostTypes" },
  { method: "GET", path: "/costtypes/paged", operationId: "GetPageOfCostTypes" },
  { method: "GET", path: "/costtypes/{number}", operationId: "GetCostTypeById" },
  { method: "GET", path: "/employeegroups", operationId: "GetAllEmployeeGroups" },
  { method: "POST", path: "/employeegroups", operationId: "CreateEmployeeGroup" },
  { method: "PUT", path: "/employeegroups", operationId: "UpdateEmployeeGroup" },
  { method: "GET", path: "/employeegroups/count", operationId: "GetNumberOfEmployeeGroups" },
  { method: "GET", path: "/employeegroups/paged", operationId: "GetPageOfEmployeeGroups" },
  { method: "DELETE", path: "/employeegroups/{number}", operationId: "DeleteEmployeeGroupById" },
  { method: "GET", path: "/employeegroups/{number}", operationId: "GetEmployeeGroupById" },
  { method: "GET", path: "/employees", operationId: "GetAllEmployees" },
  { method: "POST", path: "/employees", operationId: "CreateEmployee" },
  { method: "PUT", path: "/employees", operationId: "UpdateEmployee" },
  { method: "GET", path: "/employees/count", operationId: "GetNumberOfEmployees" },
  { method: "GET", path: "/employees/paged", operationId: "GetPageOfEmployees" },
  { method: "DELETE", path: "/employees/{number}", operationId: "DeleteEmployeeById" },
  { method: "GET", path: "/employees/{number}", operationId: "GetEmployeeById" },
  { method: "GET", path: "/mileageprices", operationId: "GetAllMileageEntryPrices" },
  { method: "GET", path: "/mileageprices/paged", operationId: "GetPageOfMileageEntryPrices" },
  { method: "GET", path: "/mileageprices/{number}", operationId: "GetMileagePricesById" },
  { method: "GET", path: "/mileages", operationId: "GetAllMileageEntries" },
  { method: "POST", path: "/mileages", operationId: "CreateMileage" },
  { method: "PUT", path: "/mileages", operationId: "UpdateMileage" },
  { method: "POST", path: "/mileages/approve", operationId: "ApproveMileageEntries" },
  { method: "GET", path: "/mileages/count", operationId: "GetNumberOfMileageEntries" },
  { method: "GET", path: "/mileages/paged", operationId: "GetPageOfMileageEntries" },
  { method: "DELETE", path: "/mileages/{number}", operationId: "DeleteMileageById" },
  { method: "GET", path: "/mileages/{number}", operationId: "GetMileageById" },
  { method: "GET", path: "/project-activities", operationId: "GetAllProjectActivities" },
  { method: "POST", path: "/project-activities", operationId: "CreateProjectActivity" },
  { method: "PUT", path: "/project-activities", operationId: "UpdateProjectActivity" },
  { method: "GET", path: "/project-activities/count", operationId: "GetNumberOfProjectActivities" },
  { method: "GET", path: "/project-activities/paged", operationId: "GetPageOfProjectActivities" },
  { method: "DELETE", path: "/project-activities/{number}", operationId: "DeleteProjectActivityById" },
  { method: "GET", path: "/project-activities/{number}", operationId: "GetProjectActivityById" },
  { method: "GET", path: "/project-customers", operationId: "GetAllProjectCustomers" },
  { method: "GET", path: "/project-customers/count", operationId: "GetNumberOfProjectCustomers" },
  { method: "GET", path: "/project-customers/paged", operationId: "GetPageOfProjectCustomers" },
  { method: "GET", path: "/project-customers/{number}", operationId: "GetProjectCustomerById" },
  { method: "GET", path: "/project-employeegroups", operationId: "GetAllProjectEmployeeGroups" },
  { method: "POST", path: "/project-employeegroups", operationId: "CreateProjectEmployeeGroup" },
  { method: "PUT", path: "/project-employeegroups", operationId: "UpdateProjectEmployeeGroup" },
  { method: "GET", path: "/project-employeegroups/count", operationId: "GetNumberOfProjectEmployeeGroups" },
  { method: "GET", path: "/project-employeegroups/paged", operationId: "GetPageOfProjectEmployeeGroups" },
  { method: "DELETE", path: "/project-employeegroups/{number}", operationId: "DeleteProjectEmployeeGroupById" },
  { method: "GET", path: "/project-employeegroups/{number}", operationId: "GetProjectEmployeeGroupById" },
  { method: "GET", path: "/project-employees", operationId: "GetAllProjectEmployees" },
  { method: "POST", path: "/project-employees", operationId: "CreateProjectEmployee" },
  { method: "PUT", path: "/project-employees", operationId: "UpdateProjectEmployee" },
  { method: "GET", path: "/project-employees/count", operationId: "GetNumberOfProjectEmployees" },
  { method: "GET", path: "/project-employees/paged", operationId: "GetPageOfProjectEmployees" },
  { method: "DELETE", path: "/project-employees/{number}", operationId: "DeleteProjectEmployeeById" },
  { method: "GET", path: "/project-employees/{number}", operationId: "GetProjectEmployeeById" },
  { method: "GET", path: "/projectgroups", operationId: "GetAllProjectGroups" },
  { method: "POST", path: "/projectgroups", operationId: "CreateProjectGroup" },
  { method: "GET", path: "/projectgroups/count", operationId: "GetNumberOfProjectGroups" },
  { method: "GET", path: "/projectgroups/paged", operationId: "GetPageOfProjectGroups" },
  { method: "GET", path: "/projectgroups/{number}", operationId: "GetProjectGroupById" },
  { method: "GET", path: "/projects", operationId: "GetAllProjects" },
  { method: "POST", path: "/projects", operationId: "CreateProject" },
  { method: "PUT", path: "/projects", operationId: "UpdateProject" },
  { method: "GET", path: "/projects/allowed", operationId: "GetPagedListOfProjectUnderEmployee" },
  { method: "GET", path: "/projects/count", operationId: "GetNumberOfProjects" },
  { method: "GET", path: "/projects/paged", operationId: "GetPageOfProjects" },
  { method: "DELETE", path: "/projects/{number}", operationId: "DeleteProjectById" },
  { method: "GET", path: "/projects/{number}", operationId: "GetProjectById" },
  { method: "GET", path: "/projectstatuses", operationId: "GetAllProjectStatuses" },
  { method: "GET", path: "/projectstatuses/count", operationId: "GetNumberOfProjectStatuses" },
  { method: "GET", path: "/projectstatuses/paged", operationId: "GetPageOfProjectStatuses" },
  { method: "GET", path: "/projectstatuses/{number}", operationId: "GetProjectStatusById" },
  { method: "GET", path: "/timeentries", operationId: "GetAllTimeEntries" },
  { method: "POST", path: "/timeentries", operationId: "CreateTimeEntry" },
  { method: "PUT", path: "/timeentries", operationId: "UpdateTimeEntry" },
  { method: "POST", path: "/timeentries/approve", operationId: "ApproveTimeEntries" },
  { method: "GET", path: "/timeentries/count", operationId: "GetNumberOfTimeEntries" },
  { method: "GET", path: "/timeentries/paged", operationId: "GetPageOfTimeEntries" },
  { method: "DELETE", path: "/timeentries/{number}", operationId: "DeleteTimeEntryById" },
  { method: "GET", path: "/timeentries/{number}", operationId: "GetTimeEntryById" },
  { method: "GET", path: "/timeentryprices", operationId: "GetAllTimeEntryPrices" },
  { method: "GET", path: "/timeentryprices/paged", operationId: "GetPageOfTimeEntryPrices" },
  { method: "GET", path: "/timeentryprices/{number}", operationId: "GetTimeEntryPricesById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A decoded JSON object payload. */
export type Json = Record<string, unknown>;

/** Cursor-based collection envelope returned by the `Retrieve all` endpoints. */
export interface CursorResults<T = Json> {
  readonly cursor?: string | null;
  readonly items?: readonly T[] | null;
}

/** Payload returned by create endpoints (201 Created). */
export interface CreatedResult {
  readonly number?: number;
}

/** Query parameters shared by every cursor-based collection endpoint. */
export interface ListQuery {
  cursor?: string;
  filter?: string;
}

/** Query parameters shared by every page-based collection endpoint. */
export interface PageQuery {
  filter?: string;
  sort?: string;
  pageSize?: number;
  skipPages?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the `X-AppSecretToken` header. */
  appSecretToken?: string;
  /** Value of the `X-AgreementGrantToken` header. */
  agreementGrantToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and transport failures (default 2). */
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

/** Options accepted by {@link OrchidClient.call}. */
export interface CallOptions extends RequestOptions {
  /** Query-string parameters, `undefined`/`null`/empty values are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON request body for POST/PUT operations. */
  body?: unknown;
  /** Values for `{placeholder}` segments of the path template. */
  params?: Record<string, string | number>;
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

const DEFAULT_BASE_URL = "https://apis.e-conomic.com/api/v20.0.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTENT_TYPE = "application/json";

/** Map {@link ListQuery} onto the wire names of the OpenAPI parameters. */
export function listQuery(query: ListQuery = {}): Record<string, QueryValue> {
  return { Cursor: query.cursor, Filter: query.filter };
}

/** Map {@link PageQuery} onto the wire names of the OpenAPI parameters. */
export function pageQuery(query: PageQuery = {}): Record<string, QueryValue> {
  return { Filter: query.filter, Sort: query.sort, PageSize: query.pageSize, SkipPages: query.skipPages };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
 * Typed client for the Visma e-conomic API.
 *
 * @example
 * const client = new OrchidClient({ appSecretToken: token, agreementGrantToken: grant });
 * const projects = await client.getAllProjects({ cursor: undefined });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appSecretToken: string | undefined;
  private readonly agreementGrantToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appSecretToken = options.appSecretToken;
    this.agreementGrantToken = options.agreementGrantToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    query?: Record<string, QueryValue>,
    params?: Record<string, string | number>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = (path.startsWith("/") ? path : `/${path}`).replace(
      /\{([^}]+)\}/g,
      (_match: string, name: string): string => {
        const value = params?.[name];
        if (value === undefined) {
          throw new Error(`Missing path parameter: ${name}`);
        }
        return encodeURIComponent(String(value));
      }
    );
    const url = new URL(`${base}${resolved}`);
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

  /** Execute any operation by its OpenAPI method and path template. */
  async call<T = unknown>(
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, options.query, options.params);
    const upperMethod = method.toUpperCase();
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
        headers.set("Accept", CONTENT_TYPE);
        if (this.appSecretToken !== undefined) {
          headers.set("X-AppSecretToken", sanitizeHeaderValue(this.appSecretToken));
        }
        if (this.agreementGrantToken !== undefined) {
          headers.set("X-AgreementGrantToken", sanitizeHeaderValue(this.agreementGrantToken));
        }
        let body: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", CONTENT_TYPE);
          body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body,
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
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /activities` */
  getAllActivities(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/activities", { ...options, query: listQuery(query) });
  }

  /** `POST /activities` */
  createActivity(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/activities", { ...options, body });
  }

  /** `PUT /activities` */
  updateActivity(body: Json, options: RequestOptions = {}): Promise<void> {
    return this.call("PUT", "/activities", { ...options, body });
  }

  /** `GET /activities/allowed` */
  getAllowedActivities(employeeNumber: number, projectNumber: number, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/activities/allowed", {
      ...options,
      query: { employeeNumber, projectNumber },
    });
  }

  /** `GET /activities/count` */
  getNumberOfActivities(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/activities/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /activities/paged` */
  getPageOfActivities(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/activities/paged", { ...options, query: pageQuery(query) });
  }

  /** `GET /activities/{number}` */
  getActivityById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/activities/{number}", { ...options, params: { number } });
  }

  /** `GET /activitygroups` */
  getAllActivityGroups(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/activitygroups", { ...options, query: listQuery(query) });
  }

  /** `POST /activitygroups` */
  createActivityGroup(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/activitygroups", { ...options, body });
  }

  /** `GET /activitygroups/count` */
  getNumberOfActivityGroups(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/activitygroups/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /activitygroups/paged` */
  getPageOfActivityGroups(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/activitygroups/paged", { ...options, query: pageQuery(query) });
  }

  /** `GET /activitygroups/{number}` */
  getActivityGroupById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/activitygroups/{number}", { ...options, params: { number } });
  }

  /** `GET /costtypegroups` */
  getAllCostTypeGroups(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/costtypegroups", { ...options, query: listQuery(query) });
  }

  /** `GET /costtypegroups/count` */
  getNumberOfCostTypeGroups(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/costtypegroups/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /costtypegroups/paged` */
  getPageOfCostTypeGroups(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/costtypegroups/paged", { ...options, query: pageQuery(query) });
  }

  /** `GET /costtypegroups/{number}` */
  getCostTypeGroupById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/costtypegroups/{number}", { ...options, params: { number } });
  }

  /** `GET /costtypes` */
  getAllCostTypes(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/costtypes", { ...options, query: listQuery(query) });
  }

  /** `GET /costtypes/count` */
  getNumberOfCostTypes(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/costtypes/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /costtypes/paged` */
  getPageOfCostTypes(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/costtypes/paged", { ...options, query: pageQuery(query) });
  }

  /** `GET /costtypes/{number}` */
  getCostTypeById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/costtypes/{number}", { ...options, params: { number } });
  }

  /** `GET /employeegroups` */
  getAllEmployeeGroups(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/employeegroups", { ...options, query: listQuery(query) });
  }

  /** `POST /employeegroups` */
  createEmployeeGroup(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/employeegroups", { ...options, body });
  }

  /** `PUT /employeegroups` */
  updateEmployeeGroup(body: Json, options: RequestOptions = {}): Promise<void> {
    return this.call("PUT", "/employeegroups", { ...options, body });
  }

  /** `GET /employeegroups/count` */
  getNumberOfEmployeeGroups(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/employeegroups/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /employeegroups/paged` */
  getPageOfEmployeeGroups(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/employeegroups/paged", { ...options, query: pageQuery(query) });
  }

  /** `DELETE /employeegroups/{number}` */
  deleteEmployeeGroupById(number: number, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/employeegroups/{number}", { ...options, params: { number } });
  }

  /** `GET /employeegroups/{number}` */
  getEmployeeGroupById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/employeegroups/{number}", { ...options, params: { number } });
  }

  /** `GET /employees` */
  getAllEmployees(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/employees", { ...options, query: listQuery(query) });
  }

  /** `POST /employees` */
  createEmployee(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/employees", { ...options, body });
  }

  /** `PUT /employees` */
  updateEmployee(body: Json, options: RequestOptions = {}): Promise<void> {
    return this.call("PUT", "/employees", { ...options, body });
  }

  /** `GET /employees/count` */
  getNumberOfEmployees(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/employees/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /employees/paged` */
  getPageOfEmployees(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/employees/paged", { ...options, query: pageQuery(query) });
  }

  /** `DELETE /employees/{number}` */
  deleteEmployeeById(number: number, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/employees/{number}", { ...options, params: { number } });
  }

  /** `GET /employees/{number}` */
  getEmployeeById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/employees/{number}", { ...options, params: { number } });
  }

  /** `GET /mileageprices` */
  getAllMileageEntryPrices(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/mileageprices", { ...options, query: listQuery(query) });
  }

  /** `GET /mileageprices/paged` */
  getPageOfMileageEntryPrices(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/mileageprices/paged", { ...options, query: pageQuery(query) });
  }

  /** `GET /mileageprices/{number}` */
  getMileagePricesById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/mileageprices/{number}", { ...options, params: { number } });
  }

  /** `GET /mileages` */
  getAllMileageEntries(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/mileages", { ...options, query: listQuery(query) });
  }

  /** `POST /mileages` */
  createMileage(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/mileages", { ...options, body });
  }

  /** `PUT /mileages` */
  updateMileage(body: Json, options: RequestOptions = {}): Promise<void> {
    return this.call("PUT", "/mileages", { ...options, body });
  }

  /** `POST /mileages/approve` */
  approveMileageEntries(numbers: readonly number[], options: RequestOptions = {}): Promise<void> {
    return this.call("POST", "/mileages/approve", { ...options, body: { numbers } });
  }

  /** `GET /mileages/count` */
  getNumberOfMileageEntries(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/mileages/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /mileages/paged` */
  getPageOfMileageEntries(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/mileages/paged", { ...options, query: pageQuery(query) });
  }

  /** `DELETE /mileages/{number}` */
  deleteMileageById(number: number, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/mileages/{number}", { ...options, params: { number } });
  }

  /** `GET /mileages/{number}` */
  getMileageById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/mileages/{number}", { ...options, params: { number } });
  }

  /** `GET /project-activities` */
  getAllProjectActivities(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/project-activities", { ...options, query: listQuery(query) });
  }

  /** `POST /project-activities` */
  createProjectActivity(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/project-activities", { ...options, body });
  }

  /** `PUT /project-activities` */
  updateProjectActivity(body: Json, options: RequestOptions = {}): Promise<void> {
    return this.call("PUT", "/project-activities", { ...options, body });
  }

  /** `GET /project-activities/count` */
  getNumberOfProjectActivities(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/project-activities/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /project-activities/paged` */
  getPageOfProjectActivities(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/project-activities/paged", { ...options, query: pageQuery(query) });
  }

  /** `DELETE /project-activities/{number}` */
  deleteProjectActivityById(number: number, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/project-activities/{number}", { ...options, params: { number } });
  }

  /** `GET /project-activities/{number}` */
  getProjectActivityById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/project-activities/{number}", { ...options, params: { number } });
  }

  /** `GET /project-customers` */
  getAllProjectCustomers(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/project-customers", { ...options, query: listQuery(query) });
  }

  /** `GET /project-customers/count` */
  getNumberOfProjectCustomers(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/project-customers/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /project-customers/paged` */
  getPageOfProjectCustomers(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/project-customers/paged", { ...options, query: pageQuery(query) });
  }

  /** `GET /project-customers/{number}` */
  getProjectCustomerById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/project-customers/{number}", { ...options, params: { number } });
  }

  /** `GET /project-employeegroups` */
  getAllProjectEmployeeGroups(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/project-employeegroups", { ...options, query: listQuery(query) });
  }

  /** `POST /project-employeegroups` */
  createProjectEmployeeGroup(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/project-employeegroups", { ...options, body });
  }

  /** `PUT /project-employeegroups` */
  updateProjectEmployeeGroup(body: Json, options: RequestOptions = {}): Promise<void> {
    return this.call("PUT", "/project-employeegroups", { ...options, body });
  }

  /** `GET /project-employeegroups/count` */
  getNumberOfProjectEmployeeGroups(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/project-employeegroups/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /project-employeegroups/paged` */
  getPageOfProjectEmployeeGroups(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/project-employeegroups/paged", { ...options, query: pageQuery(query) });
  }

  /** `DELETE /project-employeegroups/{number}` */
  deleteProjectEmployeeGroupById(number: number, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/project-employeegroups/{number}", { ...options, params: { number } });
  }

  /** `GET /project-employeegroups/{number}` */
  getProjectEmployeeGroupById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/project-employeegroups/{number}", { ...options, params: { number } });
  }

  /** `GET /project-employees` */
  getAllProjectEmployees(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/project-employees", { ...options, query: listQuery(query) });
  }

  /** `POST /project-employees` */
  createProjectEmployee(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/project-employees", { ...options, body });
  }

  /** `PUT /project-employees` */
  updateProjectEmployee(body: Json, options: RequestOptions = {}): Promise<void> {
    return this.call("PUT", "/project-employees", { ...options, body });
  }

  /** `GET /project-employees/count` */
  getNumberOfProjectEmployees(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/project-employees/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /project-employees/paged` */
  getPageOfProjectEmployees(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/project-employees/paged", { ...options, query: pageQuery(query) });
  }

  /** `DELETE /project-employees/{number}` */
  deleteProjectEmployeeById(number: number, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/project-employees/{number}", { ...options, params: { number } });
  }

  /** `GET /project-employees/{number}` */
  getProjectEmployeeById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/project-employees/{number}", { ...options, params: { number } });
  }

  /** `GET /projectgroups` */
  getAllProjectGroups(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/projectgroups", { ...options, query: listQuery(query) });
  }

  /** `POST /projectgroups` */
  createProjectGroup(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/projectgroups", { ...options, body });
  }

  /** `GET /projectgroups/count` */
  getNumberOfProjectGroups(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/projectgroups/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /projectgroups/paged` */
  getPageOfProjectGroups(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/projectgroups/paged", { ...options, query: pageQuery(query) });
  }

  /** `GET /projectgroups/{number}` */
  getProjectGroupById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/projectgroups/{number}", { ...options, params: { number } });
  }

  /** `GET /projects` */
  getAllProjects(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/projects", { ...options, query: listQuery(query) });
  }

  /** `POST /projects` */
  createProject(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/projects", { ...options, body });
  }

  /** `PUT /projects` */
  updateProject(body: Json, options: RequestOptions = {}): Promise<void> {
    return this.call("PUT", "/projects", { ...options, body });
  }

  /** `GET /projects/allowed` */
  getPagedListOfProjectUnderEmployee(employeeNumber: number, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/projects/allowed", { ...options, query: { employeeNumber } });
  }

  /** `GET /projects/count` */
  getNumberOfProjects(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/projects/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /projects/paged` */
  getPageOfProjects(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/projects/paged", { ...options, query: pageQuery(query) });
  }

  /** `DELETE /projects/{number}` */
  deleteProjectById(number: number, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/projects/{number}", { ...options, params: { number } });
  }

  /** `GET /projects/{number}` */
  getProjectById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/projects/{number}", { ...options, params: { number } });
  }

  /** `GET /projectstatuses` */
  getAllProjectStatuses(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/projectstatuses", { ...options, query: listQuery(query) });
  }

  /** `GET /projectstatuses/count` */
  getNumberOfProjectStatuses(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/projectstatuses/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /projectstatuses/paged` */
  getPageOfProjectStatuses(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/projectstatuses/paged", { ...options, query: pageQuery(query) });
  }

  /** `GET /projectstatuses/{number}` */
  getProjectStatusById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/projectstatuses/{number}", { ...options, params: { number } });
  }

  /** `GET /timeentries` */
  getAllTimeEntries(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/timeentries", { ...options, query: listQuery(query) });
  }

  /** `POST /timeentries` */
  createTimeEntry(body: Json, options: RequestOptions = {}): Promise<CreatedResult> {
    return this.call("POST", "/timeentries", { ...options, body });
  }

  /** `PUT /timeentries` */
  updateTimeEntry(body: Json, options: RequestOptions = {}): Promise<void> {
    return this.call("PUT", "/timeentries", { ...options, body });
  }

  /** `POST /timeentries/approve` */
  approveTimeEntries(numbers: readonly number[], options: RequestOptions = {}): Promise<void> {
    return this.call("POST", "/timeentries/approve", { ...options, body: { numbers } });
  }

  /** `GET /timeentries/count` */
  getNumberOfTimeEntries(filter: string | undefined = undefined, options: RequestOptions = {}): Promise<number> {
    return this.call("GET", "/timeentries/count", { ...options, query: { Filter: filter } });
  }

  /** `GET /timeentries/paged` */
  getPageOfTimeEntries(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/timeentries/paged", { ...options, query: pageQuery(query) });
  }

  /** `DELETE /timeentries/{number}` */
  deleteTimeEntryById(number: number, options: RequestOptions = {}): Promise<void> {
    return this.call("DELETE", "/timeentries/{number}", { ...options, params: { number } });
  }

  /** `GET /timeentries/{number}` */
  getTimeEntryById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/timeentries/{number}", { ...options, params: { number } });
  }

  /** `GET /timeentryprices` */
  getAllTimeEntryPrices(query: ListQuery = {}, options: RequestOptions = {}): Promise<CursorResults> {
    return this.call("GET", "/timeentryprices", { ...options, query: listQuery(query) });
  }

  /** `GET /timeentryprices/paged` */
  getPageOfTimeEntryPrices(query: PageQuery = {}, options: RequestOptions = {}): Promise<Json[]> {
    return this.call("GET", "/timeentryprices/paged", { ...options, query: pageQuery(query) });
  }

  /** `GET /timeentryprices/{number}` */
  getTimeEntryPricesById(number: number, options: RequestOptions = {}): Promise<Json> {
    return this.call("GET", "/timeentryprices/{number}", { ...options, params: { number } });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
