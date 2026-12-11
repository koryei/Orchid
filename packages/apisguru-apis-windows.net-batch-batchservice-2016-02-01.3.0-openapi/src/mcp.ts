import { z } from "zod";
import {
  ApiError,
  BatchClient,
  SDK_ENDPOINTS,
  type BatchResult,
  type ClientOptions,
  type EndpointSpec,
  type HttpMethod,
  type JsonValue,
  type QueryValue,
  type RequestOptions,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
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

const SERVER_NAME = "apisguru-apis-windows.net-batch-batchservice-2016-02-01.3.0-openapi";
const SERVER_VERSION = "2016-02-01.3.0";

const MAX_JSON_DEPTH = 16;
const MAX_STRING_LENGTH = 65536;
const MAX_QUERY_ENTRIES = 64;
const MAX_QUERY_VALUE_LENGTH = 8192;
const MAX_ERROR_TEXT = 2000;
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const UNSAFE_PATH = /(^|[/\\])\.{1,2}([/\\]|$)|%2e|%2f|%5c|[\u0000-\u001f\u007f\\]/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;
const QUERY_KEY = /^[A-Za-z0-9_.$@-]+$/;

function isSafeKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key);
}

/** Recursive JSON value schema with bounded depth and string size. */
function jsonAtDepth(depth: number): z.ZodType<JsonValue> {
  const scalar = z.union([
    z.string().max(MAX_STRING_LENGTH),
    z.number(),
    z.boolean(),
    z.null(),
  ]);
  if (depth <= 0) {
    return scalar;
  }
  return z.lazy(() =>
    z.union([
      z.string().max(MAX_STRING_LENGTH),
      z.number(),
      z.boolean(),
      z.null(),
      z.array(jsonAtDepth(depth - 1)).max(1024),
      z.record(z.string().refine(isSafeKey, "Unsafe object key"), jsonAtDepth(depth - 1)),
    ])
  );
}

const jsonValueSchema: z.ZodType<JsonValue> = jsonAtDepth(MAX_JSON_DEPTH);

const queryValueSchema = z.union([
  z.string().max(MAX_QUERY_VALUE_LENGTH),
  z.number(),
  z.boolean(),
]);

const querySchema = z
  .record(z.string().regex(QUERY_KEY, "Invalid query parameter name"), queryValueSchema)
  .superRefine((value, ctx) => {
    if (Object.keys(value).length > MAX_QUERY_ENTRIES) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Too many query parameters" });
    }
  });

