import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Content,
  type CreateProjectRequest,
  type DeploymentConfig,
  type ExecutionRequest,
  type MetricsGranularity,
  type ProcessStatus,
  type ProcessType,
  type UpdateDeploymentRequest,
  type UserAccessLevel,
  type Version,
} from "./client";
import { assertInputBudget, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Apps Script API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-script-v1-openapi";
const SERVER_VERSION = "0.0.1";

const processStatus = z.enum([
  "PROCESS_STATUS_UNSPECIFIED",
  "RUNNING",
  "PAUSED",
  "COMPLETED",
  "CANCELED",
  "FAILED",
  "TIMED_OUT",
  "UNKNOWN",
  "DELAYED",
  "EXECUTION_DISABLED",
]);

const processType = z.enum([
  "PROCESS_TYPE_UNSPECIFIED",
  "ADD_ON",
  "EXECUTION_API",
  "TIME_DRIVEN",
  "TRIGGER",
  "WEBAPP",
  "EDITOR",
  "SIMPLE_TRIGGER",
  "MENU",
  "BATCH_TASK",
]);

const userAccessLevel = z.enum(["USER_ACCESS_LEVEL_UNSPECIFIED", "NONE", "READ", "WRITE", "OWNER"]);

const metricsGranularity = z.enum(["UNSPECIFIED_GRANULARITY", "WEEKLY", "DAILY"]);

const common = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).max(2048).optional().describe("OAuth access token query parameter."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).max(256).optional().describe("JSONP callback name."),
  fields: z.string().min(1).max(4096).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).max(512).optional().describe("API key for the project."),
  oauthToken: z.string().min(1).max(2048).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return indented JSON."),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier, up to 40 characters."),
  uploadProtocol: z.string().min(1).max(64).optional().describe("Upload protocol, e.g. raw or multipart."),
  uploadType: z.string().min(1).max(64).optional().describe("Legacy upload protocol, e.g. media."),
};

const scriptId = z.string().min(1).max(512).describe("The script project's Drive ID.");
const deploymentId = z.string().min(1).max(512).describe("The deployment ID.");

