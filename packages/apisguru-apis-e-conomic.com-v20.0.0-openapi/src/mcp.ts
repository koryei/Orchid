import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the e-conomic API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-e-conomic.com-v20.0.0-openapi";
const SERVER_VERSION = "0.0.1";

/** Query parameter name on the wire, per MCP input key. */
const QUERY_WIRE: Readonly<Record<string, string>> = {
  cursor: "Cursor",
  filter: "Filter",
  sort: "Sort",
  pageSize: "PageSize",
  skipPages: "SkipPages",
  employeeNumber: "employeeNumber",
  projectNumber: "projectNumber",
};

/** Base (non-optional) schema of every supported query parameter. */
const QUERY_BASE: Readonly<Record<string, z.ZodTypeAny>> = {
  cursor: z.string().max(50).describe("Continuation cursor for cursor-based paging"),
  filter: z.string().describe("Filter expression, e.g. name$eq:Joe"),
  sort: z.string().describe("Sort expression, e.g. -name,age"),
  pageSize: z.number().int().min(1).max(100).describe("Page size (1-100)"),
  skipPages: z.number().int().min(0).max(100).describe("Number of pages to skip"),
  employeeNumber: z.number().int().min(1).max(999999).describe("Employee number"),
  projectNumber: z.number().int().min(1).max(999999999).describe("Project number"),
};

const numberSchema = z.number().int().describe("Resource identifier (id/number)");
const bodySchema = z.record(z.unknown()).describe("JSON resource payload");

