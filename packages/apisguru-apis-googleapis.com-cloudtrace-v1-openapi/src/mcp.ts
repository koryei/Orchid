import { z } from "zod";
import {
  ApiError,
  CloudTraceClient,
  type ClientOptions,
  type Empty,
  type ListTracesResponse,
  type Trace,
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

/** Semantic MCP server exposing every operation of the Cloud Trace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Google common request options shared by every tool schema. */
interface CommonInput {
  readonly projectId: string;
  readonly key?: string | undefined;
  readonly accessToken?: string | undefined;
  readonly fields?: string | undefined;
  readonly quotaUser?: string | undefined;
  readonly prettyPrint?: boolean | undefined;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudtrace-v1-openapi";
const SERVER_VERSION = "0.0.1";

const traceSpanSchema = z
  .object({
    name: z.string().optional(),
    spanId: z.string().optional(),
    parentSpanId: z.string().optional(),
    kind: z.enum(["SPAN_KIND_UNSPECIFIED", "RPC_SERVER", "RPC_CLIENT"]).optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    labels: z.record(z.string()).optional(),
  })
  .passthrough();

const traceSchema = z
  .object({
    projectId: z.string().optional(),
    traceId: z.string().optional(),
    spans: z.array(traceSpanSchema).optional(),
  })
  .passthrough();

const commonFields = {
  projectId: z.string().min(1).describe("Required. ID of the Cloud project where the trace data is stored."),
  key: z.string().min(1).optional().describe("API key; required unless an OAuth 2.0 token is provided."),
  accessToken: z.string().min(1).optional().describe("OAuth 2.0 access token for the request."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket for the request, at most 40 characters."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
};

const listTracesSchema = z
  .object({
    ...commonFields,
    endTime: z.string().optional().describe("End of the time interval (inclusive) of collected trace data."),
    filter: z
      .string()
      .optional()
      .describe("Filter against labels, spans, latency, method or url, e.g. latency:24ms or +http.method:GET."),
    orderBy: z
      .string()
      .optional()
      .describe("Sort field: trace_id, name, duration or start; append 'desc' for descending order."),
    pageSize: z.number().int().optional().describe("Maximum number of traces to return."),
    pageToken: z.string().optional().describe("Token from a previous nextPageToken to continue paging."),
    startTime: z.string().optional().describe("Start of the time interval (inclusive) of collected trace data."),
    view: z
      .enum(["VIEW_TYPE_UNSPECIFIED", "MINIMAL", "ROOTSPAN", "COMPLETE"])
      .optional()
      .describe("Type of data returned for traces in the list; defaults to MINIMAL."),
  })
  .strict();

const getTraceSchema = z
  .object({
    ...commonFields,
    traceId: z.string().min(1).describe("Required. ID of the trace to return."),
  })
  .strict();

const patchTracesSchema = z
  .object({
    ...commonFields,
    traces: z
      .array(traceSchema)
      .describe("New or updated traces to send; matching IDs are merged, new IDs create traces."),
  })
  .strict();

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

function commonQuery(input: CommonInput): {
  key?: string;
  accessToken?: string;
  fields?: string;
  quotaUser?: string;
  prettyPrint?: boolean;
} {
  return {
    key: input.key,
    accessToken: input.accessToken,
    fields: input.fields,
    quotaUser: input.quotaUser,
    prettyPrint: input.prettyPrint,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudTraceClient): readonly McpTool[] {
  return [
    {
      name: "cloudtrace_projects_traces_list",
      description:
        "List traces matching a filter for a Cloud project (GET /v1/projects/{projectId}/traces), with pagination, ordering and view selection.",
      method: "GET",
      path: "/v1/projects/{projectId}/traces",
      operationId: "cloudtrace.projects.traces.list",
      inputSchema: listTracesSchema,
      handler: (input) =>
        run(listTracesSchema, input, async (parsed): Promise<ListTracesResponse> =>
          client.listTraces({
            ...commonQuery(parsed),
            projectId: parsed.projectId,
            endTime: parsed.endTime,
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            startTime: parsed.startTime,
            view: parsed.view,
          })
        ),
    },
    {
      name: "cloudtrace_projects_traces_get",
      description:
        "Get a single trace by its ID from a Cloud project (GET /v1/projects/{projectId}/traces/{traceId}).",
      method: "GET",
      path: "/v1/projects/{projectId}/traces/{traceId}",
      operationId: "cloudtrace.projects.traces.get",
      inputSchema: getTraceSchema,
      handler: (input) =>
        run(getTraceSchema, input, async (parsed): Promise<Trace> =>
          client.getTrace({ ...commonQuery(parsed), projectId: parsed.projectId, traceId: parsed.traceId })
        ),
    },
    {
      name: "cloudtrace_projects_patch_traces",
      description:
        "Send new traces to Cloud Trace or update existing ones (PATCH /v1/projects/{projectId}/traces); matching trace IDs are merged.",
      method: "PATCH",
      path: "/v1/projects/{projectId}/traces",
      operationId: "cloudtrace.projects.patchTraces",
      inputSchema: patchTracesSchema,
      handler: (input) =>
        run(patchTracesSchema, input, async (parsed): Promise<Empty> =>
          client.patchTraces({
            ...commonQuery(parsed),
            projectId: parsed.projectId,
            body: { traces: parsed.traces },
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudTraceClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudTraceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudTraceClient());

export type { ClientOptions };
