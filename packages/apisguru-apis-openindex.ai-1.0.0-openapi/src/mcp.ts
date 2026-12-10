import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type QueryRequest,
  type QueryResponse,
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

/** Semantic MCP server exposing every operation of the OpenIndex Retrieval Plugin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openindex.ai-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const sourceSchema = z
  .enum(["email", "web", "file", "chat"])
  .describe("Document source: email, web, file or chat");

const metadataFilterSchema = z
  .object({
    author: z.string().optional().describe("Filter by document author"),
    collection_id: z.string().optional().describe("Filter by collection identifier"),
    document_id: z.string().optional().describe("Filter by document identifier"),
    end_date: z.string().optional().describe("Inclusive upper bound of the document date range"),
    keywords: z.array(z.string()).optional().describe("Filter by keywords"),
    language: z.string().optional().describe("Filter by ISO language code"),
    source: sourceSchema.optional(),
    source_id: z.string().optional().describe("Filter by upstream source identifier"),
    start_date: z.string().optional().describe("Inclusive lower bound of the document date range"),
    time_period: z.string().optional().describe("Filter by time period label"),
    user_id: z.string().optional().describe("Filter by owning user identifier"),
  })
  .strict();

const querySchema = z
  .object({
    query: z.string().min(1).describe("Natural language search query"),
    filter: metadataFilterSchema.optional(),
    top_k: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Maximum number of chunks returned for this query (OpenAPI default 3)"),
  })
  .strict();

const queryRequestSchema = z
  .object({
    queries: z
      .array(querySchema)
      .min(1)
      .describe("One entry per sub-question; split complex questions into several queries"),
    namespace: z.string().optional().describe("Optional namespace isolating a document set"),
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
      name: "query_documents",
      description:
        "Retrieve documents from POST /query using natural language queries with optional metadata filters (author, source, dates, keywords). Break complex questions into sub-queries and narrow results by criteria instead of asking one broad question.",
      method: "POST",
      path: "/query",
      operationId: "query_query_post",
      inputSchema: queryRequestSchema,
      handler: (input) =>
        run(queryRequestSchema, input, async (parsed): Promise<QueryResponse> =>
          client.query(parsed as QueryRequest)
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
