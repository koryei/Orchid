import { z } from "zod";
import {
  BatchApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type OperationId,
  type OperationParams,
  type PathValue,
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
  readonly operationId: OperationId;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Batch service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-windows.net-batch-batchservice-2017-05-01.5.0-swagger";
const SERVER_VERSION = "0.0.1";

const scalar = z.union([z.string(), z.number(), z.boolean()]);
const nullableScalar = z.union([scalar, z.null()]);

const pathSchema = z
  .record(z.string(), scalar)
  .optional()
  .describe("Explicit path values; named arguments such as poolId are also accepted");

const querySchema = z
  .record(z.string(), nullableScalar)
  .optional()
  .describe("Query-string parameters such as $filter, $select, maxresults or timeout");

const bodySchema = z.unknown().optional().describe("JSON request body for operations that accept one");

const headerSchema = z
  .record(z.string(), z.string())
  .optional()
  .describe("Extra HTTP headers such as If-Match, ocp-date or client-request-id");

const shared = {
  path: pathSchema,
  query: querySchema,
  body: bodySchema,
  headers: headerSchema,
};

function withParams<T extends z.ZodRawShape>(shape: T): z.ZodObject<T & typeof shared> {
  return z.object({ ...shape, ...shared }).strict();
}

const listSchema = withParams({});
const poolIdSchema = withParams({ poolId: z.string().min(1) });
const nodeIdSchema = withParams({ poolId: z.string().min(1), nodeId: z.string().min(1) });
const jobIdSchema = withParams({ jobId: z.string().min(1) });
const jobTaskSchema = withParams({ jobId: z.string().min(1), taskId: z.string().min(1) });
const scheduleIdSchema = withParams({ jobScheduleId: z.string().min(1) });
const applicationIdSchema = withParams({ applicationId: z.string().min(1) });
const certificateSchema = withParams({
  thumbprintAlgorithm: z.string().min(1),
  thumbprint: z.string().min(1),
});
const taskFilePathSchema = withParams({
  jobId: z.string().min(1),
  taskId: z.string().min(1),
  filePath: z.string().min(1),
});
const nodeFilePathSchema = withParams({
  poolId: z.string().min(1),
  nodeId: z.string().min(1),
  filePath: z.string().min(1),
});
const nodeUserSchema = withParams({
  poolId: z.string().min(1),
  nodeId: z.string().min(1),
  userName: z.string().min(1),
});

/** Schema used by an operation, keyed by operation id. */
const SCHEMAS: Readonly<Record<OperationId, z.ZodTypeAny>> = {
  Application_List: listSchema,
  Application_Get: applicationIdSchema,
  Certificate_List: listSchema,
  Certificate_Add: listSchema,
  Certificate_Delete: certificateSchema,
  Certificate_Get: certificateSchema,
  Certificate_CancelDeletion: certificateSchema,
  Job_List: listSchema,
  Job_Add: listSchema,
  Job_Delete: jobIdSchema,
  Job_Get: jobIdSchema,
  Job_Patch: jobIdSchema,
  Job_Update: jobIdSchema,
  Task_AddCollection: jobIdSchema,
  Job_Disable: jobIdSchema,
  Job_Enable: jobIdSchema,
  Job_ListPreparationAndReleaseTaskStatus: jobIdSchema,
  Task_List: jobIdSchema,
  Task_Add: jobIdSchema,
  Task_Delete: jobTaskSchema,
  Task_Get: jobTaskSchema,
  Task_Update: jobTaskSchema,
  File_ListFromTask: jobTaskSchema,
  File_DeleteFromTask: taskFilePathSchema,
  File_GetFromTask: taskFilePathSchema,
  File_GetPropertiesFromTask: taskFilePathSchema,
  Task_Reactivate: jobTaskSchema,
  Task_ListSubtasks: jobTaskSchema,
  Task_Terminate: jobTaskSchema,
  Job_Terminate: jobIdSchema,
  JobSchedule_List: listSchema,
  JobSchedule_Add: listSchema,
  JobSchedule_Delete: scheduleIdSchema,
  JobSchedule_Get: scheduleIdSchema,
  JobSchedule_Exists: scheduleIdSchema,
  JobSchedule_Patch: scheduleIdSchema,
  JobSchedule_Update: scheduleIdSchema,
  JobSchedule_Disable: scheduleIdSchema,
  JobSchedule_Enable: scheduleIdSchema,
  Job_ListFromJobSchedule: scheduleIdSchema,
  JobSchedule_Terminate: scheduleIdSchema,
  Job_GetAllLifetimeStatistics: listSchema,
  Pool_GetAllLifetimeStatistics: listSchema,
  Account_ListNodeAgentSkus: listSchema,
  Pool_List: listSchema,
  Pool_Add: listSchema,
  Pool_Delete: poolIdSchema,
  Pool_Get: poolIdSchema,
  Pool_Exists: poolIdSchema,
  Pool_Patch: poolIdSchema,
  Pool_DisableAutoScale: poolIdSchema,
  Pool_EnableAutoScale: poolIdSchema,
  Pool_EvaluateAutoScale: poolIdSchema,
  ComputeNode_List: poolIdSchema,
  ComputeNode_Get: nodeIdSchema,
  ComputeNode_DisableScheduling: nodeIdSchema,
  ComputeNode_EnableScheduling: nodeIdSchema,
  File_ListFromComputeNode: nodeIdSchema,
  File_DeleteFromComputeNode: nodeFilePathSchema,
  File_GetFromComputeNode: nodeFilePathSchema,
  File_GetPropertiesFromComputeNode: nodeFilePathSchema,
  ComputeNode_GetRemoteDesktop: nodeIdSchema,
  ComputeNode_Reboot: nodeIdSchema,
  ComputeNode_Reimage: nodeIdSchema,
  ComputeNode_GetRemoteLoginSettings: nodeIdSchema,
  ComputeNode_AddUser: nodeIdSchema,
  ComputeNode_DeleteUser: nodeUserSchema,
  ComputeNode_UpdateUser: nodeUserSchema,
  Pool_RemoveNodes: poolIdSchema,
  Pool_Resize: poolIdSchema,
  Pool_StopResize: poolIdSchema,
  Pool_UpdateProperties: poolIdSchema,
  Pool_UpgradeOS: poolIdSchema,
  Pool_ListUsageMetrics: listSchema,
};

/** Human-readable summaries, keyed by operation id. */
const DESCRIPTIONS: Readonly<Record<OperationId, string>> = {
  Application_List: "Lists all of the applications available in the specified account.",
  Application_Get: "Gets information about the specified application.",
  Certificate_List: "Lists all of the certificates that have been added to the specified account.",
  Certificate_Add: "Adds a certificate to the specified account.",
  Certificate_Delete: "Deletes a certificate from the specified account.",
  Certificate_Get: "Gets information about the specified certificate.",
  Certificate_CancelDeletion: "Cancels a failed deletion of a certificate from the specified account.",
  Job_List: "Lists all of the jobs in the specified account.",
  Job_Add: "Adds a job to the specified account.",
  Job_Delete: "Deletes a job and all of its tasks.",
  Job_Get: "Gets information about the specified job.",
  Job_Patch: "Updates the properties of the specified job, replacing only the fields provided.",
  Job_Update: "Updates the properties of the specified job, fully replacing updatable fields.",
  Task_AddCollection: "Adds a collection of tasks to the specified job.",
  Job_Disable: "Disables the specified job, preventing new tasks from running.",
  Job_Enable: "Enables the specified job, allowing new tasks to run.",
  Job_ListPreparationAndReleaseTaskStatus:
    "Lists the execution status of the Job Preparation and Job Release tasks for a job across compute nodes.",
  Task_List: "Lists all of the tasks associated with the specified job.",
  Task_Add: "Adds a task to the specified job.",
  Task_Delete: "Deletes a task from the specified job.",
  Task_Get: "Gets information about the specified task.",
  Task_Update: "Updates the properties of the specified task.",
  File_ListFromTask: "Lists the files in a task's directory on its compute node.",
  File_DeleteFromTask: "Deletes the specified task file from the compute node where the task ran.",
  File_GetFromTask: "Returns the content of the specified task file.",
  File_GetPropertiesFromTask: "Gets the properties of the specified task file.",
  Task_Reactivate: "Reactivates the specified task.",
  Task_ListSubtasks: "Lists all of the subtasks of the specified multi-instance task.",
  Task_Terminate: "Terminates the specified task.",
  Job_Terminate: "Terminates the specified job, marking it as completed.",
  JobSchedule_List: "Lists all of the job schedules in the specified account.",
  JobSchedule_Add: "Adds a job schedule to the specified account.",
  JobSchedule_Delete: "Deletes a job schedule from the specified account.",
  JobSchedule_Get: "Gets information about the specified job schedule.",
  JobSchedule_Exists: "Checks whether the specified job schedule exists.",
  JobSchedule_Patch: "Updates the properties of the specified job schedule, replacing only the fields provided.",
  JobSchedule_Update: "Updates the properties of the specified job schedule, fully replacing updatable fields.",
  JobSchedule_Disable: "Disables a job schedule so no new jobs are created.",
  JobSchedule_Enable: "Enables a job schedule.",
  Job_ListFromJobSchedule: "Lists the jobs that have been created under the specified job schedule.",
  JobSchedule_Terminate: "Terminates a job schedule.",
  Job_GetAllLifetimeStatistics: "Gets lifetime summary statistics for all of the jobs in the specified account.",
  Pool_GetAllLifetimeStatistics: "Gets lifetime summary statistics for all of the pools in the specified account.",
  Account_ListNodeAgentSkus: "Lists all node agent SKUs supported by the Azure Batch service.",
  Pool_List: "Lists all of the pools in the specified account.",
  Pool_Add: "Adds a pool to the specified account.",
  Pool_Delete: "Deletes a pool from the specified account.",
  Pool_Get: "Gets information about the specified pool.",
  Pool_Exists: "Gets basic properties of a pool, confirming whether it exists.",
  Pool_Patch: "Updates the properties of the specified pool, replacing only the fields provided.",
  Pool_DisableAutoScale: "Disables automatic scaling for a pool.",
  Pool_EnableAutoScale: "Enables automatic scaling for a pool.",
  Pool_EvaluateAutoScale: "Gets the result of evaluating an automatic scaling formula on the pool.",
  ComputeNode_List: "Lists the compute nodes in the specified pool.",
  ComputeNode_Get: "Gets information about the specified compute node.",
  ComputeNode_DisableScheduling: "Disables task scheduling on the specified compute node.",
  ComputeNode_EnableScheduling: "Enables task scheduling on the specified compute node.",
  File_ListFromComputeNode: "Lists all of the files in task directories on the specified compute node.",
  File_DeleteFromComputeNode: "Deletes the specified file from the compute node.",
  File_GetFromComputeNode: "Returns the content of the specified compute node file.",
  File_GetPropertiesFromComputeNode: "Gets the properties of the specified compute node file.",
  ComputeNode_GetRemoteDesktop: "Gets the Remote Desktop Protocol file for the specified compute node.",
  ComputeNode_Reboot: "Restarts the specified compute node.",
  ComputeNode_Reimage: "Reinstalls the operating system on the specified compute node.",
  ComputeNode_GetRemoteLoginSettings: "Gets the settings required for remote login to a compute node.",
  ComputeNode_AddUser: "Adds a user account to the specified compute node.",
  ComputeNode_DeleteUser: "Deletes a user account from the specified compute node.",
  ComputeNode_UpdateUser: "Updates the password or expiration time of a user account on the specified compute node.",
  Pool_RemoveNodes: "Removes compute nodes from the specified pool.",
  Pool_Resize: "Changes the number of compute nodes that are assigned to a pool.",
  Pool_StopResize: "Stops an ongoing resize operation on the pool.",
  Pool_UpdateProperties: "Updates the properties of the specified pool, fully replacing updatable fields.",
  Pool_UpgradeOS: "Upgrades the operating system of the specified pool.",
  Pool_ListUsageMetrics: "Lists the usage metrics, aggregated by pool across time intervals, for the account.",
};

/** Convert an operation id such as `Pool_Get` into a snake_case tool name. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof BatchApiError ? error.status : 0;
  const code = error instanceof BatchApiError && error.code ? ` ${error.code}` : "";
  return {
    content: [{ type: "text", text: status > 0 ? `${status}:${code} ${message}` : message }],
    isError: true,
  };
}

/** Collect named arguments matching `{placeholder}` segments into the path map. */
function toParams(parsed: Record<string, unknown>, template: string): OperationParams {
  const explicit = parsed.path;
  const path: Record<string, PathValue> = {};
  if (explicit && typeof explicit === "object") {
    for (const [key, value] of Object.entries(explicit as Record<string, PathValue>)) {
      path[key] = value;
    }
  }
  for (const match of template.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name === undefined || path[name] !== undefined) {
      continue;
    }
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      path[name] = value;
    }
  }
  return {
    path,
    query: parsed.query as OperationParams["query"],
    body: parsed.body,
    headers: parsed.headers as OperationParams["headers"],
  };
}

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const operationId = endpoint.operationId as OperationId;
  const schema = SCHEMAS[operationId];
  return {
    name: toolName(operationId),
    description: `${DESCRIPTIONS[operationId]} (${endpoint.method} ${endpoint.path})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        const params = toParams(parsed.data as Record<string, unknown>, endpoint.path);
        const result = await client.call(operationId, params);
        return textResult(result ?? null);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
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
