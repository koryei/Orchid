import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Category,
  type Language,
  type LatestNewsResponse,
  type NewsItem,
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

/** Semantic MCP server exposing every operation of the News Plugin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-freetv-app.com-v1-openapi";
const SERVER_VERSION = "1.0.0";

const NEWS_PATH = "/services?funcs=GetLatestNewsForChatGPT&mobile=1";

const languageSchema = z
  .enum(["US", "TW", "JP"])
  .describe(
    "News country/language: US (default, English), TW (Traditional/Simplified Chinese), JP (Japanese)"
  );

const categorySchema = z
  .enum([
    "business",
    "finance",
    "economics",
    "politics",
    "society",
    "entertainment",
    "fun",
    "gossip",
    "sports",
    "lifestyle",
    "technology",
    "local",
    "world",
    "international",
    "global",
    "military",
  ])
  .optional()
  .describe("News category filter; use the category matching the user's keywords");

const keywordSchema = z
  .string()
  .min(1)
  .max(200)
  .optional()
  .describe("Keywords inferred from the user request to search the news for");

const latestNewsInputSchema = z
  .object({
    language: languageSchema,
    category: categorySchema,
    keyword: keywordSchema,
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
      name: "get_latest_news",
      description:
        "Fetch the latest real-time or categorized news for a single country/language; each item carries a title, subtitle, news link, thumbnail and publish date. Optionally filter by category or keyword (GET /services?funcs=GetLatestNewsForChatGPT&mobile=1).",
      method: "GET",
      path: NEWS_PATH,
      operationId: "getLatestNews",
      inputSchema: latestNewsInputSchema,
      handler: (input) =>
        run(latestNewsInputSchema, input, async (parsed): Promise<LatestNewsResponse> =>
          client.getLatestNews({
            language: parsed.language,
            category: parsed.category,
            keyword: parsed.keyword,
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

export type { Category, Language, NewsItem };
