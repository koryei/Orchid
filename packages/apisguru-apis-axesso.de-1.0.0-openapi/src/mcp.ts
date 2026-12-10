import { z } from "zod";
import { ApiError, AxessoClient, type AxessoResponse, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Axesso API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-axesso.de-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const productUrlSchema = z
  .string()
  .min(1)
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }, "url must be an absolute http(s) Amazon product url")
  .describe("The url of the requested product, for example https://www.amazon.com/dp/B077Q3YRP5");

const domainCodeSchema = z
  .string()
  .min(2)
  .max(8)
  .regex(/^[A-Za-z]{2,3}(\.[A-Za-z]{2,3})?$/, "domainCode must look like com, de or co.uk")
  .describe("Amazon domain for the search, for example com or de");

const buyRecommendationSchema = z.object({ url: productUrlSchema }).strict();

const productLookupSchema = z
  .object({
    url: productUrlSchema,
    size: z.string().min(1).max(200).optional().describe("Size parameter if available"),
  })
  .strict();

const keywordSearchSchema = z
  .object({
    keyword: z.string().min(1).max(200).describe("keyword to search"),
    domainCode: domainCodeSchema,
    sortBy: z
      .string()
      .min(1)
      .max(100)
      .optional()
      .describe("sort option, defaults to relevanceblender"),
    numberOfProducts: z
      .number()
      .int()
      .min(1)
      .max(20)
      .optional()
      .describe("number of the results (max 20), defaults to 20"),
  })
  .strict();

const sortOptionsSchema = z
  .object({})
  .strict()
  .describe("This endpoint takes no parameters");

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
export function createMcpTools(client: AxessoClient): readonly McpTool[] {
  return [
    {
      name: "request_buy_recommendation",
      description:
        "Fetch the buy recommendations Amazon shows for a given product url (GET /amz/amazon-lookup-buy-recommendations).",
      method: "GET",
      path: "/amz/amazon-lookup-buy-recommendations",
      operationId: "requestBuyRecommendation",
      inputSchema: buyRecommendationSchema,
      handler: (input) =>
        run(buyRecommendationSchema, input, async (parsed) =>
          client.requestBuyRecommendation(parsed.url)
        ),
    },
    {
      name: "request_product",
      description:
        "Look up product details (title, price, rating, features, availability) for a product url, optionally with a size selection (GET /amz/amazon-lookup-product).",
      method: "GET",
      path: "/amz/amazon-lookup-product",
      operationId: "requestProduct",
      inputSchema: productLookupSchema,
      handler: (input) =>
        run(productLookupSchema, input, async (parsed) =>
          client.requestProduct(parsed.url, parsed.size ? { size: parsed.size } : {})
        ),
    },
    {
      name: "keyword_search",
      description:
        "Search Amazon products by keyword on a given domain, optionally sorted and limited to at most 20 results (GET /amz/amazon-search-by-keyword).",
      method: "GET",
      path: "/amz/amazon-search-by-keyword",
      operationId: "keywordSearch",
      inputSchema: keywordSearchSchema,
      handler: (input) =>
        run(keywordSearchSchema, input, async (parsed) =>
          client.keywordSearch({
            keyword: parsed.keyword,
            domainCode: parsed.domainCode,
            ...(parsed.sortBy ? { sortBy: parsed.sortBy } : {}),
            ...(parsed.numberOfProducts !== undefined
              ? { numberOfProducts: parsed.numberOfProducts }
              : {}),
          })
        ),
    },
    {
      name: "sort_options",
      description:
        "List the sort options that can be passed as sortBy to the keyword search (GET /amz/sort-options).",
      method: "GET",
      path: "/amz/sort-options",
      operationId: "sortOptions",
      inputSchema: sortOptionsSchema,
      handler: (input) => run(sortOptionsSchema, input, async () => client.sortOptions()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AxessoClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AxessoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AxessoClient());

export type { AxessoResponse, ClientOptions };
