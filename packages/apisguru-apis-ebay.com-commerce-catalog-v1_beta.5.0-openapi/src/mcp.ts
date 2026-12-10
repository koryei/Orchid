import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Product,
  type ProductSearchResponse,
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

/** Semantic MCP server exposing every operation of the eBay Catalog API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-commerce-catalog-v1_beta.5.0-openapi";
const SERVER_VERSION = "v1_beta.5.0";

const marketplaceId = z
  .string()
  .min(1)
  .optional()
  .describe(
    "The X-EBAY-C-MARKETPLACE-ID header identifying the seller's eBay marketplace, e.g. EBAY_US (default), EBAY_AU, EBAY_CA or EBAY_GB."
  );

const timeoutMs = z
  .number()
  .int()
  .positive()
  .max(120_000)
  .optional()
  .describe("Per-call request timeout in milliseconds");

const getProductSchema = z
  .object({
    epid: z
      .string()
      .min(1)
      .describe("The eBay product identifier (ePID) of the product being requested."),
    marketplaceId,
    timeoutMs,
  })
  .strict();

const searchSchema = z
  .object({
    marketplaceId,
    aspectFilter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "A category and one or more of its aspects with the values used to narrow the results, e.g. categoryId:9355,Color:{White|Black}. Cannot be combined with gtin or mpn."
      ),
    categoryIds: z
      .string()
      .min(1)
      .optional()
      .describe("One or more comma-separated category identifiers used to narrow the results."),
    fieldgroups: z
      .string()
      .min(1)
      .optional()
      .describe("The type of information to return: ASPECT_REFINEMENTS, FULL or MATCHING_PRODUCTS (default)."),
    gtin: z
      .string()
      .min(1)
      .optional()
      .describe("One or more comma-separated Global Trade Item Numbers (EAN, ISBN, UPC). Cannot be combined with q or aspect_filter."),
    limit: z
      .string()
      .min(1)
      .optional()
      .describe("The number of product summaries to return (maximum 200, default 50)."),
    mpn: z
      .string()
      .min(1)
      .optional()
      .describe("One or more comma-separated Manufacturer Part Numbers. Cannot be combined with q or aspect_filter."),
    offset: z.string().min(1).optional().describe("Reserved for internal or future use."),
    q: z
      .string()
      .min(1)
      .optional()
      .describe("Keywords searched against product title, description, brand and aspects. Cannot be combined with gtin or mpn."),
    timeoutMs,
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
      name: "get_product",
      description:
        "Retrieve the full details of the eBay catalog product identified by its eBay product identifier (ePID): title, description, aspects and values, images, category IDs and recognized identifiers. Use it after search_product_summary to present a candidate product to the seller.",
      method: "GET",
      path: "/product/{epid}",
      operationId: "getProduct",
      inputSchema: getProductSchema,
      handler: (input) =>
        run(getProductSchema, input, async (parsed): Promise<Product> =>
          client.getProduct(
            parsed.marketplaceId === undefined
              ? { epid: parsed.epid }
              : { epid: parsed.epid, marketplaceId: parsed.marketplaceId },
            parsed.timeoutMs === undefined ? {} : { timeoutMs: parsed.timeoutMs }
          )
        ),
    },
    {
      name: "search_product_summary",
      description:
        "Search the eBay catalog for products matching keywords, category IDs, GTINs, MPNs and aspect filters, returning product summaries plus optional aspect refinements. At least q, category_ids, gtin or mpn must carry a valid value. Use get_product with a returned ePID to fetch full details.",
      method: "GET",
      path: "/product_summary/search",
      operationId: "search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<ProductSearchResponse> => {
          const { marketplaceId: market, timeoutMs: timeout, ...rest } = parsed;
          return client.search(
            market === undefined ? rest : { ...rest, marketplaceId: market },
            timeout === undefined ? {} : { timeoutMs: timeout }
          );
        }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