const fileSchema = z
  .object({
    createTime: z.string().optional(),
    lastModifyUser: z
      .object({ domain: z.string().optional(), email: z.string().optional(), name: z.string().optional(), photoUrl: z.string().optional() })
      .strict()
      .optional(),
    name: z.string().optional(),
    source: z.string().optional(),
    type: z.enum(["ENUM_TYPE_UNSPECIFIED", "SERVER_JS", "HTML", "JSON"]).optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const contentSchema = z
  .object({
    files: z.array(fileSchema).optional().describe("The list of script project files."),
    scriptId: z.string().optional().describe("The script project's Drive ID."),
  })
  .strict();

const deploymentConfigSchema = z
  .object({
    description: z.string().optional(),
    manifestFileName: z.string().optional(),
    scriptId: z.string().optional(),
    versionNumber: z.number().int().optional(),
  })
  .strict();

const versionSchema = z
  .object({
    createTime: z.string().optional(),
    description: z.string().optional(),
    scriptId: z.string().optional(),
    versionNumber: z.number().int().optional(),
  })
  .strict();

const executionRequestSchema = z
  .object({
    devMode: z.boolean().optional().describe("Run the most recently saved version."),
    function: z.string().min(1).max(512).describe("The name of the function to execute."),
    parameters: z.array(z.unknown()).max(64).optional().describe("Primitive parameters passed to the function."),
    sessionState: z.string().optional().describe("Deprecated Android add-on session state."),
  })
  .strict();

const listProcessesSchema = z
  .object({
    ...common,
    pageSize: z.number().int().min(1).optional(),
    pageToken: z.string().min(1).max(4096).optional(),
    deploymentId: z.string().min(1).max(512).optional(),
    endTime: z.string().min(1).max(64).optional(),
    functionName: z.string().min(1).max(512).optional(),
    projectName: z.string().min(1).max(1024).optional(),
    scriptId: z.string().min(1).max(512).optional(),
    startTime: z.string().min(1).max(64).optional(),
    statuses: z.array(processStatus).max(32).optional(),
    types: z.array(processType).max(32).optional(),
    userAccessLevels: z.array(userAccessLevel).max(32).optional(),
  })
  .strict();

const listScriptProcessesSchema = z
  .object({
    ...common,
    pageSize: z.number().int().min(1).optional(),
    pageToken: z.string().min(1).max(4096).optional(),
    scriptId: scriptId.optional(),
    deploymentId: z.string().min(1).max(512).optional(),
    endTime: z.string().min(1).max(64).optional(),
    functionName: z.string().min(1).max(512).optional(),
    startTime: z.string().min(1).max(64).optional(),
    statuses: z.array(processStatus).max(32).optional(),
    types: z.array(processType).max(32).optional(),
    userAccessLevels: z.array(userAccessLevel).max(32).optional(),
  })
  .strict();

const createProjectSchema = z
  .object({
    ...common,
    body: z
      .object({ parentId: z.string().max(1024).optional(), title: z.string().max(1024).optional() })
      .strict()
      .optional(),
  })
  .strict();

const scriptIdOnlySchema = z.object({ ...common, scriptId }).strict();

const getContentSchema = z
  .object({ ...common, scriptId, versionNumber: z.number().int().optional() })
  .strict();

const updateContentSchema = z.object({ ...common, scriptId, body: contentSchema.optional() }).strict();

const listDeploymentsSchema = z
  .object({
    ...common,
    scriptId,
    pageSize: z.number().int().min(1).optional(),
    pageToken: z.string().min(1).max(4096).optional(),
  })
  .strict();

const createDeploymentSchema = z
  .object({ ...common, scriptId, body: deploymentConfigSchema.optional() })
  .strict();

const deploymentTargetSchema = z.object({ ...common, scriptId, deploymentId }).strict();

const updateDeploymentSchema = z
  .object({
    ...common,
    scriptId,
    deploymentId,
    body: z.object({ deploymentConfig: deploymentConfigSchema.optional() }).strict().optional(),
  })
  .strict();

const getMetricsSchema = z
  .object({
    ...common,
    scriptId,
    deploymentId: z.string().min(1).max(512).optional(),
    metricsGranularity: metricsGranularity.optional(),
  })
  .strict();

const listVersionsSchema = z
  .object({
    ...common,
    scriptId,
    pageSize: z.number().int().min(1).optional(),
    pageToken: z.string().min(1).max(4096).optional(),
  })
  .strict();

const createVersionSchema = z.object({ ...common, scriptId, body: versionSchema.optional() }).strict();

const getVersionSchema = z.object({ ...common, scriptId, versionNumber: z.number().int() }).strict();

const runScriptSchema = z.object({ ...common, scriptId, body: executionRequestSchema.optional() }).strict();

function toText(data: unknown): string {
  return typeof data === "string" ? data : JSON.stringify(data);
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: toText(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
    assertInputBudget(input);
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
      name: "script_processes_list",
      description: "List processes made by or on behalf of a user (GET /v1/processes).",
      method: "GET",
      path: "/v1/processes",
      operationId: "script.processes.list",
      inputSchema: listProcessesSchema,
      handler: (input) =>
        run(listProcessesSchema, input, (p) =>
          client.listProcesses({
            ...p,
            userProcessFilter: {
              deploymentId: p.deploymentId,
              endTime: p.endTime,
              functionName: p.functionName,
              projectName: p.projectName,
              scriptId: p.scriptId,
              startTime: p.startTime,
              statuses: p.statuses as readonly ProcessStatus[] | undefined,
              types: p.types as readonly ProcessType[] | undefined,
              userAccessLevels: p.userAccessLevels as readonly UserAccessLevel[] | undefined,
            },
          })
        ),
    },
    {
      name: "script_processes_list_script_processes",
      description: "List a script's executed processes (GET /v1/processes:listScriptProcesses).",
      method: "GET",
      path: "/v1/processes:listScriptProcesses",
      operationId: "script.processes.listScriptProcesses",
      inputSchema: listScriptProcessesSchema,
      handler: (input) =>
        run(listScriptProcessesSchema, input, (p) =>
          client.listScriptProcesses({
            ...p,
            scriptProcessFilter: {
              deploymentId: p.deploymentId,
              endTime: p.endTime,
              functionName: p.functionName,
              startTime: p.startTime,
              statuses: p.statuses as readonly ProcessStatus[] | undefined,
              types: p.types as readonly ProcessType[] | undefined,
              userAccessLevels: p.userAccessLevels as readonly UserAccessLevel[] | undefined,
            },
          })
        ),
    },
    {
      name: "script_projects_create",
      description: "Create a new, empty script project (POST /v1/projects).",
      method: "POST",
      path: "/v1/projects",
      operationId: "script.projects.create",
      inputSchema: createProjectSchema,
      handler: (input) =>
        run(createProjectSchema, input, (p) =>
          client.createProject({ ...p, body: p.body as CreateProjectRequest | undefined })
        ),
    },
    {
      name: "script_projects_get",
      description: "Get a script project's metadata (GET /v1/projects/{scriptId}).",
      method: "GET",
      path: "/v1/projects/{scriptId}",
      operationId: "script.projects.get",
      inputSchema: scriptIdOnlySchema,
      handler: (input) => run(scriptIdOnlySchema, input, (p) => client.getProject(p)),
    },
    {
      name: "script_projects_get_content",
      description: "Get the content of a script project (GET /v1/projects/{scriptId}/content).",
      method: "GET",
      path: "/v1/projects/{scriptId}/content",
      operationId: "script.projects.getContent",
      inputSchema: getContentSchema,
      handler: (input) => run(getContentSchema, input, (p) => client.getContent(p)),
    },
    {
      name: "script_projects_update_content",
      description: "Update the content of a script project (PUT /v1/projects/{scriptId}/content).",
      method: "PUT",
      path: "/v1/projects/{scriptId}/content",
      operationId: "script.projects.updateContent",
      inputSchema: updateContentSchema,
      handler: (input) =>
        run(updateContentSchema, input, (p) => client.updateContent({ ...p, body: p.body as Content | undefined })),
    },
    {
      name: "script_projects_deployments_list",
      description: "List the deployments of a project (GET /v1/projects/{scriptId}/deployments).",
      method: "GET",
      path: "/v1/projects/{scriptId}/deployments",
      operationId: "script.projects.deployments.list",
      inputSchema: listDeploymentsSchema,
      handler: (input) => run(listDeploymentsSchema, input, (p) => client.listDeployments(p)),
    },
    {
      name: "script_projects_deployments_create",
      description: "Create a deployment of a project (POST /v1/projects/{scriptId}/deployments).",
      method: "POST",
      path: "/v1/projects/{scriptId}/deployments",
      operationId: "script.projects.deployments.create",
      inputSchema: createDeploymentSchema,
      handler: (input) =>
        run(createDeploymentSchema, input, (p) =>
          client.createDeployment({ ...p, body: p.body as DeploymentConfig | undefined })
        ),
    },
    {
      name: "script_projects_deployments_delete",
      description: "Delete a deployment of a project (DELETE /v1/projects/{scriptId}/deployments/{deploymentId}).",
      method: "DELETE",
      path: "/v1/projects/{scriptId}/deployments/{deploymentId}",
      operationId: "script.projects.deployments.delete",
      inputSchema: deploymentTargetSchema,
      handler: (input) => run(deploymentTargetSchema, input, (p) => client.deleteDeployment(p)),
    },
    {
      name: "script_projects_deployments_get",
      description: "Get a deployment of a project (GET /v1/projects/{scriptId}/deployments/{deploymentId}).",
      method: "GET",
      path: "/v1/projects/{scriptId}/deployments/{deploymentId}",
      operationId: "script.projects.deployments.get",
      inputSchema: deploymentTargetSchema,
      handler: (input) => run(deploymentTargetSchema, input, (p) => client.getDeployment(p)),
    },
    {
      name: "script_projects_deployments_update",
      description: "Update a deployment of a project (PUT /v1/projects/{scriptId}/deployments/{deploymentId}).",
      method: "PUT",
      path: "/v1/projects/{scriptId}/deployments/{deploymentId}",
      operationId: "script.projects.deployments.update",
      inputSchema: updateDeploymentSchema,
      handler: (input) =>
        run(updateDeploymentSchema, input, (p) =>
          client.updateDeployment({ ...p, body: p.body as UpdateDeploymentRequest | undefined })
        ),
    },
    {
      name: "script_projects_get_metrics",
      description: "Get metrics data for a script (GET /v1/projects/{scriptId}/metrics).",
      method: "GET",
      path: "/v1/projects/{scriptId}/metrics",
      operationId: "script.projects.getMetrics",
      inputSchema: getMetricsSchema,
      handler: (input) =>
        run(getMetricsSchema, input, (p) =>
          client.getMetrics({
            ...p,
            metricsFilter: { deploymentId: p.deploymentId },
            metricsGranularity: p.metricsGranularity as MetricsGranularity | undefined,
          })
        ),
    },
    {
      name: "script_projects_versions_list",
      description: "List the versions of a project (GET /v1/projects/{scriptId}/versions).",
      method: "GET",
      path: "/v1/projects/{scriptId}/versions",
      operationId: "script.projects.versions.list",
      inputSchema: listVersionsSchema,
      handler: (input) => run(listVersionsSchema, input, (p) => client.listVersions(p)),
    },
    {
      name: "script_projects_versions_create",
      description: "Create a new immutable version (POST /v1/projects/{scriptId}/versions).",
      method: "POST",
      path: "/v1/projects/{scriptId}/versions",
      operationId: "script.projects.versions.create",
      inputSchema: createVersionSchema,
      handler: (input) =>
        run(createVersionSchema, input, (p) => client.createVersion({ ...p, body: p.body as Version | undefined })),
    },
    {
      name: "script_projects_versions_get",
      description: "Get a version of a project (GET /v1/projects/{scriptId}/versions/{versionNumber}).",
      method: "GET",
      path: "/v1/projects/{scriptId}/versions/{versionNumber}",
      operationId: "script.projects.versions.get",
      inputSchema: getVersionSchema,
      handler: (input) => run(getVersionSchema, input, (p) => client.getVersion(p)),
    },
    {
      name: "script_scripts_run",
      description: "Run a function in a script project (POST /v1/scripts/{scriptId}:run).",
      method: "POST",
      path: "/v1/scripts/{scriptId}:run",
      operationId: "script.scripts.run",
      inputSchema: runScriptSchema,
      handler: (input) =>
        run(runScriptSchema, input, (p) =>
          client.runScript({ ...p, body: p.body as ExecutionRequest | undefined })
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
