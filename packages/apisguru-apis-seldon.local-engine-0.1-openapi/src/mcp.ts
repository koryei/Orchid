import { z } from "zod";
import { ApiError, SeldonClient, type ClientOptions, type SeldonMessage } from "./client";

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

/** Semantic MCP server exposing every operation of the Seldon External API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-seldon.local-engine-0.1-openapi";
const SERVER_VERSION = "0.1.0";

const namespaceSchema = z
  .string()
  .min(1)
  .max(2097152)
  .describe("Kubernetes namespace that hosts the Seldon deployment");

const deploymentSchema = z
  .string()
  .min(1)
  .max(2097152)
  .describe("Name of the Seldon deployment (model) to call");

const tensorSchema = z
  .object({
    shape: z.array(z.number().int()).optional().describe("Tensor dimensions"),
    values: z.array(z.number()).optional().describe("Flattened tensor values"),
  })
  .strict();

const metricSchema = z
  .object({
    key: z.string().optional().describe("Metric name"),
    type: z.enum(["COUNTER", "GAUGE", "TIMER"]).optional().describe("Metric kind"),
    value: z.number().optional().describe("Metric value"),
  })
  .strict();

const metaSchema = z
  .object({
    metrics: z.array(metricSchema).optional(),
    puid: z.string().optional().describe("Prediction request unique id"),
    requestPath: z.record(z.string()).optional(),
    routing: z.record(z.number()).optional(),
    tags: z.record(z.unknown()).optional(),
  })
  .strict();

const statusSchema = z
  .object({
    code: z.number().int().optional(),
    info: z.string().optional(),
    reason: z.string().optional(),
    status: z.enum(["SUCCESS", "FAILURE"]).optional(),
  })
  .strict();

const defaultDataSchema = z
  .object({
    names: z.array(z.string()).optional().describe("Names of the tensor columns"),
    ndarray: z.array(z.unknown()).optional(),
    tensor: tensorSchema.optional(),
    tftensor: z.record(z.unknown()).optional().describe("Serialized TensorFlow tensor payload"),
  })
  .strict();

const seldonMessageSchema = z
  .object({
    binData: z.string().optional().describe("Base64 encoded binary payload"),
    data: defaultDataSchema.optional(),
    meta: metaSchema.optional(),
    status: statusSchema.optional(),
    strData: z.string().optional().describe("Raw string payload"),
  })
  .strict();

const feedbackSchema = z
  .object({
    request: seldonMessageSchema.optional().describe("Original prediction request"),
    response: seldonMessageSchema.optional().describe("Original prediction response"),
    reward: z.number().optional().describe("Reward for the prediction"),
    truth: seldonMessageSchema.optional().describe("Ground-truth message"),
  })
  .strict();

const predictSchema = z
  .object({
    namespace: namespaceSchema,
    deployment: deploymentSchema,
    body: z
      .union([seldonMessageSchema, z.string().min(1)])
      .describe("SeldonMessage object, or a raw string payload for text/octet-stream requests"),
    contentType: z
      .enum(["application/json", "application/octet-stream", "text/plain"])
      .optional()
      .describe("Override the request Content-Type; inferred from the body when omitted"),
  })
  .strict();

const feedbackInputSchema = z
  .object({
    namespace: namespaceSchema,
    deployment: deploymentSchema,
    body: feedbackSchema.describe("Feedback envelope for the earlier prediction"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SeldonClient): readonly McpTool[] {
  return [
    {
      name: "predict",
      description:
        "Run inference against a Seldon deployment: POST /seldon/{namespace}/{deployment}/api/v1.0/predictions with a SeldonMessage payload.",
      method: "POST",
      path: "/seldon/{namespace}/{deployment}/api/v1.0/predictions",
      operationId: "Predict",
      inputSchema: predictSchema,
      handler: (input) =>
        run(predictSchema, input, async (parsed): Promise<SeldonMessage> =>
          client.predict(parsed.namespace, parsed.deployment, parsed.body, {
            contentType: parsed.contentType,
          })
        ),
    },
    {
      name: "send_feedback",
      description:
        "Report reward/truth feedback for an earlier prediction: POST /seldon/{namespace}/{deployment}/api/v1.0/feedback with a Feedback payload.",
      method: "POST",
      path: "/seldon/{namespace}/{deployment}/api/v1.0/feedback",
      operationId: "SendFeedback",
      inputSchema: feedbackInputSchema,
      handler: (input) =>
        run(feedbackInputSchema, input, async (parsed): Promise<SeldonMessage> =>
          client.feedback(parsed.namespace, parsed.deployment, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SeldonClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SeldonClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SeldonClient());

export type { ClientOptions };
