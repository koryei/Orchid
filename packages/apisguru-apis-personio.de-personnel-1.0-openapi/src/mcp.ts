import { z } from "zod";
import {
  PersonioClient,
  type AbsencePeriodResponse,
  type AbsencePeriodsResponse,
  type AttendancePeriodsResponse,
  type ClientOptions,
  type CreateEmployeeResponse,
  type CreateTimeOffPeriodResponse,
  type EmployeeResponse,
  type EmployeesResponse,
  type NewAttendancePeriodResponse,
  type ResponseEnvelope,
  type TimeOffTypesResponse,
} from "./client.js";

const IdParam = z.number().int().positive().describe("Numeric identifier of the record.");
const Limit = z.number().int().min(1).optional().describe("Maximum number of records per page.");
const Offset = z.number().int().min(0).optional().describe("Offset from the first record of the page.");
const Employees = z
  .array(z.number().int())
  .optional()
  .describe("Personio employee identifiers used to filter the results.");
const DateString = z.string().min(1).describe("Date in YYYY-MM-DD format.");
const DateTimeString = z.string().min(1).describe("ISO-8601 date or date-time value.");

export const ListAttendancesInput = z
  .object({
    start_date: DateString.describe("First day of the period to be queried (inclusive)."),
    end_date: DateString.describe("Last day of the period to be queried (inclusive)."),
    updated_from: DateTimeString.optional().describe("Only periods updated at or after this moment."),
    updated_to: DateTimeString.optional().describe("Only periods updated at or before this moment."),
    employees: Employees,
    limit: Limit,
    offset: Offset,
  })
  .strict();

export const CreateAttendancesInput = z
  .object({
    attendances: z
      .array(
        z
          .object({
            employee: z.number().int().describe("Employee identifier."),
            date: DateString.describe("Attendance date as YYYY-MM-DD."),
            start_time: z.string().describe("Start time as HH:MM."),
            end_time: z.string().describe("End time as HH:MM."),
            break: z.number().int().describe("Break in minutes."),
            comment: z.string().describe("Optional comment."),
          })
          .strict()
      )
      .min(1)
      .describe("List of attendance periods to create."),
  })
  .strict();

const AttendanceIdInput = z.object({ id: IdParam }).strict();

export const UpdateAttendanceInput = z
  .object({
    id: IdParam,
    break: z.number().int().optional().describe("Break in minutes."),
    comment: z.string().optional().describe("Optional comment."),
    date: DateString.optional().describe("Attendance date as YYYY-MM-DD."),
    end_time: z.string().optional().describe("End time as HH:MM."),
    start_time: z.string().optional().describe("Start time as HH:MM."),
  })
  .strict();

export const ListEmployeesInput = z.object({}).strict();

export const CreateEmployeeInput = z
  .object({
    "employee[email]": z.string().min(1).describe("Employee email."),
    "employee[first_name]": z.string().min(1).describe("Employee first name."),
    "employee[last_name]": z.string().min(1).describe("Employee last name."),
    "employee[department]": z.string().optional().describe("Employee department."),
    "employee[gender]": z.enum(["male", "female", "diverse"]).optional().describe("Employee gender."),
    "employee[hire_date]": z.string().optional().describe("Employee hire date as YYYY-MM-DD."),
    "employee[position]": z.string().optional().describe("Employee position."),
    "employee[weekly_hours]": z.number().optional().describe("Employee weekly working hours."),
  })
  .strict();

const EmployeeIdInput = z.object({ employee_id: IdParam }).strict();

const ProfilePictureInput = z
  .object({
    employee_id: IdParam,
    width: z.number().int().positive().describe("Width of the image in pixels."),
  })
  .strict();

const PaginationInput = z.object({ limit: Limit, offset: Offset }).strict();

export const ListTimeOffsInput = z
  .object({
    start_date: DateString.optional().describe("First day of the period to be queried (inclusive)."),
    end_date: DateString.optional().describe("Last day of the period to be queried (inclusive)."),
    updated_from: DateTimeString.optional().describe("Only periods updated at or after this moment."),
    updated_to: DateTimeString.optional().describe("Only periods updated at or before this moment."),
    employees: Employees,
    limit: Limit,
    offset: Offset,
  })
  .strict();

