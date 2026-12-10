import { z } from "zod";
import {
  ApiError,
  BatchClient,
  type ConditionalOptions,
  type HttpMethod,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the Azure Batch data plane. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchservice-2019-08-01.10.0-swagger";
const SERVER_VERSION = "2019-08-01.10.0";

/** Query parameters of the OpenAPI document, keyed by their MCP field name. */
const QUERY_PARAMS = {
  filter: "$filter",
  select: "$select",
  expand: "$expand",
  maxResults: "maxresults",
  timeout: "timeout",
  recursive: "recursive",
  startTime: "starttime",
  endTime: "endtime",
} as const;

type QueryField = keyof typeof QUERY_PARAMS;

/** Header parameters of the OpenAPI document, keyed by their MCP field name. */
const HEADER_PARAMS = {
  clientRequestId: "client-request-id",
  returnClientRequestId: "return-client-request-id",
  ocpDate: "ocp-date",
  ifMatch: "If-Match",
  ifNoneMatch: "If-None-Match",
  ifModifiedSince: "If-Modified-Since",
  ifUnmodifiedSince: "If-Unmodified-Since",
  ocpRange: "ocp-range",
} as const;

type HeaderField = keyof typeof HEADER_PARAMS;

const COMMON_HEADERS: readonly HeaderField[] = ["clientRequestId", "returnClientRequestId", "ocpDate"];
const CONDITIONAL_HEADERS: readonly HeaderField[] = [
  ...COMMON_HEADERS,
  "ifMatch",
  "ifNoneMatch",
  "ifModifiedSince",
  "ifUnmodifiedSince",
];

const QUERY_SCHEMAS: Record<QueryField, z.ZodTypeAny> = {
  filter: z.string().optional().describe("OData $filter clause"),
  select: z.string().optional().describe("OData $select clause"),
  expand: z.string().optional().describe("OData $expand clause"),
  maxResults: z.number().int().positive().max(1000).optional().describe("Maximum number of items per page"),
  timeout: z.number().int().positive().optional().describe("Server-side timeout in seconds"),
  recursive: z.boolean().optional().describe("Whether to operate on directory children recursively"),
  startTime: z.string().optional().describe("Earliest time for which metrics are returned (ISO-8601)"),
  endTime: z.string().optional().describe("Latest time for which metrics are returned (ISO-8601)"),
};

const HEADER_SCHEMAS: Record<HeaderField, z.ZodTypeAny> = {
  clientRequestId: z.string().uuid().optional().describe("Caller-generated request identity GUID"),
  returnClientRequestId: z.boolean().optional().describe("Whether the server echoes client-request-id"),
  ocpDate: z.string().optional().describe("Time the request was issued, RFC 1123 format"),
  ifMatch: z.string().optional().describe("Perform only if the resource ETag matches"),
  ifNoneMatch: z.string().optional().describe("Perform only if the resource ETag differs"),
  ifModifiedSince: z.string().optional().describe("Perform only if modified since this time"),
  ifUnmodifiedSince: z.string().optional().describe("Perform only if unmodified since this time"),
  ocpRange: z.string().optional().describe("Byte range to retrieve, e.g. bytes=0-1023"),
};

const PATH_PARAM_DESCRIPTIONS: Record<string, string> = {
  applicationId: "The ID of the Application",
  thumbprintAlgorithm: "The algorithm used to derive the thumbprint, must be sha1",
  thumbprint: "The thumbprint of the Certificate",
  jobId: "The ID of the Job",
  jobScheduleId: "The ID of the Job Schedule",
  taskId: "The ID of the Task",
  filePath: "The path to the file or directory on the Compute Node",
  poolId: "The ID of the Pool",
  nodeId: "The ID of the Compute Node",
  userName: "The name of the user account on the Compute Node",
};

const JSON_BODY = z.record(z.unknown()).describe("JSON request body of the operation");

interface ToolSpec {
  method: HttpMethod;
  path: string;
  operationId: string;
  summary: string;
  query?: readonly QueryField[];
  headers?: readonly HeaderField[];
  body?: "required" | "optional";
  run?: (client: BatchClient, parsed: Record<string, unknown>) => Promise<unknown>;
}

const OPERATIONS: readonly ToolSpec[] = [
  { method: "GET", path: "/applications", operationId: "Application_List", summary: "List the Applications available in the Account", query: ["maxResults"] },
  { method: "GET", path: "/applications/{applicationId}", operationId: "Application_Get", summary: "Get information about one Application" },
  { method: "GET", path: "/certificates", operationId: "Certificate_List", summary: "List the Certificates added to the Account", query: ["filter", "select", "maxResults"] },
  { method: "POST", path: "/certificates", operationId: "Certificate_Add", summary: "Add a Certificate to the Account", body: "required" },
  { method: "GET", path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})", operationId: "Certificate_Get", summary: "Get information about a Certificate", query: ["select"] },
  { method: "DELETE", path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})", operationId: "Certificate_Delete", summary: "Delete a Certificate from the Account", headers: CONDITIONAL_HEADERS },
  { method: "POST", path: "/certificates(thumbprintAlgorithm={thumbprintAlgorithm},thumbprint={thumbprint})/canceldelete", operationId: "Certificate_CancelDeletion", summary: "Cancel a failed Certificate deletion" },
  { method: "GET", path: "/jobs", operationId: "Job_List", summary: "List the Jobs in the Account", query: ["filter", "select", "expand", "maxResults"] },
  { method: "POST", path: "/jobs", operationId: "Job_Add", summary: "Add a Job to the Account", body: "required" },
  { method: "GET", path: "/jobs/{jobId}", operationId: "Job_Get", summary: "Get information about a Job", query: ["select", "expand"], headers: CONDITIONAL_HEADERS },
  { method: "PUT", path: "/jobs/{jobId}", operationId: "Job_Update", summary: "Replace the updatable properties of a Job", headers: CONDITIONAL_HEADERS, body: "required" },
  { method: "PATCH", path: "/jobs/{jobId}", operationId: "Job_Patch", summary: "Update only the specified Job properties", headers: CONDITIONAL_HEADERS, body: "required" },
  { method: "DELETE", path: "/jobs/{jobId}", operationId: "Job_Delete", summary: "Delete a Job and all of its Tasks", headers: CONDITIONAL_HEADERS },
  { method: "POST", path: "/jobs/{jobId}/addtaskcollection", operationId: "Task_AddCollection", summary: "Add a collection of Tasks to a Job", body: "required" },
  { method: "POST", path: "/jobs/{jobId}/disable", operationId: "Job_Disable", summary: "Disable a Job, preventing new Tasks from running", headers: CONDITIONAL_HEADERS, body: "required" },
  { method: "POST", path: "/jobs/{jobId}/enable", operationId: "Job_Enable", summary: "Enable a disabled Job", headers: CONDITIONAL_HEADERS },
  { method: "GET", path: "/jobs/{jobId}/jobpreparationandreleasetaskstatus", operationId: "Job_ListPreparationAndReleaseTaskStatus", summary: "List Job Preparation and Release Task statuses", query: ["filter", "select", "maxResults"] },
  { method: "GET", path: "/jobs/{jobId}/taskcounts", operationId: "Job_GetTaskCounts", summary: "Get the Task counts of a Job" },
  { method: "GET", path: "/jobs/{jobId}/tasks", operationId: "Task_List", summary: "List the Tasks of a Job", query: ["filter", "select", "expand", "maxResults"] },
  { method: "POST", path: "/jobs/{jobId}/tasks", operationId: "Task_Add", summary: "Add a Task to a Job", body: "required" },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Get", summary: "Get information about a Task", query: ["select", "expand"], headers: CONDITIONAL_HEADERS },
  { method: "PUT", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Update", summary: "Update the properties of a Task", headers: CONDITIONAL_HEADERS, body: "required" },
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}", operationId: "Task_Delete", summary: "Delete a Task from a Job", headers: CONDITIONAL_HEADERS },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/files", operationId: "File_ListFromTask", summary: "List the files in a Task directory", query: ["filter", "recursive", "maxResults"] },
  {
    method: "GET",
    path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}",
    operationId: "File_GetFromTask",
    summary: "Get the content of a Task file",
    headers: ["clientRequestId", "returnClientRequestId", "ocpDate", "ocpRange", "ifModifiedSince", "ifUnmodifiedSince"],
    run: (client, parsed) =>
      client.fileGetFromTask(text(parsed, "jobId"), text(parsed, "taskId"), text(parsed, "filePath"), {
        ocpRange: optionalText(parsed, "ocpRange"),
        ifModifiedSince: optionalText(parsed, "ifModifiedSince"),
        ifUnmodifiedSince: optionalText(parsed, "ifUnmodifiedSince"),
      }),
  },
  { method: "DELETE", path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", operationId: "File_DeleteFromTask", summary: "Delete a Task file from the Compute Node", query: ["recursive"] },
  { method: "HEAD", path: "/jobs/{jobId}/tasks/{taskId}/files/{filePath}", operationId: "File_GetPropertiesFromTask", summary: "Get the properties of a Task file", headers: ["clientRequestId", "returnClientRequestId", "ocpDate", "ifModifiedSince", "ifUnmodifiedSince"] },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/reactivate", operationId: "Task_Reactivate", summary: "Reactivate a completed Task", headers: CONDITIONAL_HEADERS },
  { method: "GET", path: "/jobs/{jobId}/tasks/{taskId}/subtasksinfo", operationId: "Task_ListSubtasks", summary: "List the subtasks of a multi-instance Task", query: ["select"] },
  { method: "POST", path: "/jobs/{jobId}/tasks/{taskId}/terminate", operationId: "Task_Terminate", summary: "Terminate a Task", headers: CONDITIONAL_HEADERS },
  { method: "POST", path: "/jobs/{jobId}/terminate", operationId: "Job_Terminate", summary: "Terminate a Job, marking it as completed", headers: CONDITIONAL_HEADERS, body: "optional" },
  { method: "GET", path: "/jobschedules", operationId: "JobSchedule_List", summary: "List the Job Schedules in the Account", query: ["filter", "select", "expand", "maxResults"] },
  { method: "POST", path: "/jobschedules", operationId: "JobSchedule_Add", summary: "Add a Job Schedule to the Account", body: "required" },
  { method: "GET", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Get", summary: "Get information about a Job Schedule", query: ["select", "expand"], headers: CONDITIONAL_HEADERS },
  { method: "PUT", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Update", summary: "Replace the updatable properties of a Job Schedule", headers: CONDITIONAL_HEADERS, body: "required" },
  { method: "PATCH", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Patch", summary: "Update only the specified Job Schedule properties", headers: CONDITIONAL_HEADERS, body: "required" },
  { method: "DELETE", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Delete", summary: "Delete a Job Schedule from the Account", headers: CONDITIONAL_HEADERS },
  { method: "HEAD", path: "/jobschedules/{jobScheduleId}", operationId: "JobSchedule_Exists", summary: "Check whether a Job Schedule exists", headers: CONDITIONAL_HEADERS },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/disable", operationId: "JobSchedule_Disable", summary: "Disable a Job Schedule", headers: CONDITIONAL_HEADERS },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/enable", operationId: "JobSchedule_Enable", summary: "Enable a Job Schedule", headers: CONDITIONAL_HEADERS },
  { method: "GET", path: "/jobschedules/{jobScheduleId}/jobs", operationId: "Job_ListFromJobSchedule", summary: "List the Jobs created under a Job Schedule", query: ["filter", "select", "expand", "maxResults"] },
  { method: "POST", path: "/jobschedules/{jobScheduleId}/terminate", operationId: "JobSchedule_Terminate", summary: "Terminate a Job Schedule", headers: CONDITIONAL_HEADERS },
  { method: "GET", path: "/lifetimejobstats", operationId: "Job_GetAllLifetimeStatistics", summary: "Get lifetime Job statistics for the Account" },
  { method: "GET", path: "/lifetimepoolstats", operationId: "Pool_GetAllLifetimeStatistics", summary: "Get lifetime Pool statistics for the Account" },
  { method: "GET", path: "/nodecounts", operationId: "Account_ListPoolNodeCounts", summary: "List Compute Node counts grouped by Pool", query: ["filter", "maxResults"] },
  { method: "GET", path: "/pools", operationId: "Pool_List", summary: "List the Pools in the Account", query: ["filter", "select", "expand", "maxResults"] },
  { method: "POST", path: "/pools", operationId: "Pool_Add", summary: "Add a Pool to the Account", body: "required" },
  { method: "GET", path: "/pools/{poolId}", operationId: "Pool_Get", summary: "Get information about a Pool", query: ["select", "expand"], headers: CONDITIONAL_HEADERS },
  { method: "PATCH", path: "/pools/{poolId}", operationId: "Pool_Patch", summary: "Update only the specified Pool properties", headers: CONDITIONAL_HEADERS, body: "required" },
  { method: "DELETE", path: "/pools/{poolId}", operationId: "Pool_Delete", summary: "Delete a Pool from the Account", headers: CONDITIONAL_HEADERS },
  { method: "HEAD", path: "/pools/{poolId}", operationId: "Pool_Exists", summary: "Check whether a Pool exists", headers: CONDITIONAL_HEADERS },
  { method: "POST", path: "/pools/{poolId}/disableautoscale", operationId: "Pool_DisableAutoScale", summary: "Disable automatic scaling of a Pool" },
  { method: "POST", path: "/pools/{poolId}/enableautoscale", operationId: "Pool_EnableAutoScale", summary: "Enable automatic scaling of a Pool", headers: CONDITIONAL_HEADERS, body: "required" },
  { method: "POST", path: "/pools/{poolId}/evaluateautoscale", operationId: "Pool_EvaluateAutoScale", summary: "Evaluate an autoscale formula on a Pool", body: "required" },
  { method: "GET", path: "/pools/{poolId}/nodes", operationId: "ComputeNode_List", summary: "List the Compute Nodes in a Pool", query: ["filter", "select", "maxResults"] },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}", operationId: "ComputeNode_Get", summary: "Get information about a Compute Node", query: ["select"] },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/disablescheduling", operationId: "ComputeNode_DisableScheduling", summary: "Disable Task scheduling on a Compute Node", body: "required" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/enablescheduling", operationId: "ComputeNode_EnableScheduling", summary: "Enable Task scheduling on a Compute Node" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/files", operationId: "File_ListFromComputeNode", summary: "List the files on a Compute Node", query: ["filter", "recursive", "maxResults"] },
  {
    method: "GET",
    path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}",
    operationId: "File_GetFromComputeNode",
    summary: "Get the content of a Compute Node file",
    headers: ["clientRequestId", "returnClientRequestId", "ocpDate", "ocpRange", "ifModifiedSince", "ifUnmodifiedSince"],
    run: (client, parsed) =>
      client.fileGetFromComputeNode(text(parsed, "poolId"), text(parsed, "nodeId"), text(parsed, "filePath"), {
        ocpRange: optionalText(parsed, "ocpRange"),
        ifModifiedSince: optionalText(parsed, "ifModifiedSince"),
        ifUnmodifiedSince: optionalText(parsed, "ifUnmodifiedSince"),
      }),
  },
  { method: "DELETE", path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", operationId: "File_DeleteFromComputeNode", summary: "Delete a file from a Compute Node", query: ["recursive"] },
  { method: "HEAD", path: "/pools/{poolId}/nodes/{nodeId}/files/{filePath}", operationId: "File_GetPropertiesFromComputeNode", summary: "Get the properties of a Compute Node file", headers: ["clientRequestId", "returnClientRequestId", "ocpDate", "ifModifiedSince", "ifUnmodifiedSince"] },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/rdp", operationId: "ComputeNode_GetRemoteDesktop", summary: "Get the RDP file of a Compute Node" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reboot", operationId: "ComputeNode_Reboot", summary: "Reboot a Compute Node", body: "required" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/reimage", operationId: "ComputeNode_Reimage", summary: "Reinstall the operating system on a Compute Node", body: "required" },
  { method: "GET", path: "/pools/{poolId}/nodes/{nodeId}/remoteloginsettings", operationId: "ComputeNode_GetRemoteLoginSettings", summary: "Get the remote login settings of a Compute Node" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/uploadbatchservicelogs", operationId: "ComputeNode_UploadBatchServiceLogs", summary: "Upload Batch service logs of a Compute Node", body: "required" },
  { method: "POST", path: "/pools/{poolId}/nodes/{nodeId}/users", operationId: "ComputeNode_AddUser", summary: "Add a user account to a Compute Node", body: "required" },
  { method: "PUT", path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}", operationId: "ComputeNode_UpdateUser", summary: "Update a user account on a Compute Node", body: "required" },
  { method: "DELETE", path: "/pools/{poolId}/nodes/{nodeId}/users/{userName}", operationId: "ComputeNode_DeleteUser", summary: "Delete a user account from a Compute Node" },
  { method: "POST", path: "/pools/{poolId}/removenodes", operationId: "Pool_RemoveNodes", summary: "Remove Compute Nodes from a Pool", headers: CONDITIONAL_HEADERS, body: "required" },
  { method: "POST", path: "/pools/{poolId}/resize", operationId: "Pool_Resize", summary: "Resize a Pool", headers: CONDITIONAL_HEADERS, body: "required" },
  { method: "POST", path: "/pools/{poolId}/stopresize", operationId: "Pool_StopResize", summary: "Stop a Pool resize operation", headers: CONDITIONAL_HEADERS },
  { method: "POST", path: "/pools/{poolId}/updateproperties", operationId: "Pool_UpdateProperties", summary: "Update the properties of a Pool", body: "required" },
  { method: "GET", path: "/poolusagemetrics", operationId: "Pool_ListUsageMetrics", summary: "List Pool usage metrics", query: ["startTime", "endTime", "filter", "maxResults"] },
  { method: "GET", path: "/supportedimages", operationId: "Account_ListSupportedImages", summary: "List the supported Virtual Machine images", query: ["filter", "maxResults"] },
];

function text(parsed: Record<string, unknown>, key: string): string {
  const value = parsed[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required parameter: ${key}`);
  }
  return value;
}

function optionalText(parsed: Record<string, unknown>, key: string): string | undefined {
  const value = parsed[key];
  return typeof value === "string" ? value : undefined;
}

function toQueryValue(value: unknown): QueryValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  return undefined;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase();
}

function buildSchema(spec: ToolSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const match of spec.path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] ?? "";
    if (key.length === 0) continue;
    shape[key] = z.string().min(1).describe(PATH_PARAM_DESCRIPTIONS[key] ?? `Path parameter ${key}`);
  }
  shape.timeout = QUERY_SCHEMAS.timeout;
  for (const field of spec.query ?? []) {
    if (field !== "timeout") shape[field] = QUERY_SCHEMAS[field];
  }
  for (const field of spec.headers ?? COMMON_HEADERS) {
    shape[field] = HEADER_SCHEMAS[field];
  }
  if (spec.body === "required") shape.body = JSON_BODY;
  if (spec.body === "optional") shape.body = JSON_BODY.optional();
  return z.object(shape).strict();
}

function encodeSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (value.includes("..") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function encodeFilePath(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  const parts = value.split(/([\\/])/);
  for (const part of parts) {
    if (part === "..") throw new Error(`Unsafe path parameter: ${value}`);
  }
  return parts.map((part) => (part === "/" || part === "\\" ? part : encodeURIComponent(part))).join("");
}

function buildOptions(parsed: Record<string, unknown>): ConditionalOptions {
  const options: ConditionalOptions = { timeout: typeof parsed.timeout === "number" ? parsed.timeout : undefined };
  options.clientRequestId = optionalText(parsed, "clientRequestId");
  options.ocpDate = optionalText(parsed, "ocpDate");
  if (typeof parsed.returnClientRequestId === "boolean") {
    options.returnClientRequestId = parsed.returnClientRequestId;
  }
  options.ifMatch = optionalText(parsed, "ifMatch");
  options.ifNoneMatch = optionalText(parsed, "ifNoneMatch");
  options.ifModifiedSince = optionalText(parsed, "ifModifiedSince");
  options.ifUnmodifiedSince = optionalText(parsed, "ifUnmodifiedSince");
  return options;
}

async function invoke(client: BatchClient, spec: ToolSpec, parsed: Record<string, unknown>): Promise<unknown> {
  let path = spec.path;
  for (const match of spec.path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] ?? "";
    const value = parsed[key];
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const raw = String(value);
    const encoded = key === "filePath" ? encodeFilePath(raw) : encodeSegment(raw);
    path = path.split(match[0]).join(encoded);
  }
  const query: Record<string, QueryValue> = {};
  for (const [field, parameter] of Object.entries(QUERY_PARAMS)) {
    if (field === "timeout") continue;
    const value = toQueryValue(parsed[field]);
    if (value !== undefined) query[parameter] = value;
  }
  const options = buildOptions(parsed);
  return client.request(spec.method, path, query, parsed.body, options);
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  if (typeof data === "string") {
    return { content: [{ type: "text", text: data }] };
  }
  const record = data as { status?: unknown };
  if (typeof record.status === "number" && Object.keys(data as Record<string, unknown>).length === 2) {
    return { content: [{ type: "text", text: `status ${record.status}` }] };
  }
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BatchClient): readonly McpTool[] {
  return OPERATIONS.map((spec): McpTool => {
    const inputSchema = buildSchema(spec);
    return {
      name: toolName(spec.operationId),
      description: `${spec.summary} (${spec.method} ${spec.path}).`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: (input) =>
        run(inputSchema, input, async (parsed) => {
          const record = parsed as Record<string, unknown>;
          return spec.run ? spec.run(client, record) : invoke(client, spec, record);
        }),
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