function pathParamNames(pathTemplate: string): readonly string[] {
  return [...pathTemplate.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

function buildInputSchema(pathParams: readonly string[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams) {
    shape[name] = z
      .string()
      .min(1)
      .max(1024)
      .refine((value) => !UNSAFE_PATH.test(value), `Unsafe path parameter ${name}`)
      .describe(`Path parameter ${name}`);
  }
  shape.query = querySchema
    .optional()
    .describe("Query string parameters (api-version is always supplied by the client)");
  shape.body = jsonValueSchema.optional().describe("JSON request body for write operations");
  return z.object(shape).strict();
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

function describeEndpoint(endpoint: EndpointSpec): string {
  const human = endpoint.operationId.replace(/_/g, " ");
  return `Azure Batch ${human} (${endpoint.method} ${endpoint.path}).`;
}

type EndpointCall = (
  client: BatchClient,
  pathParams: Record<string, string>,
  options: RequestOptions
) => Promise<BatchResult<unknown>>;

const CALLS: Record<string, EndpointCall> = {
  Application_List: (c, _p, o) => c.applicationList(o),
  Application_Get: (c, p, o) => c.applicationGet(p.applicationId ?? "", o),
  Certificate_List: (c, _p, o) => c.certificateList(o),
  Certificate_Add: (c, _p, o) => c.certificateAdd(o),
  Certificate_Delete: (c, p, o) => c.certificateDelete(p.thumbprintAlgorithm ?? "", p.thumbprint ?? "", o),
  Certificate_Get: (c, p, o) => c.certificateGet(p.thumbprintAlgorithm ?? "", p.thumbprint ?? "", o),
  Certificate_CancelDeletion: (c, p, o) =>
    c.certificateCancelDeletion(p.thumbprintAlgorithm ?? "", p.thumbprint ?? "", o),
  Job_List: (c, _p, o) => c.jobList(o),
  Job_Add: (c, _p, o) => c.jobAdd(o),
  Job_Delete: (c, p, o) => c.jobDelete(p.jobId ?? "", o),
  Job_Get: (c, p, o) => c.jobGet(p.jobId ?? "", o),
  Job_Patch: (c, p, o) => c.jobPatch(p.jobId ?? "", o),
  Job_Update: (c, p, o) => c.jobUpdate(p.jobId ?? "", o),
  Task_AddCollection: (c, p, o) => c.taskAddCollection(p.jobId ?? "", o),
  Job_Disable: (c, p, o) => c.jobDisable(p.jobId ?? "", o),
  Job_Enable: (c, p, o) => c.jobEnable(p.jobId ?? "", o),
  Job_ListPreparationAndReleaseTaskStatus: (c, p, o) =>
    c.jobListPreparationAndReleaseTaskStatus(p.jobId ?? "", o),
  Task_List: (c, p, o) => c.taskList(p.jobId ?? "", o),
  Task_Add: (c, p, o) => c.taskAdd(p.jobId ?? "", o),
  Task_Delete: (c, p, o) => c.taskDelete(p.jobId ?? "", p.taskId ?? "", o),
  Task_Get: (c, p, o) => c.taskGet(p.jobId ?? "", p.taskId ?? "", o),
  Task_Update: (c, p, o) => c.taskUpdate(p.jobId ?? "", p.taskId ?? "", o),
  File_ListFromTask: (c, p, o) => c.fileListFromTask(p.jobId ?? "", p.taskId ?? "", o),
  File_DeleteFromTask: (c, p, o) => c.fileDeleteFromTask(p.jobId ?? "", p.taskId ?? "", p.fileName ?? "", o),
  File_GetFromTask: (c, p, o) => c.fileGetFromTask(p.jobId ?? "", p.taskId ?? "", p.fileName ?? "", o),
  File_GetNodeFilePropertiesFromTask: (c, p, o) =>
    c.fileGetNodeFilePropertiesFromTask(p.jobId ?? "", p.taskId ?? "", p.fileName ?? "", o),
  Task_ListSubtasks: (c, p, o) => c.taskListSubtasks(p.jobId ?? "", p.taskId ?? "", o),
  Task_Terminate: (c, p, o) => c.taskTerminate(p.jobId ?? "", p.taskId ?? "", o),
  Job_Terminate: (c, p, o) => c.jobTerminate(p.jobId ?? "", o),
  JobSchedule_List: (c, _p, o) => c.jobScheduleList(o),
  JobSchedule_Add: (c, _p, o) => c.jobScheduleAdd(o),
  JobSchedule_Delete: (c, p, o) => c.jobScheduleDelete(p.jobScheduleId ?? "", o),
  JobSchedule_Get: (c, p, o) => c.jobScheduleGet(p.jobScheduleId ?? "", o),
  JobSchedule_Exists: (c, p, o) => c.jobScheduleExists(p.jobScheduleId ?? "", o),
  JobSchedule_Patch: (c, p, o) => c.jobSchedulePatch(p.jobScheduleId ?? "", o),
  JobSchedule_Update: (c, p, o) => c.jobScheduleUpdate(p.jobScheduleId ?? "", o),
  JobSchedule_Disable: (c, p, o) => c.jobScheduleDisable(p.jobScheduleId ?? "", o),
  JobSchedule_Enable: (c, p, o) => c.jobScheduleEnable(p.jobScheduleId ?? "", o),
  Job_ListFromJobSchedule: (c, p, o) => c.jobListFromJobSchedule(p.jobScheduleId ?? "", o),
  JobSchedule_Terminate: (c, p, o) => c.jobScheduleTerminate(p.jobScheduleId ?? "", o),
  Job_GetAllJobsLifetimeStatistics: (c, _p, o) => c.jobGetAllJobsLifetimeStatistics(o),
  Pool_GetAllPoolsLifetimeStatistics: (c, _p, o) => c.poolGetAllPoolsLifetimeStatistics(o),
  Account_ListNodeAgentSkus: (c, _p, o) => c.accountListNodeAgentSkus(o),
  Pool_List: (c, _p, o) => c.poolList(o),
  Pool_Add: (c, _p, o) => c.poolAdd(o),
  Pool_Delete: (c, p, o) => c.poolDelete(p.poolId ?? "", o),
  Pool_Get: (c, p, o) => c.poolGet(p.poolId ?? "", o),
  Pool_Exists: (c, p, o) => c.poolExists(p.poolId ?? "", o),
  Pool_Patch: (c, p, o) => c.poolPatch(p.poolId ?? "", o),
  Pool_DisableAutoScale: (c, p, o) => c.poolDisableAutoScale(p.poolId ?? "", o),
  Pool_EnableAutoScale: (c, p, o) => c.poolEnableAutoScale(p.poolId ?? "", o),
  Pool_EvaluateAutoScale: (c, p, o) => c.poolEvaluateAutoScale(p.poolId ?? "", o),
  ComputeNode_List: (c, p, o) => c.computeNodeList(p.poolId ?? "", o),
  ComputeNode_Get: (c, p, o) => c.computeNodeGet(p.poolId ?? "", p.nodeId ?? "", o),
  ComputeNode_DisableScheduling: (c, p, o) => c.computeNodeDisableScheduling(p.poolId ?? "", p.nodeId ?? "", o),
  ComputeNode_EnableScheduling: (c, p, o) => c.computeNodeEnableScheduling(p.poolId ?? "", p.nodeId ?? "", o),
  File_ListFromComputeNode: (c, p, o) => c.fileListFromComputeNode(p.poolId ?? "", p.nodeId ?? "", o),
  File_DeleteFromComputeNode: (c, p, o) =>
    c.fileDeleteFromComputeNode(p.poolId ?? "", p.nodeId ?? "", p.fileName ?? "", o),
  File_GetFromComputeNode: (c, p, o) =>
    c.fileGetFromComputeNode(p.poolId ?? "", p.nodeId ?? "", p.fileName ?? "", o),
  File_GetNodeFilePropertiesFromComputeNode: (c, p, o) =>
    c.fileGetNodeFilePropertiesFromComputeNode(p.poolId ?? "", p.nodeId ?? "", p.fileName ?? "", o),
  ComputeNode_GetRemoteDesktop: (c, p, o) => c.computeNodeGetRemoteDesktop(p.poolId ?? "", p.nodeId ?? "", o),
  ComputeNode_Reboot: (c, p, o) => c.computeNodeReboot(p.poolId ?? "", p.nodeId ?? "", o),
  ComputeNode_Reimage: (c, p, o) => c.computeNodeReimage(p.poolId ?? "", p.nodeId ?? "", o),
  ComputeNode_GetRemoteLoginSettings: (c, p, o) =>
    c.computeNodeGetRemoteLoginSettings(p.poolId ?? "", p.nodeId ?? "", o),
  ComputeNode_AddUser: (c, p, o) => c.computeNodeAddUser(p.poolId ?? "", p.nodeId ?? "", o),
  ComputeNode_DeleteUser: (c, p, o) =>
    c.computeNodeDeleteUser(p.poolId ?? "", p.nodeId ?? "", p.userName ?? "", o),
  ComputeNode_UpdateUser: (c, p, o) =>
    c.computeNodeUpdateUser(p.poolId ?? "", p.nodeId ?? "", p.userName ?? "", o),
  Pool_RemoveNodes: (c, p, o) => c.poolRemoveNodes(p.poolId ?? "", o),
  Pool_Resize: (c, p, o) => c.poolResize(p.poolId ?? "", o),
  Pool_StopResize: (c, p, o) => c.poolStopResize(p.poolId ?? "", o),
  Pool_UpdateProperties: (c, p, o) => c.poolUpdateProperties(p.poolId ?? "", o),
  Pool_UpgradeOS: (c, p, o) => c.poolUpgradeOS(p.poolId ?? "", o),
  Pool_ListPoolUsageMetrics: (c, _p, o) => c.poolListPoolUsageMetrics(o),
};

function scrub(text: string): string {
  return text
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(CONTROL_CHARS, " ")
    .slice(0, MAX_ERROR_TEXT);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = scrub(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BatchClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint: EndpointSpec): McpTool => {
    const pathParams = pathParamNames(endpoint.path);
    const inputSchema = buildInputSchema(pathParams);
    const call = CALLS[endpoint.operationId];
    return {
      name: toolName(endpoint.operationId),
      description: describeEndpoint(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const values = parsed.data as Record<string, unknown>;
        const pathValues: Record<string, string> = {};
        for (const name of pathParams) {
          pathValues[name] = String(values[name] ?? "");
        }
        const options: RequestOptions = {
          query: (values.query ?? {}) as Record<string, QueryValue>,
          body: values.body as JsonValue | undefined,
        };
        if (!call) {
          return errorResult(new Error(`No SDK binding for operation ${endpoint.operationId}`));
        }
        try {
          return textResult(await call(client, pathValues, options));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BatchClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BatchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BatchClient());

export type { ClientOptions, HttpMethod };
