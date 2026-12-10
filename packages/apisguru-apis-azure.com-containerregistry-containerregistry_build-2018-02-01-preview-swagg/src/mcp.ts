import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Build,
  type BuildStep,
  type BuildTask,
  type ClientOptions,
  type QueueBuildRequest,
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

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-containerregistry_build-2018-02-01-preview-swagg";
const SERVER_VERSION = "0.0.1";

const API_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";
const BUILD_TASKS = `${API_ROOT}/buildTasks`;
const BUILD_TASK = `${BUILD_TASKS}/{buildTaskName}`;
const BUILD_STEPS = `${BUILD_TASK}/steps`;
const BUILD_STEP = `${BUILD_STEPS}/{stepName}`;
const BUILDS = `${API_ROOT}/builds`;
const BUILD = `${BUILDS}/{buildId}`;

const namePattern = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/, "Only alphanumeric characters are allowed");

const scopeFields = {
  subscriptionId: z.string().min(1).describe("The Microsoft Azure subscription ID."),
  resourceGroupName: z.string().min(1).describe("The resource group the container registry belongs to."),
  registryName: namePattern.describe("The name of the container registry."),
};

const scopeSchema = z.object(scopeFields).strict();
const taskScopeSchema = z
  .object({ ...scopeFields, buildTaskName: namePattern.describe("The name of the build task.") })
  .strict();
const stepScopeSchema = z
  .object({
    ...scopeFields,
    buildTaskName: namePattern.describe("The name of the build task."),
    stepName: namePattern.describe("The name of the build step."),
  })
  .strict();
const buildScopeSchema = z
  .object({ ...scopeFields, buildId: z.string().min(1).describe("The unique identifier of the build.") })
  .strict();

const buildTaskBodySchema = z.custom<BuildTask>(
  (value) => typeof value === "object" && value !== null,
  "Expected a build task object"
);
const buildTaskUpdateBodySchema = z.custom<{ properties?: object; tags?: Record<string, string> }>(
  (value) => typeof value === "object" && value !== null,
  "Expected a build task update object"
);
const buildStepBodySchema = z.custom<BuildStep>(
  (value) => typeof value === "object" && value !== null,
  "Expected a build step object"
);
const buildStepUpdateBodySchema = z.custom<{ properties?: object; tags?: Record<string, string> }>(
  (value) => typeof value === "object" && value !== null,
  "Expected a build step update object"
);
const buildUpdateBodySchema = z
  .object({ isArchiveEnabled: z.boolean().optional().describe("Whether build archiving is enabled.") })
  .strict();
const queueBuildBodySchema = z.custom<QueueBuildRequest>(
  (value) => typeof value === "object" && value !== null,
  "Expected a queue build request object"
);

const listTasksSchema = z
  .object({
    ...scopeFields,
    filter: z.string().optional().describe("OData filter, e.g. alias eq 'myalias'."),
    skipToken: z.string().optional().describe("Continuation token for the next page of results."),
  })
  .strict();

