import { z } from "zod";
import {
  ApiError,
  WorkflowExecutionsClient,
  type Execution,
  type GlobalParams,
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

/** Semantic MCP server exposing every operation of the Workflow Executions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-workflowexecutions-v1-openapi";
const SERVER_VERSION = "v1";

/**
 * Google resource name (`projects/p/locations/l/workflows/w/executions/e`).
 * Slash separated segments, no traversal, no control characters.
 */
const resourceName = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(1024)
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/,
      `${label} must be a slash-separated resource name without traversal segments`
    )
    .describe(`${label} (example: ${example})`);

const OPTIONAL_GLOBAL = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying a partial response."),
  key: z.string().optional().describe("API key."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return indented JSON."),
  quotaUser: z.string().max(40).optional().describe("Quota identity for server-side apps."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
} as const;

const viewSchema = z
  .enum(["EXECUTION_VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .optional()
  .describe("Fields to fill in the returned resource.");

const executionSchema = z
  .object({
    name: z.string().optional(),
    argument: z.string().optional(),
    result: z.string().optional(),
    labels: z.record(z.string()).optional(),
    callLogLevel: z
      .enum(["CALL_LOG_LEVEL_UNSPECIFIED", "LOG_ALL_CALLS", "LOG_ERRORS_ONLY", "LOG_NONE"])
      .optional(),
    disableConcurrencyQuotaOverflowBuffering: z.boolean().optional(),
  })
  .strict()
  .describe("Execution resource to create.");

const pubsubMessageSchema = z
  .object({
    attributes: z.record(z.string()).optional(),
    data: z.string().optional().describe("Base64 encoded message data."),
    messageId: z.string().optional(),
    orderingKey: z.string().optional(),
    publishTime: z.string().optional(),
  })
  .strict()
  .describe("Message of the Pub/Sub push notification.");

const getStepEntrySchema = z
  .object({
    name: resourceName(
      "Step entry name",
      "projects/p/locations/l/workflows/w/executions/e/stepEntries/1"
    ),
    view: viewSchema,
    ...OPTIONAL_GLOBAL,
  })
  .strict();

const cancelExecutionSchema = z
  .object({
    name: resourceName("Execution name", "projects/p/locations/l/workflows/w/executions/e"),
    ...OPTIONAL_GLOBAL,
  })
  .strict();

const exportDataSchema = z
  .object({
    name: resourceName("Execution name", "projects/p/locations/l/workflows/w/executions/e"),
    ...OPTIONAL_GLOBAL,
  })
  .strict();

const listCallbacksSchema = z
  .object({
    parent: resourceName("Execution name", "projects/p/locations/l/workflows/w/executions/e"),
    pageSize: z.number().int().min(1).max(100).optional(),
    pageToken: z.string().optional(),
    ...OPTIONAL_GLOBAL,
  })
  .strict();

const listExecutionsSchema = z
  .object({
    parent: resourceName("Workflow name", "projects/p/locations/l/workflows/w"),
    filter: z.string().optional(),
    orderBy: z.string().optional(),
    pageSize: z.number().int().min(1).optional(),
    pageToken: z.string().optional(),
    view: viewSchema,
    ...OPTIONAL_GLOBAL,
  })
  .strict();

const createExecutionSchema = z
  .object({
    parent: resourceName("Workflow name", "projects/p/locations/l/workflows/w"),
    execution: executionSchema.optional(),
    ...OPTIONAL_GLOBAL,
  })
  .strict();

const listStepEntriesSchema = z
  .object({
    parent: resourceName("Execution name", "projects/p/locations/l/workflows/w/executions/e"),
    filter: z.string().optional(),
    orderBy: z.string().optional(),
    pageSize: z.number().int().min(1).optional(),
    pageToken: z.string().optional(),
    skip: z.number().int().min(0).optional(),
    ...OPTIONAL_GLOBAL,
  })
  .strict();

const triggerPubsubExecutionSchema = z
  .object({
    workflow: resourceName("Workflow name", "projects/p/locations/l/workflows/w"),
    GCPCloudEventsMode: z.string().min(1).describe("Query value for __GCP_CloudEventsMode."),
    subscription: z
      .string()
      .min(1)
      .describe("Pub/Sub subscription (projects/{project}/subscriptions/{sub})."),
    message: pubsubMessageSchema,
    deliveryAttempt: z.number().int().min(0).optional(),
    ...OPTIONAL_GLOBAL,
  })
  .strict();

/** Project the flat tool input onto the SDK's `GlobalParams` shape. */
function globalParams(input: GlobalParams): GlobalParams {
  const out: GlobalParams = {};
  if (input.xgafv !== undefined) out.xgafv = input.xgafv;
  if (input.accessToken !== undefined) out.accessToken = input.accessToken;
  if (input.alt !== undefined) out.alt = input.alt;
  if (input.callback !== undefined) out.callback = input.callback;
  if (input.fields !== undefined) out.fields = input.fields;
  if (input.key !== undefined) out.key = input.key;
  if (input.oauthToken !== undefined) out.oauthToken = input.oauthToken;
  if (input.prettyPrint !== undefined) out.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) out.quotaUser = input.quotaUser;
  if (input.uploadProtocol !== undefined) out.uploadProtocol = input.uploadProtocol;
  if (input.uploadType !== undefined) out.uploadType = input.uploadType;
  return out;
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
export function createMcpTools(client: WorkflowExecutionsClient): readonly McpTool[] {
  return [
    {
      name: "step_entries_get",
      description:
        "Gets one step entry of a workflow execution, including its state, navigation info and metadata.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "workflowexecutions.projects.locations.workflows.executions.stepEntries.get",
      inputSchema: getStepEntrySchema,
      handler: (input) =>
        run(getStepEntrySchema, input, async (parsed) =>
          client.getStepEntry(parsed.name, { ...globalParams(parsed), view: parsed.view })
        ),
    },
    {
      name: "executions_cancel",
      description: "Cancels a running execution of the given name and returns the updated execution.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "workflowexecutions.projects.locations.workflows.executions.cancel",
      inputSchema: cancelExecutionSchema,
      handler: (input) =>
        run(cancelExecutionSchema, input, async (parsed) =>
          client.cancelExecution(parsed.name, {}, globalParams(parsed))
        ),
    },
    {
      name: "executions_export_data",
      description:
        "Returns all metadata stored about an execution, excluding data already available from other methods.",
      method: "GET",
      path: "/v1/{name}:exportData",
      operationId: "workflowexecutions.projects.locations.workflows.executions.exportData",
      inputSchema: exportDataSchema,
      handler: (input) =>
        run(exportDataSchema, input, async (parsed) =>
          client.exportExecutionData(parsed.name, globalParams(parsed))
        ),
    },
    {
      name: "callbacks_list",
      description:
        "Returns a list of active callbacks that belong to the execution with the given name, ordered by callback ID.",
      method: "GET",
      path: "/v1/{parent}/callbacks",
      operationId: "workflowexecutions.projects.locations.workflows.executions.callbacks.list",
      inputSchema: listCallbacksSchema,
      handler: (input) =>
        run(listCallbacksSchema, input, async (parsed) =>
          client.listCallbacks(
            parsed.parent,
            { ...globalParams(parsed), pageSize: parsed.pageSize, pageToken: parsed.pageToken }
          )
        ),
    },
    {
      name: "executions_list",
      description:
        "Returns executions of the workflow with the given name across all revisions, newest first.",
      method: "GET",
      path: "/v1/{parent}/executions",
      operationId: "workflowexecutions.projects.locations.workflows.executions.list",
      inputSchema: listExecutionsSchema,
      handler: (input) =>
        run(listExecutionsSchema, input, async (parsed) =>
          client.listExecutions(parsed.parent, {
            ...globalParams(parsed),
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            view: parsed.view,
          })
        ),
    },
    {
      name: "executions_create",
      description:
        "Creates a new execution using the latest revision of the given workflow. For more information, see Execute a workflow.",
      method: "POST",
      path: "/v1/{parent}/executions",
      operationId: "workflowexecutions.projects.locations.workflows.executions.create",
      inputSchema: createExecutionSchema,
      handler: (input) =>
        run(createExecutionSchema, input, async (parsed) =>
          client.createExecution(
            parsed.parent,
            (parsed.execution ?? {}) as Execution,
            globalParams(parsed)
          )
        ),
    },
    {
      name: "step_entries_list",
      description:
        "Lists step entries for the corresponding workflow execution, ordered by create time.",
      method: "GET",
      path: "/v1/{parent}/stepEntries",
      operationId: "workflowexecutions.projects.locations.workflows.executions.stepEntries.list",
      inputSchema: listStepEntriesSchema,
      handler: (input) =>
        run(listStepEntriesSchema, input, async (parsed) =>
          client.listStepEntries(parsed.parent, {
            ...globalParams(parsed),
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "workflows_trigger_pubsub_execution",
      description:
        "Triggers a new execution using the latest revision of the given workflow by a Pub/Sub push notification.",
      method: "POST",
      path: "/v1/{workflow}:triggerPubsubExecution",
      operationId: "workflowexecutions.projects.locations.workflows.triggerPubsubExecution",
      inputSchema: triggerPubsubExecutionSchema,
      handler: (input) =>
        run(triggerPubsubExecutionSchema, input, async (parsed) =>
          client.triggerPubsubExecution(
            parsed.workflow,
            {
              GCPCloudEventsMode: parsed.GCPCloudEventsMode,
              subscription: parsed.subscription,
              message: parsed.message,
              deliveryAttempt: parsed.deliveryAttempt,
            },
            globalParams(parsed)
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WorkflowExecutionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WorkflowExecutionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WorkflowExecutionsClient());
