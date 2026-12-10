import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the import.io Run API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-import.io-run-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const extractorIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Identifier of the extractor, e.g. 00000000-0000-0000-0000-000000000000");

const cancelCrawlSchema = z
  .object({
    extractorId: extractorIdSchema,
    apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
  })
  .strict();

const startCrawlSchema = z
  .object({
    extractorId: extractorIdSchema,
    apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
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
      name: "cancel_crawl",
      description:
        "Cancel an existing crawl for an extractor the caller owns via POST /extractor/{extractorId}/cancel.",
      method: "POST",
      path: "/extractor/{extractorId}/cancel",
      operationId: "cancelCrawl",
      inputSchema: cancelCrawlSchema,
      handler: (input) =>
        run(cancelCrawlSchema, input, async (parsed): Promise<JsonObject> =>
          client.cancelCrawl({ extractorId: parsed.extractorId, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "start_crawl",
      description:
        "Launch a crawl from an extractor the caller owns via POST /extractor/{extractorId}/start.",
      method: "POST",
      path: "/extractor/{extractorId}/start",
      operationId: "startCrawl",
      inputSchema: startCrawlSchema,
      handler: (input) =>
        run(startCrawlSchema, input, async (parsed): Promise<JsonObject> =>
          client.startCrawl({ extractorId: parsed.extractorId, apiKey: parsed.apiKey })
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