const listBuildsSchema = z
  .object({
    ...scopeFields,
    filter: z.string().optional().describe("OData filter applied to the build list."),
    top: z.number().int().positive().optional().describe("Maximum number of builds to return."),
    skipToken: z.string().optional().describe("Continuation token for the next page of results."),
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

const emptySchema = z.object({}).strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "build_tasks_list",
      description: "List every build task of a container registry, optionally filtered by alias.",
      method: "GET",
      path: BUILD_TASKS,
      operationId: "BuildTasks_List",
      inputSchema: listTasksSchema,
      handler: (input) =>
        run(listTasksSchema, input, (parsed) =>
          client.listBuildTasks(parsed, { filter: parsed.filter, skipToken: parsed.skipToken })
        ),
    },
    {
      name: "build_tasks_delete",
      description: "Delete a build task from a container registry.",
      method: "DELETE",
      path: BUILD_TASK,
      operationId: "BuildTasks_Delete",
      inputSchema: taskScopeSchema,
      handler: (input) => run(taskScopeSchema, input, async (parsed) => {
        await client.deleteBuildTask(parsed);
        return { deleted: true };
      }),
    },
    {
      name: "build_tasks_get",
      description: "Get the properties of a single build task.",
      method: "GET",
      path: BUILD_TASK,
      operationId: "BuildTasks_Get",
      inputSchema: taskScopeSchema,
      handler: (input) => run(taskScopeSchema, input, (parsed) => client.getBuildTask(parsed)),
    },
    {
      name: "build_tasks_update",
      description: "Update the alias, platform, source repository, status or timeout of a build task.",
      method: "PATCH",
      path: BUILD_TASK,
      operationId: "BuildTasks_Update",
      inputSchema: taskScopeSchema.extend({ body: buildTaskUpdateBodySchema }).strict(),
      handler: (input) =>
        run(taskScopeSchema.extend({ body: buildTaskUpdateBodySchema }).strict(), input, (parsed) =>
          client.updateBuildTask(parsed, parsed.body)
        ),
    },
    {
      name: "build_tasks_create",
      description: "Create a build task for a container registry.",
      method: "PUT",
      path: BUILD_TASK,
      operationId: "BuildTasks_Create",
      inputSchema: taskScopeSchema.extend({ body: buildTaskBodySchema }).strict(),
      handler: (input) =>
        run(taskScopeSchema.extend({ body: buildTaskBodySchema }).strict(), input, (parsed) =>
          client.createBuildTask(parsed, parsed.body)
        ),
    },
    {
      name: "build_tasks_list_source_repository_properties",
      description: "Get the source control properties (repository URL, auth, trigger) of a build task.",
      method: "POST",
      path: `${BUILD_TASK}/listSourceRepositoryProperties`,
      operationId: "BuildTasks_ListSourceRepositoryProperties",
      inputSchema: taskScopeSchema,
      handler: (input) => run(taskScopeSchema, input, (parsed) => client.listSourceRepositoryProperties(parsed)),
    },
    {
      name: "build_steps_list",
      description: "List every build step of a build task.",
      method: "GET",
      path: BUILD_STEPS,
      operationId: "BuildSteps_List",
      inputSchema: taskScopeSchema,
      handler: (input) => run(taskScopeSchema, input, (parsed) => client.listBuildSteps(parsed)),
    },
    {
      name: "build_steps_delete",
      description: "Delete a build step from a build task.",
      method: "DELETE",
      path: BUILD_STEP,
      operationId: "BuildSteps_Delete",
      inputSchema: stepScopeSchema,
      handler: (input) => run(stepScopeSchema, input, async (parsed) => {
        await client.deleteBuildStep(parsed);
        return { deleted: true };
      }),
    },
    {
      name: "build_steps_get",
      description: "Get a single build step of a build task.",
      method: "GET",
      path: BUILD_STEP,
      operationId: "BuildSteps_Get",
      inputSchema: stepScopeSchema,
      handler: (input) => run(stepScopeSchema, input, (parsed) => client.getBuildStep(parsed)),
    },
    {
      name: "build_steps_update",
      description: "Update the Docker build configuration of a build step.",
      method: "PATCH",
      path: BUILD_STEP,
      operationId: "BuildSteps_Update",
      inputSchema: stepScopeSchema.extend({ body: buildStepUpdateBodySchema }).strict(),
      handler: (input) =>
        run(stepScopeSchema.extend({ body: buildStepUpdateBodySchema }).strict(), input, (parsed) =>
          client.updateBuildStep(parsed, parsed.body)
        ),
    },
    {
      name: "build_steps_create",
      description: "Create a build step for a build task.",
      method: "PUT",
      path: BUILD_STEP,
      operationId: "BuildSteps_Create",
      inputSchema: stepScopeSchema.extend({ body: buildStepBodySchema }).strict(),
      handler: (input) =>
        run(stepScopeSchema.extend({ body: buildStepBodySchema }).strict(), input, (parsed) =>
          client.createBuildStep(parsed, parsed.body)
        ),
    },
    {
      name: "build_steps_list_build_arguments",
      description: "List the build arguments of a build step, including secret arguments.",
      method: "POST",
      path: `${BUILD_STEP}/listBuildArguments`,
      operationId: "BuildSteps_ListBuildArguments",
      inputSchema: stepScopeSchema,
      handler: (input) => run(stepScopeSchema, input, (parsed) => client.listBuildArguments(parsed)),
    },
    {
      name: "builds_list",
      description: "List every build of a registry with optional OData filter, page size and skip token.",
      method: "GET",
      path: BUILDS,
      operationId: "Builds_List",
      inputSchema: listBuildsSchema,
      handler: (input) =>
        run(listBuildsSchema, input, (parsed) =>
          client.listBuilds(parsed, { filter: parsed.filter, top: parsed.top, skipToken: parsed.skipToken })
        ),
    },
    {
      name: "builds_get",
      description: "Get the detailed information of a single build.",
      method: "GET",
      path: BUILD,
      operationId: "Builds_Get",
      inputSchema: buildScopeSchema,
      handler: (input) => run(buildScopeSchema, input, (parsed) => client.getBuild(parsed)),
    },
    {
      name: "builds_update",
      description: "Patch the archiving flag of a build.",
      method: "PATCH",
      path: BUILD,
      operationId: "Builds_Update",
      inputSchema: buildScopeSchema.extend({ body: buildUpdateBodySchema }).strict(),
      handler: (input) =>
        run(buildScopeSchema.extend({ body: buildUpdateBodySchema }).strict(), input, (parsed) =>
          client.updateBuild(parsed, parsed.body)
        ),
    },
    {
      name: "builds_cancel",
      description: "Cancel a queued or running build.",
      method: "POST",
      path: `${BUILD}/cancel`,
      operationId: "Builds_Cancel",
      inputSchema: buildScopeSchema,
      handler: (input) => run(buildScopeSchema, input, async (parsed) => {
        await client.cancelBuild(parsed);
        return { canceled: true };
      }),
    },
    {
      name: "builds_get_log_link",
      description: "Get a link to download the logs of a build.",
      method: "POST",
      path: `${BUILD}/getLogLink`,
      operationId: "Builds_GetLogLink",
      inputSchema: buildScopeSchema,
      handler: (input) => run(buildScopeSchema, input, (parsed) => client.getBuildLogLink(parsed)),
    },
    {
      name: "registries_get_build_source_upload_url",
      description: "Get the upload URL and relative path used to upload build sources.",
      method: "POST",
      path: `${API_ROOT}/getBuildSourceUploadUrl`,
      operationId: "Registries_GetBuildSourceUploadUrl",
      inputSchema: scopeSchema,
      handler: (input) => run(scopeSchema, input, (parsed) => client.getBuildSourceUploadUrl(parsed)),
    },
    {
      name: "registries_queue_build",
      description: "Queue a quick build or a build based on an existing build task.",
      method: "POST",
      path: `${API_ROOT}/queueBuild`,
      operationId: "Registries_QueueBuild",
      inputSchema: scopeSchema.extend({ body: queueBuildBodySchema }).strict(),
      handler: (input) =>
        run(scopeSchema.extend({ body: queueBuildBodySchema }).strict(), input, (parsed) =>
          client.queueBuild(parsed, parsed.body)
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

export type { Build, BuildStep, BuildTask, ClientOptions, QueueBuildRequest };
