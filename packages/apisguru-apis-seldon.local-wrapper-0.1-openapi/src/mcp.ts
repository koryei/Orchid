import { z } from "zod";
import {
  SeldonClient,
  type ClientOptions,
  type HttpMethod,
  type RequestSpec,
  type SeldonMessage,
} from "./client.js";

/** Anything the Seldon metadata block may carry: string, number, array, object, etc. */
export const AnyValueSchema = z.unknown().describe("Can be anything: string, number, array, object, etc.");

export const TensorSchema = z
  .object({
    shape: z.array(z.number().int()).optional().describe("Tensor dimensions."),
    values: z.array(z.number()).optional().describe("Flattened tensor values."),
  })
  .strict();

export const TfTensorShapeSchema = z
  .object({
    dim: z
      .array(z.object({ name: z.string().optional(), size: z.string().optional() }).strict())
      .optional(),
    unknown_rank: z.boolean().optional(),
  })
  .strict();

export const TfTensorSchema = z
  .object({
    dtype: z.string().optional().describe("TensorFlow data type enum name."),
    tensor_shape: TfTensorShapeSchema.optional(),
    version_number: z.number().int().optional(),
    float_val: z.array(z.number()).optional(),
    double_val: z.array(z.number()).optional(),
    int_val: z.array(z.number().int()).optional(),
    int64_val: z.array(z.string()).optional(),
    string_val: z.array(z.string()).optional(),
    tensor_content: z.string().optional().describe("Base64 encoded serialized tensor content."),
  })
  .strict();

export const DefaultDataSchema = z
  .object({
    names: z.array(z.string()).optional(),
    ndarry: z.array(AnyValueSchema).optional(),
    tensor: TensorSchema.optional(),
    tftensor: TfTensorSchema.optional(),
  })
  .strict();

export const MetricSchema = z
  .object({
    key: z.string().optional(),
    type: z.enum(["COUNTER", "GAUGE", "TIMER"]).optional(),
    value: z.number().optional(),
  })
  .strict();

export const StatusSchema = z
  .object({
    code: z.number().int().optional(),
    info: z.string().optional(),
    reason: z.string().optional(),
    status: z.enum(["SUCCESS", "FAILURE"]).optional(),
  })
  .strict();

export const MetaSchema = z
  .object({
    metrics: z.array(MetricSchema).optional(),
    puid: z.string().optional().describe("Prediction unique identifier."),
    requestPath: z.record(z.string()).optional().describe("Image names keyed by graph node."),
    routing: z.record(z.number().int()).optional().describe("Chosen route index keyed by router node."),
    tags: z.record(AnyValueSchema).optional(),
  })
  .strict();

export const SeldonMessageSchema = z
  .object({
    binData: z.string().optional().describe("Base64 encoded binary payload."),
    data: DefaultDataSchema.optional(),
    meta: MetaSchema.optional(),
    status: StatusSchema.optional(),
    strData: z.string().optional(),
  })
  .strict();

export const SeldonMessageListSchema = z
  .object({ seldonMessages: z.array(SeldonMessageSchema).optional() })
  .strict();

export const FeedbackSchema = z
  .object({
    request: SeldonMessageSchema.optional(),
    response: SeldonMessageSchema.optional(),
    reward: z.number().optional().describe("Reward signal for the prediction."),
    truth: SeldonMessageSchema.optional(),
  })
  .strict();

export const MessageJsonInput = z
  .object({ json: SeldonMessageSchema })
  .strict()
  .describe("A Seldon message supplied as JSON.");

export const MessageListInput = z
  .object({ body: SeldonMessageListSchema })
  .strict()
  .describe("A list of Seldon messages aggregated into one response.");

export const MessageListJsonInput = z
  .object({ json: SeldonMessageListSchema })
  .strict()
  .describe("A list of Seldon messages supplied as a JSON form field.");

export const FeedbackJsonInput = z
  .object({ json: FeedbackSchema })
  .strict()
  .describe("Feedback for a previous prediction, supplied as JSON.");

