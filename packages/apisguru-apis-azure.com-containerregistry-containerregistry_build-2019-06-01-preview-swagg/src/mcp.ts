import { z } from "zod";
import {
  MAX_JSON_DEPTH,
  OrchidClient,
  UnsafeInputError,
  redactSecrets,
  type ClientOptions,
  type Run,
  type RunGetLogResult,
  type RunListResult,
  type RunRequest,
  type RunUpdateParameters,
  type SourceUploadDefinition,
  type Task,
  type TaskListResult,
  type TaskRun,
  type TaskRunListResult,
  type TaskRunUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Container Registry Build API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-containerregistry_build-2019-06-01-preview-swagg";
const SERVER_VERSION = "2019-06-01-preview";

const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const NO_CONTROL_CHARS = /^[^\u0000-\u001f\u007f]*$/;

/**
 * Length-capped string that rejects control characters (CR/LF/NUL) before any
 * expensive check runs, so hostile input can never reach a backtracking regex.
 */
const safeString = (max: number): z.ZodString =>
  z
    .string()
    .max(max)
    .regex(NO_CONTROL_CHARS, { message: "String must not contain control characters" });

const subscriptionId = safeString(64)
  .min(1)
  .optional()
  .describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = safeString(90).min(1).describe("The resource group that owns the container registry");
const registryName = safeString(50)
  .min(5)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("The container registry name (alphanumeric, 5-50 chars)");
const runId = safeString(128).min(1).describe("The run id");
const taskRunName = safeString(128).min(1).describe("The task run name");
const taskName = safeString(50)
  .min(5)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The container registry task name");

const scope = { subscriptionId, resourceGroupName, registryName };
const taskScope = { ...scope, taskName };
const taskRunScope = { ...scope, taskRunName };

const platform = z
  .object({
    architecture: z.enum(["amd64", "x86", "386", "arm", "arm64"]).optional(),
    os: z.enum(["Windows", "Linux"]),
    variant: z.enum(["v6", "v7", "v8"]).optional(),
  })
  .strict();

const argument = z
  .object({
    isSecret: z.boolean().optional(),
    name: safeString(1024),
    value: safeString(65536),
  })
  .strict();

const setValue = z
  .object({
    isSecret: z.boolean().optional(),
    name: safeString(1024),
    value: safeString(65536),
  })
  .strict();

const runRequest = z
  .object({
    isArchiveEnabled: z.boolean().optional(),
    type: safeString(64)
      .min(1)
      .describe("Run request discriminator, e.g. DockerBuildRequest or EncodedTaskRunRequest"),
    agentConfiguration: z.object({ cpu: z.number().int().min(1).max(64).optional() }).strict().optional(),
    arguments: z.array(argument).max(256).optional(),
    credentials: z
      .object({
        customRegistries: z.record(safeString(253), z.object({}).strict()).optional(),
        sourceRegistry: z.object({ loginMode: z.enum(["None", "Default"]).optional() }).strict().optional(),
      })
      .strict()
      .optional(),
    dockerFilePath: safeString(4096).optional(),
    encodedTaskContent: safeString(1_048_576).optional(),
    encodedValuesContent: safeString(1_048_576).optional(),
    imageNames: z.array(safeString(512)).max(64).optional(),
    isPushEnabled: z.boolean().optional(),
    noCache: z.boolean().optional(),
    platform: platform.optional(),
    sourceLocation: safeString(4096).optional(),
    target: safeString(512).optional(),
    taskFilePath: safeString(4096).optional(),
    taskId: safeString(512).optional(),
    timeout: z.number().int().min(300).max(28800).optional(),
    values: z.array(setValue).max(256).optional(),
    valuesFilePath: safeString(4096).optional(),
    overrideTaskStepProperties: z
      .object({
        arguments: z.array(argument).max(256).optional(),
        contextPath: safeString(4096).optional(),
        file: safeString(4096).optional(),
        target: safeString(512).optional(),
        updateTriggerToken: safeString(4096).optional(),
        values: z.array(setValue).max(256).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const runUpdateParameters = z.object({ isArchiveEnabled: z.boolean().optional() }).strict();

const identityProperties = z
  .object({
    principalId: safeString(128).optional(),
    tenantId: safeString(128).optional(),
    type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]).optional(),
    userAssignedIdentities: z
      .record(
        safeString(1024),
        z.object({ clientId: safeString(128).optional(), principalId: safeString(128).optional() }).strict()
      )
      .optional(),
  })
  .strict();

const task = z
  .object({
    id: safeString(1024).optional(),
    name: safeString(256).optional(),
    type: safeString(256).optional(),
    location: safeString(64).min(1),
    tags: z.record(safeString(512), safeString(512)).optional(),
    identity: identityProperties.optional(),
    properties: z
      .object({
        agentConfiguration: z.object({ cpu: z.number().int().min(1).max(64).optional() }).strict().optional(),
        creationDate: safeString(64).optional(),
        platform,
        provisioningState: z
          .enum(["Creating", "Updating", "Deleting", "Succeeded", "Failed", "Canceled"])
          .optional(),
        status: z.enum(["Disabled", "Enabled"]).optional(),
        step: z
          .object({
            baseImageDependencies: z
              .array(
                z
                  .object({
                    digest: safeString(256).optional(),
                    registry: safeString(256).optional(),
                    repository: safeString(256).optional(),
                    tag: safeString(256).optional(),
                    type: z.enum(["BuildTime", "RunTime"]).optional(),
                  })
                  .strict()
              )
              .max(64)
              .optional(),
            contextAccessToken: safeString(8192).optional(),
            contextPath: safeString(4096).optional(),
            type: z.enum(["Docker", "FileTask", "EncodedTask"]),
            arguments: z.array(argument).max(256).optional(),
            dockerFilePath: safeString(4096).optional(),
            imageNames: z.array(safeString(512)).max(64).optional(),
            isPushEnabled: z.boolean().optional(),
            noCache: z.boolean().optional(),
            target: safeString(512).optional(),
            taskFilePath: safeString(4096).optional(),
            values: z.array(setValue).max(256).optional(),
            valuesFilePath: safeString(4096).optional(),
            encodedTaskContent: safeString(1_048_576).optional(),
            encodedValuesContent: safeString(1_048_576).optional(),
          })
          .strict(),
        timeout: z.number().int().min(300).max(28800).optional(),
        trigger: z
          .object({
            baseImageTrigger: z
              .object({
                baseImageTriggerType: z.enum(["All", "Runtime"]),
                name: safeString(128),
                status: z.enum(["Disabled", "Enabled"]).optional(),
                updateTriggerEndpoint: safeString(2048).optional(),
                updateTriggerPayloadType: z.enum(["Default", "Token"]).optional(),
              })
              .strict()
              .optional(),
            sourceTriggers: z
              .array(
                z
                  .object({
                    name: safeString(128),
                    status: z.enum(["Disabled", "Enabled"]).optional(),
                    sourceTriggerEvents: z.array(z.enum(["commit", "pullrequest"])).max(8),
                    sourceRepository: z
                      .object({
                        branch: safeString(256).optional(),
                        repositoryUrl: safeString(2048),
                        sourceControlType: z.enum(["Github", "VisualStudioTeamService"]),
                      })
                      .strict(),
                  })
                  .strict()
              )
              .max(64)
              .optional(),
            timerTriggers: z
              .array(
                z
                  .object({
                    name: safeString(128),
                    schedule: safeString(256),
                    status: z.enum(["Disabled", "Enabled"]).optional(),
                  })
                  .strict()
              )
              .max(64)
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const taskUpdateParameters = z
  .object({
    identity: identityProperties.optional(),
    tags: z.record(safeString(512), safeString(512)).optional(),
    properties: z
      .object({
        agentConfiguration: z.object({ cpu: z.number().int().min(1).max(64).optional() }).strict().optional(),
        platform: z
          .object({
            architecture: z.enum(["amd64", "x86", "386", "arm", "arm64"]).optional(),
            os: z.enum(["Windows", "Linux"]).optional(),
            variant: z.enum(["v6", "v7", "v8"]).optional(),
          })
          .strict()
          .optional(),
        status: z.enum(["Disabled", "Enabled"]).optional(),
        timeout: z.number().int().min(300).max(28800).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const taskRun = z
  .object({
    id: safeString(1024).optional(),
    name: safeString(256).optional(),
    type: safeString(256).optional(),
    location: safeString(64).min(1),
    tags: z.record(safeString(512), safeString(512)).optional(),
    identity: identityProperties.optional(),
    properties: z
      .object({
        forceUpdateTag: safeString(256).optional(),
        runRequest: runRequest.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const taskRunUpdateParameters = z
  .object({
    identity: identityProperties.optional(),
    tags: z.record(safeString(512), safeString(512)).optional(),
    properties: z
      .object({
        forceUpdateTag: safeString(256).optional(),
        runRequest: runRequest.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const scopeSchema = z.object(scope).strict();
const runScopeSchema = z.object({ ...scope, runId }).strict();
const taskScopeSchema = z.object(taskScope).strict();
const taskRunScopeSchema = z.object(taskRunScope).strict();
const runsListSchema = z
  .object({
    ...scope,
    filter: safeString(2048)
      .optional()
      .describe("OData filter, e.g. contains(task, 'myTask'); logical operators except Not/Has/All are allowed"),
    top: z.number().int().positive().max(1000).optional().describe("Maximum number of runs to return"),
  })
  .strict();
const scheduleRunSchema = z.object({ ...scope, body: runRequest }).strict();
const runUpdateSchema = z.object({ ...scope, runId, body: runUpdateParameters }).strict();
const taskRunCreateSchema = z.object({ ...scope, taskRunName, body: taskRun }).strict();
const taskRunUpdateSchema = z.object({ ...scope, taskRunName, body: taskRunUpdateParameters }).strict();
const taskCreateSchema = z.object({ ...scope, taskName, body: task }).strict();
const taskUpdateSchema = z.object({ ...scope, taskName, body: taskUpdateParameters }).strict();

/** Reject prototype-polluting keys and over-deep nesting in untrusted MCP input. */
function assertSafeInput(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new UnsafeInputError("Input exceeds maximum nesting depth");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeInput(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new UnsafeInputError(`Prototype pollution vector rejected: ${key}`);
      }
      assertSafeInput((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? redactSecrets(error.message) : "Unknown error";
  const status = error && typeof error === "object" && "status" in error ? Number(error.status) : 0;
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
    assertSafeInput(input);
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
      name: "registries_get_build_source_upload_url",
      description: "Get the upload location so the caller can upload build source for a container registry.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/listBuildSourceUploadUrl",
      operationId: "Registries_GetBuildSourceUploadUrl",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<SourceUploadDefinition> =>
          client.registriesGetBuildSourceUploadUrl(parsed)
        ),
    },
    {
      name: "runs_list",
      description: "List all runs of a container registry, optionally filtered and paged.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/runs",
      operationId: "Runs_List",
      inputSchema: runsListSchema,
      handler: (input) =>
        run(runsListSchema, input, async (parsed): Promise<RunListResult> =>
          client.runsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            registryName: parsed.registryName,
            filter: parsed.filter,
            top: parsed.top,
          })
        ),
    },
    {
      name: "runs_get",
      description: "Get the detailed information for a given run.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/runs/{runId}",
      operationId: "Runs_Get",
      inputSchema: runScopeSchema,
      handler: (input) =>
        run(runScopeSchema, input, async (parsed): Promise<Run> => client.runsGet(parsed, parsed.runId)),
    },
    {
      name: "runs_update",
      description: "Patch the run properties, such as the archive flag.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/runs/{runId}",
      operationId: "Runs_Update",
      inputSchema: runUpdateSchema,
      handler: (input) =>
        run(runUpdateSchema, input, async (parsed): Promise<Run> =>
          client.runsUpdate(parsed, parsed.runId, parsed.body as RunUpdateParameters)
        ),
    },
    {
      name: "runs_cancel",
      description: "Cancel an existing run.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/runs/{runId}/cancel",
      operationId: "Runs_Cancel",
      inputSchema: runScopeSchema,
      handler: (input) =>
        run(runScopeSchema, input, async (parsed): Promise<void> => {
          await client.runsCancel(parsed, parsed.runId);
        }),
    },
    {
      name: "runs_get_log_sas_url",
      description: "Get a link to download the logs of a run.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/runs/{runId}/listLogSasUrl",
      operationId: "Runs_GetLogSasUrl",
      inputSchema: runScopeSchema,
      handler: (input) =>
        run(runScopeSchema, input, async (parsed): Promise<RunGetLogResult> =>
          client.runsGetLogSasUrl(parsed, parsed.runId)
        ),
    },
    {
      name: "registries_schedule_run",
      description: "Schedule a new run based on the request parameters and add it to the run queue.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/scheduleRun",
      operationId: "Registries_ScheduleRun",
      inputSchema: scheduleRunSchema,
      handler: (input) =>
        run(scheduleRunSchema, input, async (parsed): Promise<Run> =>
          client.registriesScheduleRun(parsed, parsed.body as RunRequest)
        ),
    },
    {
      name: "task_runs_list",
      description: "List all the task runs for a specified container registry.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/taskRuns",
      operationId: "TaskRuns_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<TaskRunListResult> => client.taskRunsList(parsed)),
    },
    {
      name: "task_runs_delete",
      description: "Delete a specified task run resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/taskRuns/{taskRunName}",
      operationId: "TaskRuns_Delete",
      inputSchema: taskRunScopeSchema,
      handler: (input) =>
        run(taskRunScopeSchema, input, async (parsed): Promise<void> => {
          await client.taskRunsDelete(parsed, parsed.taskRunName);
        }),
    },
    {
      name: "task_runs_get",
      description: "Get the detailed information for a given task run.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/taskRuns/{taskRunName}",
      operationId: "TaskRuns_Get",
      inputSchema: taskRunScopeSchema,
      handler: (input) =>
        run(taskRunScopeSchema, input, async (parsed): Promise<TaskRun> =>
          client.taskRunsGet(parsed, parsed.taskRunName)
        ),
    },
    {
      name: "task_runs_update",
      description: "Update a task run with the specified parameters.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/taskRuns/{taskRunName}",
      operationId: "TaskRuns_Update",
      inputSchema: taskRunUpdateSchema,
      handler: (input) =>
        run(taskRunUpdateSchema, input, async (parsed): Promise<TaskRun> =>
          client.taskRunsUpdate(parsed, parsed.taskRunName, parsed.body as TaskRunUpdateParameters)
        ),
    },
    {
      name: "task_runs_create",
      description: "Create a task run for a container registry with the specified parameters.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/taskRuns/{taskRunName}",
      operationId: "TaskRuns_Create",
      inputSchema: taskRunCreateSchema,
      handler: (input) =>
        run(taskRunCreateSchema, input, async (parsed): Promise<TaskRun> =>
          client.taskRunsCreate(parsed, parsed.taskRunName, parsed.body as TaskRun)
        ),
    },
    {
      name: "tasks_list",
      description: "List all the tasks for a specified container registry.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks",
      operationId: "Tasks_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<TaskListResult> => client.tasksList(parsed)),
    },
    {
      name: "tasks_delete",
      description: "Delete a specified task.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks/{taskName}",
      operationId: "Tasks_Delete",
      inputSchema: taskScopeSchema,
      handler: (input) =>
        run(taskScopeSchema, input, async (parsed): Promise<void> => {
          await client.tasksDelete(parsed, parsed.taskName);
        }),
    },
    {
      name: "tasks_get",
      description: "Get the properties of a specified task.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks/{taskName}",
      operationId: "Tasks_Get",
      inputSchema: taskScopeSchema,
      handler: (input) =>
        run(taskScopeSchema, input, async (parsed): Promise<Task> => client.tasksGet(parsed, parsed.taskName)),
    },
    {
      name: "tasks_update",
      description: "Update a task with the specified parameters.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks/{taskName}",
      operationId: "Tasks_Update",
      inputSchema: taskUpdateSchema,
      handler: (input) =>
        run(taskUpdateSchema, input, async (parsed): Promise<Task> =>
          client.tasksUpdate(parsed, parsed.taskName, parsed.body as TaskUpdateParameters)
        ),
    },
    {
      name: "tasks_create",
      description: "Create a task for a container registry with the specified parameters.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks/{taskName}",
      operationId: "Tasks_Create",
      inputSchema: taskCreateSchema,
      handler: (input) =>
        run(taskCreateSchema, input, async (parsed): Promise<Task> =>
          client.tasksCreate(parsed, parsed.taskName, parsed.body as Task)
        ),
    },
    {
      name: "tasks_get_details",
      description: "Return a task with extended information that includes all secrets.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}/tasks/{taskName}/listDetails",
      operationId: "Tasks_GetDetails",
      inputSchema: taskScopeSchema,
      handler: (input) =>
        run(taskScopeSchema, input, async (parsed): Promise<Task> => client.tasksGetDetails(parsed, parsed.taskName)),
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
