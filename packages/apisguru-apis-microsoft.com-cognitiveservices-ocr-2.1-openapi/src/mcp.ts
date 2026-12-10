import { z } from "zod";
import {
  ApiError,
  ComputerVisionOcrClient,
  type ClientOptions,
  type ReadOperationResult,
  type TextOperationResult,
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

/** Semantic MCP server exposing every operation of the Computer Vision OCR API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-ocr-2.1-openapi";
const SERVER_VERSION = "2.1";

/** Operation id shared by both poll endpoints. */
const operationIdSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "operationId must be a plain identifier")
  .describe("Id of the operation returned by the submission interface");

const textRecognitionModeSchema = z
  .enum(["Handwritten", "Printed"])
  .describe("Type of text to recognize");

const imageUrlSchema = z
  .object({
    url: z
      .string()
      .min(1)
      .describe("Publicly reachable URL of an image"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const getOperationSchema = z.object({ operationId: operationIdSchema }).strict();

const recognizeTextSchema = z
  .object({ mode: textRecognitionModeSchema, image: imageUrlSchema })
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
export function createMcpTools(client: ComputerVisionOcrClient): readonly McpTool[] {
  return [
    {
      name: "batch_read_file",
      description:
        "Submit an image URL for text-heavy Optical Character Recognition. Returns the Operation-Location used by get_read_operation_result.",
      method: "POST",
      path: "/read/core/asyncBatchAnalyze",
      operationId: "BatchReadFile",
      inputSchema: imageUrlSchema,
      handler: (input) =>
        run(imageUrlSchema, input, async (parsed) => client.batchReadFile(parsed)),
    },
    {
      name: "get_read_operation_result",
      description:
        "Poll the OCR result of a previously submitted read operation using the operationId from Operation-Location.",
      method: "GET",
      path: "/read/operations/{operationId}",
      operationId: "GetReadOperationResult",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(
          getOperationSchema,
          input,
          async (parsed): Promise<ReadOperationResult> =>
            client.getReadOperationResult(parsed.operationId)
        ),
    },
    {
      name: "recognize_text",
      description:
        "Submit an image URL for text recognition in handwritten or printed mode. Returns the Operation-Location used by get_text_operation_result.",
      method: "POST",
      path: "/recognizeText",
      operationId: "RecognizeText",
      inputSchema: recognizeTextSchema,
      handler: (input) =>
        run(recognizeTextSchema, input, async (parsed) =>
          client.recognizeText(parsed.image, parsed.mode)
        ),
    },
    {
      name: "get_text_operation_result",
      description:
        "Poll the text recognition result of a previously submitted Recognize Text operation using its operationId.",
      method: "GET",
      path: "/textOperations/{operationId}",
      operationId: "GetTextOperationResult",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(
          getOperationSchema,
          input,
          async (parsed): Promise<TextOperationResult> =>
            client.getTextOperationResult(parsed.operationId)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ComputerVisionOcrClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ComputerVisionOcrClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ComputerVisionOcrClient());

export type { ClientOptions };
