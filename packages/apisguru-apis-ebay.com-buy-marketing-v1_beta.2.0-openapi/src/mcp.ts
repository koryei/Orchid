import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BestSellingProductResponse,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the eBay Buy Marketing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-buy-marketing-v1_beta.2.0-openapi";
const SERVER_VERSION = "v1_beta.2.0";

const getMerchandisedProductsSchema = z
  .object({
    aspect_filter: z
      .string()
      .min(1)
      .optional()
      .describe("Aspect name/value pairs that refine the product results, for example Brand:Canon"),
    category_id: z
      .string()
      .min(1)
      .describe("eBay category ID that limits the products returned (required, maximum 1)"),
    limit: z
      .string()
      .regex(/^\d+$/)
      .optional()
      .describe("Maximum number of products to return, 1-100 (default 8)"),
    metric_name: z
      .string()
      .min(1)
      .describe("Metric used to filter the result set; currently only BEST_SELLING is supported"),
    timeoutMs: z
      .number()
      .int()
      .positive()
      .max(120_000)
      .optional()
      .describe("Per-call request timeout in milliseconds"),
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
      name: "get_merchandised_products",
      description:
        "Retrieve products merchandised by eBay for a category and metric (GET /merchandised_product). Returns the eBay product ID (EPID), title, image, market price details and user rating/review aggregates for each product; the epid can be reused with the Browse API search method. Requires an application access token with the buy.marketing scope.",
      method: "GET",
      path: "/merchandised_product",
      operationId: "getMerchandisedProducts",
      inputSchema: getMerchandisedProductsSchema,
      handler: (input) =>
        run(
          getMerchandisedProductsSchema,
          input,
          async (parsed): Promise<BestSellingProductResponse> =>
            client.getMerchandisedProducts(
              {
                aspect_filter: parsed.aspect_filter,
                category_id: parsed.category_id,
                limit: parsed.limit,
                metric_name: parsed.metric_name,
              },
              parsed.timeoutMs === undefined ? {} : { timeoutMs: parsed.timeoutMs }
            )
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
