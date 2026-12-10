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

/** Semantic MCP server exposing every operation of the Google Cloud Batch API v1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-batch-v1-openapi";
const SERVER_VERSION = "0.0.1";

const jsonObjectSchema = z.record(z.string(), z.unknown());

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return response with indentations and line breaks"),
  quotaUser: z.string().min(1).optional().describe("Quota user identifier"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
};

const getOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource"),
    ...commonFields,
  })
  .strict();

const deleteOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to be deleted"),
    reason: z.string().optional().describe("Reason for this deletion"),
    requestId: z.string().optional().describe("Unique request ID to make the request idempotent"),
    ...commonFields,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: z.string().min(1).describe("The resource that owns the locations collection"),
    filter: z.string().optional().describe("Filter narrowing results, e.g. displayName=tokyo"),
    pageSize: z.number().int().optional().describe("Maximum number of results to return"),
    pageToken: z.string().optional().describe("Page token from a previous response"),
    ...commonFields,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation's parent resource"),
    filter: z.string().optional().describe("The standard list filter"),
    pageSize: z.number().int().optional().describe("The standard list page size"),
    pageToken: z.string().optional().describe("The standard list page token"),
    ...commonFields,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to be cancelled"),
    body: jsonObjectSchema.optional().describe("CancelOperationRequest payload"),
    ...commonFields,
  })
  .strict();

const listJobsSchema = z
  .object({
    parent: z.string().min(1).describe('Parent path, e.g. "projects/p/locations/us-central1"'),
    filter: z.string().optional().describe("List filter"),
    orderBy: z.string().optional().describe('Sort order: "name", "name desc", "create_time" or "create_time desc"'),
    pageSize: z.number().int().optional().describe("Page size"),
    pageToken: z.string().optional().describe("Page token"),
    ...commonFields,
  })
  .strict();

const createJobSchema = z
  .object({
    parent: z.string().min(1).describe('Parent resource name: "projects/{project}/locations/{location}"'),
    job: jsonObjectSchema.optional().describe("Job resource to create"),
    jobId: z.string().max(63).optional().describe("Unique job ID within the parent scope"),
    requestId: z.string().optional().describe("Unique request ID to make the request idempotent"),
    ...commonFields,
  })
  .strict();

const reportAgentStateSchema = z
  .object({
    parent: z.string().min(1).describe("Format: projects/{project}/locations/{location}"),
    body: jsonObjectSchema.optional().describe("ReportAgentStateRequest payload"),
    ...commonFields,
  })
  .strict();

const listTasksSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe('TaskGroup name: "projects/{project}/locations/{location}/jobs/{job}/taskGroups/{task_group}"'),
    filter: z.string().optional().describe("Task filter, e.g. State=RUNNING"),
    pageSize: z.number().int().optional().describe("Page size"),
    pageToken: z.string().optional().describe("Page token"),
    ...commonFields,
  })
  .strict();

/** Shape of the query parameters shared by every operation. */
type CommonFields = Omit<z.infer<typeof getOperationSchema>, "name">;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

function common(input: CommonFields): CommonFields {
  return {
    xgafv: input.xgafv,
    accessToken: input.accessToken,
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauthToken: input.oauthToken,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    uploadType: input.uploadType,
    uploadProtocol: input.uploadProtocol,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_operation",
      description: "Get the latest state of a long-running operation (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "batch.projects.locations.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed) => client.getOperation(parsed.name, common(parsed))),
    },
    {
      name: "delete_operation",
      description: "Delete a long-running operation (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "batch.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed) =>
          client.deleteOperation(parsed.name, {
            ...common(parsed),
            reason: parsed.reason,
            requestId: parsed.requestId,
          })
        ),
    },
    {
      name: "list_locations",
      description: "List information about the supported locations for this service (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "batch.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) =>
          client.listLocations(parsed.name, {
            ...common(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "list_operations",
      description: "List operations matching the specified filter (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "batch.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations(parsed.name, {
            ...common(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "cancel_operation",
      description: "Start asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "batch.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(parsed.name, parsed.body ?? {}, common(parsed))
        ),
    },
    {
      name: "list_jobs",
      description: "List all Jobs for a project within a region (GET /v1/{parent}/jobs).",
      method: "GET",
      path: "/v1/{parent}/jobs",
      operationId: "batch.projects.locations.jobs.list",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(listJobsSchema, input, async (parsed) =>
          client.listJobs(parsed.parent, {
            ...common(parsed),
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_job",
      description: "Create a Job in a project location (POST /v1/{parent}/jobs).",
      method: "POST",
      path: "/v1/{parent}/jobs",
      operationId: "batch.projects.locations.jobs.create",
      inputSchema: createJobSchema,
      handler: (input) =>
        run(createJobSchema, input, async (parsed) =>
          client.createJob(parsed.parent, parsed.job ?? {}, {
            ...common(parsed),
            jobId: parsed.jobId,
            requestId: parsed.requestId,
          })
        ),
    },
    {
      name: "report_agent_state",
      description: "Report agent state such as status and task information (POST /v1/{parent}/state:report).",
      method: "POST",
      path: "/v1/{parent}/state:report",
      operationId: "batch.projects.locations.state.report",
      inputSchema: reportAgentStateSchema,
      handler: (input) =>
        run(reportAgentStateSchema, input, async (parsed) =>
          client.reportAgentState(parsed.parent, parsed.body ?? {}, common(parsed))
        ),
    },
    {
      name: "list_tasks",
      description: "List Tasks associated with a job (GET /v1/{parent}/tasks).",
      method: "GET",
      path: "/v1/{parent}/tasks",
      operationId: "batch.projects.locations.jobs.taskGroups.tasks.list",
      inputSchema: listTasksSchema,
      handler: (input) =>
        run(listTasksSchema, input, async (parsed) =>
          client.listTasks(parsed.parent, {
            ...common(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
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
