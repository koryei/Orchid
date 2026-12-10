import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the DropX API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-dropx.io-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const providersField = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Comma separated e-commerce websites (eg. www.flipkart.com,http://www.amazon.in) to filter the response by provider"
  );

const productDetailsSchema = z
  .object({
    pids: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .describe("Search array of product ids, e.g. 105287331 or [105287331, 105287332]"),
  })
  .strict();

const linkSearchSchema = z
  .object({
    url: z.string().min(1).describe("Product URL, must be a url encoded value"),
    providers: providersField,
  })
  .strict();

const searchSchema = z
  .object({
    term: z.string().min(1).describe("Search terms giving any title of products sold online"),
    providers: providersField,
  })
  .strict();

const titleSearchSchema = z
  .object({
    term: z.string().min(1).describe("Search terms giving any title of products sold online"),
  })
  .strict();

const usageSchema = z.object({}).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as z.infer<Schema>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_product_details",
      description:
        "Get product details by providing product ids from GET /products/ (requires pids).",
      method: "GET",
      path: "/products/",
      operationId: "getProductDetails",
      inputSchema: productDetailsSchema,
      handler: (input) =>
        run(productDetailsSchema, input, async (parsed): Promise<JsonValue> =>
          client.getProductDetails({ pids: parsed.pids })
        ),
    },
    {
      name: "link_search_products",
      description:
        "Search for similar products by providing a link to any e-commerce product; returns one result per provider from GET /products/link-search.",
      method: "GET",
      path: "/products/link-search",
      operationId: "linkSearchProducts",
      inputSchema: linkSearchSchema,
      handler: (input) =>
        run(linkSearchSchema, input, async (parsed): Promise<JsonValue> =>
          client.linkSearchProducts({ url: parsed.url, providers: parsed.providers })
        ),
    },
    {
      name: "link_search_products_v2",
      description:
        "Search for similar products by providing a link to any e-commerce product (v2) from GET /products/link-search-v2.",
      method: "GET",
      path: "/products/link-search-v2",
      operationId: "linkSearchProductsV2",
      inputSchema: linkSearchSchema,
      handler: (input) =>
        run(linkSearchSchema, input, async (parsed): Promise<JsonValue> =>
          client.linkSearchProductsV2({ url: parsed.url, providers: parsed.providers })
        ),
    },
    {
      name: "search_products",
      description:
        "Search for any product using a title; returns one unique result from every tracked provider from GET /products/search.",
      method: "GET",
      path: "/products/search",
      operationId: "searchProducts",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<JsonValue> =>
          client.searchProducts({ term: parsed.term, providers: parsed.providers })
        ),
    },
    {
      name: "search_products_v2",
      description:
        "Search for any product using a title (v2); returns one unique result from every tracked provider from GET /products/search-v2.",
      method: "GET",
      path: "/products/search-v2",
      operationId: "searchProductsV2",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<JsonValue> =>
          client.searchProductsV2({ term: parsed.term, providers: parsed.providers })
        ),
    },
    {
      name: "title_search_products",
      description: "Search product ids by title from GET /products/title-search.",
      method: "GET",
      path: "/products/title-search",
      operationId: "titleSearchProducts",
      inputSchema: titleSearchSchema,
      handler: (input) =>
        run(titleSearchSchema, input, async (parsed): Promise<JsonValue> =>
          client.titleSearchProducts({ term: parsed.term })
        ),
    },
    {
      name: "get_usage",
      description: "Get API request consumption details from GET /users/usage.",
      method: "GET",
      path: "/users/usage",
      operationId: "getUsage",
      inputSchema: usageSchema,
      handler: (input) =>
        run(usageSchema, input, async (): Promise<JsonValue> => client.getUsage()),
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