export const CreateTimeOffInput = z
  .object({
    employee_id: z.number().int().describe("Employee identifier."),
    time_off_type_id: z.number().int().describe("Time-off type identifier."),
    start_date: DateString.describe("Absence start date as YYYY-MM-DD."),
    end_date: DateString.describe("Absence end date as YYYY-MM-DD."),
    half_day_start: z.boolean().describe("Whether the start date is a half-day off."),
    half_day_end: z.boolean().describe("Whether the end date is a half-day off."),
    comment: z.string().optional().describe("Optional comment."),
  })
  .strict();

const TimeOffIdInput = z.object({ id: IdParam }).strict();

export type ToolOutput =
  | AttendancePeriodsResponse
  | NewAttendancePeriodResponse
  | ResponseEnvelope
  | EmployeesResponse
  | CreateEmployeeResponse
  | EmployeeResponse
  | ArrayBuffer
  | TimeOffTypesResponse
  | AbsencePeriodsResponse
  | CreateTimeOffPeriodResponse
  | AbsencePeriodResponse;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<ToolOutput>;
}

function tool<TInput>(
  options: ClientOptions,
  config: Omit<McpTool<TInput>, "handler">,
  run: (client: PersonioClient, input: TInput) => Promise<ToolOutput>
): McpTool<TInput> {
  return {
    ...config,
    handler: async (input: TInput): Promise<ToolOutput> => {
      const parsed = config.inputSchema.parse(input);
      return run(new PersonioClient(options), parsed);
    },
  };
}

export function listAttendancesTool(options: ClientOptions = {}): McpTool<z.infer<typeof ListAttendancesInput>> {
  return tool(
    options,
    {
      name: "list_attendances",
      description: "Fetch attendance periods for the company employees, filterable by period and employees.",
      method: "GET",
      path: "/company/attendances",
      operationId: "getCompanyAttendances",
      inputSchema: ListAttendancesInput,
    },
    (client, input) => client.listAttendances(input)
  );
}

export function createAttendancesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CreateAttendancesInput>> {
  return tool(
    options,
    {
      name: "create_attendances",
      description: "Add one or many attendance periods for company employees at the same time.",
      method: "POST",
      path: "/company/attendances",
      operationId: "postCompanyAttendances",
      inputSchema: CreateAttendancesInput,
    },
    (client, input) => client.createAttendances(input)
  );
}

export function deleteAttendanceTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof AttendanceIdInput>> {
  return tool(
    options,
    {
      name: "delete_attendance",
      description: "Delete a single attendance period by its numeric identifier.",
      method: "DELETE",
      path: "/company/attendances/{id}",
      operationId: "deleteCompanyAttendancesId",
      inputSchema: AttendanceIdInput,
    },
    (client, input) => client.deleteAttendance(input.id)
  );
}

export function updateAttendanceTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof UpdateAttendanceInput>> {
  return tool(
    options,
    {
      name: "update_attendance",
      description: "Update an attendance period; omitted attributes keep their current value.",
      method: "PATCH",
      path: "/company/attendances/{id}",
      operationId: "patchCompanyAttendancesId",
      inputSchema: UpdateAttendanceInput,
    },
    (client, input) => {
      const { id, ...body } = input;
      return client.updateAttendance(id, body);
    }
  );
}

export function listEmployeesTool(options: ClientOptions = {}): McpTool<z.infer<typeof ListEmployeesInput>> {
  return tool(
    options,
    {
      name: "list_employees",
      description: "List every employee of the company with their attribute values.",
      method: "GET",
      path: "/company/employees",
      operationId: "getCompanyEmployees",
      inputSchema: ListEmployeesInput,
    },
    (client) => client.listEmployees()
  );
}

export function createEmployeeTool(options: ClientOptions = {}): McpTool<z.infer<typeof CreateEmployeeInput>> {
  return tool(
    options,
    {
      name: "create_employee",
      description: "Create a new employee and return the identifier of the created record.",
      method: "POST",
      path: "/company/employees",
      operationId: "postCompanyEmployees",
      inputSchema: CreateEmployeeInput,
    },
    (client, input) => client.createEmployee(input)
  );
}

