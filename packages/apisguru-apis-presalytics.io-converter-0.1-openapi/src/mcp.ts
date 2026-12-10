import { z } from "zod";
import { ApiError, DocConverterClient, type SvgConvertResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the Doc Converter API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-presalytics.io-converter-0.1-openapi";
const SERVER_VERSION = "0.1";

/** Base64 payload of the document to convert. */
const base64Schema = z
  .string()
  .min(1)
  .max(64 * 1024 * 1024)
  .regex(/^[A-Za-z0-9+/]+={0,2}$/, "document must be a base64 encoded string")
  .describe("Base64 encoded pptx/OpenXml or OpenOffice document");

const filenameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[^\\/]+$/, "filename must not contain path separators")
  .optional()
  .describe("Name of the uploaded file, for example deck.pptx");

const contentTypeSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[\w.+-]+\/[\w.+-]+$/, "contentType must be a media type")
  .optional()
  .describe("Media type of the uploaded document");

const svgconvertSchema = z
  .object({
    document: base64Schema,
    filename: filenameSchema,
    contentType: contentTypeSchema,
  })
  .strict();

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  if (bytes.byteLength === 0) {
    throw new Error("Decoded document is empty");
  }
  return bytes;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: DocConverterClient): readonly McpTool[] {
  return [
    {
      name: "svgconvert",
      description:
        "Convert a pptx/OpenXml or OpenOffice document into an SVG vector image and return the stored blob name and public URL (POST /svgconvert).",
      method: "POST",
      path: "/svgconvert",
      operationId: "svgconvert",
      inputSchema: svgconvertSchema,
      handler: (input) =>
        run(svgconvertSchema, input, async (parsed): Promise<SvgConvertResponse> => {
          const options: { filename?: string; contentType?: string } = {};
          if (parsed.filename !== undefined) {
            options.filename = parsed.filename;
          }
          if (parsed.contentType !== undefined) {
            options.contentType = parsed.contentType;
          }
          return client.svgconvert(decodeBase64(parsed.document), options);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DocConverterClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DocConverterClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DocConverterClient());
