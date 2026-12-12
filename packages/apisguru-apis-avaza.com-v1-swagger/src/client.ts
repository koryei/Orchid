/**
 * Zero-dependency TypeScript SDK for the Avaza API (v1).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 *
 * Every value that reaches a URL, a header or a JSON body is treated as hostile
 * input: it is validated, encoded or rejected before a request is sent.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type JsonObject = { readonly [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryValue = string | number | boolean | null | undefined;

export type QueryParams = { readonly [key: string]: QueryValue | QueryValue[] };

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type PathParams = { readonly [key: string]: string | number };

export type RequestBody = Json | FormData | URLSearchParams;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  readonly pathParams?: PathParams;
  readonly query?: QueryParams;
  readonly body?: RequestBody;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly accessToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly refreshAccessToken?: () => Promise<string>;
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

const DEFAULT_BASE_URL = "https://api.avaza.com";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const UNSAFE_CHARS = /[\r\n\0]/;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const MAX_PARAM_LENGTH = 2048;

const MAX_JSON_DEPTH = 32;

const REDACTED = "[redacted]";

/** Validates an HTTP header name and value, rejecting CRLF and NUL injection. */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Unsafe header name: ${name}`);
  }
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Rejects path-parameter values that could traverse the URL path, escape the
 * configured origin or smuggle control characters, in raw or encoded form.
 */
export function assertSafePathValue(value: string): string {
  if (value.length === 0 || value.length > MAX_PARAM_LENGTH) {
    throw new Error("Unsafe path parameter length");
  }
  const decoded = decodeOnce(value);
  for (const candidate of [value, decoded]) {
    if (
      candidate.includes("..") ||
      candidate.includes("/") ||
      candidate.includes("\\") ||
      UNSAFE_CHARS.test(candidate)
    ) {
      throw new Error("Unsafe path parameter");
    }
  }
  return value;
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(assertSafePathValue(value));
}

function encodeQueryValue(value: QueryValue): string {
  if (typeof value === "string") {
    if (UNSAFE_CHARS.test(value)) throw new Error("Unsafe characters in query value");
    if (value.length > MAX_PARAM_LENGTH) throw new Error("Query value too long");
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  throw new Error("Unsupported query value");
}

function assertSafeQueryKey(key: string): void {
  if (key.length === 0 || key.length > 200 || UNSAFE_CHARS.test(key)) {
    throw new Error("Unsafe query parameter name");
  }
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Forbidden query parameter: ${key}`);
  }
}

/**
 * Rebuilds a JSON value without prototype-polluting keys and with a bounded
 * nesting depth, so hostile payloads can neither pollute nor exhaust the stack.
 */
export function sanitizeJson(value: Json, maxDepth: number = MAX_JSON_DEPTH): Json {
  const walk = (current: Json, depth: number): Json => {
    if (depth > maxDepth) throw new Error("JSON payload nested too deeply");
    if (Array.isArray(current)) return current.map((item) => walk(item, depth + 1));
    if (current !== null && typeof current === "object") {
      const clean: { [key: string]: Json } = {};
      for (const [key, item] of Object.entries(current)) {
        if (DANGEROUS_KEYS.has(key)) continue;
        clean[key] = walk(item, depth + 1);
      }
      return clean;
    }
    return current;
  };
  return walk(value, 0);
}

/** Removes every occurrence of a secret from a piece of text. */
export function redactText(text: string, secrets: readonly string[]): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length >= 4) output = output.split(secret).join(REDACTED);
  }
  return output;
}

