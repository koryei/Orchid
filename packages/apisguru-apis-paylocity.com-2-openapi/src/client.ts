/**
 * Zero-dependency TypeScript SDK for the Paylocity Web Services API
 * (`apisguru-apis-paylocity.com-2-openapi`).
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
  { method: "GET", path: "/v2/companies/{companyId}/codes/{codeResource}", operationId: "getCompanyCodes" },
  { method: "GET", path: "/v2/companies/{companyId}/customfields/{category}", operationId: "getCustomFields" },
  { method: "POST", path: "/v2/companies/{companyId}/employees", operationId: "addEmployee" },
  { method: "GET", path: "/v2/companies/{companyId}/employees/", operationId: "getAllEmployees" },
  { method: "GET", path: "/v2/companies/{companyId}/employees/{employeeId}", operationId: "getEmployee" },
  { method: "PATCH", path: "/v2/companies/{companyId}/employees/{employeeId}", operationId: "updateEmployee" },
  {
    method: "PUT",
    path: "/v2/companies/{companyId}/employees/{employeeId}/additionalRates",
    operationId: "updateAdditionalRates",
  },
  {
    method: "PUT",
    path: "/v2/companies/{companyId}/employees/{employeeId}/benefitSetup",
    operationId: "updateBenefitSetup",
  },
  {
    method: "GET",
    path: "/v2/companies/{companyId}/employees/{employeeId}/directDeposit",
    operationId: "getDirectDeposit",
  },
  { method: "GET", path: "/v2/companies/{companyId}/employees/{employeeId}/earnings", operationId: "getEarnings" },
  { method: "PUT", path: "/v2/companies/{companyId}/employees/{employeeId}/earnings", operationId: "updateEarning" },
  {
    method: "GET",
    path: "/v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}",
    operationId: "getEarningByCode",
  },
  {
    method: "DELETE",
    path: "/v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}",
    operationId: "deleteEarning",
  },
  {
    method: "GET",
    path: "/v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}",
    operationId: "getEarningByCodeAndDate",
  },
  {
    method: "PUT",
    path: "/v2/companies/{companyId}/employees/{employeeId}/emergencyContacts",
    operationId: "updateEmergencyContacts",
  },
  { method: "GET", path: "/v2/companies/{companyId}/employees/{employeeId}/localTaxes", operationId: "getLocalTaxes" },
  { method: "POST", path: "/v2/companies/{companyId}/employees/{employeeId}/localTaxes", operationId: "addLocalTax" },
  {
    method: "DELETE",
    path: "/v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}",
    operationId: "deleteLocalTax",
  },
  {
    method: "GET",
    path: "/v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}",
    operationId: "getLocalTax",
  },
  {
    method: "PUT",
    path: "/v2/companies/{companyId}/employees/{employeeId}/nonprimaryStateTax",
    operationId: "updateNonPrimaryStateTax",
  },
  {
    method: "GET",
    path: "/v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}",
    operationId: "getPaystatementDetails",
  },
  {
    method: "GET",
    path: "/v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}/{checkDate}",
    operationId: "getPaystatementDetailsByCheckDate",
  },
  {
    method: "GET",
    path: "/v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}",
    operationId: "getPaystatementSummary",
  },
  {
    method: "GET",
    path: "/v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}/{checkDate}",
    operationId: "getPaystatementSummaryByCheckDate",
  },
  {
    method: "PUT",
    path: "/v2/companies/{companyId}/employees/{employeeId}/primaryStateTax",
    operationId: "updatePrimaryStateTax",
  },
  {
    method: "GET",
    path: "/v2/companies/{companyId}/employees/{employeeId}/sensitivedata",
    operationId: "getSensitiveData",
  },
  {
    method: "PUT",
    path: "/v2/companies/{companyId}/employees/{employeeId}/sensitivedata",
    operationId: "updateSensitiveData",
  },
  { method: "GET", path: "/v2/companies/{companyId}/openapi", operationId: "getCompanyOpenApi" },
  { method: "POST", path: "/v2/credentials/secrets", operationId: "addClientSecret" },
  {
    method: "POST",
    path: "/v2/weblinkstaging/companies/{companyId}/employees/newemployees",
    operationId: "addNewEmployeeToWebLink",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary JSON object returned by the API. */
export type JsonObject = Record<string, unknown>;

/** Paging query parameters accepted by the list endpoints. */
export interface PageQuery {
  readonly pagesize?: number;
  readonly pagenumber?: number;
  readonly includetotalcount?: boolean;
}

/** Query parameters of the pay statement endpoints. */
export interface PayStatementQuery extends PageQuery {
  readonly codegroup?: string;
}

/** Constructor options for {@link PaylocityClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.paylocity.com/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function toQuery(query: Record<string, QueryValue> | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Paylocity Web Services API.
 *
 * @example
 * const client = new PaylocityClient({ accessToken: process.env.PAYLOCITY_TOKEN });
 * const employee = await client.getEmployee("12345", "1001");
 */
