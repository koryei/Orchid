import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CrawlResponse,
  type ImagesResponse,
  type NewsResponse,
  type SearchResponse,
  type SerpResponse,
  type StatusResponse,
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

/** Semantic MCP server exposing every operation of the goog.io API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-goog.io-0.1.0-openapi";
const SERVER_VERSION = "0.1.0";

const statusSchema = z.object({}).strict();

const querySchema = z
  .object({
    query: z
      .string()
      .min(1)
      .describe(
        "URL-encoded search query supporting advanced Google search parameters (e.g. q=united+states)"
      ),
  })
  .strict();

const serpSchema = z
  .object({
    query: z.string().min(1).describe("Search query, advanced parameters allowed (e.g. q=google&num=100)"),
    website: z.string().min(1).describe("Website URL whose SERP position is requested"),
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
      name: "get_status",
      description:
        "Check whether the goog.io API service is up: the response status flag is true when the API is available, false when it is down (GET /).",
      method: "GET",
      path: "/",
      operationId: "Get the status of the API service",
      inputSchema: statusSchema,
      handler: (input) =>
        run(statusSchema, input, async (): Promise<StatusResponse> => client.getStatus()),
    },
    {
      name: "crawl",
      description:
        "Perform a Google Search and return the HTML source of the results page together with the optional answer and total (GET /v1/crawl/{query}).",
      method: "GET",
      path: "/v1/crawl/{query}",
      operationId: "Crawl",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<CrawlResponse> => client.crawl(parsed.query)),
    },
    {
      name: "images",
      description:
        "Perform a Google Image Search returning image results with link, description and title for each hit (GET /v1/images/{query}).",
      method: "GET",
      path: "/v1/images/{query}",
      operationId: "Images",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<ImagesResponse> => client.images(parsed.query)),
    },
    {
      name: "news",
      description:
        "Perform a Google News Search; the query may carry news filters such as q=trump&ceid=US:en for US English headlines (GET /v1/news/{query}).",
      method: "GET",
      path: "/v1/news/{query}",
      operationId: "News",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<NewsResponse> => client.news(parsed.query)),
    },
    {
      name: "search",
      description:
        "Perform a Google Search returning structured results with link, description and title per result plus the optional answer and total (GET /v1/search/{query}).",
      method: "GET",
      path: "/v1/search/{query}",
      operationId: "Search",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<SearchResponse> => client.search(parsed.query)),
    },
    {
      name: "serp_position",
      description:
        "Search Google and locate a website inside the Search Engine Results Pages, returning its position (-1 when absent), the query, the number of searched results and the website (POST /v1/serp/).",
      method: "POST",
      path: "/v1/serp/",
      operationId: "serp",
      inputSchema: serpSchema,
      handler: (input) =>
        run(serpSchema, input, async (parsed): Promise<SerpResponse> =>
          client.serp({ query: parsed.query, website: parsed.website })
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
