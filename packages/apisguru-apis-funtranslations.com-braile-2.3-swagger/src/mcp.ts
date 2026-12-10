import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Braille API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-funtranslations.com-braile-2.3-swagger";
const SERVER_VERSION = "2.3";

const textSchema = z
  .object({
    text: z.string().min(1).describe("Text to translate from English into braille"),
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
      name: "translate_braille",
      description:
        "Translate English text into characters a braille display understands (GET /translate/braille).",
      method: "GET",
      path: "/translate/braille",
      operationId: "translateBraille",
      inputSchema: textSchema,
      handler: (input) => run(textSchema, input, (parsed) => client.translateBraille(parsed)),
    },
    {
      name: "translate_braille_dots",
      description:
        "Show which braille dots are enabled per character, educational and dot-driven displays (GET /translate/braille/dots).",
      method: "GET",
      path: "/translate/braille/dots",
      operationId: "translateBrailleDots",
      inputSchema: textSchema,
      handler: (input) => run(textSchema, input, (parsed) => client.translateBrailleDots(parsed)),
    },
    {
      name: "translate_braille_html",
      description:
        "Translate English text into braille HTML entities for browser rendering (GET /translate/braille/html).",
      method: "GET",
      path: "/translate/braille/html",
      operationId: "translateBrailleHtml",
      inputSchema: textSchema,
      handler: (input) => run(textSchema, input, (parsed) => client.translateBrailleHtml(parsed)),
    },
    {
      name: "translate_braille_image",
      description:
        "Translate English text into braille image character markup (GET /translate/braille/image).",
      method: "GET",
      path: "/translate/braille/image",
      operationId: "translateBrailleImage",
      inputSchema: textSchema,
      handler: (input) => run(textSchema, input, (parsed) => client.translateBrailleImage(parsed)),
    },
    {
      name: "translate_braille_unicode",
      description: "Translate English text into braille unicode characters (GET /translate/braille/unicode).",
      method: "GET",
      path: "/translate/braille/unicode",
      operationId: "translateBrailleUnicode",
      inputSchema: textSchema,
      handler: (input) => run(textSchema, input, (parsed) => client.translateBrailleUnicode(parsed)),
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
