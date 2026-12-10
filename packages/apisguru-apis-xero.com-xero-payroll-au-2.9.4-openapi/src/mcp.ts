import { z } from "zod";
import {
  ApiError,
  XeroPayrollAuClient,
  type APIException,
  type ClientOptions,
  type Employee,
  type Employees,
  type JsonValue,
  type LeaveApplication,
  type LeaveApplications,
  type PayItem,
  type PayItems,
  type PayRun,
  type PayRuns,
  type PayrollCalendar,
  type PayrollCalendars,
  type PayslipLines,
  type PayslipObject,
  type Payslips,
  type SettingsObject,
  type SuperFund,
  type SuperFunds,
  type SuperFundProducts,
  type Timesheet,
  type TimesheetObject,
  type Timesheets,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
  readonly structuredContent?: unknown;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Xero Payroll AU API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-xero.com-xero-payroll-au-2.9.4-openapi";
const SERVER_VERSION = "2.9.4";

/** Recursive JSON payload accepted by write operations. */
const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

/** UUID-shaped path identifier (Xero uses opaque GUIDs for all resource ids). */
const id = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9-]+$/, `${label} must be a plain identifier without slashes`)
    .describe(`${label} (example: 4ff1e5cc-9835-40d5-bb18-09fdb118db9c)`);

/** Object payload used by write operations. */
const recordBody = z.record(jsonValue);

const tenantSchema = z.object({ tenantId: z.string().min(1).optional() }).strict();

const readSchema = z
  .object({
    tenantId: z.string().min(1).optional().describe("Xero tenant id (Xero-Tenant-Id header)"),
    ifModifiedSince: z
      .string()
      .min(1)
      .optional()
      .describe("Only records created or modified since this timestamp will be returned"),
    where: z.string().min(1).optional().describe('Filter by a field, e.g. Status=="ACTIVE"'),
    order: z.string().min(1).optional().describe("Order by a field, e.g. EmailAddress%20DESC"),
    page: z.number().int().positive().optional().describe("Page number, up to 100 objects per call"),
  })
  .strict();

const readByIdSchema = z.object({ id: id("id"), tenantId: z.string().min(1).optional() }).strict();

const productsSchema = z
  .object({
    tenantId: z.string().min(1).optional(),
    ABN: z.string().min(1).optional().describe("The ABN of the Regulated SuperFund"),
    USI: z.string().min(1).optional().describe("The USI of the Regulated SuperFund"),
  })
  .strict();

const writeSchema = z
  .object({
    tenantId: z.string().min(1).optional().describe("Xero tenant id (Xero-Tenant-Id header)"),
    body: z.union([recordBody, z.array(recordBody)]).describe("JSON request payload"),
  })
  .strict();

const writeByIdSchema = z.object({ id: id("id"), tenantId: z.string().min(1).optional(), body: recordBody }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }], structuredContent: data };
}

