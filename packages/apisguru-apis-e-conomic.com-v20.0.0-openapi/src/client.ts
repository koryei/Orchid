/**
 * Zero-dependency TypeScript SDK for the Visma e-conomic API
 * (`apisguru-apis-e-conomic.com-v20.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every OpenAPI operation is driven by one compact route table, so the whole
 * 98-operation surface costs a single shared dispatcher in the bundle.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact route table: `[method, path, operationId]` for every operation. */
const ROUTES = [
  ["GET", "/activities", "GetAllActivities"],
  ["POST", "/activities", "CreateActivity"],
  ["PUT", "/activities", "UpdateActivity"],
  ["GET", "/activities/allowed", "GetAllowedActivities"],
  ["GET", "/activities/count", "GetNumberOfActivities"],
  ["GET", "/activities/paged", "GetPageOfActivities"],
  ["GET", "/activities/{number}", "GetActivityById"],
  ["GET", "/activitygroups", "GetAllActivityGroups"],
  ["POST", "/activitygroups", "CreateActivityGroup"],
  ["GET", "/activitygroups/count", "GetNumberOfActivityGroups"],
  ["GET", "/activitygroups/paged", "GetPageOfActivityGroups"],
  ["GET", "/activitygroups/{number}", "GetActivityGroupById"],
  ["GET", "/costtypegroups", "GetAllCostTypeGroups"],
  ["GET", "/costtypegroups/count", "GetNumberOfCostTypeGroups"],
  ["GET", "/costtypegroups/paged", "GetPageOfCostTypeGroups"],
  ["GET", "/costtypegroups/{number}", "GetCostTypeGroupById"],
  ["GET", "/costtypes", "GetAllCostTypes"],
  ["GET", "/costtypes/count", "GetNumberOfCostTypes"],
  ["GET", "/costtypes/paged", "GetPageOfCostTypes"],
  ["GET", "/costtypes/{number}", "GetCostTypeById"],
  ["GET", "/employeegroups", "GetAllEmployeeGroups"],
  ["POST", "/employeegroups", "CreateEmployeeGroup"],
  ["PUT", "/employeegroups", "UpdateEmployeeGroup"],
  ["GET", "/employeegroups/count", "GetNumberOfEmployeeGroups"],
  ["GET", "/employeegroups/paged", "GetPageOfEmployeeGroups"],
  ["DELETE", "/employeegroups/{number}", "DeleteEmployeeGroupById"],
  ["GET", "/employeegroups/{number}", "GetEmployeeGroupById"],
  ["GET", "/employees", "GetAllEmployees"],
  ["POST", "/employees", "CreateEmployee"],
  ["PUT", "/employees", "UpdateEmployee"],
  ["GET", "/employees/count", "GetNumberOfEmployees"],
  ["GET", "/employees/paged", "GetPageOfEmployees"],
  ["DELETE", "/employees/{number}", "DeleteEmployeeById"],
  ["GET", "/employees/{number}", "GetEmployeeById"],
  ["GET", "/mileageprices", "GetAllMileageEntryPrices"],
  ["GET", "/mileageprices/paged", "GetPageOfMileageEntryPrices"],
  ["GET", "/mileageprices/{number}", "GetMileagePricesById"],
  ["GET", "/mileages", "GetAllMileageEntries"],
  ["POST", "/mileages", "CreateMileage"],
  ["PUT", "/mileages", "UpdateMileage"],
  ["POST", "/mileages/approve", "ApproveMileageEntries"],
  ["GET", "/mileages/count", "GetNumberOfMileageEntries"],
  ["GET", "/mileages/paged", "GetPageOfMileageEntries"],
  ["DELETE", "/mileages/{number}", "DeleteMileageById"],
  ["GET", "/mileages/{number}", "GetMileageById"],
  ["GET", "/project-activities", "GetAllProjectActivities"],
  ["POST", "/project-activities", "CreateProjectActivity"],
  ["PUT", "/project-activities", "UpdateProjectActivity"],
  ["GET", "/project-activities/count", "GetNumberOfProjectActivities"],
  ["GET", "/project-activities/paged", "GetPageOfProjectActivities"],
  ["DELETE", "/project-activities/{number}", "DeleteProjectActivityById"],
  ["GET", "/project-activities/{number}", "GetProjectActivityById"],
  ["GET", "/project-customers", "GetAllProjectCustomers"],
  ["GET", "/project-customers/count", "GetNumberOfProjectCustomers"],
  ["GET", "/project-customers/paged", "GetPageOfProjectCustomers"],
  ["GET", "/project-customers/{number}", "GetProjectCustomerById"],
  ["GET", "/project-employeegroups", "GetAllProjectEmployeeGroups"],
  ["POST", "/project-employeegroups", "CreateProjectEmployeeGroup"],
  ["PUT", "/project-employeegroups", "UpdateProjectEmployeeGroup"],
  ["GET", "/project-employeegroups/count", "GetNumberOfProjectEmployeeGroups"],
  ["GET", "/project-employeegroups/paged", "GetPageOfProjectEmployeeGroups"],
  ["DELETE", "/project-employeegroups/{number}", "DeleteProjectEmployeeGroupById"],
  ["GET", "/project-employeegroups/{number}", "GetProjectEmployeeGroupById"],
  ["GET", "/project-employees", "GetAllProjectEmployees"],
  ["POST", "/project-employees", "CreateProjectEmployee"],
  ["PUT", "/project-employees", "UpdateProjectEmployee"],
  ["GET", "/project-employees/count", "GetNumberOfProjectEmployees"],
  ["GET", "/project-employees/paged", "GetPageOfProjectEmployees"],
  ["DELETE", "/project-employees/{number}", "DeleteProjectEmployeeById"],
  ["GET", "/project-employees/{number}", "GetProjectEmployeeById"],
  ["GET", "/projectgroups", "GetAllProjectGroups"],
  ["POST", "/projectgroups", "CreateProjectGroup"],
  ["GET", "/projectgroups/count", "GetNumberOfProjectGroups"],
  ["GET", "/projectgroups/paged", "GetPageOfProjectGroups"],
  ["GET", "/projectgroups/{number}", "GetProjectGroupById"],
  ["GET", "/projects", "GetAllProjects"],
  ["POST", "/projects", "CreateProject"],
  ["PUT", "/projects", "UpdateProject"],
  ["GET", "/projects/allowed", "GetPagedListOfProjectUnderEmployee"],
  ["GET", "/projects/count", "GetNumberOfProjects"],
  ["GET", "/projects/paged", "GetPageOfProjects"],
  ["DELETE", "/projects/{number}", "DeleteProjectById"],
  ["GET", "/projects/{number}", "GetProjectById"],
  ["GET", "/projectstatuses", "GetAllProjectStatuses"],
  ["GET", "/projectstatuses/count", "GetNumberOfProjectStatuses"],
  ["GET", "/projectstatuses/paged", "GetPageOfProjectStatuses"],
  ["GET", "/projectstatuses/{number}", "GetProjectStatusById"],
  ["GET", "/timeentries", "GetAllTimeEntries"],
  ["POST", "/timeentries", "CreateTimeEntry"],
  ["PUT", "/timeentries", "UpdateTimeEntry"],
  ["POST", "/timeentries/approve", "ApproveTimeEntries"],
  ["GET", "/timeentries/count", "GetNumberOfTimeEntries"],
  ["GET", "/timeentries/paged", "GetPageOfTimeEntries"],
  ["DELETE", "/timeentries/{number}", "DeleteTimeEntryById"],
  ["GET", "/timeentries/{number}", "GetTimeEntryById"],
  ["GET", "/timeentryprices", "GetAllTimeEntryPrices"],
  ["GET", "/timeentryprices/paged", "GetPageOfTimeEntryPrices"],
  ["GET", "/timeentryprices/{number}", "GetTimeEntryPricesById"],
] as const;

