import { z } from "zod";
import {
  AnomalyDetectorClient,
  ApiError,
  type APIError,
  type ChangePointDetectRequest,
  type ChangePointDetectResponse,
  type DetectRequest,
  type EntireDetectResponse,
  type Granularity,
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

/** Semantic MCP server exposing every operation of the Anomaly Detector API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-anomalydetector-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const ENTIRE_PATH = "/timeseries/entire/detect";
const LAST_PATH = "/timeseries/last/detect";
const CHANGE_POINT_PATH = "/timeseries/changePoint/detect";

const granularitySchema = z
  .enum(["yearly", "monthly", "weekly", "daily", "hourly", "minutely"])
  .describe("Granularity used for verifying whether the input series is valid");

const pointSchema = z
  .object({
    timestamp: z.string().min(1).describe("Timestamp of a data point (ISO8601 format)"),
    value: z.number().describe("The measurement of that point, should be float"),
  })
  .strict();

const seriesSchema = z
  .array(pointSchema)
  .min(1)
  .describe("Time series points sorted by timestamp in ascending order");

const customIntervalSchema = z
  .number()
  .int()
  .positive()
  .optional()
  .describe("Non-standard time interval, e.g. 5 for a 5 minute series");

const periodSchema = z
  .number()
  .int()
  .optional()
  .describe("Periodic value of the series; determined automatically when omitted");

const detectSchema = z
  .object({
    series: seriesSchema,
    granularity: granularitySchema,
    customInterval: customIntervalSchema,
    period: periodSchema,
    maxAnomalyRatio: z
      .number()
      .optional()
      .describe("Advanced model parameter, max anomaly ratio of a time series"),
    sensitivity: z
      .number()
      .int()
      .min(0)
      .max(99)
      .optional()
      .describe("Advanced model parameter between 0-99, lower means fewer anomalies"),
  })
  .strict();

const changePointSchema = z
  .object({
    series: seriesSchema,
    granularity: granularitySchema,
    customInterval: customIntervalSchema,
    period: periodSchema,
    stableTrendWindow: z
      .number()
      .int()
      .optional()
      .describe("Advanced model parameter, a default stableTrendWindow is used when omitted"),
    threshold: z
      .number()
      .min(0)
      .max(1)
      .optional()
      .describe("Advanced model parameter between 0.0-1.0 controlling trend tolerance"),
  })
  .strict();

type DetectInput = z.infer<typeof detectSchema>;
type ChangePointInput = z.infer<typeof changePointSchema>;

function toDetectRequest(parsed: DetectInput): DetectRequest {
  const request: {
    series: DetectInput["series"];
    granularity: Granularity;
    customInterval?: number;
    period?: number;
    maxAnomalyRatio?: number;
    sensitivity?: number;
  } = { series: parsed.series, granularity: parsed.granularity };
  if (parsed.customInterval !== undefined) {
    request.customInterval = parsed.customInterval;
  }
  if (parsed.period !== undefined) {
    request.period = parsed.period;
  }
  if (parsed.maxAnomalyRatio !== undefined) {
    request.maxAnomalyRatio = parsed.maxAnomalyRatio;
  }
  if (parsed.sensitivity !== undefined) {
    request.sensitivity = parsed.sensitivity;
  }
  return request;
}

function toChangePointRequest(parsed: ChangePointInput): ChangePointDetectRequest {
  const request: {
    series: ChangePointInput["series"];
    granularity: Granularity;
    customInterval?: number;
    period?: number;
    stableTrendWindow?: number;
    threshold?: number;
  } = { series: parsed.series, granularity: parsed.granularity };
  if (parsed.customInterval !== undefined) {
    request.customInterval = parsed.customInterval;
  }
  if (parsed.period !== undefined) {
    request.period = parsed.period;
  }
  if (parsed.stableTrendWindow !== undefined) {
    request.stableTrendWindow = parsed.stableTrendWindow;
  }
  if (parsed.threshold !== undefined) {
    request.threshold = parsed.threshold;
  }
  return request;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  if (error instanceof ApiError) {
    const body = error.body as APIError | undefined;
    const detail = body && typeof body === "object" ? (body.message ?? body.code ?? "") : "";
    const suffix = detail ? ` (${String(detail)})` : "";
    return {
      content: [{ type: "text", text: `${error.status}: ${message}${suffix}` }],
      isError: true,
    };
  }
  return { content: [{ type: "text", text: message }], isError: true };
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
export function createMcpTools(client: AnomalyDetectorClient): readonly McpTool[] {
  return [
    {
      name: "entire_detect",
      description: `Detects anomalies for the entire time series in batch with POST ${ENTIRE_PATH}. Points before and after a certain point are used to determine whether it is an anomaly, giving an overall status of the series.`,
      method: "POST",
      path: ENTIRE_PATH,
      operationId: "EntireDetect",
      inputSchema: detectSchema,
      handler: (input) =>
        run(
          detectSchema,
          input,
          async (parsed: DetectInput): Promise<EntireDetectResponse> =>
            client.entireDetect(toDetectRequest(parsed))
        ),
    },
    {
      name: "last_detect",
      description: `Detects the anomaly status of the latest point in a time series with POST ${LAST_PATH}. Only historical points are used, matching real-time monitoring of business metrics.`,
      method: "POST",
      path: LAST_PATH,
      operationId: "LastDetect",
      inputSchema: detectSchema,
      handler: (input) =>
        run(
          detectSchema,
          input,
          async (parsed: DetectInput): Promise<LastDetectResponse> =>
            client.lastDetect(toDetectRequest(parsed))
        ),
    },
    {
      name: "change_point_detect",
      description: `Evaluates the change point score of every series point with POST ${CHANGE_POINT_PATH}, detecting trend changes in the series.`,
      method: "POST",
      path: CHANGE_POINT_PATH,
      operationId: "ChangePointDetect",
      inputSchema: changePointSchema,
      handler: (input) =>
        run(
          changePointSchema,
          input,
          async (parsed: ChangePointInput): Promise<ChangePointDetectResponse> =>
            client.changePointDetect(toChangePointRequest(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AnomalyDetectorClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AnomalyDetectorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AnomalyDetectorClient());
