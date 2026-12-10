import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Run,
  type RunGetLogResult,
  type RunListResult,
  type SourceUploadDefinition,
  type Task,
  type TaskListResult,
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

/** Semantic MCP server exposing every operation of the Azure Container Registry Build API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-containerregistry_build-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const REGISTRY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ContainerRegistry/registries/{registryName}";
const RUN_PATH = `${REGISTRY_PATH}/runs/{runId}`;
const TASK_PATH = `${REGISTRY_PATH}/tasks/{taskName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01");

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
  .regex(/^[a-zA-Z0-9]*$/, "registry name must be alphanumeric")
  .describe("The name of the container registry.");

const runIdSchema = z.string().min(1).describe("The run ID.");

const taskNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9-_]*$/, "task name must be alphanumeric with dashes or underscores")
  .describe("The name of the container registry task.");

const registryScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  registryName: registryNameSchema,
  apiVersion: apiVersionSchema,
};

const runScopeShape = { ...registryScopeShape, runId: runIdSchema };
const taskScopeShape = { ...registryScopeShape, taskName: taskNameSchema };

const registryScopeSchema = z.object(registryScopeShape).strict();
const runScopeSchema = z.object(runScopeShape).strict();
const taskScopeSchema = z.object(taskScopeShape).strict();

const runsListSchema = z
  .object({
    ...registryScopeShape,
    filter: z
      .string()
      .optional()
      .describe(
        "The runs filter to apply on the operation. Arithmetic operators are not supported. The allowed string function is 'contains'."
      ),
    top: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("$top limits the maximum number of runs to return."),
  })
  .strict();

const platformSchema = z
  .object({
    architecture: z.enum(["amd64", "x86", "arm"]).optional(),
    os: z.enum(["Windows", "Linux"]),
    variant: z.enum(["v6", "v7", "v8"]).optional(),
  })
  .strict();

const agentConfigurationSchema = z.object({ cpu: z.number().int().positive().optional() }).strict();

const argumentSchema = z
  .object({ isSecret: z.boolean().optional(), name: z.string().min(1), value: z.string() })
  .strict();

const setValueSchema = z
  .object({ isSecret: z.boolean().optional(), name: z.string().min(1), value: z.string() })
  .strict();

const secretObjectSchema = z
  .object({ type: z.enum(["Opaque", "Vaultsecret"]).optional(), value: z.string().optional() })
  .strict();

const customRegistryCredentialsSchema = z
  .object({
    identity: z.string().optional(),
    password: secretObjectSchema.optional(),
    userName: secretObjectSchema.optional(),
  })
  .strict();

const credentialsSchema = z
  .object({
    customRegistries: z.record(z.string(), customRegistryCredentialsSchema).optional(),
    sourceRegistry: z.object({ loginMode: z.enum(["None", "Default"]).optional() }).strict().optional(),
  })
  .strict();

const authInfoSchema = z
  .object({
    expiresIn: z.number().int().optional(),
    refreshToken: z.string().optional(),
    scope: z.string().optional(),
    token: z.string().min(1),
    tokenType: z.enum(["PAT", "OAuth"]),
  })
  .strict();

const authInfoUpdateSchema = z
  .object({
    expiresIn: z.number().int().optional(),
    refreshToken: z.string().optional(),
    scope: z.string().optional(),
    token: z.string().optional(),
    tokenType: z.enum(["PAT", "OAuth"]).optional(),
  })
  .strict();

const sourcePropertiesSchema = z
  .object({
    branch: z.string().optional(),
    repositoryUrl: z.string().min(1),
    sourceControlAuthProperties: authInfoSchema.optional(),
    sourceControlType: z.enum(["Github", "VisualStudioTeamService"]),
  })
  .strict();

const sourceUpdateSchema = z
  .object({
    branch: z.string().optional(),
    repositoryUrl: z.string().optional(),
    sourceControlAuthProperties: authInfoUpdateSchema.optional(),
    sourceControlType: z.enum(["Github", "VisualStudioTeamService"]).optional(),
  })
  .strict();

const runRequestSchema = z
  .object({
    type: z
      .enum(["DockerBuildRequest", "FileTaskRunRequest", "TaskRunRequest", "EncodedTaskRunRequest"])
      .optional()
      .describe("The type of the run request."),
    isArchiveEnabled: z.boolean().optional(),
    agentConfiguration: agentConfigurationSchema.optional(),
    arguments: z.array(argumentSchema).optional(),
    credentials: credentialsSchema.optional(),
    dockerFilePath: z.string().optional(),
    encodedTaskContent: z.string().optional(),
    encodedValuesContent: z.string().optional(),
    imageNames: z.array(z.string()).optional(),
    isPushEnabled: z.boolean().optional(),
    noCache: z.boolean().optional(),
    platform: platformSchema.optional(),
    sourceLocation: z.string().optional(),
    target: z.string().optional(),
    taskFilePath: z.string().optional(),
    taskName: z.string().optional(),
    timeout: z.number().int().min(300).max(28800).optional(),
    values: z.array(setValueSchema).optional(),
    valuesFilePath: z.string().optional(),
  })
  .strict();

const runUpdateSchema = z.object({ isArchiveEnabled: z.boolean().optional() }).strict();

const identityPropertiesSchema = z
  .object({
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]).optional(),
    userAssignedIdentities: z
      .record(
        z.string(),
        z.object({ clientId: z.string().optional(), principalId: z.string().optional() }).strict()
      )
      .optional(),
  })
  .strict();

const triggerSchema = z
  .object({
    baseImageTrigger: z
      .object({
        baseImageTriggerType: z.enum(["All", "Runtime"]),
        name: z.string().min(1),
        status: z.enum(["Disabled", "Enabled"]).optional(),
      })
      .strict()
      .optional(),
    sourceTriggers: z
      .array(
        z
          .object({
            name: z.string().min(1),
            sourceRepository: sourcePropertiesSchema,
            sourceTriggerEvents: z.array(z.enum(["commit", "pullrequest"])),
            status: z.enum(["Disabled", "Enabled"]).optional(),
          })
          .strict()
      )
      .optional(),
    timerTriggers: z
      .array(
        z
          .object({
            name: z.string().min(1),
            schedule: z.string().min(1),
            status: z.enum(["Disabled", "Enabled"]).optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const triggerUpdateSchema = z
  .object({
    baseImageTrigger: z
      .object({
        baseImageTriggerType: z.enum(["All", "Runtime"]).optional(),
        name: z.string().min(1),
        status: z.enum(["Disabled", "Enabled"]).optional(),
      })
      .strict()
      .optional(),
    sourceTriggers: z
      .array(
        z
          .object({
            name: z.string().min(1),
            sourceRepository: sourceUpdateSchema.optional(),
            sourceTriggerEvents: z.array(z.enum(["commit", "pullrequest"])).optional(),
            status: z.enum(["Disabled", "Enabled"]).optional(),
          })
          .strict()
      )
      .optional(),
    timerTriggers: z
      .array(
        z
          .object({
            name: z.string().min(1),
            schedule: z.string().optional(),
            status: z.enum(["Disabled", "Enabled"]).optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const taskStepSchema = z
  .object({
    type: z.enum(["Docker", "FileTask", "EncodedTask"]).optional(),
    contextAccessToken: z.string().optional(),
    contextPath: z.string().optional(),
    arguments: z.array(argumentSchema).optional(),
    dockerFilePath: z.string().optional(),
    encodedTaskContent: z.string().optional(),
    encodedValuesContent: z.string().optional(),
    imageNames: z.array(z.string()).optional(),
    isPushEnabled: z.boolean().optional(),
    noCache: z.boolean().optional(),
    target: z.string().optional(),
    taskFilePath: z.string().optional(),
    values: z.array(setValueSchema).optional(),
    valuesFilePath: z.string().optional(),
  })
  .strict();

const taskStepUpdateSchema = z
  .object({
    type: z.enum(["Docker", "FileTask", "EncodedTask"]).optional(),
    contextAccessToken: z.string().optional(),
    contextPath: z.string().optional(),
    arguments: z.array(argumentSchema).optional(),
    dockerFilePath: z.string().optional(),
    encodedTaskContent: z.string().optional(),
    encodedValuesContent: z.string().optional(),
    imageNames: z.array(z.string()).optional(),
    isPushEnabled: z.boolean().optional(),
    noCache: z.boolean().optional(),
    target: z.string().optional(),
    taskFilePath: z.string().optional(),
    values: z.array(setValueSchema).optional(),
    valuesFilePath: z.string().optional(),
  })
  .strict();

const taskPropertiesSchema = z
  .object({
    agentConfiguration: agentConfigurationSchema.optional(),
    credentials: credentialsSchema.optional(),
    platform: platformSchema,
    status: z.enum(["Disabled", "Enabled"]).optional(),
    step: taskStepSchema,
    timeout: z.number().int().min(300).max(28800).optional(),
    trigger: triggerSchema.optional(),
  })
  .strict();

const taskPropertiesUpdateSchema = z
  .object({
    agentConfiguration: agentConfigurationSchema.optional(),
    credentials: credentialsSchema.optional(),
    platform: z
      .object({
        architecture: z.enum(["amd64", "x86", "arm"]).optional(),
        os: z.enum(["Windows", "Linux"]).optional(),
        variant: z.enum(["v6", "v7", "v8"]).optional(),
      })
      .strict()
      .optional(),
    status: z.enum(["Disabled", "Enabled"]).optional(),
    step: taskStepUpdateSchema.optional(),
    timeout: z.number().int().optional(),
    trigger: triggerUpdateSchema.optional(),
  })
  .strict();

const taskSchema = z
  .object({
    location: z.string().min(1),
    tags: z.record(z.string(), z.string()).optional(),
    identity: identityPropertiesSchema.optional(),
    properties: taskPropertiesSchema.optional(),
  })
  .strict();

const taskUpdateSchema = z
  .object({
    identity: identityPropertiesSchema.optional(),
    properties: taskPropertiesUpdateSchema.optional(),
    tags: z.record(z.string(), z.string()).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

function scope<T extends z.infer<typeof registryScopeSchema>>(parsed: T): {
  subscriptionId: string;
  resourceGroupName: string;
  registryName: string;
  apiVersion: string | undefined;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    registryName: parsed.registryName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "registries_get_build_source_upload_url",
      description:
        "Get the upload location for the user to be able to upload the source from POST " +
        `${REGISTRY_PATH}/listBuildSourceUploadUrl.`,
      method: "POST",
      path: `${REGISTRY_PATH}/listBuildSourceUploadUrl`,
      operationId: "Registries_GetBuildSourceUploadUrl",
      inputSchema: registryScopeSchema,
      handler: (input) =>
        run(registryScopeSchema, input, async (parsed): Promise<SourceUploadDefinition> =>
          client.registriesGetBuildSourceUploadUrl(scope(parsed))
        ),
    },
    {
      name: "runs_list",
      description: `Gets all the runs for a registry from GET ${REGISTRY_PATH}/runs.`,
      method: "GET",
      path: `${REGISTRY_PATH}/runs`,
      operationId: "Runs_List",
      inputSchema: runsListSchema,
      handler: (input) =>
        run(runsListSchema, input, async (parsed): Promise<RunListResult> =>
          client.runsList({
            ...scope(parsed),
            filter: parsed.filter,
            top: parsed.top,
          })
        ),
    },
    {
      name: "runs_get",
      description: `Gets the detailed information for a given run from GET ${RUN_PATH}.`,
      method: "GET",
      path: RUN_PATH,
      operationId: "Runs_Get",
      inputSchema: runScopeSchema,
      handler: (input) =>
        run(runScopeSchema, input, async (parsed): Promise<Run> =>
          client.runsGet({
            ...scope(parsed),
            runId: parsed.runId,
          })
        ),
    },
    {
      name: "runs_update",
      description: `Patch the run properties from PATCH ${RUN_PATH}.`,
      method: "PATCH",
      path: RUN_PATH,
      operationId: "Runs_Update",
      inputSchema: z
        .object({
          ...runScopeShape,
          body: runUpdateSchema.describe("The run update properties."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...runScopeShape, body: runUpdateSchema }),
          input,
          async (parsed): Promise<Run> =>
            client.runsUpdate(
              { ...scope(parsed), runId: parsed.runId },
              { isArchiveEnabled: parsed.body.isArchiveEnabled }
            )
        ),
    },
    {
      name: "runs_cancel",
      description: `Cancel an existing run from POST ${RUN_PATH}/cancel.`,
      method: "POST",
      path: `${RUN_PATH}/cancel`,
      operationId: "Runs_Cancel",
      inputSchema: runScopeSchema,
      handler: (input) =>
        run(runScopeSchema, input, async (parsed): Promise<void> => {
          await client.runsCancel({ ...scope(parsed), runId: parsed.runId });
        }),
    },
    {
      name: "runs_get_log_sas_url",
      description: `Gets a link to download the run logs from POST ${RUN_PATH}/listLogSasUrl.`,
      method: "POST",
      path: `${RUN_PATH}/listLogSasUrl`,
      operationId: "Runs_GetLogSasUrl",
      inputSchema: runScopeSchema,
      handler: (input) =>
        run(runScopeSchema, input, async (parsed): Promise<RunGetLogResult> =>
          client.runsGetLogSasUrl({ ...scope(parsed), runId: parsed.runId })
        ),
    },
    {
      name: "registries_schedule_run",
      description:
        "Schedules a new run based on the request parameters and adds it to the run queue from POST " +
        `${REGISTRY_PATH}/scheduleRun.`,
      method: "POST",
      path: `${REGISTRY_PATH}/scheduleRun`,
      operationId: "Registries_ScheduleRun",
      inputSchema: z
        .object({
          ...registryScopeShape,
          body: runRequestSchema.describe("The parameters of a run that needs to be scheduled."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...registryScopeShape, body: runRequestSchema }),
          input,
          async (parsed): Promise<Run> =>
            client.registriesScheduleRun(scope(parsed), {
              type: parsed.body.type,
              isArchiveEnabled: parsed.body.isArchiveEnabled,
            })
        ),
    },
    {
      name: "tasks_list",
      description: `Lists all the tasks for a specified container registry from GET ${REGISTRY_PATH}/tasks.`,
      method: "GET",
      path: `${REGISTRY_PATH}/tasks`,
      operationId: "Tasks_List",
      inputSchema: registryScopeSchema,
      handler: (input) =>
        run(registryScopeSchema, input, async (parsed): Promise<TaskListResult> =>
          client.tasksList(scope(parsed))
        ),
    },
    {
      name: "tasks_delete",
      description: `Deletes a specified task from DELETE ${TASK_PATH}.`,
      method: "DELETE",
      path: TASK_PATH,
      operationId: "Tasks_Delete",
      inputSchema: taskScopeSchema,
      handler: (input) =>
        run(taskScopeSchema, input, async (parsed): Promise<void> => {
          await client.tasksDelete({ ...scope(parsed), taskName: parsed.taskName });
        }),
    },
    {
      name: "tasks_get",
      description: `Get the properties of a specified task from GET ${TASK_PATH}.`,
      method: "GET",
      path: TASK_PATH,
      operationId: "Tasks_Get",
      inputSchema: taskScopeSchema,
      handler: (input) =>
        run(taskScopeSchema, input, async (parsed): Promise<Task> =>
          client.tasksGet({ ...scope(parsed), taskName: parsed.taskName })
        ),
    },
    {
      name: "tasks_update",
      description: `Updates a task with the specified parameters from PATCH ${TASK_PATH}.`,
      method: "PATCH",
      path: TASK_PATH,
      operationId: "Tasks_Update",
      inputSchema: z
        .object({
          ...taskScopeShape,
          body: taskUpdateSchema.describe("The parameters for updating a task."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...taskScopeShape, body: taskUpdateSchema }),
          input,
          async (parsed): Promise<Task> =>
            client.tasksUpdate(
              { ...scope(parsed), taskName: parsed.taskName },
              {
                identity: parsed.body.identity,
                properties: parsed.body.properties,
                tags: parsed.body.tags,
              }
            )
        ),
    },
    {
      name: "tasks_create",
      description: `Creates a task for a container registry with the specified parameters from PUT ${TASK_PATH}.`,
      method: "PUT",
      path: TASK_PATH,
      operationId: "Tasks_Create",
      inputSchema: z
        .object({
          ...taskScopeShape,
          body: taskSchema.describe("The parameters for creating a task."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...taskScopeShape, body: taskSchema }),
          input,
          async (parsed): Promise<Task> =>
            client.tasksCreate({ ...scope(parsed), taskName: parsed.taskName }, {
              location: parsed.body.location,
              tags: parsed.body.tags,
              identity: parsed.body.identity,
              properties: parsed.body.properties
                ? {
                    agentConfiguration: parsed.body.properties.agentConfiguration,
                    credentials: parsed.body.properties.credentials,
                    platform: parsed.body.properties.platform,
                    status: parsed.body.properties.status,
                    step: parsed.body.properties.step,
                    timeout: parsed.body.properties.timeout,
                    trigger: parsed.body.properties.trigger,
                  }
                : undefined,
            })
        ),
    },
    {
      name: "tasks_get_details",
      description:
        "Returns a task with extended information that includes all secrets from POST " +
        `${TASK_PATH}/listDetails.`,
      method: "POST",
      path: `${TASK_PATH}/listDetails`,
      operationId: "Tasks_GetDetails",
      inputSchema: taskScopeSchema,
      handler: (input) =>
        run(taskScopeSchema, input, async (parsed): Promise<Task> =>
          client.tasksGetDetails({ ...scope(parsed), taskName: parsed.taskName })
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