export class PaylocityClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(toQuery(query))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /v2/companies/{companyId}/codes/{codeResource}` */
  getCompanyCodes(companyId: string, codeResource: string, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/codes/{codeResource}",
      { companyId, codeResource },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/customfields/{category}` */
  getCustomFields(companyId: string, category: string, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/customfields/{category}",
      { companyId, category },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /v2/companies/{companyId}/employees` */
  addEmployee(companyId: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/companies/{companyId}/employees", { companyId }, undefined, body, options);
  }

  /** `GET /v2/companies/{companyId}/employees/` */
  getAllEmployees(companyId: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/",
      { companyId },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}` */
  getEmployee(companyId: string, employeeId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}",
      { companyId, employeeId },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH /v2/companies/{companyId}/employees/{employeeId}` */
  updateEmployee(
    companyId: string,
    employeeId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      "/v2/companies/{companyId}/employees/{employeeId}",
      { companyId, employeeId },
      undefined,
      body,
      options
    );
  }

  /** `PUT /v2/companies/{companyId}/employees/{employeeId}/additionalRates` */
  updateAdditionalRates(
    companyId: string,
    employeeId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "/v2/companies/{companyId}/employees/{employeeId}/additionalRates",
      { companyId, employeeId },
      undefined,
      body,
      options
    );
  }

  /** `PUT /v2/companies/{companyId}/employees/{employeeId}/benefitSetup` */
  updateBenefitSetup(
    companyId: string,
    employeeId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "/v2/companies/{companyId}/employees/{employeeId}/benefitSetup",
      { companyId, employeeId },
      undefined,
      body,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/directDeposit` */
  getDirectDeposit(companyId: string, employeeId: string, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/directDeposit",
      { companyId, employeeId },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/earnings` */
  getEarnings(companyId: string, employeeId: string, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/earnings",
      { companyId, employeeId },
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /v2/companies/{companyId}/employees/{employeeId}/earnings` */
  updateEarning(
    companyId: string,
    employeeId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "/v2/companies/{companyId}/employees/{employeeId}/earnings",
      { companyId, employeeId },
      undefined,
      body,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}` */
  getEarningByCode(
    companyId: string,
    employeeId: string,
    earningCode: string,
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}",
      { companyId, employeeId, earningCode },
      undefined,
      undefined,
      options
    );
  }

  /** `DELETE /v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}` */
  deleteEarning(
    companyId: string,
    employeeId: string,
    earningCode: string,
    startDate: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}",
      { companyId, employeeId, earningCode, startDate },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}` */
  getEarningByCodeAndDate(
    companyId: string,
    employeeId: string,
    earningCode: string,
    startDate: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}",
      { companyId, employeeId, earningCode, startDate },
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /v2/companies/{companyId}/employees/{employeeId}/emergencyContacts` */
  updateEmergencyContacts(
    companyId: string,
    employeeId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "/v2/companies/{companyId}/employees/{employeeId}/emergencyContacts",
      { companyId, employeeId },
      undefined,
      body,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/localTaxes` */
  getLocalTaxes(companyId: string, employeeId: string, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/localTaxes",
      { companyId, employeeId },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /v2/companies/{companyId}/employees/{employeeId}/localTaxes` */
  addLocalTax(
    companyId: string,
    employeeId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      "/v2/companies/{companyId}/employees/{employeeId}/localTaxes",
      { companyId, employeeId },
      undefined,
      body,
      options
    );
  }

  /** `DELETE /v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}` */
  deleteLocalTax(
    companyId: string,
    employeeId: string,
    taxCode: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}",
      { companyId, employeeId, taxCode },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}` */
  getLocalTax(
    companyId: string,
    employeeId: string,
    taxCode: string,
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}",
      { companyId, employeeId, taxCode },
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /v2/companies/{companyId}/employees/{employeeId}/nonprimaryStateTax` */
  updateNonPrimaryStateTax(
    companyId: string,
    employeeId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "/v2/companies/{companyId}/employees/{employeeId}/nonprimaryStateTax",
      { companyId, employeeId },
      undefined,
      body,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}` */
  getPaystatementDetails(
    companyId: string,
    employeeId: string,
    year: string,
    query: PayStatementQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}",
      { companyId, employeeId, year },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}/{checkDate}` */
  getPaystatementDetailsByCheckDate(
    companyId: string,
    employeeId: string,
    year: string,
    checkDate: string,
    query: PayStatementQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}/{checkDate}",
      { companyId, employeeId, year, checkDate },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}` */
  getPaystatementSummary(
    companyId: string,
    employeeId: string,
    year: string,
    query: PayStatementQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}",
      { companyId, employeeId, year },
      { ...query },
      undefined,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}/{checkDate}` */
  getPaystatementSummaryByCheckDate(
    companyId: string,
    employeeId: string,
    year: string,
    checkDate: string,
    query: PayStatementQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}/{checkDate}",
      { companyId, employeeId, year, checkDate },
      { ...query },
      undefined,
      options
    );
  }

  /** `PUT /v2/companies/{companyId}/employees/{employeeId}/primaryStateTax` */
  updatePrimaryStateTax(
    companyId: string,
    employeeId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "/v2/companies/{companyId}/employees/{employeeId}/primaryStateTax",
      { companyId, employeeId },
      undefined,
      body,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/employees/{employeeId}/sensitivedata` */
  getSensitiveData(companyId: string, employeeId: string, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/v2/companies/{companyId}/employees/{employeeId}/sensitivedata",
      { companyId, employeeId },
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /v2/companies/{companyId}/employees/{employeeId}/sensitivedata` */
  updateSensitiveData(
    companyId: string,
    employeeId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "/v2/companies/{companyId}/employees/{employeeId}/sensitivedata",
      { companyId, employeeId },
      undefined,
      body,
      options
    );
  }

  /** `GET /v2/companies/{companyId}/openapi` */
  getCompanyOpenApi(companyId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v2/companies/{companyId}/openapi",
      { companyId },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /v2/credentials/secrets` */
  addClientSecret(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("POST", "/v2/credentials/secrets", {}, undefined, body, options);
  }

  /** `POST /v2/weblinkstaging/companies/{companyId}/employees/newemployees` */
  addNewEmployeeToWebLink(companyId: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "POST",
      "/v2/weblinkstaging/companies/{companyId}/employees/newemployees",
      { companyId },
      undefined,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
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

/** Convenience factory mirroring `new PaylocityClient(options)`. */
export function createClient(options: ClientOptions = {}): PaylocityClient {
  return new PaylocityClient(options);
}