function errorResult(error: unknown): McpToolResult {
  const status = error instanceof ApiError ? error.status : 0;
  const message = error instanceof Error ? error.message : "Unknown error";
  const body = error instanceof ApiError ? error.body : undefined;
  const detail = body === undefined ? message : `${message} — ${JSON.stringify(body)}`;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${detail}` : detail }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function readOptions(parsed: z.infer<typeof readSchema>) {
  return {
    tenantId: parsed.tenantId,
    ifModifiedSince: parsed.ifModifiedSince,
    where: parsed.where,
    order: parsed.order,
    page: parsed.page,
  };
}

/** The `APIException` payload shape documented for 400 responses. */
export type BadRequest = APIException;

/** Normalise a write payload into the array shape the API expects. */
function asArray<T>(body: unknown): readonly T[] {
  return (Array.isArray(body) ? body : [body]) as readonly T[];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: XeroPayrollAuClient): readonly McpTool[] {
  return [
    {
      name: "get_employees",
      description: "Searches payroll employees (GET /Employees).",
      method: "GET",
      path: "/Employees",
      operationId: "getEmployees",
      inputSchema: readSchema,
      handler: (input) =>
        run(
          readSchema,
          input,
          async (parsed): Promise<Employees> => client.getEmployees(readOptions(parsed))
        ),
    },
    {
      name: "create_employee",
      description: "Creates a payroll employee from an array of employee objects (POST /Employees).",
      method: "POST",
      path: "/Employees",
      operationId: "createEmployee",
      inputSchema: writeSchema,
      handler: (input) =>
        run(
          writeSchema,
          input,
          async (parsed): Promise<Employees> =>
            client.createEmployee(asArray<Employee>(parsed.body), { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "get_employee",
      description: "Retrieves an employee's detail by unique employee id (GET /Employees/{EmployeeID}).",
      method: "GET",
      path: "/Employees/{EmployeeID}",
      operationId: "getEmployee",
      inputSchema: readByIdSchema,
      handler: (input) =>
        run(
          readByIdSchema,
          input,
          async (parsed): Promise<Employees> =>
            client.getEmployee(parsed.id, { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "update_employee",
      description: "Updates an employee's detail (POST /Employees/{EmployeeID}).",
      method: "POST",
      path: "/Employees/{EmployeeID}",
      operationId: "updateEmployee",
      inputSchema: writeByIdSchema,
      handler: (input) =>
        run(
          writeByIdSchema,
          input,
          async (parsed): Promise<Employees> =>
            client.updateEmployee(parsed.id, asArray<Employee>(parsed.body), {
              tenantId: parsed.tenantId,
            })
        ),
    },
    {
      name: "get_leave_applications",
      description: "Retrieves leave applications (GET /LeaveApplications).",
      method: "GET",
      path: "/LeaveApplications",
      operationId: "getLeaveApplications",
      inputSchema: readSchema,
      handler: (input) =>
        run(
          readSchema,
          input,
          async (parsed): Promise<LeaveApplications> => client.getLeaveApplications(readOptions(parsed))
        ),
    },
    {
      name: "create_leave_application",
      description: "Creates a leave application (POST /LeaveApplications).",
      method: "POST",
      path: "/LeaveApplications",
      operationId: "createLeaveApplication",
      inputSchema: writeSchema,
      handler: (input) =>
        run(
          writeSchema,
          input,
          async (parsed): Promise<LeaveApplications> =>
            client.createLeaveApplication(asArray<LeaveApplication>(parsed.body), {
              tenantId: parsed.tenantId,
            })
        ),
    },
    {
      name: "get_leave_application",
      description:
        "Retrieves a leave application by unique id (GET /LeaveApplications/{LeaveApplicationID}).",
      method: "GET",
      path: "/LeaveApplications/{LeaveApplicationID}",
      operationId: "getLeaveApplication",
      inputSchema: readByIdSchema,
      handler: (input) =>
        run(
          readByIdSchema,
          input,
          async (parsed): Promise<LeaveApplications> =>
            client.getLeaveApplication(parsed.id, { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "update_leave_application",
      description: "Updates a specific leave application (POST /LeaveApplications/{LeaveApplicationID}).",
      method: "POST",
      path: "/LeaveApplications/{LeaveApplicationID}",
      operationId: "updateLeaveApplication",
      inputSchema: writeByIdSchema,
      handler: (input) =>
        run(
          writeByIdSchema,
          input,
          async (parsed): Promise<LeaveApplications> =>
            client.updateLeaveApplication(parsed.id, asArray<LeaveApplication>(parsed.body), {
              tenantId: parsed.tenantId,
            })
        ),
    },
    {
      name: "get_pay_items",
      description: "Retrieves pay items (GET /PayItems).",
      method: "GET",
      path: "/PayItems",
      operationId: "getPayItems",
      inputSchema: readSchema,
      handler: (input) =>
        run(
          readSchema,
          input,
          async (parsed): Promise<PayItems> => client.getPayItems(readOptions(parsed))
        ),
    },
    {
      name: "create_pay_item",
      description: "Creates a pay item (POST /PayItems).",
      method: "POST",
      path: "/PayItems",
      operationId: "createPayItem",
      inputSchema: writeSchema,
      handler: (input) =>
        run(
          writeSchema,
          input,
          async (parsed): Promise<PayItems> =>
            client.createPayItem(parsed.body as PayItem, { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "get_pay_runs",
      description: "Retrieves pay runs (GET /PayRuns).",
      method: "GET",
      path: "/PayRuns",
      operationId: "getPayRuns",
      inputSchema: readSchema,
      handler: (input) =>
        run(
          readSchema,
          input,
          async (parsed): Promise<PayRuns> => client.getPayRuns(readOptions(parsed))
        ),
    },
    {
      name: "create_pay_run",
      description: "Creates a pay run (POST /PayRuns).",
      method: "POST",
      path: "/PayRuns",
      operationId: "createPayRun",
      inputSchema: writeSchema,
      handler: (input) =>
        run(
          writeSchema,
          input,
          async (parsed): Promise<PayRuns> =>
            client.createPayRun(asArray<PayRun>(parsed.body), { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "get_pay_run",
      description: "Retrieves a pay run by unique id (GET /PayRuns/{PayRunID}).",
      method: "GET",
      path: "/PayRuns/{PayRunID}",
      operationId: "getPayRun",
      inputSchema: readByIdSchema,
      handler: (input) =>
        run(
          readByIdSchema,
          input,
          async (parsed): Promise<PayRuns> => client.getPayRun(parsed.id, { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "update_pay_run",
      description: "Updates a pay run (POST /PayRuns/{PayRunID}).",
      method: "POST",
      path: "/PayRuns/{PayRunID}",
      operationId: "updatePayRun",
      inputSchema: writeByIdSchema,
      handler: (input) =>
        run(
          writeByIdSchema,
          input,
          async (parsed): Promise<PayRuns> =>
            client.updatePayRun(parsed.id, asArray<PayRun>(parsed.body), {
              tenantId: parsed.tenantId,
            })
        ),
    },
    {
      name: "get_payroll_calendars",
      description: "Retrieves payroll calendars (GET /PayrollCalendars).",
      method: "GET",
      path: "/PayrollCalendars",
      operationId: "getPayrollCalendars",
      inputSchema: readSchema,
      handler: (input) =>
        run(
          readSchema,
          input,
          async (parsed): Promise<PayrollCalendars> => client.getPayrollCalendars(readOptions(parsed))
        ),
    },
    {
      name: "create_payroll_calendar",
      description: "Creates a payroll calendar (POST /PayrollCalendars).",
      method: "POST",
      path: "/PayrollCalendars",
      operationId: "createPayrollCalendar",
      inputSchema: writeSchema,
      handler: (input) =>
        run(
          writeSchema,
          input,
          async (parsed): Promise<PayrollCalendars> =>
            client.createPayrollCalendar(asArray<PayrollCalendar>(parsed.body), {
              tenantId: parsed.tenantId,
            })
        ),
    },
    {
      name: "get_payroll_calendar",
      description: "Retrieves a payroll calendar by unique id (GET /PayrollCalendars/{PayrollCalendarID}).",
      method: "GET",
      path: "/PayrollCalendars/{PayrollCalendarID}",
      operationId: "getPayrollCalendar",
      inputSchema: readByIdSchema,
      handler: (input) =>
        run(
          readByIdSchema,
          input,
          async (parsed): Promise<PayrollCalendars> =>
            client.getPayrollCalendar(parsed.id, { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "get_payslip",
      description: "Retrieves a payslip by unique id (GET /Payslip/{PayslipID}).",
      method: "GET",
      path: "/Payslip/{PayslipID}",
      operationId: "getPayslip",
      inputSchema: readByIdSchema,
      handler: (input) =>
        run(
          readByIdSchema,
          input,
          async (parsed): Promise<PayslipObject> =>
            client.getPayslip(parsed.id, { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "update_payslip",
      description: "Updates the lines on a payslip (POST /Payslip/{PayslipID}).",
      method: "POST",
      path: "/Payslip/{PayslipID}",
      operationId: "updatePayslip",
      inputSchema: writeByIdSchema,
      handler: (input) =>
        run(
          writeByIdSchema,
          input,
          async (parsed): Promise<Payslips> =>
            client.updatePayslip(parsed.id, parsed.body as PayslipLines, {
              tenantId: parsed.tenantId,
            })
        ),
    },
    {
      name: "get_settings",
      description: "Retrieves payroll settings (GET /Settings).",
      method: "GET",
      path: "/Settings",
      operationId: "getSettings",
      inputSchema: tenantSchema,
      handler: (input) =>
        run(tenantSchema, input, async (parsed): Promise<SettingsObject> =>
          client.getSettings({ tenantId: parsed.tenantId })
        ),
    },
    {
      name: "get_superfund_products",
      description: "Retrieves superfund products, optionally filtered by ABN or USI (GET /SuperfundProducts).",
      method: "GET",
      path: "/SuperfundProducts",
      operationId: "getSuperfundProducts",
      inputSchema: productsSchema,
      handler: (input) =>
        run(productsSchema, input, async (parsed): Promise<SuperFundProducts> =>
          client.getSuperfundProducts({ tenantId: parsed.tenantId, ABN: parsed.ABN, USI: parsed.USI })
        ),
    },
    {
      name: "get_superfunds",
      description: "Retrieves superfunds (GET /Superfunds).",
      method: "GET",
      path: "/Superfunds",
      operationId: "getSuperfunds",
      inputSchema: readSchema,
      handler: (input) =>
        run(
          readSchema,
          input,
          async (parsed): Promise<SuperFunds> => client.getSuperfunds(readOptions(parsed))
        ),
    },
    {
      name: "create_superfund",
      description: "Creates a superfund (POST /Superfunds).",
      method: "POST",
      path: "/Superfunds",
      operationId: "createSuperfund",
      inputSchema: writeSchema,
      handler: (input) =>
        run(
          writeSchema,
          input,
          async (parsed): Promise<SuperFunds> =>
            client.createSuperfund(asArray<SuperFund>(parsed.body), { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "get_superfund",
      description: "Retrieves a superfund by unique id (GET /Superfunds/{SuperFundID}).",
      method: "GET",
      path: "/Superfunds/{SuperFundID}",
      operationId: "getSuperfund",
      inputSchema: readByIdSchema,
      handler: (input) =>
        run(
          readByIdSchema,
          input,
          async (parsed): Promise<SuperFunds> =>
            client.getSuperfund(parsed.id, { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "update_superfund",
      description: "Updates a superfund (POST /Superfunds/{SuperFundID}).",
      method: "POST",
      path: "/Superfunds/{SuperFundID}",
      operationId: "updateSuperfund",
      inputSchema: writeByIdSchema,
      handler: (input) =>
        run(
          writeByIdSchema,
          input,
          async (parsed): Promise<SuperFunds> =>
            client.updateSuperfund(parsed.id, asArray<SuperFund>(parsed.body), {
              tenantId: parsed.tenantId,
            })
        ),
    },
    {
      name: "get_timesheets",
      description: "Retrieves timesheets (GET /Timesheets).",
      method: "GET",
      path: "/Timesheets",
      operationId: "getTimesheets",
      inputSchema: readSchema,
      handler: (input) =>
        run(
          readSchema,
          input,
          async (parsed): Promise<Timesheets> => client.getTimesheets(readOptions(parsed))
        ),
    },
    {
      name: "create_timesheet",
      description: "Creates a timesheet (POST /Timesheets).",
      method: "POST",
      path: "/Timesheets",
      operationId: "createTimesheet",
      inputSchema: writeSchema,
      handler: (input) =>
        run(
          writeSchema,
          input,
          async (parsed): Promise<Timesheets> =>
            client.createTimesheet(asArray<Timesheet>(parsed.body), { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "get_timesheet",
      description: "Retrieves a timesheet by unique id (GET /Timesheets/{TimesheetID}).",
      method: "GET",
      path: "/Timesheets/{TimesheetID}",
      operationId: "getTimesheet",
      inputSchema: readByIdSchema,
      handler: (input) =>
        run(
          readByIdSchema,
          input,
          async (parsed): Promise<TimesheetObject> =>
            client.getTimesheet(parsed.id, { tenantId: parsed.tenantId })
        ),
    },
    {
      name: "update_timesheet",
      description: "Updates a timesheet (POST /Timesheets/{TimesheetID}).",
      method: "POST",
      path: "/Timesheets/{TimesheetID}",
      operationId: "updateTimesheet",
      inputSchema: writeByIdSchema,
      handler: (input) =>
        run(
          writeByIdSchema,
          input,
          async (parsed): Promise<Timesheets> =>
            client.updateTimesheet(parsed.id, asArray<Timesheet>(parsed.body), {
              tenantId: parsed.tenantId,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: XeroPayrollAuClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new XeroPayrollAuClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new XeroPayrollAuClient());

export type { ClientOptions };
