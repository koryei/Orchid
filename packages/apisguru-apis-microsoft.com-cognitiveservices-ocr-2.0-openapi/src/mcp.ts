import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationAccepted,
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

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-ocr-2.0-openapi";
const SERVER_VERSION = "0.0.1";

const imageUrlSchema = z
  .object({
    url: z.string().min(1).describe("Publicly reachable URL of the image to analyze"),
  })
  .strict();

const operationIdSchema = z
  .object({
    operationId: z
      .string()
      .min(1)
      .describe("Operation id returned in the Operation-Location header of an accepted request"),
  })
  .strict();

const recognizeTextSchema = z
  .object({
    url: z.string().min(1).describe("Publicly reachable URL of the image to analyze"),
    mode: z
      .enum(["Handwritten", "Printed"])
      .describe("Type of text to recognize: Handwritten or Printed"),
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
      name: "batch_read_file",
      description:
        "Submit an image URL for optical character recognition via POST /read/core/asyncBatchAnalyze. Returns the Operation-Location URL and the operation id to poll with get_read_operation_result.",
      method: "POST",
      path: "/read/core/asyncBatchAnalyze",
      operationId: "BatchReadFile",
      inputSchema: imageUrlSchema,
      handler: (input) =>
        run(imageUrlSchema, input, async (parsed): Promise<OperationAccepted> =>
          client.batchReadFile({ url: parsed.url })
        ),
    },
    {
      name: "get_read_operation_result",
      description:
        "Poll the OCR status and recognition results of a read operation via GET /read/operations/{operationId}.",
      method: "GET",
      path: "/read/operations/{operationId}",
      operationId: "GetReadOperationResult",
      inputSchema: operationIdSchema,
      handler: (input) =>
        run(operationIdSchema, input, async (parsed): Promise<ReadOperationResult> =>
          client.getReadOperationResult(parsed.operationId)
        ),
    },
    {
      name: "recognize_text",
      description:
        "Submit an image URL for text recognition in Handwritten or Printed mode via POST /recognizeText. Returns the Operation-Location URL and operation id to poll with get_text_operation_result.",
      method: "POST",
      path: "/recognizeText",
      operationId: "RecognizeText",
      inputSchema: recognizeTextSchema,
      handler: (input) =>
        run(recognizeTextSchema, input, async (parsed): Promise<OperationAccepted> =>
          client.recognizeText({ url: parsed.url, mode: parsed.mode })
        ),
    },
    {
      name: "get_text_operation_result",
      description:
        "Poll the status and recognized lines of a text operation via GET /textOperations/{operationId}.",
      method: "GET",
      path: "/textOperations/{operationId}",
      operationId: "GetTextOperationResult",
      inputSchema: operationIdSchema,
      handler: (input) =>
        run(operationIdSchema, input, async (parsed): Promise<TextOperationResult> =>
          client.getTextOperationResult(parsed.operationId)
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