/** Declarative description of one MCP tool. */
interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly hasNumber?: boolean;
  readonly queryKeys?: readonly string[];
  readonly requiredQuery?: readonly string[];
  readonly hasBody?: boolean;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  { name: "get_all_activities", description: "Retrieve all Activities in bulk with cursor paging.", method: "GET", path: "/activities", operationId: "GetAllActivities", queryKeys: ["cursor", "filter"] },
  { name: "create_activity", description: "Create a single Activity.", method: "POST", path: "/activities", operationId: "CreateActivity", hasBody: true },
  { name: "update_activity", description: "Update a single Activity.", method: "PUT", path: "/activities", operationId: "UpdateActivity", hasBody: true },
  { name: "get_allowed_activities", description: "Retrieve the activities an employee may register time on for a project.", method: "GET", path: "/activities/allowed", operationId: "GetAllowedActivities", queryKeys: ["employeeNumber", "projectNumber"], requiredQuery: ["employeeNumber", "projectNumber"] },
  { name: "get_number_of_activities", description: "Retrieve the number of Activities, optionally filtered.", method: "GET", path: "/activities/count", operationId: "GetNumberOfActivities", queryKeys: ["filter"] },
  { name: "get_page_of_activities", description: "Retrieve a page of Activities using classic pagination.", method: "GET", path: "/activities/paged", operationId: "GetPageOfActivities", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "get_activity_by_id", description: "Retrieve a single Activity by number.", method: "GET", path: "/activities/{number}", operationId: "GetActivityById", hasNumber: true },
  { name: "get_all_activity_groups", description: "Retrieve all Activity Groups in bulk with cursor paging.", method: "GET", path: "/activitygroups", operationId: "GetAllActivityGroups", queryKeys: ["cursor", "filter"] },
  { name: "create_activity_group", description: "Create a single Activity Group.", method: "POST", path: "/activitygroups", operationId: "CreateActivityGroup", hasBody: true },
  { name: "get_number_of_activity_groups", description: "Retrieve the number of Activity Groups.", method: "GET", path: "/activitygroups/count", operationId: "GetNumberOfActivityGroups", queryKeys: ["filter"] },
  { name: "get_page_of_activity_groups", description: "Retrieve a page of Activity Groups.", method: "GET", path: "/activitygroups/paged", operationId: "GetPageOfActivityGroups", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "get_activity_group_by_id", description: "Retrieve a single Activity Group by number.", method: "GET", path: "/activitygroups/{number}", operationId: "GetActivityGroupById", hasNumber: true },
  { name: "get_all_cost_type_groups", description: "Retrieve all Cost Type Groups in bulk.", method: "GET", path: "/costtypegroups", operationId: "GetAllCostTypeGroups", queryKeys: ["cursor", "filter"] },
  { name: "get_number_of_cost_type_groups", description: "Retrieve the number of Cost Type Groups.", method: "GET", path: "/costtypegroups/count", operationId: "GetNumberOfCostTypeGroups", queryKeys: ["filter"] },
  { name: "get_page_of_cost_type_groups", description: "Retrieve a page of Cost Type Groups.", method: "GET", path: "/costtypegroups/paged", operationId: "GetPageOfCostTypeGroups", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "get_cost_type_group_by_id", description: "Retrieve a single Cost Type Group by number.", method: "GET", path: "/costtypegroups/{number}", operationId: "GetCostTypeGroupById", hasNumber: true },
  { name: "get_all_cost_types", description: "Retrieve all Cost Types in bulk.", method: "GET", path: "/costtypes", operationId: "GetAllCostTypes", queryKeys: ["cursor", "filter"] },
  { name: "get_number_of_cost_types", description: "Retrieve the number of Cost Types.", method: "GET", path: "/costtypes/count", operationId: "GetNumberOfCostTypes", queryKeys: ["filter"] },
  { name: "get_page_of_cost_types", description: "Retrieve a page of Cost Types.", method: "GET", path: "/costtypes/paged", operationId: "GetPageOfCostTypes", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "get_cost_type_by_id", description: "Retrieve a single Cost Type by number.", method: "GET", path: "/costtypes/{number}", operationId: "GetCostTypeById", hasNumber: true },
  { name: "get_all_employee_groups", description: "Retrieve all Employee groups in bulk.", method: "GET", path: "/employeegroups", operationId: "GetAllEmployeeGroups", queryKeys: ["cursor", "filter"] },
  { name: "create_employee_group", description: "Create a single Employee group.", method: "POST", path: "/employeegroups", operationId: "CreateEmployeeGroup", hasBody: true },
  { name: "update_employee_group", description: "Update a single Employee group.", method: "PUT", path: "/employeegroups", operationId: "UpdateEmployeeGroup", hasBody: true },
  { name: "get_number_of_employee_groups", description: "Retrieve the number of Employee groups.", method: "GET", path: "/employeegroups/count", operationId: "GetNumberOfEmployeeGroups", queryKeys: ["filter"] },
  { name: "get_page_of_employee_groups", description: "Retrieve a page of Employee groups.", method: "GET", path: "/employeegroups/paged", operationId: "GetPageOfEmployeeGroups", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "delete_employee_group_by_id", description: "Delete a single Employee group by number.", method: "DELETE", path: "/employeegroups/{number}", operationId: "DeleteEmployeeGroupById", hasNumber: true },
  { name: "get_employee_group_by_id", description: "Retrieve a single Employee group by number.", method: "GET", path: "/employeegroups/{number}", operationId: "GetEmployeeGroupById", hasNumber: true },
  { name: "get_all_employees", description: "Retrieve all Employees in bulk.", method: "GET", path: "/employees", operationId: "GetAllEmployees", queryKeys: ["cursor", "filter"] },
  { name: "create_employee", description: "Create a single Employee.", method: "POST", path: "/employees", operationId: "CreateEmployee", hasBody: true },
  { name: "update_employee", description: "Update a single Employee.", method: "PUT", path: "/employees", operationId: "UpdateEmployee", hasBody: true },
  { name: "get_number_of_employees", description: "Retrieve the number of Employees.", method: "GET", path: "/employees/count", operationId: "GetNumberOfEmployees", queryKeys: ["filter"] },
  { name: "get_page_of_employees", description: "Retrieve a page of Employees.", method: "GET", path: "/employees/paged", operationId: "GetPageOfEmployees", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "delete_employee_by_id", description: "Delete a single Employee by number.", method: "DELETE", path: "/employees/{number}", operationId: "DeleteEmployeeById", hasNumber: true },
  { name: "get_employee_by_id", description: "Retrieve a single Employee by number.", method: "GET", path: "/employees/{number}", operationId: "GetEmployeeById", hasNumber: true },
  { name: "get_all_mileage_entry_prices", description: "Retrieve all Mileage entry prices in bulk.", method: "GET", path: "/mileageprices", operationId: "GetAllMileageEntryPrices", queryKeys: ["cursor", "filter"] },
  { name: "get_page_of_mileage_entry_prices", description: "Retrieve a page of Mileage entry prices.", method: "GET", path: "/mileageprices/paged", operationId: "GetPageOfMileageEntryPrices", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "get_mileage_prices_by_id", description: "Retrieve a single Mileage entry prices record by number.", method: "GET", path: "/mileageprices/{number}", operationId: "GetMileagePricesById", hasNumber: true },
  { name: "get_all_mileage_entries", description: "Retrieve all Mileage entries in bulk.", method: "GET", path: "/mileages", operationId: "GetAllMileageEntries", queryKeys: ["cursor", "filter"] },
  { name: "create_mileage", description: "Create a single Mileage entry.", method: "POST", path: "/mileages", operationId: "CreateMileage", hasBody: true },
  { name: "update_mileage", description: "Update a single Mileage entry.", method: "PUT", path: "/mileages", operationId: "UpdateMileage", hasBody: true },
  { name: "approve_mileage_entries", description: "Approve a list of Mileage entries by number.", method: "POST", path: "/mileages/approve", operationId: "ApproveMileageEntries", hasBody: true },
  { name: "get_number_of_mileage_entries", description: "Retrieve the number of Mileage entries.", method: "GET", path: "/mileages/count", operationId: "GetNumberOfMileageEntries", queryKeys: ["filter"] },
  { name: "get_page_of_mileage_entries", description: "Retrieve a page of Mileage entries.", method: "GET", path: "/mileages/paged", operationId: "GetPageOfMileageEntries", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "delete_mileage_by_id", description: "Delete a single Mileage entry by number.", method: "DELETE", path: "/mileages/{number}", operationId: "DeleteMileageById", hasNumber: true },
  { name: "get_mileage_by_id", description: "Retrieve a single Mileage entry by number.", method: "GET", path: "/mileages/{number}", operationId: "GetMileageById", hasNumber: true },
  { name: "get_all_project_activities", description: "Retrieve all Project Activities in bulk.", method: "GET", path: "/project-activities", operationId: "GetAllProjectActivities", queryKeys: ["cursor", "filter"] },
  { name: "create_project_activity", description: "Create a single Project Activity.", method: "POST", path: "/project-activities", operationId: "CreateProjectActivity", hasBody: true },
  { name: "update_project_activity", description: "Update a single Project Activity.", method: "PUT", path: "/project-activities", operationId: "UpdateProjectActivity", hasBody: true },
  { name: "get_number_of_project_activities", description: "Retrieve the number of Project Activities.", method: "GET", path: "/project-activities/count", operationId: "GetNumberOfProjectActivities", queryKeys: ["filter"] },
  { name: "get_page_of_project_activities", description: "Retrieve a page of Project Activities.", method: "GET", path: "/project-activities/paged", operationId: "GetPageOfProjectActivities", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "delete_project_activity_by_id", description: "Delete a single Project Activity by number.", method: "DELETE", path: "/project-activities/{number}", operationId: "DeleteProjectActivityById", hasNumber: true },
  { name: "get_project_activity_by_id", description: "Retrieve a single Project Activity by number.", method: "GET", path: "/project-activities/{number}", operationId: "GetProjectActivityById", hasNumber: true },
  { name: "get_all_project_customers", description: "Retrieve all Project Customers in bulk.", method: "GET", path: "/project-customers", operationId: "GetAllProjectCustomers", queryKeys: ["cursor", "filter"] },
  { name: "get_number_of_project_customers", description: "Retrieve the number of Project Customers.", method: "GET", path: "/project-customers/count", operationId: "GetNumberOfProjectCustomers", queryKeys: ["filter"] },
  { name: "get_page_of_project_customers", description: "Retrieve a page of Project Customers.", method: "GET", path: "/project-customers/paged", operationId: "GetPageOfProjectCustomers", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "get_project_customer_by_id", description: "Retrieve a single Project Customer by number.", method: "GET", path: "/project-customers/{number}", operationId: "GetProjectCustomerById", hasNumber: true },
  { name: "get_all_project_employee_groups", description: "Retrieve all Project employee groups in bulk.", method: "GET", path: "/project-employeegroups", operationId: "GetAllProjectEmployeeGroups", queryKeys: ["cursor", "filter"] },
  { name: "create_project_employee_group", description: "Create a single Project employee group.", method: "POST", path: "/project-employeegroups", operationId: "CreateProjectEmployeeGroup", hasBody: true },
  { name: "update_project_employee_group", description: "Update a single Project employee group.", method: "PUT", path: "/project-employeegroups", operationId: "UpdateProjectEmployeeGroup", hasBody: true },
  { name: "get_number_of_project_employee_groups", description: "Retrieve the number of Project employee groups.", method: "GET", path: "/project-employeegroups/count", operationId: "GetNumberOfProjectEmployeeGroups", queryKeys: ["filter"] },
  { name: "get_page_of_project_employee_groups", description: "Retrieve a page of Project employee groups.", method: "GET", path: "/project-employeegroups/paged", operationId: "GetPageOfProjectEmployeeGroups", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "delete_project_employee_group_by_id", description: "Delete a single Project employee group by number.", method: "DELETE", path: "/project-employeegroups/{number}", operationId: "DeleteProjectEmployeeGroupById", hasNumber: true },
  { name: "get_project_employee_group_by_id", description: "Retrieve a single Project employee group by number.", method: "GET", path: "/project-employeegroups/{number}", operationId: "GetProjectEmployeeGroupById", hasNumber: true },
  { name: "get_all_project_employees", description: "Retrieve all Project employees in bulk.", method: "GET", path: "/project-employees", operationId: "GetAllProjectEmployees", queryKeys: ["cursor", "filter"] },
  { name: "create_project_employee", description: "Create a single Project employee.", method: "POST", path: "/project-employees", operationId: "CreateProjectEmployee", hasBody: true },
  { name: "update_project_employee", description: "Update a single Project employee.", method: "PUT", path: "/project-employees", operationId: "UpdateProjectEmployee", hasBody: true },
  { name: "get_number_of_project_employees", description: "Retrieve the number of Project employees.", method: "GET", path: "/project-employees/count", operationId: "GetNumberOfProjectEmployees", queryKeys: ["filter"] },
  { name: "get_page_of_project_employees", description: "Retrieve a page of Project employees.", method: "GET", path: "/project-employees/paged", operationId: "GetPageOfProjectEmployees", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "delete_project_employee_by_id", description: "Delete a single Project employee by number.", method: "DELETE", path: "/project-employees/{number}", operationId: "DeleteProjectEmployeeById", hasNumber: true },
  { name: "get_project_employee_by_id", description: "Retrieve a single Project employee by number.", method: "GET", path: "/project-employees/{number}", operationId: "GetProjectEmployeeById", hasNumber: true },
  { name: "get_all_project_groups", description: "Retrieve all Project Groups in bulk.", method: "GET", path: "/projectgroups", operationId: "GetAllProjectGroups", queryKeys: ["cursor", "filter"] },
  { name: "create_project_group", description: "Create a single Project Group.", method: "POST", path: "/projectgroups", operationId: "CreateProjectGroup", hasBody: true },
  { name: "get_number_of_project_groups", description: "Retrieve the number of Project Groups.", method: "GET", path: "/projectgroups/count", operationId: "GetNumberOfProjectGroups", queryKeys: ["filter"] },
  { name: "get_page_of_project_groups", description: "Retrieve a page of Project Groups.", method: "GET", path: "/projectgroups/paged", operationId: "GetPageOfProjectGroups", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "get_project_group_by_id", description: "Retrieve a single Project Group by number.", method: "GET", path: "/projectgroups/{number}", operationId: "GetProjectGroupById", hasNumber: true },
  { name: "get_all_projects", description: "Retrieve all Projects in bulk.", method: "GET", path: "/projects", operationId: "GetAllProjects", queryKeys: ["cursor", "filter"] },
  { name: "create_project", description: "Create a single Project.", method: "POST", path: "/projects", operationId: "CreateProject", hasBody: true },
  { name: "update_project", description: "Update a single Project.", method: "PUT", path: "/projects", operationId: "UpdateProject", hasBody: true },
  { name: "get_paged_list_of_project_under_employee", description: "Retrieve the projects an employee may register entries on.", method: "GET", path: "/projects/allowed", operationId: "GetPagedListOfProjectUnderEmployee", queryKeys: ["employeeNumber"], requiredQuery: ["employeeNumber"] },
  { name: "get_number_of_projects", description: "Retrieve the number of Projects.", method: "GET", path: "/projects/count", operationId: "GetNumberOfProjects", queryKeys: ["filter"] },
  { name: "get_page_of_projects", description: "Retrieve a page of Projects.", method: "GET", path: "/projects/paged", operationId: "GetPageOfProjects", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "delete_project_by_id", description: "Delete a single Project by number.", method: "DELETE", path: "/projects/{number}", operationId: "DeleteProjectById", hasNumber: true },
  { name: "get_project_by_id", description: "Retrieve a single Project by number.", method: "GET", path: "/projects/{number}", operationId: "GetProjectById", hasNumber: true },
  { name: "get_all_project_statuses", description: "Retrieve all Project Statuses in bulk.", method: "GET", path: "/projectstatuses", operationId: "GetAllProjectStatuses", queryKeys: ["cursor", "filter"] },
  { name: "get_number_of_project_statuses", description: "Retrieve the number of Project Statuses.", method: "GET", path: "/projectstatuses/count", operationId: "GetNumberOfProjectStatuses", queryKeys: ["filter"] },
  { name: "get_page_of_project_statuses", description: "Retrieve a page of Project Statuses.", method: "GET", path: "/projectstatuses/paged", operationId: "GetPageOfProjectStatuses", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "get_project_status_by_id", description: "Retrieve a single Project Status by number.", method: "GET", path: "/projectstatuses/{number}", operationId: "GetProjectStatusById", hasNumber: true },
  { name: "get_all_time_entries", description: "Retrieve all Time entries in bulk.", method: "GET", path: "/timeentries", operationId: "GetAllTimeEntries", queryKeys: ["cursor", "filter"] },
  { name: "create_time_entry", description: "Create a single Time entry.", method: "POST", path: "/timeentries", operationId: "CreateTimeEntry", hasBody: true },
  { name: "update_time_entry", description: "Update a single Time entry.", method: "PUT", path: "/timeentries", operationId: "UpdateTimeEntry", hasBody: true },
  { name: "approve_time_entries", description: "Approve a list of Time entries by number.", method: "POST", path: "/timeentries/approve", operationId: "ApproveTimeEntries", hasBody: true },
  { name: "get_number_of_time_entries", description: "Retrieve the number of Time entries.", method: "GET", path: "/timeentries/count", operationId: "GetNumberOfTimeEntries", queryKeys: ["filter"] },
  { name: "get_page_of_time_entries", description: "Retrieve a page of Time entries.", method: "GET", path: "/timeentries/paged", operationId: "GetPageOfTimeEntries", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "delete_time_entry_by_id", description: "Delete a single Time entry by number.", method: "DELETE", path: "/timeentries/{number}", operationId: "DeleteTimeEntryById", hasNumber: true },
  { name: "get_time_entry_by_id", description: "Retrieve a single Time entry by number.", method: "GET", path: "/timeentries/{number}", operationId: "GetTimeEntryById", hasNumber: true },
  { name: "get_all_time_entry_prices", description: "Retrieve all Time entry prices in bulk.", method: "GET", path: "/timeentryprices", operationId: "GetAllTimeEntryPrices", queryKeys: ["cursor", "filter"] },
  { name: "get_page_of_time_entry_prices", description: "Retrieve a page of Time entry prices.", method: "GET", path: "/timeentryprices/paged", operationId: "GetPageOfTimeEntryPrices", queryKeys: ["filter", "sort", "pageSize", "skipPages"] },
  { name: "get_time_entry_prices_by_id", description: "Retrieve a single Time entry prices record by number.", method: "GET", path: "/timeentryprices/{number}", operationId: "GetTimeEntryPricesById", hasNumber: true },
];

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : JSON.stringify(data);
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

