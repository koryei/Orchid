import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckInRequest,
  type ClientOptions,
  type JsonObject,
  type RunPipelineRequest,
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

/** Semantic MCP server exposing every operation of the Genomics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-genomics-v2alpha1-openapi";
const SERVER_VERSION = "0.0.1";

const systemFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token for this call."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string for quota purposes."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
};

const jsonObject = z.record(z.unknown());

const runPipelineSchema = z
  .object({
    labels: z.record(z.string()).optional().describe("User-defined labels for the returned operation."),
    pipeline: jsonObject.optional().describe("Required. The description of the pipeline to run."),
    pubSubTopic: z.string().min(1).optional().describe("Existing Pub/Sub topic for status messages."),
    ...systemFields,
  })
  .strict();

const checkInBody = {
  deadlineExpired: jsonObject.optional().describe("The deadline has expired and the worker needs more time."),
  event: jsonObject.optional().describe("A workflow specific event occurred."),
  events: z.array(jsonObject).optional().describe("A list of timestamped events."),
  result: jsonObject.optional().describe("The operation has finished with the given result."),
  sosReport: z.string().min(1).optional().describe("An SOS report for an unexpected VM failure."),
  workerStatus: jsonObject.optional().describe("Data about the status of the worker VM."),
};

const workersCheckInSchema = z
  .object({
    id: z.string().min(1).describe("The VM identity token used to authenticate the instance."),
    ...checkInBody,
    ...systemFields,
  })
  .strict();

const projectsWorkersCheckInSchema = z
  .object({
    id: z.string().min(1).describe("The VM identity token used to authenticate the instance."),
    ...checkInBody,
    ...systemFields,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation's parent resource."),
    filter: z.string().optional().describe("A string for filtering Operations."),
    pageSize: z.number().int().min(0).max(256).optional().describe("Maximum results to return (max 256)."),
    pageToken: z.string().min(1).optional().describe("The standard list page token."),
    ...systemFields,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to be cancelled."),
    body: jsonObject.optional().describe("CancelOperationRequest payload."),
    ...systemFields,
  })
  .strict();

/** Map the shared Google system fields onto the SDK's per-call options. */
function callOptions(parsed: Record<string, unknown>): {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
} {
  const out: {
    xgafv?: "1" | "2";
    accessToken?: string;
    alt?: "json" | "media" | "proto";
    callback?: string;
    fields?: string;
    key?: string;
    oauthToken?: string;
    prettyPrint?: boolean;
    quotaUser?: string;
    uploadProtocol?: string;
    uploadType?: string;
  } = {};
  if (parsed.xgafv === "1" || parsed.xgafv === "2") out.xgafv = parsed.xgafv;
  if (typeof parsed.accessToken === "string") out.accessToken = parsed.accessToken;
  if (parsed.alt === "json" || parsed.alt === "media" || parsed.alt === "proto") out.alt = parsed.alt;
  if (typeof parsed.callback === "string") out.callback = parsed.callback;
  if (typeof parsed.fields === "string") out.fields = parsed.fields;
  if (typeof parsed.key === "string") out.key = parsed.key;
  if (typeof parsed.oauthToken === "string") out.oauthToken = parsed.oauthToken;
  if (typeof parsed.prettyPrint === "boolean") out.prettyPrint = parsed.prettyPrint;
  if (typeof parsed.quotaUser === "string") out.quotaUser = parsed.quotaUser;
  if (typeof parsed.uploadProtocol === "string") out.uploadProtocol = parsed.uploadProtocol;
  if (typeof parsed.uploadType === "string") out.uploadType = parsed.uploadType;
  return out;
}

function asJsonObject(value: unknown): JsonObject | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as JsonObject;
  }
  return undefined;
}

function asCheckInRequest(parsed: Record<string, unknown>): CheckInRequest {
  const body: CheckInRequest = {};
  const deadlineExpired = asJsonObject(parsed.deadlineExpired);
  if (deadlineExpired) body.deadlineExpired = deadlineExpired;
  const event = asJsonObject(parsed.event);
  if (event) body.event = event;
  if (Array.isArray(parsed.events)) {
    body.events = parsed.events.map((entry) => asJsonObject(entry) ?? {});
  }
  const result = asJsonObject(parsed.result);
  if (result) body.result = result;
  if (typeof parsed.sosReport === "string") body.sosReport = parsed.sosReport;
  const workerStatus = asJsonObject(parsed.workerStatus);
  if (workerStatus) body.workerStatus = workerStatus;
  return body;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "pipelines_run",
      description:
        "Runs a pipeline and returns a long-running Operation whose metadata describes the execution (POST /v2alpha1/pipelines:run).",
      method: "POST",
      path: "/v2alpha1/pipelines:run",
      operationId: "genomics.pipelines.run",
      inputSchema: runPipelineSchema,
      handler: (input) =>
        run(runPipelineSchema, input, async (parsed) => {
          const body: RunPipelineRequest = {};
          if (parsed.labels) body.labels = parsed.labels;
          if (parsed.pipeline) body.pipeline = parsed.pipeline;
          if (parsed.pubSubTopic) body.pubSubTopic = parsed.pubSubTopic;
          return client.runPipeline(body, callOptions(parsed));
        }),
    },
    {
      name: "workers_check_in",
      description:
        "Worker check-in: retrieves the assigned operation and reports periodic status updates (POST /v2alpha1/workers/{id}:checkIn).",
      method: "POST",
      path: "/v2alpha1/workers/{id}:checkIn",
      operationId: "genomics.workers.checkIn",
      inputSchema: workersCheckInSchema,
      handler: (input) =>
        run(workersCheckInSchema, input, async (parsed) =>
          client.workersCheckIn(parsed.id, asCheckInRequest(parsed), callOptions(parsed))
        ),
    },
    {
      name: "projects_workers_check_in",
      description:
        "Project-scoped worker check-in for the assigned operation (POST /v2alpha1/{id}:checkIn).",
      method: "POST",
      path: "/v2alpha1/{id}:checkIn",
      operationId: "genomics.projects.workers.checkIn",
      inputSchema: projectsWorkersCheckInSchema,
      handler: (input) =>
        run(projectsWorkersCheckInSchema, input, async (parsed) =>
          client.projectsWorkersCheckIn(parsed.id, asCheckInRequest(parsed), callOptions(parsed))
        ),
    },
    {
      name: "projects_operations_list",
      description:
        "Lists operations that match the specified filter in the request (GET /v2alpha1/{name}).",
      method: "GET",
      path: "/v2alpha1/{name}",
      operationId: "genomics.projects.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations(parsed.name, {
            ...callOptions(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "projects_operations_cancel",
      description:
        "Starts asynchronous cancellation of a long-running operation (POST /v2alpha1/{name}:cancel).",
      method: "POST",
      path: "/v2alpha1/{name}:cancel",
      operationId: "genomics.projects.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(parsed.name, parsed.body ?? {}, callOptions(parsed))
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
