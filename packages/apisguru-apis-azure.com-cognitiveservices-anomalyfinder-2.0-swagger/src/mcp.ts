import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DetectRequest,
  type EntireDetectResponse,
  type LastDetectResponse,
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

/** Semantic MCP server exposing every operation of the Anomaly Finder API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-anomalyfinder-2.0-swagger";
const SERVER_VERSION = "2.0";

const pointSchema = z
  .object({
    timestamp: z.string().min(1).describe("Timestamp of a data point (ISO8601 format)"),
    value: z.number().describe("The measurement of that point, a float"),
  })
  .strict();

const detectSchema = z
  .object({
    series: z
      .array(pointSchema)
      .min(1)
      .describe("Time series points sorted by ascending timestamp"),
    granularity: z
      .enum(["yearly", "monthly", "weekly", "daily", "hourly", "minutely"])
      .describe("Granularity used to validate the input series"),
    customInterval: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Custom interval for non-standard granularity, e.g. 5 with minutely"),
    period: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Periodic value of the series; auto-detected when omitted"),
    maxAnomalyRatio: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("Advanced model parameter, max anomaly ratio in the series"),
    sensitivity: z
      .number()
      .int()
      .min(0)
      .max(99)
      .optional()
      .describe("Advanced model parameter between 0 and 99"),
  })
  .strict();

function toDetectRequest(parsed: z.infer<typeof detectSchema>): DetectRequest {
  const body: {
    granularity: z.infer<typeof detectSchema>["granularity"];
    series: z.infer<typeof pointSchema>[];
    customInterval?: number;
    period?: number;
    maxAnomalyRatio?: number;
    sensitivity?: number;
  } = { granularity: parsed.granularity, series: [...parsed.series] };
  if (parsed.customInterval !== undefined) body.customInterval = parsed.customInterval;
  if (parsed.period !== undefined) body.period = parsed.period;
  if (parsed.maxAnomalyRatio !== undefined) body.maxAnomalyRatio = parsed.maxAnomalyRatio;
  if (parsed.sensitivity !== undefined) body.sensitivity = parsed.sensitivity;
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
      name: "entire_detect",
      description:
        "Detect anomalies across the entire time series, returning expected values, anomaly flags and margins per point from POST /timeseries/entire/detect.",
      method: "POST",
      path: "/timeseries/entire/detect",
      operationId: "EntireDetect",
      inputSchema: detectSchema,
      handler: (input) =>
        run(detectSchema, input, async (parsed): Promise<EntireDetectResponse> =>
          client.entireDetect(toDetectRequest(parsed))
        ),
    },
    {
      name: "last_detect",
      description:
        "Detect whether the latest point of a time series is an anomaly using only its history from POST /timeseries/last/detect.",
      method: "POST",
      path: "/timeseries/last/detect",
      operationId: "LastDetect",
      inputSchema: detectSchema,
      handler: (input) =>
        run(detectSchema, input, async (parsed): Promise<LastDetectResponse> =>
          client.lastDetect(toDetectRequest(parsed))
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