/** Structural contract every semantic MCP tool implements. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<SeldonMessage>;
}

interface ToolConfig {
  name: string;
  description: string;
  method: HttpMethod;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<unknown>;
  toSpec: (input: unknown) => RequestSpec;
}

function defineTool(config: ToolConfig, options: ClientOptions): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<SeldonMessage> => {
      const parsed = config.inputSchema.parse(input);
      return new SeldonClient(options).request<SeldonMessage>(config.toSpec(parsed));
    },
  };
}

function querySpec(method: HttpMethod, path: string, key: string, value: unknown): RequestSpec {
  return { method, path, query: { [key]: JSON.stringify(value) } };
}

function formSpec(method: HttpMethod, path: string, value: unknown): RequestSpec {
  return { method, path, form: { json: value } };
}

/** Build the full semantic tool set, optionally bound to custom client options. */
export function createSeldonTools(options: ClientOptions = {}): readonly McpTool[] {
  const configs: readonly ToolConfig[] = [
    {
      name: "aggregate_get",
      description: "Aggregate a list of Seldon messages into a single response (GET /aggregate).",
      method: "GET",
      path: "/aggregate",
      operationId: "Aggregate",
      inputSchema: MessageListInput,
      toSpec: (input: unknown): RequestSpec =>
        querySpec("GET", "/aggregate", "body", MessageListInput.parse(input).body),
    },
    {
      name: "aggregate_post",
      description: "Aggregate a list of Seldon messages submitted as a form field (POST /aggregate).",
      method: "POST",
      path: "/aggregate",
      operationId: "Aggregate2",
      inputSchema: MessageListJsonInput,
      toSpec: (input: unknown): RequestSpec =>
        formSpec("POST", "/aggregate", MessageListJsonInput.parse(input).json),
    },
    {
      name: "predict_get",
      description: "Run a prediction through the Seldon graph using a query parameter (GET /predict).",
      method: "GET",
      path: "/predict",
      operationId: "TransformInput4",
      inputSchema: MessageJsonInput,
      toSpec: (input: unknown): RequestSpec =>
        querySpec("GET", "/predict", "json", MessageJsonInput.parse(input).json),
    },
    {
      name: "predict_post",
      description: "Run a prediction through the Seldon graph using a form field (POST /predict).",
      method: "POST",
      path: "/predict",
      operationId: "TransformInput3",
      inputSchema: MessageJsonInput,
      toSpec: (input: unknown): RequestSpec =>
        formSpec("POST", "/predict", MessageJsonInput.parse(input).json),
    },
    {
      name: "route_get",
      description: "Route a Seldon message through the graph using a query parameter (GET /route).",
      method: "GET",
      path: "/route",
      operationId: "Route2",
      inputSchema: MessageJsonInput,
      toSpec: (input: unknown): RequestSpec => querySpec("GET", "/route", "json", MessageJsonInput.parse(input).json),
    },
    {
      name: "route_post",
      description: "Route a Seldon message through the graph using a form field (POST /route).",
      method: "POST",
      path: "/route",
      operationId: "Route",
      inputSchema: MessageJsonInput,
      toSpec: (input: unknown): RequestSpec => formSpec("POST", "/route", MessageJsonInput.parse(input).json),
    },
    {
      name: "send_feedback_get",
      description: "Send reward feedback for a previous prediction using a query parameter (GET /send-feedback).",
      method: "GET",
      path: "/send-feedback",
      operationId: "SendFeedback2",
      inputSchema: FeedbackJsonInput,
      toSpec: (input: unknown): RequestSpec =>
        querySpec("GET", "/send-feedback", "json", FeedbackJsonInput.parse(input).json),
    },
    {
      name: "send_feedback_post",
      description: "Send reward feedback for a previous prediction using a form field (POST /send-feedback).",
      method: "POST",
      path: "/send-feedback",
      operationId: "SendFeedback",
      inputSchema: FeedbackJsonInput,
      toSpec: (input: unknown): RequestSpec =>
        formSpec("POST", "/send-feedback", FeedbackJsonInput.parse(input).json),
    },
    {
      name: "transform_input_get",
      description: "Apply the graph input transformer using a query parameter (GET /transform-input).",
      method: "GET",
      path: "/transform-input",
      operationId: "TransformInput2",
      inputSchema: MessageJsonInput,
      toSpec: (input: unknown): RequestSpec =>
        querySpec("GET", "/transform-input", "json", MessageJsonInput.parse(input).json),
    },
    {
      name: "transform_input_post",
      description: "Apply the graph input transformer using a form field (POST /transform-input).",
      method: "POST",
      path: "/transform-input",
      operationId: "TransformInput",
      inputSchema: MessageJsonInput,
      toSpec: (input: unknown): RequestSpec =>
        formSpec("POST", "/transform-input", MessageJsonInput.parse(input).json),
    },
    {
      name: "transform_output_get",
      description: "Apply the graph output transformer using a query parameter (GET /transform-output).",
      method: "GET",
      path: "/transform-output",
      operationId: "TransformOutput2",
      inputSchema: MessageJsonInput,
      toSpec: (input: unknown): RequestSpec =>
        querySpec("GET", "/transform-output", "json", MessageJsonInput.parse(input).json),
    },
    {
      name: "transform_output_post",
      description: "Apply the graph output transformer using a form field (POST /transform-output).",
      method: "POST",
      path: "/transform-output",
      operationId: "TransformOutput",
      inputSchema: MessageJsonInput,
      toSpec: (input: unknown): RequestSpec =>
        formSpec("POST", "/transform-output", MessageJsonInput.parse(input).json),
    },
  ];
  return configs.map((config) => defineTool(config, options));
}

export const MCP_TOOLS: readonly McpTool[] = createSeldonTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
