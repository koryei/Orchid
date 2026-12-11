import { assertSafe, isForbiddenKey, redact } from "./guard";
import { parseRoutes, type Route } from "./table";
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonValue,
  PathValue,
  QueryValue,
  RequestOptions,
} from "./types";
import type {
  Employee,
  Employees,
  LeaveApplication,
  LeaveApplications,
  PayItem,
  PayItems,
  PayRun,
  PayRuns,
  PayrollCalendar,
  PayrollCalendars,
  PayslipLines,
  PayslipObject,
  Payslips,
  SettingsObject,
  SuperFund,
  SuperFundProducts,
  SuperFunds,
  Timesheet,
  TimesheetObject,
  Timesheets,
} from "./models";

export type { ClientOptions, EndpointSpec, FetchLike, JsonValue, PathValue, QueryValue, RequestOptions };

const BASE = "https://api.xero.com/payroll.xro/1.0";
const RETRY = new Set([429, 502, 503, 504]);
const CONTROL = /[\u0000-\u001f\u007f]/;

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

function header(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function pathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error("Unsafe path parameter: traversal or separator rejected");
  }
  if (CONTROL.test(raw)) {
    throw new Error("Unsafe path parameter: control character rejected");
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

function queryOf(options: RequestOptions | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(options ?? {})) {
    if (key === "signal" || key === "tenantId" || key === "ifModifiedSince") continue;
    if (isForbiddenKey(key)) continue;
    if (value !== undefined && value !== null && value !== "") {
      query[key] = value as QueryValue;
    }
  }
  return query;
}

/** One OpenAPI operation exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseRoutes().map(
  (route: Route): EndpointSpec => ({
    method: route.method,
    path: route.path,
    operationId: route.operationId,
  })
);

/** Typed surface of the client, derived at runtime from the route table. */
export interface XeroPayrollAuClient {
  getEmployees(options?: RequestOptions): Promise<Employees>;
  createEmployee(body: readonly Employee[], options?: RequestOptions): Promise<Employees>;
  getEmployee(employeeId: string, options?: RequestOptions): Promise<Employees>;
  updateEmployee(employeeId: string, body: readonly Employee[], options?: RequestOptions): Promise<Employees>;
  getLeaveApplications(options?: RequestOptions): Promise<LeaveApplications>;
  createLeaveApplication(body: readonly LeaveApplication[], options?: RequestOptions): Promise<LeaveApplications>;
  getLeaveApplication(leaveApplicationId: string, options?: RequestOptions): Promise<LeaveApplications>;
  updateLeaveApplication(leaveApplicationId: string, body: readonly LeaveApplication[], options?: RequestOptions): Promise<LeaveApplications>;
  getPayItems(options?: RequestOptions): Promise<PayItems>;
  createPayItem(body: PayItem, options?: RequestOptions): Promise<PayItems>;
  getPayRuns(options?: RequestOptions): Promise<PayRuns>;
  createPayRun(body: readonly PayRun[], options?: RequestOptions): Promise<PayRuns>;
  getPayRun(payRunId: string, options?: RequestOptions): Promise<PayRuns>;
  updatePayRun(payRunId: string, body: readonly PayRun[], options?: RequestOptions): Promise<PayRuns>;
  getPayrollCalendars(options?: RequestOptions): Promise<PayrollCalendars>;
  createPayrollCalendar(body: readonly PayrollCalendar[], options?: RequestOptions): Promise<PayrollCalendars>;
  getPayrollCalendar(payrollCalendarId: string, options?: RequestOptions): Promise<PayrollCalendars>;
  getPayslip(payslipId: string, options?: RequestOptions): Promise<PayslipObject>;
  updatePayslip(payslipId: string, body: PayslipLines, options?: RequestOptions): Promise<Payslips>;
  getSettings(options?: RequestOptions): Promise<SettingsObject>;
  getSuperfundProducts(options?: RequestOptions & { ABN?: string; USI?: string }): Promise<SuperFundProducts>;
  getSuperfunds(options?: RequestOptions): Promise<SuperFunds>;
  createSuperfund(body: readonly SuperFund[], options?: RequestOptions): Promise<SuperFunds>;
  getSuperfund(superFundId: string, options?: RequestOptions): Promise<SuperFunds>;
  updateSuperfund(superFundId: string, body: readonly SuperFund[], options?: RequestOptions): Promise<SuperFunds>;
  getTimesheets(options?: RequestOptions): Promise<Timesheets>;
  createTimesheet(body: readonly Timesheet[], options?: RequestOptions): Promise<Timesheets>;
  getTimesheet(timesheetId: string, options?: RequestOptions): Promise<TimesheetObject>;
  updateTimesheet(timesheetId: string, body: readonly Timesheet[], options?: RequestOptions): Promise<Timesheets>;
}

/**
 * Typed client for the Xero Payroll AU API.
 *
 * Every operation is one row of the route table, bound to the prototype by a
 * loop, so adding an endpoint never means writing another method body.
 *
 * @example
 * const client = new XeroPayrollAuClient();
 * const employees = await client.getEmployees({ tenantId: "tenant-uuid" });
 */
export class XeroPayrollAuClient {
  readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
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
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathParam(value);
    });
    if (/^[a-z][a-z0-9+.-]*:/i.test(resolved) || resolved.startsWith("//")) {
      throw new Error("Unsafe path: absolute URL rejected");
    }
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${resolved.startsWith("/") ? "" : "/"}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isForbiddenKey(key)) continue;
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one route-table row with positional `path params, body?, options?`. */
  async call(route: Route, args: unknown[]): Promise<unknown> {
    const params: Record<string, PathValue> = {};
    route.params.forEach((name, index) => {
      params[name] = args[index] as PathValue;
    });
    const rest = args.slice(route.params.length);
    const write = route.method !== "GET" && route.method !== "HEAD";
    const body = write ? rest[0] : undefined;
    const options = (write ? rest[1] : rest[0]) as RequestOptions | undefined;
    const url = this.buildUrl(route.path, params, write ? undefined : queryOf(options));
    const extra: Record<string, string> = {};
    if (options?.tenantId !== undefined) extra["Xero-Tenant-Id"] = options.tenantId;
    if (options?.ifModifiedSince !== undefined) extra["If-Modified-Since"] = options.ifModifiedSince;
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafe(body, "request body");
      payload = JSON.stringify(body);
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options?.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extra, Accept: "application/json" })) {
          if (isForbiddenKey(key)) continue;
          headers.set(key, header(value));
        }
        const init: RequestInit = { method: route.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed;
        }
        if (RETRY.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${route.method} ${route.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options?.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    return retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
  }
}

const prototype = XeroPayrollAuClient.prototype as unknown as Record<
  string,
  (this: XeroPayrollAuClient, ...args: unknown[]) => Promise<unknown>
>;
for (const route of parseRoutes()) {
  prototype[route.operationId] = function (this: XeroPayrollAuClient, ...args: unknown[]) {
    return this.call(route, args);
  };
}

/** Convenience factory mirroring `new XeroPayrollAuClient(options)`. */
export function createClient(options: ClientOptions = {}): XeroPayrollAuClient {
  return new XeroPayrollAuClient(options);
}
