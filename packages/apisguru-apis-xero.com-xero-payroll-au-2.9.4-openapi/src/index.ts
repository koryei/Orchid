export {
  ApiError,
  SDK_ENDPOINTS,
  XeroPayrollAuClient,
  createClient,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type JsonValue,
  type PathValue,
  type QueryValue,
  type RequestOptions,
} from "./client";

export type { APIException, PayrollEnvelope, ValidationError } from "./types";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type BadRequest,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";

export { ROUTES, parseRoutes, toolName, type Route } from "./table";

export type {
  Account,
  BankAccount,
  CalendarType,
  Employee,
  EmployeeStatus,
  Employees,
  HomeAddress,
  LeaveApplication,
  LeaveApplications,
  LeaveBalance,
  LeavePeriod,
  LeavePeriodStatus,
  PayItem,
  PayItems,
  PayRun,
  PayRunStatus,
  PayRuns,
  PayrollCalendar,
  PayrollCalendars,
  Payslip,
  PayslipLines,
  PayslipObject,
  PayslipSummary,
  Payslips,
  Settings,
  SettingsObject,
  State,
  SuperFund,
  SuperFundProduct,
  SuperFundProducts,
  SuperFundType,
  SuperFunds,
  SuperMembership,
  Timesheet,
  TimesheetLine,
  TimesheetObject,
  TimesheetStatus,
  Timesheets,
  TrackingCategories,
} from "./models";

export type { ListOptions, SuperfundProductsOptions, WriteOptions } from "./types";
