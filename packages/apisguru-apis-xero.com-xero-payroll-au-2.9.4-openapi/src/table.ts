/**
 * Route table for the Xero Payroll AU API.
 *
 * Every row is `"<METHOD> <path> <operationId>"`, so the whole surface of the
 * API costs one short string per operation. `SDK_ENDPOINTS`, the client
 * methods and the MCP tools are all derived from these rows by a loop.
 */
export const ROUTES: readonly string[] = [
  "GET /Employees getEmployees",
  "POST /Employees createEmployee",
  "GET /Employees/{EmployeeID} getEmployee",
  "POST /Employees/{EmployeeID} updateEmployee",
  "GET /LeaveApplications getLeaveApplications",
  "POST /LeaveApplications createLeaveApplication",
  "GET /LeaveApplications/{LeaveApplicationID} getLeaveApplication",
  "POST /LeaveApplications/{LeaveApplicationID} updateLeaveApplication",
  "GET /PayItems getPayItems",
  "POST /PayItems createPayItem",
  "GET /PayRuns getPayRuns",
  "POST /PayRuns createPayRun",
  "GET /PayRuns/{PayRunID} getPayRun",
  "POST /PayRuns/{PayRunID} updatePayRun",
  "GET /PayrollCalendars getPayrollCalendars",
  "POST /PayrollCalendars createPayrollCalendar",
  "GET /PayrollCalendars/{PayrollCalendarID} getPayrollCalendar",
  "GET /Payslip/{PayslipID} getPayslip",
  "POST /Payslip/{PayslipID} updatePayslip",
  "GET /Settings getSettings",
  "GET /SuperfundProducts getSuperfundProducts",
  "GET /Superfunds getSuperfunds",
  "POST /Superfunds createSuperfund",
  "GET /Superfunds/{SuperFundID} getSuperfund",
  "POST /Superfunds/{SuperFundID} updateSuperfund",
  "GET /Timesheets getTimesheets",
  "POST /Timesheets createTimesheet",
  "GET /Timesheets/{TimesheetID} getTimesheet",
  "POST /Timesheets/{TimesheetID} updateTimesheet",
];

/** One parsed route table row. */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** Path template parameter names, in order of appearance. */
  readonly params: readonly string[];
}

const PARAM = /\{([^}]+)\}/g;

/** Parse `"<METHOD> <path> <operationId>"` rows into structured routes. */
export function parseRoutes(rows: readonly string[] = ROUTES): readonly Route[] {
  return rows.map((row) => {
    const [method = "", path = "", operationId = ""] = row.split(" ");
    const params: string[] = [];
    for (const match of path.matchAll(PARAM)) {
      params.push(match[1] ?? "");
    }
    return { method, path, operationId, params };
  });
}

/** `snake_case` tool name derived from a camelCase operation id. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Whether the route mutates server state (anything but `GET`/`HEAD`). */
export function isWrite(route: Route): boolean {
  return route.method !== "GET" && route.method !== "HEAD";
}
