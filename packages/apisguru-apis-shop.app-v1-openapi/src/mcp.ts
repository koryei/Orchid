import { z } from "zod";
import { ApiError, ShopClient, type ClientOptions, type SearchResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the Shop API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-shop.app-v1-openapi";
const SERVER_VERSION = "v1";

/** Query parameters of the product search endpoint. */
const searchSchema = z
  .object({
    query: z.string().min(1).max(512).optional().describe("Query string to search for items"),
    price_min: z.number().min(0).optional().describe("The minimum price to filter by"),
    price_max: z.number().min(0).optional().describe("The maximum price to filter by"),
    similar_to_id: z
      .string()
      .min(1)
      .max(200)
      .optional()
      .describe("A product id whose similar products should be returned (only include one)"),
    num_results: z
      .string()
      .regex(/^(?:[1-9]|10)$/, "num_results must be a number between 1 and 10")
      .optional()
      .describe("How many results to return, 1-10 (defaults to 5)"),
  })
  .strict();

/** Query parameters of the product details endpoint. */
const detailsSchema = z
  .object({
    ids: z
      .string()
      .min(1)
      .max(4000)
      .describe("Comma separated list of product ids"),
  })
  .strict();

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
export function createMcpTools(client: ShopClient): readonly McpTool[] {
  return [
    {
      name: "search_products",
      description:
        "Search millions of products from the world's greatest brands, optionally filtering by price range, similar product id or result count (GET /openai/search).",
      method: "GET",
      path: "/openai/search",
      operationId: "search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<SearchResponse> =>
          client.search({
            query: parsed.query,
            price_min: parsed.price_min,
            price_max: parsed.price_max,
            similar_to_id: parsed.similar_to_id,
            num_results: parsed.num_results,
          })
        ),
    },
    {
      name: "product_details",
      description:
        "Return more details about a list of products given their comma separated ids (GET /openai/details).",
      method: "GET",
      path: "/openai/details",
      operationId: "details",
      inputSchema: detailsSchema,
      handler: (input) =>
        run(detailsSchema, input, async (parsed): Promise<SearchResponse> =>
          client.details({ ids: parsed.ids })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ShopClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ShopClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ShopClient());

export type { ClientOptions };
