import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConfigResponse,
  type RecognitionResult,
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

/** Semantic MCP server exposing every operation of the OpenALPR CarCheck API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openalpr.com-3.0.1-swagger";
const SERVER_VERSION = "0.0.1";

const flag = z.union([z.literal(0), z.literal(1)]);

const recognizeBase = {
  country: z.string().min(1).describe("Training data region: 'us' for North America, 'eu' for Europe"),
  secretKey: z.string().min(1).optional().describe("Per-call secret key overriding the client key"),
  recognizeVehicle: flag.optional().describe("1 to also recognize the vehicle, 0 otherwise"),
  returnImage: flag.optional().describe("1 to return the uploaded image base64 encoded"),
  topn: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("Number of plate and vehicle candidates to return"),
};

const configSchema = z.object({}).strict();

const recognizeFileSchema = z
  .object({
    ...recognizeBase,
    image: z
      .instanceof(Blob)
      .describe("The image file to analyze, sent as a multipart/form-data part"),
    filename: z.string().min(1).optional().describe("Filename reported for the uploaded part"),
    isCropped: flag
      .optional()
      .describe("1 when the image is already cropped to the plate or vehicle"),
  })
  .strict();

const recognizeBytesSchema = z
  .object({
    ...recognizeBase,
    image: z.string().min(1).describe("The image to analyze, base64 encoded"),
  })
  .strict();

const recognizeUrlSchema = z
  .object({
    ...recognizeBase,
    imageUrl: z.string().url().describe("Public URL of the image the service downloads and analyzes"),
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
      name: "get_config",
      description:
        "Get the list of available results for plate and vehicle recognition (supported countries and vehicle labels) from GET /config.",
      method: "GET",
      path: "/config",
      operationId: "getConfig",
      inputSchema: configSchema,
      handler: (input) =>
        run(configSchema, input, async (): Promise<ConfigResponse> => client.getConfig()),
    },
    {
      name: "recognize_file",
      description:
        "Send an image file for OpenALPR to analyze and get plate and vehicle metadata back from POST /recognize (multipart/form-data upload).",
      method: "POST",
      path: "/recognize",
      operationId: "recognizeFile",
      inputSchema: recognizeFileSchema,
      handler: (input) =>
        run(recognizeFileSchema, input, async (parsed): Promise<RecognitionResult> =>
          client.recognizeFile({
            image: parsed.image,
            filename: parsed.filename,
            isCropped: parsed.isCropped,
            country: parsed.country,
            secretKey: parsed.secretKey,
            recognizeVehicle: parsed.recognizeVehicle,
            returnImage: parsed.returnImage,
            topn: parsed.topn,
          })
        ),
    },
    {
      name: "recognize_bytes",
      description:
        "Send a base64 encoded image for OpenALPR to analyze and get plate and vehicle metadata back from POST /recognize_bytes.",
      method: "POST",
      path: "/recognize_bytes",
      operationId: "recognizeBytes",
      inputSchema: recognizeBytesSchema,
      handler: (input) =>
        run(recognizeBytesSchema, input, async (parsed): Promise<RecognitionResult> =>
          client.recognizeBytes({
            image: parsed.image,
            country: parsed.country,
            secretKey: parsed.secretKey,
            recognizeVehicle: parsed.recognizeVehicle,
            returnImage: parsed.returnImage,
            topn: parsed.topn,
          })
        ),
    },
    {
      name: "recognize_url",
      description:
        "Send an image URL for OpenALPR to download and analyze, returning plate and vehicle metadata from POST /recognize_url.",
      method: "POST",
      path: "/recognize_url",
      operationId: "recognizeUrl",
      inputSchema: recognizeUrlSchema,
      handler: (input) =>
        run(recognizeUrlSchema, input, async (parsed): Promise<RecognitionResult> =>
          client.recognizeUrl({
            imageUrl: parsed.imageUrl,
            country: parsed.country,
            secretKey: parsed.secretKey,
            recognizeVehicle: parsed.recognizeVehicle,
            returnImage: parsed.returnImage,
            topn: parsed.topn,
          })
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