export function getEmployeeTool(options: ClientOptions = {}): McpTool<z.infer<typeof EmployeeIdInput>> {
  return tool(
    options,
    {
      name: "get_employee",
      description: "Show a single employee by their numeric identifier.",
      method: "GET",
      path: "/company/employees/{employee_id}",
      operationId: "getCompanyEmployeesEmployeeId",
      inputSchema: EmployeeIdInput,
    },
    (client, input) => client.getEmployee(input.employee_id)
  );
}

export function getEmployeeProfilePictureTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof ProfilePictureInput>> {
  return tool(
    options,
    {
      name: "get_employee_profile_picture",
      description: "Download the profile picture of an employee rendered at the requested width.",
      method: "GET",
      path: "/company/employees/{employee_id}/profile-picture/{width}",
      operationId: "getCompanyEmployeesEmployeeIdProfilePictureWidth",
      inputSchema: ProfilePictureInput,
    },
    (client, input) => client.getEmployeeProfilePicture(input.employee_id, input.width)
  );
}

export function listTimeOffTypesTool(options: ClientOptions = {}): McpTool<z.infer<typeof PaginationInput>> {
  return tool(
    options,
    {
      name: "list_time_off_types",
      description: "List the available time-off types such as paid vacation, parental leave or home office.",
      method: "GET",
      path: "/company/time-off-types",
      operationId: "getCompanyTimeOffTypes",
      inputSchema: PaginationInput,
    },
    (client, input) => client.listTimeOffTypes(input)
  );
}

export function listTimeOffsTool(options: ClientOptions = {}): McpTool<z.infer<typeof ListTimeOffsInput>> {
  return tool(
    options,
    {
      name: "list_time_offs",
      description: "Fetch absence periods for the company employees, filterable by period and employees.",
      method: "GET",
      path: "/company/time-offs",
      operationId: "getCompanyTimeOffs",
      inputSchema: ListTimeOffsInput,
    },
    (client, input) => client.listTimeOffs(input)
  );
}

export function createTimeOffTool(options: ClientOptions = {}): McpTool<z.infer<typeof CreateTimeOffInput>> {
  return tool(
    options,
    {
      name: "create_time_off",
      description: "Create an absence period for an employee using a time-off type.",
      method: "POST",
      path: "/company/time-offs",
      operationId: "postCompanyTimeOffs",
      inputSchema: CreateTimeOffInput,
    },
    (client, input) => client.createTimeOff(input)
  );
}

export function deleteTimeOffTool(options: ClientOptions = {}): McpTool<z.infer<typeof TimeOffIdInput>> {
  return tool(
    options,
    {
      name: "delete_time_off",
      description: "Delete a single absence period by its numeric identifier.",
      method: "DELETE",
      path: "/company/time-offs/{id}",
      operationId: "deleteCompanyTimeOffsId",
      inputSchema: TimeOffIdInput,
    },
    (client, input) => client.deleteTimeOff(input.id)
  );
}

export function getTimeOffTool(options: ClientOptions = {}): McpTool<z.infer<typeof TimeOffIdInput>> {
  return tool(
    options,
    {
      name: "get_time_off",
      description: "Show a single absence period by its numeric identifier.",
      method: "GET",
      path: "/company/time-offs/{id}",
      operationId: "getCompanyTimeOffsId",
      inputSchema: TimeOffIdInput,
    },
    (client, input) => client.getTimeOff(input.id)
  );
}

export function createMcpTools(options: ClientOptions = {}): McpTool<unknown>[] {
  return [
    listAttendancesTool(options),
    createAttendancesTool(options),
    deleteAttendanceTool(options),
    updateAttendanceTool(options),
    listEmployeesTool(options),
    createEmployeeTool(options),
    getEmployeeTool(options),
    getEmployeeProfilePictureTool(options),
    listTimeOffTypesTool(options),
    listTimeOffsTool(options),
    createTimeOffTool(options),
    deleteTimeOffTool(options),
    getTimeOffTool(options),
  ] as McpTool<unknown>[];
}

export const MCP_TOOLS: readonly McpTool<unknown>[] = createMcpTools();

export function findTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
