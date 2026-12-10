import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalysisResponse,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Ink Recognizer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-inkrecognizer-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const colorSchema = z
  .object({
    r: z.number().optional(),
    g: z.number().optional(),
    b: z.number().optional(),
    a: z.number().optional(),
  })
  .strict();

const drawingAttributesSchema = z
  .object({
    color: colorSchema.optional(),
    fitToCurve: z.boolean().optional(),
    ignorePressure: z.boolean().optional(),
    height: z.number().optional(),
    width: z.number().optional(),
    rasterOp: z.enum(["noOperation", "copyPen", "maskPen"]).optional(),
    tip: z.enum(["ellipse", "rectangle"]).optional(),
  })
  .strict();

const inkPointSchema = z
  .object({
    x: z.number().describe("The x coordinate of the pen location on the writing surface"),
    y: z.number().describe("The y coordinate of the pen location on the writing surface"),
    z: z.number().optional(),
    tipPressure: z.number().optional(),
    barrelPressure: z.number().optional(),
    tipSwitch: z.boolean().optional(),
    barrelSwitch: z.boolean().optional(),
    inverted: z.boolean().optional(),
    eraser: z.boolean().optional(),
    secondaryTip: z.boolean().optional(),
    timestamp: z.number().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    xTilt: z.number().optional(),
    yTilt: z.number().optional(),
  })
  .strict();

const strokeSchema = z
  .object({
    id: z.number().int().describe("Unique identifier of the stroke within the request"),
    points: z.array(inkPointSchema).describe("Ordered points that make up the stroke"),
    kind: z.enum(["inkDrawing", "inkWriting"]).optional(),
    language: z.string().optional(),
    drawingAttributes: drawingAttributesSchema.optional(),
  })
  .strict();

const inkPointValueAttributeSchema = z
  .object({
    name: z.string().optional(),
    logicalMinimum: z.number().optional(),
    logicalMaximum: z.number().optional(),
  })
  .strict();

const analysisRequestSchema = z
  .object({
    strokes: z.array(strokeSchema).describe("The array of strokes sent for recognition"),
    language: z
      .string()
      .min(2)
      .describe("IETF BCP 47 language code of the expected handwritten content, e.g. en-US"),
    applicationType: z.enum(["drawing", "writing", "mixed"]).optional(),
    inputDeviceKind: z
      .enum([
        "digitizer",
        "pen",
        "lightPen",
        "touchScreen",
        "touchPad",
        "whiteBoard",
        "3dDigitizer",
        "stereoPlotter",
        "articulatedArm",
        "armature",
      ])
      .optional(),
    unit: z.enum(["mm", "cm", "in"]).optional(),
    unitMultiple: z.number().optional(),
    inkPointValueAttributes: z.array(inkPointValueAttributeSchema).optional(),
  })
  .strict();

const recognizeSchema = z
  .object({
    request: analysisRequestSchema.describe("The collection of stroke objects to send for analysis"),
    clientRequestId: z
      .string()
      .min(1)
      .optional()
      .describe("Correlation id forwarded as the x-ms-client-request-id header"),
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "ink_recognizer_recognize",
      description:
        "Perform ink layout and recognition of written words and shapes from the supplied strokes and return the recognition result tree (PUT /recognize).",
      method: "PUT",
      path: "/recognize",
      operationId: "InkRecognizer_Recognize",
      inputSchema: recognizeSchema,
      handler: (input) =>
        run(recognizeSchema, input, async (parsed): Promise<AnalysisResponse> =>
          client.recognize({ request: parsed.request, clientRequestId: parsed.clientRequestId })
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