/** One row of {@link ROUTES}. */
type Route = (typeof ROUTES)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

/** Argument tuple of one generated SDK method. */
type OpArgs<M extends string, P extends string> = P extends `${string}/{number}`
  ? [id: number, options?: RequestOptions]
  : P extends `${string}/count`
    ? [filter?: string, options?: RequestOptions]
    : P extends `${string}/paged`
      ? [query?: PageQuery, options?: RequestOptions]
      : P extends "/activities/allowed"
        ? [employeeNumber: number, projectNumber: number, options?: RequestOptions]
        : P extends `${string}/allowed`
          ? [employeeNumber: number, options?: RequestOptions]
          : P extends `${string}/approve`
            ? [numbers: readonly number[], options?: RequestOptions]
            : M extends "GET"
              ? [query?: ListQuery, options?: RequestOptions]
              : [body: Json, options?: RequestOptions];

/** Resolved payload of one generated SDK method. */
type OpResult<M extends string, P extends string> = P extends `${string}/{number}`
  ? M extends "DELETE"
    ? void
    : Json
  : P extends `${string}/count`
    ? number
    : P extends `${string}/paged`
      ? Json[]
      : P extends `${string}/allowed`
        ? Json[]
        : P extends `${string}/approve`
          ? void
          : M extends "GET"
            ? CursorResults
            : M extends "POST"
              ? CreatedResult
              : void;

