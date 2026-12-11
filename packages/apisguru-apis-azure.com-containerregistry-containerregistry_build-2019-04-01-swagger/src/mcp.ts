import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import type { RegistryScope, RunRequest, RunUpdateParameters, Task, TaskUpdateParameters } from "./types";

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

const ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ContainerRegistry/registries/{registryName}";

/** Path parameter schemas, keyed by the `{name}` placeholder used in a route. */
const PATH_PARAMS: Record<string, z.ZodString> = {
  subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription ID."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group to which the container registry belongs."),
  registryName: z
    .string()
    .min(5)
    .max(50)
    .regex(/^[a-zA-Z0-9]*$/, "registry name must be alphanumeric")
    .describe("The name of the container registry."),
  runId: z.string().min(1).describe("The run ID."),
  taskName: z
    .string()
    .min(5)
    .max(50)
    .regex(/^[a-zA-Z0-9-_]*$/, "task name must be alphanumeric with dashes or underscores")
    .describe("The name of the container registry task."),
};

const apiVersionSchema = z
  .string()
  .min(1)
  .describe("Client API version query parameter, e.g. 2019-04-01")
  .optional();

const platformSchema = z
  .object({
    architecture: z.enum(["amd64", "x86", "arm"]).optional(),
    os: z.enum(["Windows", "Linux"]),
    variant: z.enum(["v6", "v7", "v8"]).optional(),
  })
  .strict();

const valueSchema = z
  .object({ isSecret: z.boolean().optional(), name: z.string().min(1), value: z.string() })
  .strict();

const secretObjectSchema = z
  .object({ type: z.enum(["Opaque", "Vaultsecret"]).optional(), value: z.string().optional() })
  .strict();

const credentialsSchema = z
  .object({
    customRegistries: z
      .record(
        z.string(),
        z
          .object({
            identity: z.string().optional(),
            password: secretObjectSchema.optional(),
            userName: secretObjectSchema.optional(),
          })
          .strict()
      )
      .optional(),
    sourceRegistry: z.object({ loginMode: z.enum(["None", "Default"]).optional() }).strict().optional(),
  })
  .strict();

const agentConfigurationSchema = z.object({ cpu: z.number().int().positive().optional() }).strict();

const authInfoSchema = z
  .object({
    expiresIn: z.number().int().optional(),
    refreshToken: z.string().optional(),
    scope: z.string().optional(),
    token: z.string().min(1),
    tokenType: z.enum(["PAT", "OAuth"]),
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
    arguments: z.array(valueSchema).optional(),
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
    values: z.array(valueSchema).optional(),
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
            sourceRepository: z
              .object({
                branch: z.string().optional(),
                repositoryUrl: z.string().min(1),
                sourceControlAuthProperties: authInfoSchema.optional(),
                sourceControlType: z.enum(["Github", "VisualStudioTeamService"]),
              })
              .strict(),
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
    arguments: z.array(valueSchema).optional(),
    dockerFilePath: z.string().optional(),
    encodedTaskContent: z.string().optional(),
    encodedValuesContent: z.string().optional(),
    imageNames: z.array(z.string()).optional(),
    isPushEnabled: z.boolean().optional(),
    noCache: z.boolean().optional(),
    target: z.string().optional(),
    taskFilePath: z.string().optional(),
    values: z.array(valueSchema).optional(),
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
    step: taskStepSchema.optional(),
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

/** Schemas of the optional non-path inputs of an operation. */
const INPUTS: Record<string, Record<string, z.ZodTypeAny>> = {
  Runs_List: {
    filter: z
      .string()
      .optional()
      .describe(
        "The runs filter to apply on the operation. Arithmetic operators are not supported. The allowed string function is 'contains'."
      ),
    top: z.number().int().nonnegative().optional().describe("$top limits the maximum number of runs to return."),
  },
  Runs_Update: { body: runUpdateSchema.describe("The run update properties.") },
  Registries_ScheduleRun: {
    body: runRequestSchema.describe("The parameters of a run that needs to be scheduled."),
  },
  Tasks_Update: { body: taskUpdateSchema.describe("The parameters for updating a task.") },
  Tasks_Create: { body: taskSchema.describe("The parameters for creating a task.") },
};

const DESCRIPTIONS: Record<string, string> = {
  Registries_GetBuildSourceUploadUrl: "Get the upload location for the user to be able to upload the source.",
  Runs_List: "Gets all the runs for a registry.",
  Runs_Get: "Gets the detailed information for a given run.",
  Runs_Update: "Patch the run properties.",
  Runs_Cancel: "Cancel an existing run.",
  Runs_GetLogSasUrl: "Gets a link to download the run logs.",
  Registries_ScheduleRun: "Schedules a new run based on the request parameters and adds it to the run queue.",
  Tasks_List: "Lists all the tasks for a specified container registry.",
  Tasks_Delete: "Deletes a specified task.",
  Tasks_Get: "Get the properties of a specified task.",
  Tasks_Update: "Updates a task with the specified parameters.",
  Tasks_Create: "Creates a task for a container registry with the specified parameters.",
  Tasks_GetDetails: "Returns a task with extended information that includes all secrets.",
};

/** `[operationId, method, path suffix relative to ROOT]` for the whole API. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["Registries_GetBuildSourceUploadUrl", "POST", "/listBuildSourceUploadUrl"],
  ["Runs_List", "GET", "/runs"],
  ["Runs_Get", "GET", "/runs/{runId}"],
  ["Runs_Update", "PATCH", "/runs/{runId}"],
  ["Runs_Cancel", "POST", "/runs/{runId}/cancel"],
  ["Runs_GetLogSasUrl", "POST", "/runs/{runId}/listLogSasUrl"],
  ["Registries_ScheduleRun", "POST", "/scheduleRun"],
  ["Tasks_List", "GET", "/tasks"],
  ["Tasks_Delete", "DELETE", "/tasks/{taskName}"],
  ["Tasks_Get", "GET", "/tasks/{taskName}"],
  ["Tasks_Update", "PATCH", "/tasks/{taskName}"],
  ["Tasks_Create", "PUT", "/tasks/{taskName}"],
  ["Tasks_GetDetails", "POST", "/tasks/{taskName}/listDetails"],
];

/** Registry scoped path parameters of a route, in placeholder order. */
function pathShape(path: string): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const key = match[1] ?? "";
    const schema = PATH_PARAMS[key];
    if (schema) {
      shape[key] = schema;
    }
  }
  return { ...shape, apiVersion: apiVersionSchema };
}

