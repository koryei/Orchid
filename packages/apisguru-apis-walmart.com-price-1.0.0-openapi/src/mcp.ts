import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CapProgramRequest,
  type ClientOptions,
  type PriceRequest,
  type RepricerFeedRequest,
  type RepricerStrategy,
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

/** Semantic MCP server exposing every operation of the Walmart Price Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-walmart.com-price-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const capSchema = z
  .object({
    subsidyEnrolled: z
      .boolean()
      .optional()
      .describe("Enroll (true) or unenroll (false) all eligible SKUs in the CAP program"),
    subsidyPreference: z
      .boolean()
      .optional()
      .describe("Whether offer level subsidy overrides the seller level subsidy"),
  })
  .strict();

const bulkUploadSchema = z
  .object({
    feedType: z.enum(["price", "CPT_SELLER_ELIGIBILITY"]).describe("Type of feed being uploaded"),
    file: z.string().min(1).describe("Feed file contents (XML or JSON document)"),
    fileName: z.string().min(1).optional().describe("File name reported in the multipart form"),
    contentType: z.string().min(1).optional().describe("Media type of the uploaded feed file"),
  })
  .strict();

const priceAmountSchema = z
  .object({
    amount: z.number().optional(),
    currency: z.enum(["USD", "CAD"]).optional(),
  })
  .strict();

const priceSchema = z
  .object({
    offerId: z.string().optional().describe("Offer id, applicable only for promotions"),
    sku: z.string().min(1).describe("Seller-defined SKU of the item being priced"),
    replaceAll: z.enum(["true", "false"]).optional().describe("Replace all promotions when set"),
    pricing: z
      .array(
        z
          .object({
            currentPrice: priceAmountSchema,
            currentPriceType: z.enum(["BASE", "REDUCED", "CLEARANCE"]),
            comparisonPrice: priceAmountSchema.optional(),
            comparisonPriceType: z.enum(["BASE"]).optional(),
            effectiveDate: z.string().optional(),
            expirationDate: z.string().optional(),
            priceDisplayCodes: z.enum(["CART", "CHECKOUT"]).optional(),
            processMode: z.enum(["UPSERT", "DELETE"]).optional(),
            promoId: z.string().optional(),
          })
          .strict()
      )
      .min(1),
  })
  .strict();

const strategiesListSchema = z.object({}).strict();

const strategyRuleSchema = z
  .object({
    adjustmentType: z.enum(["UNIT", "PERCENTAGE"]).optional(),
    adjustmentValue: z.number().optional(),
    strategyType: z.enum(["Buy Box Price", "External Price", "Competitive Price"]).optional(),
  })
  .strict();

const strategySchema = z
  .object({
    enableRepricerForPromotion: z.boolean().optional().describe("Enable repricing for promoted items"),
    enabled: z.boolean().optional().describe("Whether the strategy collection is active"),
    repricerStrategy: z.string().optional().describe("Name of the strategy collection"),
    strategies: z.array(strategyRuleSchema).optional().describe("Individual repricing rules"),
  })
  .strict();

const strategyIdSchema = z
  .object({
    strategyCollectionId: z.string().min(1).describe("Strategy collection identifier"),
  })
  .strict();

const updateStrategySchema = z
  .object({
    strategyCollectionId: z.string().min(1).describe("Strategy collection identifier"),
    enableRepricerForPromotion: z.boolean().optional(),
    enabled: z.boolean().optional(),
    repricerStrategy: z.string().optional(),
    strategies: z.array(strategyRuleSchema).optional(),
  })
  .strict();

const repricerFeedSchema = z
  .object({
    Item: z
      .array(
        z
          .object({
            Strategy: z
              .object({
                maximumSellerAllowedPrice: z.number().optional(),
                minimumSellerAllowedPrice: z.number().optional(),
                repricerStrategy: z.string().optional(),
                sku: z.string().optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    ItemFeedHeader: z
      .object({
        locale: z.string().optional(),
        mart: z.string().optional(),
        processMode: z.string().optional(),
        sellingChannel: z.string().optional(),
        subset: z.string().optional(),
        version: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
      name: "opt_cap_program_in_price",
      description:
        "Opt the seller in or out of the Competitive Price Adjustment (CAP) program for all eligible SKUs (POST /v3/cppreference).",
      method: "POST",
      path: "/v3/cppreference",
      operationId: "optCapProgramInPrice",
      inputSchema: capSchema,
      handler: (input) =>
        run(capSchema, input, async (parsed): Promise<unknown> => {
          const body: CapProgramRequest = {};
          if (parsed.subsidyEnrolled !== undefined) body.subsidyEnrolled = parsed.subsidyEnrolled;
          if (parsed.subsidyPreference !== undefined) body.subsidyPreference = parsed.subsidyPreference;
          return client.optCapProgramInPrice(body);
        }),
    },
    {
      name: "price_bulk_uploads",
      description:
        "Update prices in bulk by uploading a price feed file of up to 10,000 items (POST /v3/feeds).",
      method: "POST",
      path: "/v3/feeds",
      operationId: "priceBulkUploads",
      inputSchema: bulkUploadSchema,
      handler: (input) =>
        run(bulkUploadSchema, input, async (parsed): Promise<unknown> =>
          client.priceBulkUploads({
            feedType: parsed.feedType,
            file: parsed.file,
            ...(parsed.fileName !== undefined ? { fileName: parsed.fileName } : {}),
            ...(parsed.contentType !== undefined ? { contentType: parsed.contentType } : {}),
          })
        ),
    },
    {
      name: "update_price",
      description: "Update the regular or promotional price for a single item (PUT /v3/price).",
      method: "PUT",
      path: "/v3/price",
      operationId: "updatePrice",
      inputSchema: priceSchema,
      handler: (input) =>
        run(priceSchema, input, async (parsed): Promise<unknown> =>
          client.updatePrice(parsed as PriceRequest)
        ),
    },
    {
      name: "get_strategies",
      description: "List every repricer strategy collection configured for the seller (GET /v3/repricer/strategies).",
      method: "GET",
      path: "/v3/repricer/strategies",
      operationId: "getStrategies",
      inputSchema: strategiesListSchema,
      handler: (input) => run(strategiesListSchema, input, async (): Promise<unknown> => client.getStrategies()),
    },
    {
      name: "create_strategy",
      description: "Create a new repricer strategy collection for the seller (POST /v3/repricer/strategy).",
      method: "POST",
      path: "/v3/repricer/strategy",
      operationId: "createStrategy",
      inputSchema: strategySchema,
      handler: (input) =>
        run(strategySchema, input, async (parsed): Promise<unknown> =>
          client.createStrategy(parsed as RepricerStrategy)
        ),
    },
    {
      name: "delete_strategy",
      description: "Delete a repricer strategy collection by its id (DELETE /v3/repricer/strategy/{strategyCollectionId}).",
      method: "DELETE",
      path: "/v3/repricer/strategy/{strategyCollectionId}",
      operationId: "deleteStrategy",
      inputSchema: strategyIdSchema,
      handler: (input) =>
        run(strategyIdSchema, input, async (parsed): Promise<unknown> =>
          client.deleteStrategy(parsed.strategyCollectionId)
        ),
    },
    {
      name: "update_strategy",
      description: "Update an existing repricer strategy collection (PUT /v3/repricer/strategy/{strategyCollectionId}).",
      method: "PUT",
      path: "/v3/repricer/strategy/{strategyCollectionId}",
      operationId: "updateStrategy",
      inputSchema: updateStrategySchema,
      handler: (input) =>
        run(updateStrategySchema, input, async (parsed): Promise<unknown> => {
          const body: RepricerStrategy = {};
          if (parsed.enableRepricerForPromotion !== undefined) {
            body.enableRepricerForPromotion = parsed.enableRepricerForPromotion;
          }
          if (parsed.enabled !== undefined) body.enabled = parsed.enabled;
          if (parsed.repricerStrategy !== undefined) body.repricerStrategy = parsed.repricerStrategy;
          if (parsed.strategies !== undefined) body.strategies = parsed.strategies;
          return client.updateStrategy(parsed.strategyCollectionId, body);
        }),
    },
    {
      name: "get_repricer_feed",
      description:
        "Assign or unassign one or more items to/from a repricer strategy via a feed (POST /v3/repricerFeeds).",
      method: "POST",
      path: "/v3/repricerFeeds",
      operationId: "getRepricerFeed",
      inputSchema: repricerFeedSchema,
      handler: (input) =>
        run(repricerFeedSchema, input, async (parsed): Promise<unknown> =>
          client.getRepricerFeed(parsed as RepricerFeedRequest)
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