function parseBody(text: string): Json {
  if (text.length === 0) return null;
  try {
    return sanitizeJson(JSON.parse(text) as Json, 64);
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Request failed";
}

/**
 * Builds the request URL. The origin always comes from the configured base URL:
 * a path template or path parameter can never change the host.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  if (
    UNSAFE_CHARS.test(pathTemplate) ||
    pathTemplate.includes("\\") ||
    pathTemplate.includes("://")
  ) {
    throw new Error("Unsafe path template");
  }
  for (const segment of pathTemplate.split("/")) {
    if (segment === ".." || segment === ".") throw new Error("Unsafe path template");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(String(value));
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin || url.host !== base.host) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (!url.pathname.startsWith(prefix)) {
    throw new Error("Resolved URL escaped the configured base path");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      assertSafeQueryKey(key);
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, encodeQueryValue(item));
        continue;
      }
      url.searchParams.set(key, encodeQueryValue(value));
    }
  }
  return url;
}

export type ListQuery = {
  readonly UpdatedAfter?: string;
  readonly pageSize?: number;
  readonly pageNumber?: number;
  readonly Sort?: string;
};

export type CompanyFilteredListQuery = ListQuery & {
  readonly CompanyIDFK?: number;
};

export type LookupQuery = {
  readonly pageSize?: number;
  readonly pageNumber?: number;
  readonly search?: string;
};

export type ProjectLookupQuery = LookupQuery & {
  readonly TimesheetUserID?: number;
  readonly CompanyIDFK?: number;
};

export type TaskLookupQuery = {
  readonly projectID: number;
  readonly pageSize?: number;
  readonly pageNumber?: number;
  readonly hideCompleted?: boolean;
  readonly search?: string;
};

export type ExpenseListQuery = ListQuery & {
  readonly ExpenseDateFrom?: string;
  readonly ExpenseDateTo?: string;
  readonly UserEmail?: string;
  readonly UserID?: number;
  readonly CategoryName?: string;
  readonly CustomerID?: number;
  readonly ProjectID?: number;
  readonly isChargeable?: boolean;
  readonly isInvoiced?: boolean;
  readonly ExpenseReimbursementIDFK?: number;
  readonly ExpensePaymentMethodIDFK?: number;
  readonly ExpenseApprovalStatusCode?: string;
  readonly Search?: string;
};

export type ExpenseSummaryQuery = {
  readonly "model.groupBy"?: string[];
  readonly "model.expenseDateFrom"?: string;
  readonly "model.expenseDateTo"?: string;
  readonly "model.userID"?: number[];
  readonly "model.projectID"?: number;
};

export type FixedAmountQuery = ListQuery & {
  readonly EntryDateFrom?: string;
  readonly EntryDateTo?: string;
  readonly ProjectID?: number;
  readonly TaskID?: number;
  readonly isInvoiced?: boolean;
};

export type InvoiceListQuery = CompanyFilteredListQuery;

export type PaymentListQuery = {
  readonly InvoiceTransactionID?: number;
  readonly UpdatedAfter?: string;
  readonly pageSize?: number;
  readonly pageNumber?: number;
};

export type ProjectListQuery = ListQuery & {
  readonly TimesheetUserID?: number;
  readonly includeArchived?: boolean;
};

export type TimesheetListQuery = ListQuery & {
  readonly EntryDateFrom?: string;
  readonly EntryDateTo?: string;
  readonly UserID?: number;
  readonly UserEmail?: string;
  readonly CategoryName?: string;
  readonly ProjectID?: number;
  readonly isBillable?: boolean;
  readonly isInvoiced?: boolean;
  readonly isTimerRunning?: boolean;
  readonly includeInvoiceDetails?: boolean;
};

export type TimesheetSummaryQuery = {
  readonly "model.groupBy"?: string[];
  readonly "model.entryDateFrom"?: string;
  readonly "model.entryDateTo"?: string;
  readonly "model.userID"?: number[];
  readonly "model.projectID"?: number;
  readonly "model.isBillable"?: boolean;
  readonly "model.isInvoiced"?: boolean;
};

export type ScheduleAssignmentQuery = ListQuery & {
  readonly ScheduleDateFrom?: string;
  readonly ScheduleDateTo?: string;
  readonly ScheduleSeriesID?: number;
  readonly UserID?: number;
  readonly UserEmail?: string;
};

export type ScheduleSeriesQuery = ListQuery & {
  readonly ScheduleStartDateFrom?: string;
  readonly ScheduleStartDateTo?: string;
  readonly ScheduleEndDateFrom?: string;
  readonly ScheduleEndDateTo?: string;
  readonly UserID?: number;
  readonly UserEmail?: string;
  readonly TimeSheetCategoryID?: number;
  readonly TimeSheetCategoryName?: string;
  readonly LeaveTypeID?: number;
  readonly ProjectID?: number;
  readonly CompanyID?: number;
};

export type TaskListQuery = ListQuery & {
  readonly isComplete?: boolean;
  readonly ProjectID?: number;
};

export type UserProfileQuery = {
  readonly Roles?: string;
  readonly Tags?: string;
  readonly CurrentUserOnly?: boolean;
  readonly CompanyIDFK?: number;
};

export type TimesheetSubmissionQuery = {
  readonly SendNotifications?: boolean;
  readonly WholeWeekOf?: string;
  readonly WholeDayOf?: string;
  readonly UserID?: number;
};

export type TimerQuery = {
  readonly UserID?: number;
};

export type ExpenseApprovalQuery = {
  readonly UserID?: number;
  readonly SendNotifications?: boolean;
};

export type SectionQuery = {
  readonly ProjectID: number;
};

export type SectionDeleteQuery = {
  readonly SectionID: number;
};

export type TaskDeleteQuery = {
  readonly TaskID: number;
};

export type ProjectMemberQuery = {
  readonly ProjectID?: number;
  readonly UserID?: number;
};

export type ProjectTimesheetCategoryQuery = {
  readonly ProjectID?: number;
};

export type ExpenseCategoryQuery = {
  readonly isEnabled?: boolean;
};

export type WebhookUrlQuery = {
  readonly target_url: string;
};

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/ScheduleSeries/AddBooking", operationId: "ScheduleSeries_AddBooking" },
  { method: "POST", path: "/ScheduleSeries/AddLeave", operationId: "ScheduleSeries_AddLeave" },
  { method: "PUT", path: "/ScheduleSeries/EditBooking", operationId: "ScheduleSeries_EditBooking" },
  { method: "PUT", path: "/ScheduleSeries/EditLeave", operationId: "ScheduleSeries_EditLeave" },
  { method: "GET", path: "/api/Account", operationId: "Account_Get" },
  { method: "GET", path: "/api/Bill", operationId: "Bill_Get" },
  { method: "POST", path: "/api/Bill", operationId: "Bill_Post" },
  { method: "GET", path: "/api/Bill/{id}", operationId: "Bill_GetByID" },
  { method: "GET", path: "/api/BillPayment", operationId: "BillPayment_Get" },
  { method: "POST", path: "/api/BillPayment", operationId: "BillPayment_Post" },
  { method: "GET", path: "/api/BillPayment/{id}", operationId: "BillPayment_GetByID" },
  { method: "GET", path: "/api/Company", operationId: "Company_Get" },
  { method: "POST", path: "/api/Company", operationId: "Company_Post" },
  { method: "PUT", path: "/api/Company", operationId: "Company_Put" },
  { method: "GET", path: "/api/Company/Lookup", operationId: "CompanyLookup" },
  { method: "GET", path: "/api/Company/{id}", operationId: "Company_GetByID" },
  { method: "GET", path: "/api/Contact", operationId: "Contact_Get" },
  { method: "POST", path: "/api/Contact", operationId: "Contact_Post" },
  { method: "GET", path: "/api/Contact/{id}", operationId: "Contact_GetByID" },
  { method: "GET", path: "/api/CreditNote", operationId: "CreditNote_Get" },
  { method: "GET", path: "/api/CreditNote/{id}", operationId: "CreditNote_GetByID" },
  { method: "GET", path: "/api/Currency", operationId: "Currency_Get" },
  { method: "GET", path: "/api/Estimate", operationId: "Estimate_Get" },
  { method: "POST", path: "/api/Estimate", operationId: "Estimate_Post" },
  { method: "GET", path: "/api/Estimate/{id}", operationId: "Estimate_GetByID" },
  { method: "DELETE", path: "/api/Expense", operationId: "Expense_Delete" },
  { method: "GET", path: "/api/Expense", operationId: "Expense_Get" },
  { method: "POST", path: "/api/Expense", operationId: "Expense_Post" },
  { method: "PUT", path: "/api/Expense", operationId: "Expense_Put" },
  { method: "POST", path: "/api/Expense/Attachment", operationId: "ExpenseAttachment" },
  { method: "GET", path: "/api/Expense/{id}", operationId: "Expense_GetByID" },
  { method: "POST", path: "/api/ExpenseApproval/Submit", operationId: "ExpenseApproval" },
  { method: "GET", path: "/api/ExpenseCategory", operationId: "ExpenseCategory_Get" },
  { method: "GET", path: "/api/ExpenseGroup/Lookup", operationId: "ExpenseGroupLookup" },
  { method: "GET", path: "/api/ExpenseMerchant/Lookup", operationId: "ExpenseMerchangeLookup" },
  { method: "GET", path: "/api/ExpensePaymentMethod/Lookup", operationId: "ExpensePaymentMethodLookup" },
  { method: "GET", path: "/api/ExpenseSummary", operationId: "ExpenseSummary_Get" },
  { method: "GET", path: "/api/FixedAmount", operationId: "FixedAmount_Get" },
  { method: "GET", path: "/api/Inventory", operationId: "Inventory_Get" },
  { method: "GET", path: "/api/Inventory/{id}", operationId: "Inventory_GetByID" },
  { method: "GET", path: "/api/Invoice", operationId: "Invoice_Get" },
  { method: "POST", path: "/api/Invoice", operationId: "Invoice_Post" },
  { method: "GET", path: "/api/Invoice/{id}", operationId: "Invoice_GetByID" },
  { method: "GET", path: "/api/Payment", operationId: "Payment_Get" },
  { method: "POST", path: "/api/Payment", operationId: "Payment_Post" },
  { method: "GET", path: "/api/Payment/{id}", operationId: "Payment_GetByID" },
  { method: "GET", path: "/api/Project", operationId: "Project_Get" },
  { method: "POST", path: "/api/Project", operationId: "Project_Post" },
  { method: "PUT", path: "/api/Project", operationId: "Project_Put" },
  { method: "GET", path: "/api/Project/Lookup", operationId: "ProjectLookup" },
  { method: "GET", path: "/api/Project/{id}", operationId: "Project_GetByID" },
  { method: "GET", path: "/api/ProjectMember", operationId: "ProjectMember_Get" },
  { method: "POST", path: "/api/ProjectMember", operationId: "ProjectMember_Post" },
  { method: "PUT", path: "/api/ProjectMember", operationId: "ProjectMember_Put" },
  { method: "GET", path: "/api/ProjectTimesheetCategory", operationId: "ProjectTimesheetCategory_Get" },
  { method: "POST", path: "/api/ProjectTimesheetCategory", operationId: "ProjectTimesheetCategory_Post" },
  { method: "GET", path: "/api/ScheduleAssignment", operationId: "ScheduleAssignment_Get" },
  { method: "GET", path: "/api/ScheduleSeries", operationId: "ScheduleSeries_Get" },
  { method: "DELETE", path: "/api/Section", operationId: "Section_Delete" },
  { method: "GET", path: "/api/Section", operationId: "Section_Get" },
  { method: "POST", path: "/api/Section", operationId: "Section_Post" },
  { method: "DELETE", path: "/api/Task", operationId: "Task_Delete" },
  { method: "GET", path: "/api/Task", operationId: "Task_Get" },
  { method: "POST", path: "/api/Task", operationId: "Task_Post" },
  { method: "PUT", path: "/api/Task", operationId: "Task_Put" },
  { method: "GET", path: "/api/Task/Lookup", operationId: "TaskLookup" },
  { method: "GET", path: "/api/Task/{id}", operationId: "Task_GetByID" },
  { method: "GET", path: "/api/TaskStatus", operationId: "TaskStatus_Get" },
  { method: "GET", path: "/api/TaskType", operationId: "TaskType_Get" },
  { method: "GET", path: "/api/Tax", operationId: "Tax_Get" },
  { method: "GET", path: "/api/Timesheet", operationId: "Timesheet_Get" },
  { method: "POST", path: "/api/Timesheet", operationId: "Timesheet_Post" },
  { method: "PUT", path: "/api/Timesheet", operationId: "Timesheet_Put" },
  { method: "DELETE", path: "/api/Timesheet/{id}", operationId: "Timesheet_Delete" },
  { method: "GET", path: "/api/Timesheet/{id}", operationId: "Timesheet_GetByID" },
  { method: "POST", path: "/api/TimesheetSubmission", operationId: "TimesheetSubmission_Post" },
  { method: "GET", path: "/api/TimesheetSummary", operationId: "TimesheetSummary_Get" },
  { method: "GET", path: "/api/TimesheetTimer", operationId: "TimesheetTimer_GetRunningTimer" },
  { method: "DELETE", path: "/api/TimesheetTimer/{id}", operationId: "TimesheetTimer_StopTimer" },
  { method: "POST", path: "/api/TimesheetTimer/{id}", operationId: "TimesheetTimer_StartTimer" },
  { method: "GET", path: "/api/UserProfile", operationId: "UserProfile_Get" },
  { method: "DELETE", path: "/api/Webhook", operationId: "Webhook_DeleteByUrl" },
  { method: "GET", path: "/api/Webhook", operationId: "Webhook_Get" },
  { method: "POST", path: "/api/Webhook", operationId: "Webhook_Post" },
  { method: "DELETE", path: "/api/Webhook/{id}", operationId: "Webhook_Delete" },
  { method: "GET", path: "/api/Webhook/{id}", operationId: "Webhook_GetByID" },
];

export class AvazaClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly extraHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly refreshAccessToken?: () => Promise<string>;
  private accessToken: string;
  private refreshInFlight: Promise<string> | null = null;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 100;
    this.refreshAccessToken = config.refreshAccessToken;
    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    this.extraHeaders = headers;
    this.accessToken = config.accessToken
      ? assertSafeHeader("Authorization", config.accessToken)
      : "";
    buildUrl(this.baseUrl, "/");
  }

  private buildHeaders(overrides?: { readonly [key: string]: string }): Headers {
    const headers = new Headers(this.extraHeaders);
    if (this.accessToken) headers.set("Authorization", `Bearer ${this.accessToken}`);
    for (const [key, value] of Object.entries(overrides ?? {})) {
      headers.set(key, assertSafeHeader(key, value));
    }
    return headers;
  }

  private redact(text: string): string {
    return redactText(text, [this.accessToken]);
  }

  /** Refreshes the access token at most once at a time, so parallel 401s share one refresh. */
  private async refreshOnce(): Promise<string> {
    if (!this.refreshAccessToken) throw new Error("No token refresh handler configured");
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.refreshAccessToken()
        .then((token) => {
          this.accessToken = assertSafeHeader("Authorization", token);
          return this.accessToken;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  async request<T = Json>(
    method: HttpMethod,
    pathTemplate: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, options.pathParams, options.query);
    const body = options.body;
    const hasBody = body !== undefined;
    const payloadBody: BodyInit | undefined = hasBody
      ? typeof FormData !== "undefined" && body instanceof FormData
        ? body
        : typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams
          ? body
          : JSON.stringify(sanitizeJson(body as Json))
      : undefined;
    let attempt = 0;
    let refreshed = false;
    for (;;) {
      const headers = this.buildHeaders(options.headers);
      if (hasBody && payloadBody !== undefined) {
        if (typeof FormData !== "undefined" && body instanceof FormData) {
          // fetch sets the multipart boundary itself
        } else if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        } else {
          headers.set("Content-Type", "application/json");
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body: payloadBody,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (
          response.status === 401 &&
          !refreshed &&
          this.refreshAccessToken !== undefined
        ) {
          refreshed = true;
          await this.refreshOnce();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 5_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Avaza request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) {
          throw new Error(this.redact(errorMessage(error)));
        }
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  async invoke<T = Json>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((candidate) => candidate.operationId === operationId);
    if (!endpoint) throw new Error("Unknown operation");
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  scheduleSeriesAddBooking(body: JsonObject): Promise<Json> {
    return this.request("POST", "/ScheduleSeries/AddBooking", { body });
  }

  scheduleSeriesAddLeave(body: JsonObject): Promise<Json> {
    return this.request("POST", "/ScheduleSeries/AddLeave", { body });
  }

  scheduleSeriesEditBooking(body: JsonObject): Promise<Json> {
    return this.request("PUT", "/ScheduleSeries/EditBooking", { body });
  }

  scheduleSeriesEditLeave(body: JsonObject): Promise<Json> {
    return this.request("PUT", "/ScheduleSeries/EditLeave", { body });
  }

  accountGet(): Promise<Json> {
    return this.request("GET", "/api/Account");
  }

  billGet(query: CompanyFilteredListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Bill", { query });
  }

  billPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Bill", { body });
  }

  billGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Bill/{id}", { pathParams: { id } });
  }

  billPaymentGet(query: ListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/BillPayment", { query });
  }

  billPaymentPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/BillPayment", { body });
  }

  billPaymentGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/BillPayment/{id}", { pathParams: { id } });
  }

  companyGet(query: ListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Company", { query });
  }

  companyPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Company", { body });
  }

  companyPut(body: JsonObject): Promise<Json> {
    return this.request("PUT", "/api/Company", { body });
  }

  companyLookup(query: LookupQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Company/Lookup", { query });
  }

  companyGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Company/{id}", { pathParams: { id } });
  }

  contactGet(query: CompanyFilteredListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Contact", { query });
  }

  contactPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Contact", { body });
  }

  contactGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Contact/{id}", { pathParams: { id } });
  }

  creditNoteGet(query: ListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/CreditNote", { query });
  }

  creditNoteGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/CreditNote/{id}", { pathParams: { id } });
  }

  currencyGet(): Promise<Json> {
    return this.request("GET", "/api/Currency");
  }

  estimateGet(query: CompanyFilteredListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Estimate", { query });
  }

  estimatePost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Estimate", { body });
  }

  estimateGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Estimate/{id}", { pathParams: { id } });
  }

  expenseDelete(body: number[]): Promise<Json> {
    return this.request("DELETE", "/api/Expense", { body });
  }

  expenseGet(query: ExpenseListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Expense", { query });
  }

  expensePost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Expense", { body });
  }

  expensePut(body: JsonObject): Promise<Json> {
    return this.request("PUT", "/api/Expense", { body });
  }

  expenseAttachment(body: FormData | URLSearchParams): Promise<Json> {
    return this.request("POST", "/api/Expense/Attachment", { body });
  }

  expenseGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Expense/{id}", { pathParams: { id } });
  }

  expenseApprovalSubmit(body: number[], query: ExpenseApprovalQuery = {}): Promise<Json> {
    return this.request("POST", "/api/ExpenseApproval/Submit", { body, query });
  }

  expenseCategoryGet(query: ExpenseCategoryQuery = {}): Promise<Json> {
    return this.request("GET", "/api/ExpenseCategory", { query });
  }

  expenseGroupLookup(query: LookupQuery = {}): Promise<Json> {
    return this.request("GET", "/api/ExpenseGroup/Lookup", { query });
  }

  expenseMerchantLookup(query: LookupQuery = {}): Promise<Json> {
    return this.request("GET", "/api/ExpenseMerchant/Lookup", { query });
  }

  expensePaymentMethodLookup(): Promise<Json> {
    return this.request("GET", "/api/ExpensePaymentMethod/Lookup");
  }

  expenseSummaryGet(query: ExpenseSummaryQuery = {}): Promise<Json> {
    return this.request("GET", "/api/ExpenseSummary", { query });
  }

  fixedAmountGet(query: FixedAmountQuery = {}): Promise<Json> {
    return this.request("GET", "/api/FixedAmount", { query });
  }

  inventoryGet(query: ListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Inventory", { query });
  }

  inventoryGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Inventory/{id}", { pathParams: { id } });
  }

  invoiceGet(query: InvoiceListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Invoice", { query });
  }

  invoicePost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Invoice", { body });
  }

  invoiceGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Invoice/{id}", { pathParams: { id } });
  }

  paymentGet(query: PaymentListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Payment", { query });
  }

  paymentPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Payment", { body });
  }

  paymentGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Payment/{id}", { pathParams: { id } });
  }

  projectGet(query: ProjectListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Project", { query });
  }

  projectPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Project", { body });
  }

  projectPut(body: JsonObject): Promise<Json> {
    return this.request("PUT", "/api/Project", { body });
  }

  projectLookup(query: ProjectLookupQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Project/Lookup", { query });
  }

  projectGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Project/{id}", { pathParams: { id } });
  }

  projectMemberGet(query: ProjectMemberQuery = {}): Promise<Json> {
    return this.request("GET", "/api/ProjectMember", { query });
  }

  projectMemberPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/ProjectMember", { body });
  }

  projectMemberPut(body: JsonObject): Promise<Json> {
    return this.request("PUT", "/api/ProjectMember", { body });
  }

  projectTimesheetCategoryGet(query: ProjectTimesheetCategoryQuery = {}): Promise<Json> {
    return this.request("GET", "/api/ProjectTimesheetCategory", { query });
  }

  projectTimesheetCategoryPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/ProjectTimesheetCategory", { body });
  }

  scheduleAssignmentGet(query: ScheduleAssignmentQuery = {}): Promise<Json> {
    return this.request("GET", "/api/ScheduleAssignment", { query });
  }

  scheduleSeriesGet(query: ScheduleSeriesQuery = {}): Promise<Json> {
    return this.request("GET", "/api/ScheduleSeries", { query });
  }

  sectionDelete(query: SectionDeleteQuery): Promise<Json> {
    return this.request("DELETE", "/api/Section", { query });
  }

  sectionGet(query: SectionQuery): Promise<Json> {
    return this.request("GET", "/api/Section", { query });
  }

  sectionPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Section", { body });
  }

  taskDelete(query: TaskDeleteQuery): Promise<Json> {
    return this.request("DELETE", "/api/Task", { query });
  }

  taskGet(query: TaskListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Task", { query });
  }

  taskPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Task", { body });
  }

  taskPut(body: JsonObject): Promise<Json> {
    return this.request("PUT", "/api/Task", { body });
  }

  taskLookup(query: TaskLookupQuery): Promise<Json> {
    return this.request("GET", "/api/Task/Lookup", { query });
  }

  taskGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Task/{id}", { pathParams: { id } });
  }

  taskStatusGet(): Promise<Json> {
    return this.request("GET", "/api/TaskStatus");
  }

  taskTypeGet(): Promise<Json> {
    return this.request("GET", "/api/TaskType");
  }

  taxGet(): Promise<Json> {
    return this.request("GET", "/api/Tax");
  }

  timesheetGet(query: TimesheetListQuery = {}): Promise<Json> {
    return this.request("GET", "/api/Timesheet", { query });
  }

  timesheetPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Timesheet", { body });
  }

  timesheetPut(body: JsonObject): Promise<Json> {
    return this.request("PUT", "/api/Timesheet", { body });
  }

  timesheetDelete(id: number): Promise<Json> {
    return this.request("DELETE", "/api/Timesheet/{id}", { pathParams: { id } });
  }

  timesheetGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Timesheet/{id}", { pathParams: { id } });
  }

  timesheetSubmissionPost(query: TimesheetSubmissionQuery = {}): Promise<Json> {
    return this.request("POST", "/api/TimesheetSubmission", { query });
  }

  timesheetSummaryGet(query: TimesheetSummaryQuery = {}): Promise<Json> {
    return this.request("GET", "/api/TimesheetSummary", { query });
  }

  timesheetTimerGetRunningTimer(query: TimerQuery = {}): Promise<Json> {
    return this.request("GET", "/api/TimesheetTimer", { query });
  }

  timesheetTimerStopTimer(id: number, query: TimerQuery = {}): Promise<Json> {
    return this.request("DELETE", "/api/TimesheetTimer/{id}", { pathParams: { id }, query });
  }

  timesheetTimerStartTimer(id: number, query: TimerQuery = {}): Promise<Json> {
    return this.request("POST", "/api/TimesheetTimer/{id}", { pathParams: { id }, query });
  }

  userProfileGet(query: UserProfileQuery = {}): Promise<Json> {
    return this.request("GET", "/api/UserProfile", { query });
  }

  webhookDeleteByUrl(query: WebhookUrlQuery): Promise<Json> {
    return this.request("DELETE", "/api/Webhook", { query });
  }

  webhookGet(): Promise<Json> {
    return this.request("GET", "/api/Webhook");
  }

  webhookPost(body: JsonObject): Promise<Json> {
    return this.request("POST", "/api/Webhook", { body });
  }

  webhookDelete(id: number): Promise<Json> {
    return this.request("DELETE", "/api/Webhook/{id}", { pathParams: { id } });
  }

  webhookGetById(id: number): Promise<Json> {
    return this.request("GET", "/api/Webhook/{id}", { pathParams: { id } });
  }
}

export function createClient(config: ClientConfig = {}): AvazaClient {
  return new AvazaClient(config);
}