/** Generated method surface, one entry per OpenAPI operation. */
type Surface = {
  [R in Route as Uncapitalize<R[2]>]: (...args: OpArgs<R[0], R[1]>) => Promise<OpResult<R[0], R[1]>>;
};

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
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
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
}

/** Typed SDK surface merged onto the class by the route-table installer. */
export interface OrchidClient extends Surface {}

/** Runtime shape of a generated method. */
type Operation = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

function asOptions(value: unknown): RequestOptions {
  return typeof value === "object" && value !== null ? (value as RequestOptions) : {};
}

function asQuery(value: unknown): Record<string, QueryValue> {
  return typeof value === "object" && value !== null ? (value as Record<string, QueryValue>) : {};
}

function buildOperation(method: string, path: string): Operation {
  if (path.endsWith("/{number}")) {
    return function (this: OrchidClient, id?: unknown, options?: unknown): Promise<unknown> {
      return this.call(method, path, { ...asOptions(options), params: { number: id as number } });
    };
  }
  if (path === "/activities/allowed") {
    return function (
      this: OrchidClient,
      employeeNumber?: unknown,
      projectNumber?: unknown,
      options?: unknown
    ): Promise<unknown> {
      return this.call(method, path, {
        ...asOptions(options),
        query: { employeeNumber: employeeNumber as number, projectNumber: projectNumber as number },
      });
    };
  }
  if (path.endsWith("/allowed")) {
    return function (this: OrchidClient, employeeNumber?: unknown, options?: unknown): Promise<unknown> {
      return this.call(method, path, {
        ...asOptions(options),
        query: { employeeNumber: employeeNumber as number },
      });
    };
  }
  if (path.endsWith("/approve")) {
    return function (this: OrchidClient, numbers?: unknown, options?: unknown): Promise<unknown> {
      return this.call(method, path, { ...asOptions(options), body: { numbers } });
    };
  }
  if (method === "GET") {
    return function (this: OrchidClient, query?: unknown, options?: unknown): Promise<unknown> {
      const wire = path.endsWith("/count")
        ? { Filter: query as QueryValue }
        : path.endsWith("/paged")
          ? pageQuery(asQuery(query) as PageQuery)
          : listQuery(asQuery(query) as ListQuery);
      return this.call(method, path, { ...asOptions(options), query: wire });
    };
  }
  return function (this: OrchidClient, body?: unknown, options?: unknown): Promise<unknown> {
    return this.call(method, path, { ...asOptions(options), body });
  };
}

const operations = OrchidClient.prototype as unknown as Record<string, Operation>;

for (const [method, path, operationId] of ROUTES) {
  operations[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = buildOperation(method, path);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
