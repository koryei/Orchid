import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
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

/** Semantic MCP server exposing every operation of the Apideck HRIS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-hris-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const jsonSchema = z.record(z.string(), z.unknown());

const filterSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]));

const listFields = {
  raw: z.boolean().optional().describe("Include the raw downstream response"),
  cursor: z.string().min(1).optional().describe("Cursor from meta.cursors for the next page"),
  limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
  fields: z.string().min(1).optional().describe("Comma separated list of fields to include"),
  filter: filterSchema.optional().describe("Deep-object filters, e.g. { employment_status: 'active' }"),
  passThrough: filterSchema.optional().describe("Unmapped query parameters forwarded downstream"),
};

const idField = z.string().min(1).describe("ID of the record you are acting upon");

const readSchema = z
  .object({ id: idField, raw: z.boolean().optional(), fields: z.string().min(1).optional() })
  .strict();

const listSchema = z.object(listFields).strict();

const createSchema = z
  .object({ body: jsonSchema.describe("JSON request body"), raw: z.boolean().optional() })
  .strict();

const updateSchema = z
  .object({
    id: idField,
    body: jsonSchema.describe("JSON request body"),
    raw: z.boolean().optional(),
  })
  .strict();

const deleteSchema = z
  .object({ id: idField, raw: z.boolean().optional() })
  .strict();

const employeeListSchema = z
  .object({
    ...listFields,
    sort: filterSchema.optional().describe("Sorting, e.g. { by: 'created_at', direction: 'desc' }"),
  })
  .strict();

const employeePayrollsSchema = z
  .object({ employeeId: z.string().min(1).describe("ID of the employee"), ...listFields })
  .strict();

const employeePayrollSchema = z
  .object({
    employeeId: z.string().min(1).describe("ID of the employee"),
    payrollId: z.string().min(1).describe("ID of the payroll"),
    ...listFields,
  })
  .strict();

const payrollSchema = z
  .object({
    payrollId: z.string().min(1).describe("ID of the payroll"),
    raw: z.boolean().optional(),
    fields: z.string().min(1).optional(),
  })
  .strict();

const employeeSchedulesSchema = z
  .object({ employeeId: z.string().min(1).describe("ID of the employee"), ...listFields })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "companies_all",
      description: "List HRIS companies (GET /hris/companies).",
      method: "GET",
      path: "/hris/companies",
      operationId: "companiesAll",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.companiesAll({
            raw: parsed.raw,
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            filter: parsed.filter,
            passThrough: parsed.passThrough,
          })
        ),
    },
    {
      name: "companies_add",
      description: "Create an HRIS company (POST /hris/companies).",
      method: "POST",
      path: "/hris/companies",
      operationId: "companiesAdd",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.companiesAdd({ body: parsed.body as JsonObject, raw: parsed.raw })
        ),
    },
    {
      name: "companies_delete",
      description: "Delete an HRIS company (DELETE /hris/companies/{id}).",
      method: "DELETE",
      path: "/hris/companies/{id}",
      operationId: "companiesDelete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.companiesDelete({ id: parsed.id, raw: parsed.raw })
        ),
    },
    {
      name: "companies_one",
      description: "Get one HRIS company (GET /hris/companies/{id}).",
      method: "GET",
      path: "/hris/companies/{id}",
      operationId: "companiesOne",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed) =>
          client.companiesOne({ id: parsed.id, raw: parsed.raw, fields: parsed.fields })
        ),
    },
    {
      name: "companies_update",
      description: "Update an HRIS company (PATCH /hris/companies/{id}).",
      method: "PATCH",
      path: "/hris/companies/{id}",
      operationId: "companiesUpdate",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.companiesUpdate({ id: parsed.id, body: parsed.body as JsonObject, raw: parsed.raw })
        ),
    },
    {
      name: "departments_all",
      description: "List HRIS departments (GET /hris/departments).",
      method: "GET",
      path: "/hris/departments",
      operationId: "departmentsAll",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.departmentsAll({
            raw: parsed.raw,
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            filter: parsed.filter,
            passThrough: parsed.passThrough,
          })
        ),
    },
    {
      name: "departments_add",
      description: "Create an HRIS department (POST /hris/departments).",
      method: "POST",
      path: "/hris/departments",
      operationId: "departmentsAdd",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.departmentsAdd({ body: parsed.body as JsonObject, raw: parsed.raw })
        ),
    },
    {
      name: "departments_delete",
      description: "Delete an HRIS department (DELETE /hris/departments/{id}).",
      method: "DELETE",
      path: "/hris/departments/{id}",
      operationId: "departmentsDelete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.departmentsDelete({ id: parsed.id, raw: parsed.raw })
        ),
    },
    {
      name: "departments_one",
      description: "Get one HRIS department (GET /hris/departments/{id}).",
      method: "GET",
      path: "/hris/departments/{id}",
      operationId: "departmentsOne",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed) =>
          client.departmentsOne({ id: parsed.id, raw: parsed.raw, fields: parsed.fields })
        ),
    },
    {
      name: "departments_update",
      description: "Update an HRIS department (PATCH /hris/departments/{id}).",
      method: "PATCH",
      path: "/hris/departments/{id}",
      operationId: "departmentsUpdate",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.departmentsUpdate({
            id: parsed.id,
            body: parsed.body as JsonObject,
            raw: parsed.raw,
          })
        ),
    },
    {
      name: "employees_all",
      description: "List HRIS employees with filters and sorting (GET /hris/employees).",
      method: "GET",
      path: "/hris/employees",
      operationId: "employeesAll",
      inputSchema: employeeListSchema,
      handler: (input) =>
        run(employeeListSchema, input, async (parsed) =>
          client.employeesAll({
            raw: parsed.raw,
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            filter: parsed.filter,
            passThrough: parsed.passThrough,
            sort: parsed.sort,
          })
        ),
    },
    {
      name: "employees_add",
      description: "Create an HRIS employee (POST /hris/employees).",
      method: "POST",
      path: "/hris/employees",
      operationId: "employeesAdd",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.employeesAdd({ body: parsed.body as JsonObject, raw: parsed.raw })
        ),
    },
    {
      name: "employees_delete",
      description: "Delete an HRIS employee (DELETE /hris/employees/{id}).",
      method: "DELETE",
      path: "/hris/employees/{id}",
      operationId: "employeesDelete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.employeesDelete({ id: parsed.id, raw: parsed.raw })
        ),
    },
    {
      name: "employees_one",
      description: "Get the full employee model (GET /hris/employees/{id}).",
      method: "GET",
      path: "/hris/employees/{id}",
      operationId: "employeesOne",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed) =>
          client.employeesOne({ id: parsed.id, raw: parsed.raw, fields: parsed.fields })
        ),
    },
    {
      name: "employees_update",
      description: "Update an HRIS employee (PATCH /hris/employees/{id}).",
      method: "PATCH",
      path: "/hris/employees/{id}",
      operationId: "employeesUpdate",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.employeesUpdate({
            id: parsed.id,
            body: parsed.body as JsonObject,
            raw: parsed.raw,
          })
        ),
    },
    {
      name: "payrolls_all",
      description: "List payrolls (GET /hris/payrolls).",
      method: "GET",
      path: "/hris/payrolls",
      operationId: "payrollsAll",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.payrollsAll({
            raw: parsed.raw,
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            filter: parsed.filter,
            passThrough: parsed.passThrough,
          })
        ),
    },
    {
      name: "employee_payrolls_all",
      description: "List payrolls for one employee (GET /hris/payrolls/employees/{employee_id}).",
      method: "GET",
      path: "/hris/payrolls/employees/{employee_id}",
      operationId: "employeePayrollsAll",
      inputSchema: employeePayrollsSchema,
      handler: (input) =>
        run(employeePayrollsSchema, input, async (parsed) =>
          client.employeePayrollsAll({
            employeeId: parsed.employeeId,
            raw: parsed.raw,
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            filter: parsed.filter,
            passThrough: parsed.passThrough,
          })
        ),
    },
    {
      name: "employee_payrolls_one",
      description:
        "Get one payroll for an employee (GET /hris/payrolls/employees/{employee_id}/payrolls/{payroll_id}).",
      method: "GET",
      path: "/hris/payrolls/employees/{employee_id}/payrolls/{payroll_id}",
      operationId: "employeePayrollsOne",
      inputSchema: employeePayrollSchema,
      handler: (input) =>
        run(employeePayrollSchema, input, async (parsed) =>
          client.employeePayrollsOne({
            employeeId: parsed.employeeId,
            payrollId: parsed.payrollId,
            raw: parsed.raw,
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            filter: parsed.filter,
            passThrough: parsed.passThrough,
          })
        ),
    },
    {
      name: "payrolls_one",
      description: "Get one payroll (GET /hris/payrolls/{payroll_id}).",
      method: "GET",
      path: "/hris/payrolls/{payroll_id}",
      operationId: "payrollsOne",
      inputSchema: payrollSchema,
      handler: (input) =>
        run(payrollSchema, input, async (parsed) =>
          client.payrollsOne({
            payrollId: parsed.payrollId,
            raw: parsed.raw,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "employee_schedules_all",
      description:
        "List work-pattern schedules for one employee (GET /hris/schedules/employees/{employee_id}).",
      method: "GET",
      path: "/hris/schedules/employees/{employee_id}",
      operationId: "employeeSchedulesAll",
      inputSchema: employeeSchedulesSchema,
      handler: (input) =>
        run(employeeSchedulesSchema, input, async (parsed) =>
          client.employeeSchedulesAll({
            employeeId: parsed.employeeId,
            raw: parsed.raw,
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            filter: parsed.filter,
            passThrough: parsed.passThrough,
          })
        ),
    },
    {
      name: "time_off_requests_all",
      description: "List time off requests (GET /hris/time-off-requests).",
      method: "GET",
      path: "/hris/time-off-requests",
      operationId: "timeOffRequestsAll",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.timeOffRequestsAll({
            raw: parsed.raw,
            cursor: parsed.cursor,
            limit: parsed.limit,
            fields: parsed.fields,
            filter: parsed.filter,
            passThrough: parsed.passThrough,
          })
        ),
    },
    {
      name: "time_off_requests_add",
      description: "Create a time off request (POST /hris/time-off-requests).",
      method: "POST",
      path: "/hris/time-off-requests",
      operationId: "timeOffRequestsAdd",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.timeOffRequestsAdd({ body: parsed.body as JsonObject, raw: parsed.raw })
        ),
    },
    {
      name: "time_off_requests_delete",
      description: "Delete a time off request (DELETE /hris/time-off-requests/{id}).",
      method: "DELETE",
      path: "/hris/time-off-requests/{id}",
      operationId: "timeOffRequestsDelete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.timeOffRequestsDelete({ id: parsed.id, raw: parsed.raw })
        ),
    },
    {
      name: "time_off_requests_one",
      description: "Get one time off request (GET /hris/time-off-requests/{id}).",
      method: "GET",
      path: "/hris/time-off-requests/{id}",
      operationId: "timeOffRequestsOne",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed) =>
          client.timeOffRequestsOne({ id: parsed.id, raw: parsed.raw, fields: parsed.fields })
        ),
    },
    {
      name: "time_off_requests_update",
      description: "Update a time off request (PATCH /hris/time-off-requests/{id}).",
      method: "PATCH",
      path: "/hris/time-off-requests/{id}",
      operationId: "timeOffRequestsUpdate",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.timeOffRequestsUpdate({
            id: parsed.id,
            body: parsed.body as JsonObject,
            raw: parsed.raw,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
