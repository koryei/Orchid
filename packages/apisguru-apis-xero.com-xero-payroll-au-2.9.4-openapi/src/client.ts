/**
 * Zero-dependency TypeScript SDK for the Xero Payroll AU API
 * (`apisguru-apis-xero.com-xero-payroll-au-2.9.4-openapi`).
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
  { method: "GET", path: "/Employees", operationId: "getEmployees" },
  { method: "POST", path: "/Employees", operationId: "createEmployee" },
  { method: "GET", path: "/Employees/{EmployeeID}", operationId: "getEmployee" },
  { method: "POST", path: "/Employees/{EmployeeID}", operationId: "updateEmployee" },
  { method: "GET", path: "/LeaveApplications", operationId: "getLeaveApplications" },
  { method: "POST", path: "/LeaveApplications", operationId: "createLeaveApplication" },
  { method: "GET", path: "/LeaveApplications/{LeaveApplicationID}", operationId: "getLeaveApplication" },
  { method: "POST", path: "/LeaveApplications/{LeaveApplicationID}", operationId: "updateLeaveApplication" },
  { method: "GET", path: "/PayItems", operationId: "getPayItems" },
  { method: "POST", path: "/PayItems", operationId: "createPayItem" },
  { method: "GET", path: "/PayRuns", operationId: "getPayRuns" },
  { method: "POST", path: "/PayRuns", operationId: "createPayRun" },
  { method: "GET", path: "/PayRuns/{PayRunID}", operationId: "getPayRun" },
  { method: "POST", path: "/PayRuns/{PayRunID}", operationId: "updatePayRun" },
  { method: "GET", path: "/PayrollCalendars", operationId: "getPayrollCalendars" },
  { method: "POST", path: "/PayrollCalendars", operationId: "createPayrollCalendar" },
  { method: "GET", path: "/PayrollCalendars/{PayrollCalendarID}", operationId: "getPayrollCalendar" },
  { method: "GET", path: "/Payslip/{PayslipID}", operationId: "getPayslip" },
  { method: "POST", path: "/Payslip/{PayslipID}", operationId: "updatePayslip" },
  { method: "GET", path: "/Settings", operationId: "getSettings" },
  { method: "GET", path: "/SuperfundProducts", operationId: "getSuperfundProducts" },
  { method: "GET", path: "/Superfunds", operationId: "getSuperfunds" },
  { method: "POST", path: "/Superfunds", operationId: "createSuperfund" },
  { method: "GET", path: "/Superfunds/{SuperFundID}", operationId: "getSuperfund" },
  { method: "POST", path: "/Superfunds/{SuperFundID}", operationId: "updateSuperfund" },
  { method: "GET", path: "/Timesheets", operationId: "getTimesheets" },
  { method: "POST", path: "/Timesheets", operationId: "createTimesheet" },
  { method: "GET", path: "/Timesheets/{TimesheetID}", operationId: "getTimesheet" },
  { method: "POST", path: "/Timesheets/{TimesheetID}", operationId: "updateTimesheet" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** JSON-compatible request payload. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Constructor options for {@link XeroPayrollAuClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Per-call options shared by every operation. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** `Xero-Tenant-Id` header (required by the API). */
  tenantId?: string;
  /** `If-Modified-Since` header for incremental reads. */
  ifModifiedSince?: string;
  /** `where` filter expression. */
  where?: string;
  /** `order` sort expression. */
  order?: string;
  /** 1-based page number. */
  page?: number;
}

/** Per-call options accepted by list/detail reads. */
export interface ListOptions extends RequestOptions {}

/** Per-call options accepted by creates and updates. */
export interface WriteOptions extends RequestOptions {}

/** Query parameters accepted by `GET /SuperfundProducts`. */
export interface SuperfundProductsOptions extends RequestOptions {
  /** The ABN of the Regulated SuperFund. */
  ABN?: string;
  /** The USI of the Regulated SuperFund. */
  USI?: string;
}

/** Envelope shared by every Xero Payroll AU response. */
export interface PayrollEnvelope {
  readonly Id?: string;
  readonly Status?: string;
  readonly ProviderName?: string;
  readonly DateTimeUTC?: string;
}

/** Validation error entry returned by the API. */
export interface ValidationError {
  readonly Message?: string;
}

/** The object returned for a bad request. */
export interface APIException {
  readonly ErrorNumber?: number;
  readonly Type?: string;
  readonly Message?: string;
}

