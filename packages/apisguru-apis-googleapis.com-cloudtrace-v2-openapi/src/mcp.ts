import { z } from "zod";
import {
  ApiError,
  CloudTraceClient,
  type BatchWriteSpansRequest,
  type ClientOptions,
  type Empty,
  type Span,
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

/** Semantic MCP server exposing every operation of the Cloud Trace API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudtrace-v2-openapi";
const SERVER_VERSION = "0.0.1";

const truncatableStringSchema = z
  .object({
    value: z.string().optional().describe("The shortened string value."),
    truncatedByteCount: z
      .number()
      .int()
      .optional()
      .describe("The number of bytes removed from the original string."),
  })
  .strict();

const attributeValueSchema = z
  .object({
    boolValue: z.boolean().optional().describe("A Boolean value."),
    intValue: z.string().optional().describe("A 64-bit signed integer encoded as a string."),
    stringValue: truncatableStringSchema.optional().describe("A string up to 256 bytes long."),
  })
  .strict();

const attributesSchema = z
  .object({
    attributeMap: z
      .record(attributeValueSchema)
      .optional()
      .describe("A set of attributes keyed by attribute name."),
    droppedAttributesCount: z
      .number()
      .int()
      .optional()
      .describe("The number of attributes that were discarded."),
  })
  .strict();

const annotationSchema = z
  .object({
    attributes: attributesSchema.optional().describe("A set of attributes on the annotation."),
    description: truncatableStringSchema.optional().describe("A user-supplied message."),
  })
  .strict();

const linkSchema = z
  .object({
    attributes: attributesSchema.optional().describe("A set of attributes on the link."),
    spanId: z.string().optional().describe("The span id of the linked span."),
    traceId: z.string().optional().describe("The trace id of the linked trace."),
    type: z
      .enum(["TYPE_UNSPECIFIED", "CHILD_LINKED_SPAN", "PARENT_LINKED_SPAN"])
      .optional()
      .describe("The relationship of the current span relative to the linked span."),
  })
  .strict();

const linksSchema = z
  .object({
    droppedLinksCount: z.number().int().optional().describe("The number of dropped links."),
    link: z.array(linkSchema).optional().describe("A collection of links."),
  })
  .strict();

const messageEventSchema = z
  .object({
    compressedSizeBytes: z.string().optional().describe("The number of compressed bytes."),
    id: z.string().optional().describe("An identifier matching SENT and RECEIVED events."),
    type: z
      .enum(["TYPE_UNSPECIFIED", "SENT", "RECEIVED"])
      .optional()
      .describe("Whether the message was sent or received."),
    uncompressedSizeBytes: z.string().optional().describe("The number of uncompressed bytes."),
  })
  .strict();

const timeEventSchema = z
  .object({
    annotation: annotationSchema.optional().describe("Text annotation with attributes."),
    messageEvent: messageEventSchema.optional().describe("A message sent/received event."),
    time: z.string().optional().describe("The timestamp indicating when the event occurred."),
  })
  .strict();

const timeEventsSchema = z
  .object({
    droppedAnnotationsCount: z.number().int().optional().describe("Dropped annotation count."),
    droppedMessageEventsCount: z.number().int().optional().describe("Dropped message event count."),
    timeEvent: z.array(timeEventSchema).optional().describe("A collection of time events."),
  })
  .strict();

const moduleSchema = z
  .object({
    buildId: truncatableStringSchema.optional().describe("A unique identifier for the module."),
    module: truncatableStringSchema.optional().describe("The module path or name."),
  })
  .strict();

const stackFrameSchema = z
  .object({
    columnNumber: z.string().optional().describe("The column number of the call."),
    fileName: truncatableStringSchema.optional().describe("The source file name."),
    functionName: truncatableStringSchema.optional().describe("The fully-qualified function name."),
    lineNumber: z.string().optional().describe("The line number of the call."),
    loadModule: moduleSchema.optional().describe("The binary module the code was loaded from."),
    originalFunctionName: truncatableStringSchema
      .optional()
      .describe("An un-mangled function name."),
    sourceVersion: truncatableStringSchema.optional().describe("The deployed source version."),
  })
  .strict();

const stackFramesSchema = z
  .object({
    droppedFramesCount: z.number().int().optional().describe("The number of dropped frames."),
    frame: z.array(stackFrameSchema).optional().describe("Stack frames in this call stack."),
  })
  .strict();

const stackTraceSchema = z
  .object({
    stackFrames: stackFramesSchema.optional().describe("Stack frames in this stack trace."),
    stackTraceHashId: z.string().optional().describe("A hash id conserving network bandwidth."),
  })
  .strict();

const statusSchema = z
  .object({
    code: z.number().int().optional().describe("The status code, a google.rpc.Code value."),
    details: z.array(z.record(z.unknown())).optional().describe("Messages carrying error details."),
    message: z.string().optional().describe("A developer-facing error message."),
  })
  .strict();

const spanSchema = z
  .object({
    attributes: attributesSchema.optional().describe("A set of attributes on the span."),
    childSpanCount: z.number().int().optional().describe("The number of child spans."),
    displayName: truncatableStringSchema.optional().describe("A description of the operation."),
    endTime: z.string().optional().describe("The end time of the span (RFC 3339)."),
    links: linksSchema.optional().describe("Links associated with the span."),
    name: z
      .string()
      .optional()
      .describe("The resource name `projects/[PROJECT_ID]/traces/[TRACE_ID]/spans/[SPAN_ID]`."),
    parentSpanId: z.string().optional().describe("The span id of the parent span."),
    sameProcessAsParentSpan: z
      .boolean()
      .optional()
      .describe("Whether this span is in the same process as its parent."),
    spanId: z.string().optional().describe("The span id portion of the resource name."),
    spanKind: z
      .enum(["SPAN_KIND_UNSPECIFIED", "INTERNAL", "SERVER", "CLIENT", "PRODUCER", "CONSUMER"])
      .optional()
      .describe("Distinguishes spans generated in a particular context."),
    stackTrace: stackTraceSchema.optional().describe("Stack trace captured at span start."),
    startTime: z.string().optional().describe("The start time of the span (RFC 3339)."),
    status: statusSchema.optional().describe("The final status for this span."),
    timeEvents: timeEventsSchema.optional().describe("A set of time events."),
  })
  .strict();

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  key: z.string().optional().describe("API key."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations."),
  quotaUser: z.string().optional().describe("Quota identifier for the request."),
  uploadProtocol: z.string().optional().describe("Upload protocol, e.g. raw."),
  uploadType: z.string().optional().describe("Legacy upload protocol, e.g. media."),
};

const createSpanSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. `projects/[PROJECT_ID]/traces/[TRACE_ID]/spans/[SPAN_ID]`."),
    body: spanSchema.optional().describe("The span to create."),
    ...commonShape,
  })
  .strict();

const batchWriteSchema = z
  .object({
    name: z.string().min(1).describe("Required. The project name, `projects/[PROJECT_ID]`."),
    body: z
      .object({ spans: z.array(spanSchema).optional().describe("Required. A list of new spans.") })
      .strict()
      .optional()
      .describe("The batch write request body."),
    ...commonShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
export function createMcpTools(client: CloudTraceClient): readonly McpTool[] {
  return [
    {
      name: "cloudtrace_create_span",
      description:
        "Creates a new span in Cloud Trace via POST /v2/{name}, returning the created Span.",
      method: "POST",
      path: "/v2/{name}",
      operationId: "cloudtrace.projects.traces.spans.createSpan",
      inputSchema: createSpanSchema,
      handler: (input) =>
        run(
          createSpanSchema,
          input,
          async (parsed): Promise<Span> =>
            client.createSpan({
              name: parsed.name,
              body: parsed.body,
              xgafv: parsed.xgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadProtocol: parsed.uploadProtocol,
              uploadType: parsed.uploadType,
            })
        ),
    },
    {
      name: "cloudtrace_batch_write_spans",
      description:
        "Batch writes new spans to new or existing traces via POST /v2/{name}/traces:batchWrite.",
      method: "POST",
      path: "/v2/{name}/traces:batchWrite",
      operationId: "cloudtrace.projects.traces.batchWrite",
      inputSchema: batchWriteSchema,
      handler: (input) =>
        run(
          batchWriteSchema,
          input,
          async (parsed): Promise<Empty> =>
            client.batchWrite({
              name: parsed.name,
              body: parsed.body as BatchWriteSpansRequest | undefined,
              xgafv: parsed.xgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadProtocol: parsed.uploadProtocol,
              uploadType: parsed.uploadType,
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
