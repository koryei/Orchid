import { z } from "zod";
import {
  ApiError,
  ContainerRegistryBuildClient,
  SDK_ENDPOINTS,
  type Run,
  type RunGetLogResult,
  type RunListResult,
  type RunRequest,
  type RunUpdateParameters,
  type SourceUploadDefinition,
  type Task,
  type TaskListResult,
  type TaskUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Container Registry build API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-containerregistry_build-2018-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Microsoft Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group to which the container registry belongs.");
const registryNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the container registry.");
const runIdSchema = z.string().min(1).describe("The run ID.");
const taskNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9-_]*$/)
  .describe("The name of the container registry task.");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  registryName: registryNameSchema,
} as const;

const scopeSchema = z.object(scopeShape).strict();

const runScopeSchema = z.object({ ...scopeShape, runId: runIdSchema }).strict();

const taskScopeSchema = z.object({ ...scopeShape, taskName: taskNameSchema }).strict();

const listRunsSchema = z
  .object({
    ...scopeShape,
    $filter: z
      .string()
      .optional()
      .describe(
        "The runs filter to apply on the operation. Arithmetic operators are not supported. The allowed string function is 'contains'."
      ),
    $top: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Limits the maximum number of runs to return."),
  })
  .strict();

const runUpdateSchema = z
  .object({
    ...scopeShape,
    runId: runIdSchema,
    body: z
      .object({ isArchiveEnabled: z.boolean().optional() })
      .strict()
      .describe("The run update properties."),
  })
  .strict();

const runRequestSchema = z
  .object({
    ...scopeShape,
    body: z
      .object({
        type: z.string().optional().describe("The type of the run request."),
        isArchiveEnabled: z.boolean().optional(),
      })
      .catchall(z.unknown())
      .describe("The parameters of a run that needs to be scheduled."),
  })
  .strict();

const taskUpdateSchema = z
  .object({
    ...scopeShape,
    taskName: taskNameSchema,
    body: z
      .object({
        tags: z.record(z.string()).optional(),
        properties: z.record(z.unknown()).optional(),
      })
      .strict()
      .describe("The parameters for updating a task."),
  })
  .strict();

const taskCreateSchema = z
  .object({
    ...scopeShape,
    taskName: taskNameSchema,
    body: z
      .object({
        location: z.string(),
        tags: z.record(z.string()).optional(),
        properties: z.record(z.unknown()).optional(),
      })
      .catchall(z.unknown())
      .describe("The parameters for creating a task."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ContainerRegistryBuildClient): readonly McpTool[] {
  return [
    {
      name: "registries_get_build_source_upload_url",
      description: "Get the upload location for the user to be able to upload the source.",
      ...endpoint("Registries_GetBuildSourceUploadUrl"),
      operationId: "Registries_GetBuildSourceUploadUrl",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(
          scopeSchema,
          input,
          async (parsed): Promise<SourceUploadDefinition> => client.getBuildSourceUploadUrl(parsed)
        ),
    },
    {
      name: "runs_list",
      description: "Gets all the runs for a registry.",
      ...endpoint("Runs_List"),
      operationId: "Runs_List",
      inputSchema: listRunsSchema,
      handler: (input) =>
        run(
          listRunsSchema,
          input,
          async (parsed): Promise<RunListResult> =>
            client.listRuns({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              $filter: parsed.$filter,
              $top: parsed.$top,
            })
        ),
    },
    {
      name: "runs_get",
      description: "Gets the detailed information for a given run.",
      ...endpoint("Runs_Get"),
      operationId: "Runs_Get",
      inputSchema: runScopeSchema,
      handler: (input) =>
        run(runScopeSchema, input, async (parsed): Promise<Run> => client.getRun(parsed)),
    },
    {
      name: "runs_update",
      description: "Patch the run properties.",
      ...endpoint("Runs_Update"),
      operationId: "Runs_Update",
      inputSchema: runUpdateSchema,
      handler: (input) =>
        run(runUpdateSchema, input, async (parsed): Promise<Run> => {
          const body: RunUpdateParameters = parsed.body;
          return client.updateRun(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              runId: parsed.runId,
            },
            body
          );
        }),
    },
    {
      name: "runs_cancel",
      description: "Cancel an existing run.",
      ...endpoint("Runs_Cancel"),
      operationId: "Runs_Cancel",
      inputSchema: runScopeSchema,
      handler: (input) =>
        run(runScopeSchema, input, async (parsed): Promise<null> => {
          await client.cancelRun(parsed);
          return null;
        }),
    },
    {
      name: "runs_get_log_sas_url",
      description: "Gets a link to download the run logs.",
      ...endpoint("Runs_GetLogSasUrl"),
      operationId: "Runs_GetLogSasUrl",
      inputSchema: runScopeSchema,
      handler: (input) =>
        run(
          runScopeSchema,
          input,
          async (parsed): Promise<RunGetLogResult> => client.getRunLogSasUrl(parsed)
        ),
    },
    {
      name: "registries_schedule_run",
      description: "Schedules a new run based on the request parameters and adds it to the run queue.",
      ...endpoint("Registries_ScheduleRun"),
      operationId: "Registries_ScheduleRun",
      inputSchema: runRequestSchema,
      handler: (input) =>
        run(runRequestSchema, input, async (parsed): Promise<Run> => {
          const body: RunRequest = parsed.body;
          return client.scheduleRun(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
            },
            body
          );
        }),
    },
    {
      name: "tasks_list",
      description: "Lists all the tasks for a specified container registry.",
      ...endpoint("Tasks_List"),
      operationId: "Tasks_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<TaskListResult> => client.listTasks(parsed)),
    },
    {
      name: "tasks_delete",
      description: "Deletes a specified task.",
      ...endpoint("Tasks_Delete"),
      operationId: "Tasks_Delete",
      inputSchema: taskScopeSchema,
      handler: (input) =>
        run(taskScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteTask(parsed);
          return null;
        }),
    },
    {
      name: "tasks_get",
      description: "Get the properties of a specified task.",
      ...endpoint("Tasks_Get"),
      operationId: "Tasks_Get",
      inputSchema: taskScopeSchema,
      handler: (input) =>
        run(taskScopeSchema, input, async (parsed): Promise<Task> => client.getTask(parsed)),
    },
    {
      name: "tasks_update",
      description: "Updates a task with the specified parameters.",
      ...endpoint("Tasks_Update"),
      operationId: "Tasks_Update",
      inputSchema: taskUpdateSchema,
      handler: (input) =>
        run(taskUpdateSchema, input, async (parsed): Promise<Task> => {
          const body: TaskUpdateParameters = parsed.body;
          return client.updateTask(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              taskName: parsed.taskName,
            },
            body
          );
        }),
    },
    {
      name: "tasks_create",
      description: "Creates a task for a container registry with the specified parameters.",
      ...endpoint("Tasks_Create"),
      operationId: "Tasks_Create",
      inputSchema: taskCreateSchema,
      handler: (input) =>
        run(taskCreateSchema, input, async (parsed): Promise<Task> => {
          const body: Task = parsed.body;
          return client.createTask(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              taskName: parsed.taskName,
            },
            body
          );
        }),
    },
    {
      name: "tasks_get_details",
      description: "Returns a task with extended information that includes all secrets.",
      ...endpoint("Tasks_GetDetails"),
      operationId: "Tasks_GetDetails",
      inputSchema: taskScopeSchema,
      handler: (input) =>
        run(taskScopeSchema, input, async (parsed): Promise<Task> => client.getTaskDetails(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ContainerRegistryBuildClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ContainerRegistryBuildClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ContainerRegistryBuildClient());
