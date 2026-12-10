import { z } from "zod";
import {
  ApiError,
  ExudeClient,
  type ExudeBean,
  type ExudeFilterType,
  type ExudeResponseBean,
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

/** Semantic MCP server exposing every operation of the Exude API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-exude-api.herokuapp.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const typeSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Filtering flavour to apply: stopping words or swear words, e.g. stopping");

const dataToolSchema = z
  .object({
    type: typeSchema,
    data: z.string().optional().describe("Raw text to filter"),
    links: z
      .array(z.string().min(1))
      .optional()
      .describe("Links whose content is fetched and filtered"),
  })
  .strict();

const fileToolSchema = z
  .object({
    type: typeSchema,
    content: z.string().describe("UTF-8 text content of the file to filter"),
    filename: z
      .string()
      .min(1)
      .max(120)
      .optional()
      .describe("Multipart filename sent with the upload, e.g. document.txt"),
    contentType: z
      .string()
      .min(1)
      .max(120)
      .optional()
      .describe("MIME type of the uploaded file, e.g. text/plain"),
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
export function createMcpTools(client: ExudeClient): readonly McpTool[] {
  return [
    {
      name: "filter_text_stopping_words",
      description:
        "Filter stopping or swear words out of supplied text or link contents (POST /exude/{type}/data).",
      method: "POST",
      path: "/exude/{type}/data",
      operationId: "filterStoppings",
      inputSchema: dataToolSchema,
      handler: (input) =>
        run(dataToolSchema, input, async (parsed): Promise<ExudeResponseBean> => {
          const body: ExudeBean = {};
          if (parsed.data !== undefined) {
            body.data = parsed.data;
          }
          if (parsed.links !== undefined) {
            body.links = parsed.links;
          }
          return client.filterStoppings(parsed.type as ExudeFilterType, body);
        }),
    },
    {
      name: "filter_file_stopping_words",
      description:
        "Filter stopping or swear words out of an uploaded text file (POST /exude/{type}/file).",
      method: "POST",
      path: "/exude/{type}/file",
      operationId: "filterFileDataStoppings",
      inputSchema: fileToolSchema,
      handler: (input) =>
        run(fileToolSchema, input, async (parsed): Promise<ExudeResponseBean> => {
          const blob = new Blob([parsed.content], {
            type: parsed.contentType ?? "text/plain",
          });
          return client.filterFileDataStoppings(parsed.type as ExudeFilterType, blob, {
            filename: parsed.filename ?? "upload.txt",
          });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ExudeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ExudeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ExudeClient());