/** Employee status values. */
export type EmployeeStatus = "ACTIVE" | "TERMINATED";

/** Australian state abbreviations. */
export type State = "ACT" | "NSW" | "NT" | "QLD" | "SA" | "TAS" | "VIC" | "WA";

/** Home address of an employee. */
export interface HomeAddress {
  readonly AddressLine1: string;
  readonly AddressLine2?: string;
  readonly City?: string;
  readonly Region?: State;
  readonly PostalCode?: string;
  readonly Country?: string;
}

/** Bank account of an employee. */
export interface BankAccount {
  readonly AccountName?: string;
  readonly AccountNumber?: string;
  readonly BSB?: string;
  readonly Amount?: number;
  readonly Remainder?: boolean;
  readonly StatementText?: string;
}

/** Superannuation membership of an employee. */
export interface SuperMembership {
  readonly SuperFundID: string;
  readonly EmployeeNumber: string;
  readonly SuperMembershipID?: string;
}

/** Leave balance of an employee. */
export interface LeaveBalance {
  readonly LeaveName?: string;
  readonly LeaveTypeID?: string;
  readonly NumberOfUnits?: number;
  readonly TypeOfUnits?: string;
}

/** A payroll employee. */
export interface Employee {
  readonly EmployeeID?: string;
  readonly Title?: string;
  readonly FirstName?: string;
  readonly LastName?: string;
  readonly MiddleNames?: string;
  readonly DateOfBirth?: string;
  readonly Gender?: "N" | "M" | "F" | "I";
  readonly Email?: string;
  readonly Phone?: string;
  readonly Mobile?: string;
  readonly StartDate?: string;
  readonly TerminationDate?: string;
  readonly Status?: EmployeeStatus;
  readonly HomeAddress?: HomeAddress;
  readonly BankAccounts?: readonly BankAccount[];
  readonly SuperMemberships?: readonly SuperMembership[];
  readonly LeaveBalances?: readonly LeaveBalance[];
  readonly JobTitle?: string;
  readonly Classification?: string;
  readonly EmployeeGroupName?: string;
  readonly OrdinaryEarningsRateID?: string;
  readonly PayrollCalendarID?: string;
  readonly IsAuthorisedToApproveLeave?: boolean;
  readonly IsAuthorisedToApproveTimesheets?: boolean;
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /Employees`, `POST /Employees` and `GET /Employees/{EmployeeID}` response. */
export interface Employees extends PayrollEnvelope {
  readonly Employees?: readonly Employee[];
}

/** Leave application status values. */
export type LeavePeriodStatus = "SCHEDULED" | "PROCESSED";

/** One period covered by a leave application. */
export interface LeavePeriod {
  readonly PayPeriodStartDate?: string;
  readonly PayPeriodEndDate?: string;
  readonly LeavePeriodStatus?: LeavePeriodStatus;
  readonly NumberOfUnits?: number;
}

/** A leave application. */
export interface LeaveApplication {
  readonly LeaveApplicationID?: string;
  readonly EmployeeID?: string;
  readonly LeaveTypeID?: string;
  readonly Title?: string;
  readonly Description?: string;
  readonly StartDate?: string;
  readonly EndDate?: string;
  readonly LeavePeriods?: readonly LeavePeriod[];
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /LeaveApplications` and `POST /LeaveApplications` response. */
export interface LeaveApplications extends PayrollEnvelope {
  readonly LeaveApplications?: readonly LeaveApplication[];
}

/** A pay item collection. */
export interface PayItem {
  readonly EarningsRates?: readonly Record<string, JsonValue>[];
  readonly DeductionTypes?: readonly Record<string, JsonValue>[];
  readonly ReimbursementTypes?: readonly Record<string, JsonValue>[];
  readonly LeaveTypes?: readonly Record<string, JsonValue>[];
}

/** `GET /PayItems` and `POST /PayItems` response. */
export interface PayItems extends PayrollEnvelope {
  readonly PayItems?: PayItem;
}

/** Pay run status values. */
export type PayRunStatus = "DRAFT" | "POSTED";

/** A payslip summary nested inside a pay run. */
export interface PayslipSummary {
  readonly EmployeeID?: string;
  readonly PayslipID?: string;
  readonly FirstName?: string;
  readonly LastName?: string;
  readonly EmployeeGroup?: string;
  readonly Wages?: number;
  readonly Deductions?: number;
  readonly Tax?: number;
  readonly Super?: number;
  readonly Reimbursements?: number;
  readonly NetPay?: number;
  readonly UpdatedDateUTC?: string;
}

/** A pay run. */
export interface PayRun {
  readonly PayRunID?: string;
  readonly PayrollCalendarID: string;
  readonly PayRunPeriodStartDate?: string;
  readonly PayRunPeriodEndDate?: string;
  readonly PaymentDate?: string;
  readonly PayRunStatus?: PayRunStatus;
  readonly PayslipMessage?: string;
  readonly Wages?: number;
  readonly Deductions?: number;
  readonly Tax?: number;
  readonly Super?: number;
  readonly Reimbursement?: number;
  readonly NetPay?: number;
  readonly Payslips?: readonly PayslipSummary[];
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /PayRuns` and `POST /PayRuns` response. */
export interface PayRuns extends PayrollEnvelope {
  readonly PayRuns?: readonly PayRun[];
}

/** Payroll calendar recurrence values. */
export type CalendarType =
  | "WEEKLY"
  | "FORTNIGHTLY"
  | "FOURWEEKLY"
  | "MONTHLY"
  | "TWICEMONTHLY"
  | "QUARTERLY";

/** A payroll calendar. */
export interface PayrollCalendar {
  readonly PayrollCalendarID?: string;
  readonly Name?: string;
  readonly CalendarType?: CalendarType;
  readonly StartDate?: string;
  readonly PaymentDate?: string;
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /PayrollCalendars` and `POST /PayrollCalendars` response. */
export interface PayrollCalendars extends PayrollEnvelope {
  readonly PayrollCalendars?: readonly PayrollCalendar[];
}

/** A payslip detail object. */
export interface Payslip {
  readonly PayslipID?: string;
  readonly EmployeeID?: string;
  readonly FirstName?: string;
  readonly LastName?: string;
  readonly Wages?: number;
  readonly Deductions?: number;
  readonly Reimbursements?: number;
  readonly Tax?: number;
  readonly Super?: number;
  readonly NetPay?: number;
  readonly EarningsLines?: readonly Record<string, JsonValue>[];
  readonly LeaveEarningsLines?: readonly Record<string, JsonValue>[];
  readonly TimesheetEarningsLines?: readonly Record<string, JsonValue>[];
  readonly DeductionLines?: readonly Record<string, JsonValue>[];
  readonly LeaveAccrualLines?: readonly Record<string, JsonValue>[];
  readonly ReimbursementLines?: readonly Record<string, JsonValue>[];
  readonly SuperannuationLines?: readonly Record<string, JsonValue>[];
  readonly TaxLines?: readonly Record<string, JsonValue>[];
  readonly UpdatedDateUTC?: string;
}

/** `GET /Payslip/{PayslipID}` response envelope. */
export interface PayslipObject extends PayrollEnvelope {
  readonly Payslip?: Payslip;
}

/** Line collections accepted by `POST /Payslip/{PayslipID}`. */
export interface PayslipLines {
  readonly EarningsLines?: readonly Record<string, JsonValue>[];
  readonly TimesheetEarningsLines?: readonly Record<string, JsonValue>[];
  readonly LeaveEarningsLines?: readonly Record<string, JsonValue>[];
  readonly DeductionLines?: readonly Record<string, JsonValue>[];
  readonly LeaveAccrualLines?: readonly Record<string, JsonValue>[];
  readonly ReimbursementLines?: readonly Record<string, JsonValue>[];
  readonly SuperannuationLines?: readonly Record<string, JsonValue>[];
  readonly TaxLines?: readonly Record<string, JsonValue>[];
}

/** `POST /Payslip/{PayslipID}` response envelope. */
export interface Payslips extends PayrollEnvelope {
  readonly Payslips?: readonly Payslip[];
}

/** A payroll account reference. */
export interface Account {
  readonly AccountID?: string;
  readonly Type?: string;
  readonly Code?: string;
  readonly Name?: string;
}

/** Tracking categories configured for payroll. */
export interface TrackingCategories {
  readonly EmployeeGroups?: { readonly TrackingCategoryID?: string; readonly TrackingCategoryName?: string };
  readonly TimesheetCategories?: { readonly TrackingCategoryID?: string; readonly TrackingCategoryName?: string };
}

/** Payroll settings for the organisation. */
export interface Settings {
  readonly Accounts?: readonly Account[];
  readonly TrackingCategories?: TrackingCategories;
  readonly DaysInPayrollYear?: number;
}

/** `GET /Settings` response envelope. */
export interface SettingsObject extends PayrollEnvelope {
  readonly Settings?: Settings;
}

/** A regulated superannuation product. */
export interface SuperFundProduct {
  readonly USI?: string;
  readonly ABN?: string;
  readonly SPIN?: string;
  readonly ProductName?: string;
}

/** `GET /SuperfundProducts` response envelope. */
export interface SuperFundProducts extends PayrollEnvelope {
  readonly SuperFundProducts?: readonly SuperFundProduct[];
}

/** Super fund type values. */
export type SuperFundType = "REGULATED" | "SMSF";

/** A superannuation fund. */
export interface SuperFund {
  readonly SuperFundID?: string;
  readonly Type: SuperFundType;
  readonly Name?: string;
  readonly ABN?: string;
  readonly USI?: string;
  readonly SPIN?: string;
  readonly BSB?: string;
  readonly AccountNumber?: string;
  readonly AccountName?: string;
  readonly EmployerNumber?: string;
  readonly ElectronicServiceAddress?: string;
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /Superfunds` and `POST /Superfunds` response envelope. */
export interface SuperFunds extends PayrollEnvelope {
  readonly SuperFunds?: readonly SuperFund[];
}

/** Timesheet status values. */
export type TimesheetStatus = "DRAFT" | "PROCESSED" | "APPROVED" | "REJECTED" | "REQUESTED";

/** One timesheet line. */
export interface TimesheetLine {
  readonly EarningsRateID?: string;
  readonly TrackingItemID?: string;
  readonly NumberOfUnits?: readonly number[];
  readonly UpdatedDateUTC?: string;
}

/** A payroll timesheet. */
export interface Timesheet {
  readonly TimesheetID?: string;
  readonly EmployeeID: string;
  readonly StartDate: string;
  readonly EndDate: string;
  readonly Status?: TimesheetStatus;
  readonly Hours?: number;
  readonly TimesheetLines?: readonly TimesheetLine[];
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /Timesheets` and `POST /Timesheets` response envelope. */
export interface Timesheets extends PayrollEnvelope {
  readonly Timesheets?: readonly Timesheet[];
}

/** `GET /Timesheets/{TimesheetID}` response envelope. */
export interface TimesheetObject extends PayrollEnvelope {
  readonly Timesheet?: Timesheet;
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

const DEFAULT_BASE_URL = "https://api.xero.com/payroll.xro/1.0";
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

function queryFrom(options: RequestOptions): Record<string, QueryValue> {
  return { where: options.where, order: options.order, page: options.page };
}

function headersFrom(options: RequestOptions): Record<string, string> {
  const out: Record<string, string> = {};
  if (options.tenantId !== undefined) {
    out["Xero-Tenant-Id"] = options.tenantId;
  }
  if (options.ifModifiedSince !== undefined) {
    out["If-Modified-Since"] = options.ifModifiedSince;
  }
  return out;
}

/**
 * Typed client for the Xero Payroll AU API.
 *
 * @example
 * const client = new XeroPayrollAuClient();
 * const employees = await client.getEmployees({ tenantId: "tenant-uuid" });
 */
export class XeroPayrollAuClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /Employees` — searches payroll employees. */
  async getEmployees(options: ListOptions = {}): Promise<Employees> {
    return this.request<Employees>("GET", "/Employees", {}, queryFrom(options), options);
  }

  /** `POST /Employees` — creates a payroll employee. */
  async createEmployee(body: readonly Employee[], options: WriteOptions = {}): Promise<Employees> {
    return this.request<Employees>("POST", "/Employees", {}, undefined, options, body);
  }

  /** `GET /Employees/{EmployeeID}` — retrieves an employee by id. */
  async getEmployee(employeeId: string, options: ListOptions = {}): Promise<Employees> {
    return this.request<Employees>(
      "GET",
      "/Employees/{EmployeeID}",
      { EmployeeID: employeeId },
      undefined,
      options
    );
  }

  /** `POST /Employees/{EmployeeID}` — updates an employee by id. */
  async updateEmployee(
    employeeId: string,
    body: readonly Employee[],
    options: WriteOptions = {}
  ): Promise<Employees> {
    return this.request<Employees>(
      "POST",
      "/Employees/{EmployeeID}",
      { EmployeeID: employeeId },
      undefined,
      options,
      body
    );
  }

  /** `GET /LeaveApplications` — retrieves leave applications. */
  async getLeaveApplications(options: ListOptions = {}): Promise<LeaveApplications> {
    return this.request<LeaveApplications>(
      "GET",
      "/LeaveApplications",
      {},
      queryFrom(options),
      options
    );
  }

  /** `POST /LeaveApplications` — creates a leave application. */
  async createLeaveApplication(
    body: readonly LeaveApplication[],
    options: WriteOptions = {}
  ): Promise<LeaveApplications> {
    return this.request<LeaveApplications>(
      "POST",
      "/LeaveApplications",
      {},
      undefined,
      options,
      body
    );
  }

  /** `GET /LeaveApplications/{LeaveApplicationID}` — retrieves one leave application. */
  async getLeaveApplication(
    leaveApplicationId: string,
    options: ListOptions = {}
  ): Promise<LeaveApplications> {
    return this.request<LeaveApplications>(
      "GET",
      "/LeaveApplications/{LeaveApplicationID}",
      { LeaveApplicationID: leaveApplicationId },
      undefined,
      options
    );
  }

  /** `POST /LeaveApplications/{LeaveApplicationID}` — updates one leave application. */
  async updateLeaveApplication(
    leaveApplicationId: string,
    body: readonly LeaveApplication[],
    options: WriteOptions = {}
  ): Promise<LeaveApplications> {
    return this.request<LeaveApplications>(
      "POST",
      "/LeaveApplications/{LeaveApplicationID}",
      { LeaveApplicationID: leaveApplicationId },
      undefined,
      options,
      body
    );
  }

  /** `GET /PayItems` — retrieves pay items. */
  async getPayItems(options: ListOptions = {}): Promise<PayItems> {
    return this.request<PayItems>("GET", "/PayItems", {}, queryFrom(options), options);
  }

  /** `POST /PayItems` — creates a pay item. */
  async createPayItem(body: PayItem, options: WriteOptions = {}): Promise<PayItems> {
    return this.request<PayItems>("POST", "/PayItems", {}, undefined, options, body);
  }

  /** `GET /PayRuns` — retrieves pay runs. */
  async getPayRuns(options: ListOptions = {}): Promise<PayRuns> {
    return this.request<PayRuns>("GET", "/PayRuns", {}, queryFrom(options), options);
  }

  /** `POST /PayRuns` — creates a pay run. */
  async createPayRun(body: readonly PayRun[], options: WriteOptions = {}): Promise<PayRuns> {
    return this.request<PayRuns>("POST", "/PayRuns", {}, undefined, options, body);
  }

  /** `GET /PayRuns/{PayRunID}` — retrieves one pay run. */
  async getPayRun(payRunId: string, options: ListOptions = {}): Promise<PayRuns> {
    return this.request<PayRuns>("GET", "/PayRuns/{PayRunID}", { PayRunID: payRunId }, undefined, options);
  }

  /** `POST /PayRuns/{PayRunID}` — updates one pay run. */
  async updatePayRun(
    payRunId: string,
    body: readonly PayRun[],
    options: WriteOptions = {}
  ): Promise<PayRuns> {
    return this.request<PayRuns>(
      "POST",
      "/PayRuns/{PayRunID}",
      { PayRunID: payRunId },
      undefined,
      options,
      body
    );
  }

  /** `GET /PayrollCalendars` — retrieves payroll calendars. */
  async getPayrollCalendars(options: ListOptions = {}): Promise<PayrollCalendars> {
    return this.request<PayrollCalendars>(
      "GET",
      "/PayrollCalendars",
      {},
      queryFrom(options),
      options
    );
  }

  /** `POST /PayrollCalendars` — creates a payroll calendar. */
  async createPayrollCalendar(
    body: readonly PayrollCalendar[],
    options: WriteOptions = {}
  ): Promise<PayrollCalendars> {
    return this.request<PayrollCalendars>(
      "POST",
      "/PayrollCalendars",
      {},
      undefined,
      options,
      body
    );
  }

  /** `GET /PayrollCalendars/{PayrollCalendarID}` — retrieves one payroll calendar. */
  async getPayrollCalendar(
    payrollCalendarId: string,
    options: ListOptions = {}
  ): Promise<PayrollCalendars> {
    return this.request<PayrollCalendars>(
      "GET",
      "/PayrollCalendars/{PayrollCalendarID}",
      { PayrollCalendarID: payrollCalendarId },
      undefined,
      options
    );
  }

  /** `GET /Payslip/{PayslipID}` — retrieves one payslip. */
  async getPayslip(payslipId: string, options: ListOptions = {}): Promise<PayslipObject> {
    return this.request<PayslipObject>(
      "GET",
      "/Payslip/{PayslipID}",
      { PayslipID: payslipId },
      undefined,
      options
    );
  }

  /** `POST /Payslip/{PayslipID}` — updates the lines of one payslip. */
  async updatePayslip(
    payslipId: string,
    body: PayslipLines,
    options: WriteOptions = {}
  ): Promise<Payslips> {
    return this.request<Payslips>(
      "POST",
      "/Payslip/{PayslipID}",
      { PayslipID: payslipId },
      undefined,
      options,
      body
    );
  }

  /** `GET /Settings` — retrieves payroll settings. */
  async getSettings(options: ListOptions = {}): Promise<SettingsObject> {
    return this.request<SettingsObject>("GET", "/Settings", {}, undefined, options);
  }

  /** `GET /SuperfundProducts` — retrieves superfund products. */
  async getSuperfundProducts(options: SuperfundProductsOptions = {}): Promise<SuperFundProducts> {
    return this.request<SuperFundProducts>(
      "GET",
      "/SuperfundProducts",
      {},
      { ABN: options.ABN, USI: options.USI },
      options
    );
  }

  /** `GET /Superfunds` — retrieves superfunds. */
  async getSuperfunds(options: ListOptions = {}): Promise<SuperFunds> {
    return this.request<SuperFunds>("GET", "/Superfunds", {}, queryFrom(options), options);
  }

  /** `POST /Superfunds` — creates a superfund. */
  async createSuperfund(body: readonly SuperFund[], options: WriteOptions = {}): Promise<SuperFunds> {
    return this.request<SuperFunds>("POST", "/Superfunds", {}, undefined, options, body);
  }

  /** `GET /Superfunds/{SuperFundID}` — retrieves one superfund. */
  async getSuperfund(superFundId: string, options: ListOptions = {}): Promise<SuperFunds> {
    return this.request<SuperFunds>(
      "GET",
      "/Superfunds/{SuperFundID}",
      { SuperFundID: superFundId },
      undefined,
      options
    );
  }

  /** `POST /Superfunds/{SuperFundID}` — updates one superfund. */
  async updateSuperfund(
    superFundId: string,
    body: readonly SuperFund[],
    options: WriteOptions = {}
  ): Promise<SuperFunds> {
    return this.request<SuperFunds>(
      "POST",
      "/Superfunds/{SuperFundID}",
      { SuperFundID: superFundId },
      undefined,
      options,
      body
    );
  }

  /** `GET /Timesheets` — retrieves timesheets. */
  async getTimesheets(options: ListOptions = {}): Promise<Timesheets> {
    return this.request<Timesheets>("GET", "/Timesheets", {}, queryFrom(options), options);
  }

  /** `POST /Timesheets` — creates a timesheet. */
  async createTimesheet(body: readonly Timesheet[], options: WriteOptions = {}): Promise<Timesheets> {
    return this.request<Timesheets>("POST", "/Timesheets", {}, undefined, options, body);
  }

  /** `GET /Timesheets/{TimesheetID}` — retrieves one timesheet. */
  async getTimesheet(timesheetId: string, options: ListOptions = {}): Promise<TimesheetObject> {
    return this.request<TimesheetObject>(
      "GET",
      "/Timesheets/{TimesheetID}",
      { TimesheetID: timesheetId },
      undefined,
      options
    );
  }

  /** `POST /Timesheets/{TimesheetID}` — updates one timesheet. */
  async updateTimesheet(
    timesheetId: string,
    body: readonly Timesheet[],
    options: WriteOptions = {}
  ): Promise<Timesheets> {
    return this.request<Timesheets>(
      "POST",
      "/Timesheets/{TimesheetID}",
      { TimesheetID: timesheetId },
      undefined,
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const baseHeaders = headersFrom(options);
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
        for (const [key, value] of Object.entries(baseHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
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

/** Convenience factory mirroring `new XeroPayrollAuClient(options)`. */
export function createClient(options: ClientOptions = {}): XeroPayrollAuClient {
  return new XeroPayrollAuClient(options);
}