/** Full strict input schema of an operation, generated from its path and inputs. */
function inputSchemaOf(operationId: string, path: string): z.ZodObject<z.ZodRawShape> {
  return z.object({ ...pathShape(path), ...(INPUTS[operationId] ?? {}) }).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

/** Call one SDK operation with the validated tool input. */
async function execute(
  client: OrchidClient,
  operationId: string,
  input: Record<string, unknown>
): Promise<unknown> {
  const scope = {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    registryName: input.registryName,
    apiVersion: input.apiVersion,
  } as RegistryScope;
  const runScope = { ...scope, runId: input.runId as string };
  const taskScope = { ...scope, taskName: input.taskName as string };
  const body = (input.body ?? {}) as Record<string, unknown>;
  switch (operationId) {
    case "Registries_GetBuildSourceUploadUrl":
      return client.registriesGetBuildSourceUploadUrl(scope);
    case "Runs_List":
      return client.runsList({
        ...scope,
        filter: input.filter as string | undefined,
        top: input.top as number | undefined,
      });
    case "Runs_Get":
      return client.runsGet(runScope);
    case "Runs_Update":
      return client.runsUpdate(runScope, body as unknown as RunUpdateParameters);
    case "Runs_Cancel":
      return client.runsCancel(runScope);
    case "Runs_GetLogSasUrl":
      return client.runsGetLogSasUrl(runScope);
    case "Registries_ScheduleRun":
      return client.registriesScheduleRun(scope, body as unknown as RunRequest);
    case "Tasks_List":
      return client.tasksList(scope);
    case "Tasks_Delete":
      return client.tasksDelete(taskScope);
    case "Tasks_Get":
      return client.tasksGet(taskScope);
    case "Tasks_Update":
      return client.tasksUpdate(taskScope, body as unknown as TaskUpdateParameters);
    case "Tasks_Create":
      return client.tasksCreate(taskScope, body as unknown as Task);
    default:
      return client.tasksGetDetails(taskScope);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map(([operationId, method, suffix]) => {
    const path = ROOT + suffix;
    const schema = inputSchemaOf(operationId, path);
    return {
      name: operationId
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .toLowerCase(),
      description: `${DESCRIPTIONS[operationId] ?? operationId} (${method} ${path}).`,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: async (raw: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(raw);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          return textResult(await execute(client, operationId, parsed.data));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
