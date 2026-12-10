import { z } from "zod";
import {
  ApiError,
  QuickChartClient,
  type ImageResult,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the QuickChart API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-quickchart.io-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const chartSchema = z
  .union([z.record(z.unknown()), z.string().min(1).max(500_000)])
  .describe("Chart.js configuration as a JSON object or a JavaScript expression string");

const chartFormatSchema = z
  .enum(["png", "jpg", "svg", "webp"])
  .describe("Output image format: png, jpg, svg or webp");

const qrFormatSchema = z.enum(["png", "svg"]).describe("Output image format: png or svg");

const dimensionSchema = (name: string) =>
  z.number().int().min(1).max(4096).describe(`The ${name} in pixels`);

const colorSchema = z.string().min(1).max(64).describe("The background color of the chart");

const getChartSchema = z
  .object({
    chart: chartSchema,
    width: dimensionSchema("width").optional(),
    height: dimensionSchema("height").optional(),
    format: chartFormatSchema.optional(),
    backgroundColor: colorSchema.optional(),
  })
  .strict();

const postChartSchema = z
  .object({
    chart: chartSchema,
    width: dimensionSchema("width").optional(),
    height: dimensionSchema("height").optional(),
    format: chartFormatSchema.optional(),
    backgroundColor: colorSchema.optional(),
  })
  .strict();

const getQrSchema = z
  .object({
    text: z.string().min(1).max(4096).describe("The text to be encoded in the QR code"),
    width: dimensionSchema("width").optional(),
    height: dimensionSchema("height").optional(),
    format: qrFormatSchema.optional(),
    margin: dimensionSchema("margin").optional(),
  })
  .strict();

const postQrSchema = z
  .object({
    text: z.string().min(1).max(4096).describe("The text to be encoded in the QR code"),
    width: dimensionSchema("width").optional(),
    height: dimensionSchema("height").optional(),
    format: qrFormatSchema.optional(),
    margin: dimensionSchema("margin").optional(),
  })
  .strict();

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function imageResult(image: ImageResult): McpToolResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({
          contentType: image.contentType,
          byteLength: image.bytes.length,
          base64: encodeBase64(image.bytes),
        }),
      },
    ],
  };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<ImageResult>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return imageResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

const requestOptions: RequestOptions = {};

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: QuickChartClient): readonly McpTool[] {
  return [
    {
      name: "get_chart",
      description:
        "Generate a chart image from Chart.js configuration passed as query parameters, with optional width, height, output format and background color (GET /chart).",
      method: "GET",
      path: "/chart",
      operationId: "get_chart",
      inputSchema: getChartSchema,
      handler: (input) =>
        run(getChartSchema, input, async (parsed) =>
          client.getChart(
            {
              chart: parsed.chart,
              ...(parsed.width === undefined ? {} : { width: parsed.width }),
              ...(parsed.height === undefined ? {} : { height: parsed.height }),
              ...(parsed.format === undefined ? {} : { format: parsed.format }),
              ...(parsed.backgroundColor === undefined
                ? {}
                : { backgroundColor: parsed.backgroundColor }),
            },
            requestOptions
          )
        ),
    },
    {
      name: "post_chart",
      description:
        "Generate a chart image from a JSON body holding the Chart.js configuration plus optional width, height, output format and background color (POST /chart).",
      method: "POST",
      path: "/chart",
      operationId: "post_chart",
      inputSchema: postChartSchema,
      handler: (input) =>
        run(postChartSchema, input, async (parsed) =>
          client.postChart(
            {
              chart: parsed.chart,
              ...(parsed.width === undefined ? {} : { width: parsed.width }),
              ...(parsed.height === undefined ? {} : { height: parsed.height }),
              ...(parsed.format === undefined ? {} : { format: parsed.format }),
              ...(parsed.backgroundColor === undefined
                ? {}
                : { backgroundColor: parsed.backgroundColor }),
            },
            requestOptions
          )
        ),
    },
    {
      name: "get_qr",
      description:
        "Generate a QR code image for a text payload with optional width, height, output format and margin (GET /qr).",
      method: "GET",
      path: "/qr",
      operationId: "get_qr",
      inputSchema: getQrSchema,
      handler: (input) =>
        run(getQrSchema, input, async (parsed) =>
          client.getQr(
            {
              text: parsed.text,
              ...(parsed.width === undefined ? {} : { width: parsed.width }),
              ...(parsed.height === undefined ? {} : { height: parsed.height }),
              ...(parsed.format === undefined ? {} : { format: parsed.format }),
              ...(parsed.margin === undefined ? {} : { margin: parsed.margin }),
            },
            requestOptions
          )
        ),
    },
    {
      name: "post_qr",
      description:
        "Generate a QR code image from a JSON body holding the text payload plus optional width, height, output format and margin (POST /qr).",
      method: "POST",
      path: "/qr",
      operationId: "post_qr",
      inputSchema: postQrSchema,
      handler: (input) =>
        run(postQrSchema, input, async (parsed) =>
          client.postQr(
            {
              text: parsed.text,
              ...(parsed.width === undefined ? {} : { width: parsed.width }),
              ...(parsed.height === undefined ? {} : { height: parsed.height }),
              ...(parsed.format === undefined ? {} : { format: parsed.format }),
              ...(parsed.margin === undefined ? {} : { margin: parsed.margin }),
            },
            requestOptions
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: QuickChartClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new QuickChartClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new QuickChartClient());
