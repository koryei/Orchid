import { z } from "zod";
import { ApiError, OrchidClient, type ItemDraftResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the Listing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-sell-listing-v1_beta.3.0-openapi";
const SERVER_VERSION = "1.0.0";

const amountSchema = z
  .object({
    currency: z
      .string()
      .min(3)
      .max(3)
      .optional()
      .describe("Three-letter ISO 4217 currency code of the marketplace, e.g. USD"),
    value: z.string().min(1).optional().describe("Monetary amount in the given currency"),
  })
  .strict()
  .describe("A currency and monetary amount pair");

const aspectSchema = z
  .object({
    name: z.string().min(1).optional().describe("Name of the aspect, such as Brand"),
    values: z.array(z.string()).optional().describe("Candidate values for this aspect"),
  })
  .strict()
  .describe("One item aspect with its values");

const charitySchema = z
  .object({
    charityId: z
      .string()
      .min(1)
      .optional()
      .describe("eBay-assigned identifier of the charitable organization"),
    donationPercentage: z
      .string()
      .min(1)
      .optional()
      .describe("Percentage (10-100 in steps of 5) of the purchase price donated"),
  })
  .strict()
  .describe("Charity receiving a percentage of the sale proceeds");

const pricingSummarySchema = z
  .object({
    auctionReservePrice: amountSchema.optional().describe("Minimum amount the seller will accept"),
    auctionStartPrice: amountSchema.optional().describe("Minimum amount required for the first bid"),
    price: amountSchema.optional().describe("Buy It Now price of the item"),
  })
  .strict()
  .describe("Price details for the item");

const productSchema = z
  .object({
    aspects: z.array(aspectSchema).optional().describe("Aspects describing the item"),
    brand: z.string().min(1).optional().describe("Name brand of the item, such as Nike"),
    description: z.string().optional().describe("Seller-created description, up to 500,000 characters"),
    epid: z.string().min(1).optional().describe("eBay product identifier from the product catalog"),
    imageUrls: z
      .array(z.string().url())
      .optional()
      .describe("HTTPS image URLs; the first one is the primary image"),
    title: z
      .string()
      .min(1)
      .optional()
      .describe("Seller-created title including unique characteristics of the item"),
  })
  .strict()
  .describe("Product details of the item");

const itemDraftSchema = z
  .object({
    categoryId: z.string().min(1).optional().describe("Leaf category identifier for the item"),
    charity: charitySchema.optional(),
    condition: z
      .string()
      .min(1)
      .optional()
      .describe("Item condition enumeration value, such as NEW or USED_EXCELLENT"),
    format: z.string().min(1).optional().describe("Listing format: FIXED_PRICE or AUCTION"),
    pricingSummary: pricingSummarySchema.optional(),
    product: productSchema.optional(),
  })
  .strict()
  .describe("The listing details used to create the draft");

const createItemDraftInputSchema = z
  .object({
    marketplaceId: z
      .string()
      .min(1)
      .describe("eBay marketplace identifier sent in the X-EBAY-C-MARKETPLACE-ID header, e.g. EBAY_US"),
    contentLanguage: z
      .string()
      .min(2)
      .optional()
      .describe("Natural language of the seller sent in the Content-Language header, e.g. fr-CA"),
    itemDraft: itemDraftSchema.optional().describe("Listing draft payload sent as the JSON request body"),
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
      name: "create_item_draft",
      description:
        "Create an eBay listing draft from a partner's item details, returning the draft identifier and the sell flow URLs the seller finishes the listing with (POST /item_draft/).",
      method: "POST",
      path: "/item_draft/",
      operationId: "createItemDraft",
      inputSchema: createItemDraftInputSchema,
      handler: (input) =>
        run(
          createItemDraftInputSchema,
          input,
          async (parsed): Promise<ItemDraftResponse> =>
            client.createItemDraft({
              marketplaceId: parsed.marketplaceId,
              contentLanguage: parsed.contentLanguage,
              itemDraft: parsed.itemDraft,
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
