import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Result,
  type Styles,
  type UploadResponse,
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

/** Semantic MCP server exposing every operation of the Deep Art Effects API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-deeparteffects.com-2017-02-10t162446z-swagger";
const SERVER_VERSION = "0.0.1";

const resultSchema = z
  .object({
    submissionId: z
      .string()
      .min(1)
      .optional()
      .describe("Identifier returned by the upload endpoint to poll the artwork result"),
  })
  .strict();

const stylesSchema = z.object({}).strict();

const uploadSchema = z
  .object({
    imageBase64Encoded: z.string().min(1).describe("Base64 encoded source image"),
    styleId: z.string().min(1).describe("Unique identifier of the art style to apply"),
    imageSize: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Image size in px; the picture is resized for processing"),
    optimizeForPrint: z
      .boolean()
      .optional()
      .describe("Return an artwork optimized for print"),
    partnerId: z
      .string()
      .min(1)
      .optional()
      .describe("Unique identifier for a partner with dedicated api access"),
    useOriginalColors: z
      .boolean()
      .optional()
      .describe("Keep the original colours of the photo for the artwork"),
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
      name: "get_result",
      description:
        "Poll the status ('new', 'error', 'processing', 'finished') and artwork url of a submission from GET /noauth/result.",
      method: "GET",
      path: "/noauth/result",
      operationId: "getResult",
      inputSchema: resultSchema,
      handler: (input) =>
        run(resultSchema, input, async (parsed): Promise<Result> =>
          client.getResult({ submissionId: parsed.submissionId })
        ),
    },
    {
      name: "list_styles",
      description:
        "List every available art style with its id, title, url and description from GET /noauth/styles.",
      method: "GET",
      path: "/noauth/styles",
      operationId: "listStyles",
      inputSchema: stylesSchema,
      handler: (input) => run(stylesSchema, input, async (): Promise<Styles> => client.listStyles()),
    },
    {
      name: "upload_image",
      description:
        "Submit a base64 encoded image with a style id for artistic style transfer from POST /noauth/upload; returns the submissionId to poll.",
      method: "POST",
      path: "/noauth/upload",
      operationId: "uploadImage",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, async (parsed): Promise<UploadResponse> =>
          client.uploadImage({
            imageBase64Encoded: parsed.imageBase64Encoded,
            styleId: parsed.styleId,
            imageSize: parsed.imageSize,
            optimizeForPrint: parsed.optimizeForPrint,
            partnerId: parsed.partnerId,
            useOriginalColors: parsed.useOriginalColors,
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