/** Build the strict Zod input schema for one tool specification. */
function buildSchema(spec: ToolSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  if (spec.hasNumber) {
    shape.number = numberSchema;
  }
  for (const key of spec.queryKeys ?? []) {
    const base = QUERY_BASE[key];
    if (!base) {
      throw new Error(`Unknown query parameter: ${key}`);
    }
    shape[key] = spec.requiredQuery?.includes(key) ? base : base.optional();
  }
  if (spec.hasBody) {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

/** Build one executable MCP tool bound to a client. */
function buildTool(client: OrchidClient, spec: ToolSpec): McpTool {
  const inputSchema = buildSchema(spec);
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: Record<string, unknown>;
      try {
        parsed = inputSchema.parse(input) as Record<string, unknown>;
      } catch (error) {
        return errorResult(error);
      }
      const query: Record<string, string | number> = {};
      for (const key of spec.queryKeys ?? []) {
        const value = parsed[key];
        if (typeof value === "string" || typeof value === "number") {
          query[QUERY_WIRE[key] ?? key] = value;
        }
      }
      const params: Record<string, string | number> = {};
      const number = parsed.number;
      if (typeof number === "number") {
        params.number = number;
      }
      try {
        const result = await client.call(spec.method, spec.path, { query, params, body: parsed.body });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => buildTool(client, spec));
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
