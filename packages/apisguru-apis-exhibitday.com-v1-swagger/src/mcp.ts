import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonValue,
  type Params,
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

/** Semantic MCP server exposing every operation of the ExhibitDay API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-exhibitday.com-v1-swagger";
const SERVER_VERSION = "0.0.1";

const apiKey = z.string().min(1).optional().describe("ExhibitDay API key; defaults to the client's key");
const resourceId = z
  .union([z.number(), z.string().min(1)])
  .describe("Numeric id of the target record");
const dateOnly = z.string().min(1).describe("Date in YYYY-MM-DD format");
const flag = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .optional()
  .describe("Boolean flag, either true/false or the strings \"true\"/\"false\"");

const metadataFields = {
  integration_metadata_field_1: z.string().optional().describe("Integration metadata field 1"),
  integration_metadata_field_2: z.string().optional().describe("Integration metadata field 2"),
  integration_metadata_field_3: z.string().optional().describe("Integration metadata field 3"),
  integration_metadata_field_4: z.string().optional().describe("Integration metadata field 4"),
  integration_metadata_field_5: z.string().optional().describe("Integration metadata field 5"),
};

const eventListSchema = z
  .object({
    api_key: apiKey,
    filter_by_event_name_contains_text: z.string().optional().describe("Case-insensitive match on the event name"),
    filter_by_start_date_greater_than_or_equal_to: dateOnly.optional(),
    filter_by_start_date_smaller_than_or_equal_to: dateOnly.optional(),
    filter_by_end_date_greater_than_or_equal_to: dateOnly.optional(),
    filter_by_end_date_smaller_than_or_equal_to: dateOnly.optional(),
    filter_by_event_participation_type_id: z.union([z.number(), z.string()]).optional(),
    filter_by_event_format_id: z.union([z.number(), z.string()]).optional().describe("1 In-Person, 2 Virtual, 3 Hybrid"),
    filter_by_event_star_rating: z.union([z.number(), z.string()]).optional().describe("0, 1, 2 or 3"),
    filter_by_event_tag: z.string().optional(),
    filter_by_custom_event_field__custom_NNNNNN: z.string().optional().describe("Value of a custom event field"),
    filter_by_integration_metadata_field_1: z.string().optional(),
    filter_by_integration_metadata_field_2: z.string().optional(),
    filter_by_integration_metadata_field_3: z.string().optional(),
    filter_by_integration_metadata_field_4: z.string().optional(),
    filter_by_integration_metadata_field_5: z.string().optional(),
    hydrate_tasks: flag,
    hydrate_task_sections_list: flag,
    hydrate_custom_fields: flag,
  })
  .strict();

const eventCreateSchema = z
  .object({
    api_key: apiKey,
    name: z.string().min(1).describe("The name of the event"),
    start_date: dateOnly.describe("Event start date (YYYY-MM-DD), must be <= end date"),
    end_date: dateOnly.describe("Event end date (YYYY-MM-DD), must be >= start date"),
    format_id: z.union([z.number(), z.string()]).optional().describe("1 In-Person, 2 Virtual, 3 Hybrid"),
    participation_type_id: z.union([z.number(), z.string()]).optional().describe("1 Committed, 2 Considering, 3 Not Going"),
    ...metadataFields,
  })
  .strict();

const eventUpdateSchema = z
  .object({
    api_key: apiKey,
    id: resourceId,
    name: z.string().optional(),
    start_date: dateOnly.optional(),
    end_date: dateOnly.optional(),
    participation_type_id: z.union([z.number(), z.string()]).optional(),
    format_id: z.union([z.number(), z.string()]).optional(),
    star_rating: z.union([z.number(), z.string()]).optional(),
    website_url: z.string().optional(),
    venue_name: z.string().optional(),
    booth_size: z.union([z.number(), z.string()]).optional(),
    booth_number: z.union([z.number(), z.string()]).optional(),
    event_notes: z.string().optional(),
    booth_notes: z.string().optional(),
    budget_notes: z.string().optional(),
    roi_notes: z.string().optional(),
    budget_booth_reservation: z.union([z.number(), z.string()]).optional(),
    budget_booth_services: z.union([z.number(), z.string()]).optional(),
    budget_attendee_registrations: z.union([z.number(), z.string()]).optional(),
    budget_travel: z.union([z.number(), z.string()]).optional(),
    budget_giveaways: z.union([z.number(), z.string()]).optional(),
    budget_shipments: z.union([z.number(), z.string()]).optional(),
    budget_misc_expenses: z.union([z.number(), z.string()]).optional(),
    budget_sponsorships: z.union([z.number(), z.string()]).optional(),
    roi_num_leads: z.union([z.number(), z.string()]).optional(),
    roi_num_impressions_booth: z.union([z.number(), z.string()]).optional(),
    roi_num_impressions_sponsorships: z.union([z.number(), z.string()]).optional(),
    roi_num_impressions_media: z.union([z.number(), z.string()]).optional(),
    roi_num_meetings_existing_customers: z.union([z.number(), z.string()]).optional(),
    roi_num_meetings_new_customers: z.union([z.number(), z.string()]).optional(),
    roi_amount_actual_sales: z.union([z.number(), z.string()]).optional(),
    roi_amount_potential_sales: z.union([z.number(), z.string()]).optional(),
    ...metadataFields,
  })
  .strict();

const idOnlySchema = z.object({ api_key: apiKey, id: resourceId }).strict();

const eventInfoSchema = z.object({ api_key: apiKey, id: resourceId }).strict();

const eventCostsSchema = z
  .object({
    api_key: apiKey,
    filter_by_event_id: z.union([z.number(), z.string()]).optional(),
    filter_by_event_start_date_greater_than_or_equal_to: dateOnly.optional(),
    filter_by_event_start_date_smaller_than_or_equal_to: dateOnly.optional(),
    filter_by_event_end_date_greater_than_or_equal_to: dateOnly.optional(),
    filter_by_event_end_date_smaller_than_or_equal_to: dateOnly.optional(),
  })
  .strict();

const miscExpensesSchema = z
  .object({
    api_key: apiKey,
    budget_year: z.union([z.number(), z.string()]).optional().describe("Budget year, e.g. 2023"),
  })
  .strict();

const keyOnlySchema = z.object({ api_key: apiKey }).strict();

const taskListSchema = z
  .object({
    api_key: apiKey,
    filter_by_event_id: z.union([z.number(), z.string()]).optional(),
    filter_by_general_tasks_only: z.union([z.number(), z.string()]).optional().describe("1 or true for general tasks only"),
    filter_by_incomplete_only: flag,
    filter_by_completed_only: flag,
    filter_by_no_due_date: flag,
    filter_by_due_date_greater_than_or_equal_to: dateOnly.optional(),
    filter_by_due_date_smaller_than_or_equal_to: dateOnly.optional(),
    filter_by_has_assignee: flag,
    filter_by_assignee_user_id: z.string().optional().describe("User id, or \"null\" for unassigned tasks"),
    filter_by_task_name_contains_text: z.string().optional(),
    filter_by_integration_metadata_field_1: z.string().optional(),
    filter_by_integration_metadata_field_2: z.string().optional(),
    filter_by_integration_metadata_field_3: z.string().optional(),
    filter_by_integration_metadata_field_4: z.string().optional(),
    filter_by_integration_metadata_field_5: z.string().optional(),
    hydrate_task_comments: flag,
  })
  .strict();

const taskCreateSchema = z
  .object({
    api_key: apiKey,
    name: z.string().min(1).describe("The name / short description of the task"),
    event_id: z.union([z.number(), z.string()]).optional(),
    task_section_id: z.union([z.number(), z.string()]).optional(),
    is_completed: flag,
    due_date: dateOnly.optional(),
    assignee_user_id: z.string().optional(),
    details: z.string().optional(),
    ...metadataFields,
  })
  .strict();

const taskUpdateSchema = z
  .object({
    api_key: apiKey,
    id: resourceId,
    name: z.string().optional(),
    task_section_id: z.union([z.number(), z.string()]).optional(),
    is_completed: flag,
    due_date: dateOnly.optional(),
    assignee_user_id: z.string().optional(),
    details: z.string().optional(),
    ...metadataFields,
  })
  .strict();

const taskCommentCreateSchema = z
  .object({
    api_key: apiKey,
    task_id: z.union([z.number(), z.string()]).describe("Id of the task receiving the comment"),
    comment: z.string().min(1).describe("Plain-text comment body"),
  })
  .strict();

const taskCommentUpdateSchema = z
  .object({
    api_key: apiKey,
    id: resourceId,
    comment: z.string().min(1).describe("Replacement plain-text comment body"),
  })
  .strict();

const taskCommentListSchema = z
  .object({
    api_key: apiKey,
    filter_by_event_id: z.union([z.number(), z.string()]).optional(),
    filter_by_task_id: z.union([z.number(), z.string()]).optional(),
    hydrate_task: flag,
  })
  .strict();

function textResult(data: JsonValue): McpToolResult {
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<JsonValue>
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

function toParams(value: object): Params {
  return value as Params;
}

function makeTool<Schema extends z.ZodTypeAny>(spec: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (input: z.infer<Schema>) => Promise<JsonValue>;
}): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, spec.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "get_swagger_document",
      description: "Fetch the ExhibitDay API's own Swagger document from GET /api/docs/Swagger.",
      method: "GET",
      path: "/api/docs/Swagger",
      operationId: "Swagger_Get",
      inputSchema: z.object({}).strict(),
      execute: () => client.getSwaggerDoc(),
    }),
    makeTool({
      name: "list_events",
      description:
        "Retrieve events from GET /v1/events/ with optional name, date, participation type, format, star rating, tag, custom field and integration metadata filters; optionally hydrate tasks, task sections and custom fields.",
      method: "GET",
      path: "/v1/events/",
      operationId: "events__0_get",
      inputSchema: eventListSchema,
      execute: (input) => client.listEvents(toParams(input)),
    }),
    makeTool({
      name: "create_event",
      description: "Add an event via POST /v1/events/ with a name, start date, end date and optional format and participation type.",
      method: "POST",
      path: "/v1/events/",
      operationId: "events__1_post",
      inputSchema: eventCreateSchema,
      execute: (input) => client.createEvent(toParams(input)),
    }),
    makeTool({
      name: "update_event",
      description:
        "Update an event via PATCH /v1/events/ by id: name, dates, format, participation type, star rating, booth, notes, budget and ROI fields.",
      method: "PATCH",
      path: "/v1/events/",
      operationId: "events__2_patch",
      inputSchema: eventUpdateSchema,
      execute: (input) => client.updateEvent(toParams(input)),
    }),
    makeTool({
      name: "delete_event",
      description: "Delete an event by id via DELETE /v1/events/.",
      method: "DELETE",
      path: "/v1/events/",
      operationId: "events__3_delete",
      inputSchema: idOnlySchema,
      execute: (input) => client.deleteEvent(toParams(input)),
    }),
    makeTool({
      name: "get_event_info",
      description: "Retrieve a single event by id from GET /v1/events/info.",
      method: "GET",
      path: "/v1/events/info",
      operationId: "events_info_0_get",
      inputSchema: eventInfoSchema,
      execute: (input) => client.getEventInfo(toParams(input)),
    }),
    makeTool({
      name: "list_event_costs",
      description: "Retrieve event costs from GET /v1/financials/event_costs, filtered by event id or event date range.",
      method: "GET",
      path: "/v1/financials/event_costs",
      operationId: "financials_event_costs_0_get",
      inputSchema: eventCostsSchema,
      execute: (input) => client.listEventCosts(toParams(input)),
    }),
    makeTool({
      name: "list_misc_annual_expense_costs",
      description: "Retrieve miscellaneous annual expense costs from GET /v1/financials/misc_annual_expense_costs for a budget year.",
      method: "GET",
      path: "/v1/financials/misc_annual_expense_costs",
      operationId: "financials_misc_annual_expense_costs_0_get",
      inputSchema: miscExpensesSchema,
      execute: (input) => client.listMiscAnnualExpenseCosts(toParams(input)),
    }),
    makeTool({
      name: "list_event_cost_types",
      description: "List the available event cost types from GET /v1/references/event_cost_types.",
      method: "GET",
      path: "/v1/references/event_cost_types",
      operationId: "references_event_cost_types_0_get",
      inputSchema: keyOnlySchema,
      execute: (input) => client.listEventCostTypes(toParams(input)),
    }),
    makeTool({
      name: "list_event_custom_fields",
      description: "List the custom event fields configured in the workspace from GET /v1/references/event_custom_fields.",
      method: "GET",
      path: "/v1/references/event_custom_fields",
      operationId: "references_event_custom_fields_0_get",
      inputSchema: keyOnlySchema,
      execute: (input) => client.listEventCustomFields(toParams(input)),
    }),
    makeTool({
      name: "list_event_participation_types",
      description: "List event participation types (and their ids) from GET /v1/references/event_participation_types.",
      method: "GET",
      path: "/v1/references/event_participation_types",
      operationId: "references_event_participation_types_0_get",
      inputSchema: keyOnlySchema,
      execute: (input) => client.listEventParticipationTypes(toParams(input)),
    }),
    makeTool({
      name: "list_event_tags",
      description: "List the event tags used in the workspace from GET /v1/references/event_tags.",
      method: "GET",
      path: "/v1/references/event_tags",
      operationId: "references_event_tags_0_get",
      inputSchema: keyOnlySchema,
      execute: (input) => client.listEventTags(toParams(input)),
    }),
    makeTool({
      name: "list_users_and_resources",
      description: "List workspace users and resources from GET /v1/references/users_and_resources, including user ids usable as task assignees.",
      method: "GET",
      path: "/v1/references/users_and_resources",
      operationId: "references_users_and_resources_0_get",
      inputSchema: keyOnlySchema,
      execute: (input) => client.listUsersAndResources(toParams(input)),
    }),
    makeTool({
      name: "list_tasks",
      description:
        "Retrieve tasks from GET /v1/tasks/ filtered by event, completion state, due date, assignee, name text and integration metadata; optionally hydrate comments.",
      method: "GET",
      path: "/v1/tasks/",
      operationId: "tasks__0_get",
      inputSchema: taskListSchema,
      execute: (input) => client.listTasks(toParams(input)),
    }),
    makeTool({
      name: "create_task",
      description: "Add a task via POST /v1/tasks/, optionally attached to an event and section, with due date, assignee, details and metadata.",
      method: "POST",
      path: "/v1/tasks/",
      operationId: "tasks__1_post",
      inputSchema: taskCreateSchema,
      execute: (input) => client.createTask(toParams(input)),
    }),
    makeTool({
      name: "update_task",
      description: "Update a task via PATCH /v1/tasks/ by id: name, section, completion, due date, assignee, details and metadata.",
      method: "PATCH",
      path: "/v1/tasks/",
      operationId: "tasks__2_patch",
      inputSchema: taskUpdateSchema,
      execute: (input) => client.updateTask(toParams(input)),
    }),
    makeTool({
      name: "delete_task",
      description: "Delete a task by id via DELETE /v1/tasks/.",
      method: "DELETE",
      path: "/v1/tasks/",
      operationId: "tasks__3_delete",
      inputSchema: idOnlySchema,
      execute: (input) => client.deleteTask(toParams(input)),
    }),
    makeTool({
      name: "get_task_comment",
      description: "Retrieve a single task comment by id from GET /v1/tasks/comment.",
      method: "GET",
      path: "/v1/tasks/comment",
      operationId: "tasks_comment_0_get",
      inputSchema: idOnlySchema,
      execute: (input) => client.getTaskComment(toParams(input)),
    }),
    makeTool({
      name: "create_task_comment",
      description: "Add a plain-text comment to a task via POST /v1/tasks/comment.",
      method: "POST",
      path: "/v1/tasks/comment",
      operationId: "tasks_comment_1_post",
      inputSchema: taskCommentCreateSchema,
      execute: (input) => client.createTaskComment(toParams(input)),
    }),
    makeTool({
      name: "update_task_comment",
      description: "Replace the text of a task comment via PATCH /v1/tasks/comment.",
      method: "PATCH",
      path: "/v1/tasks/comment",
      operationId: "tasks_comment_2_patch",
      inputSchema: taskCommentUpdateSchema,
      execute: (input) => client.updateTaskComment(toParams(input)),
    }),
    makeTool({
      name: "delete_task_comment",
      description: "Delete a task comment by id via DELETE /v1/tasks/comment.",
      method: "DELETE",
      path: "/v1/tasks/comment",
      operationId: "tasks_comment_3_delete",
      inputSchema: idOnlySchema,
      execute: (input) => client.deleteTaskComment(toParams(input)),
    }),
    makeTool({
      name: "list_task_comments",
      description: "Retrieve task comments from GET /v1/tasks/comments filtered by event or task, optionally hydrating the task.",
      method: "GET",
      path: "/v1/tasks/comments",
      operationId: "tasks_comments_0_get",
      inputSchema: taskCommentListSchema,
      execute: (input) => client.listTaskComments(toParams(input)),
    }),
    makeTool({
      name: "get_task_info",
      description: "Retrieve a single task by id from GET /v1/tasks/info.",
      method: "GET",
      path: "/v1/tasks/info",
      operationId: "tasks_info_0_get",
      inputSchema: idOnlySchema,
      execute: (input) => client.getTaskInfo(toParams(input)),
    }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
