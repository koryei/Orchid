import { z } from "zod";
import { ApiError, OrchidClient, type CallHeaders, type ClientOptions, type JsonBody } from "./client";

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

/** Semantic MCP server exposing every operation of the Promotions & Taxes API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-promotions--1.0-openapi";
const SERVER_VERSION = "0.0.1";

const idSchema = z.string().min(1);

const authFields = {
  appKey: z.string().min(1).optional().describe("X-VTEX-API-AppKey override for this call"),
  appToken: z.string().min(1).optional().describe("X-VTEX-API-AppToken override for this call"),
};

const bodySchema = z.record(z.unknown()).describe("Request body serialized as JSON");

const accountField = z
  .string()
  .min(1)
  .describe("Account name, sent as the `an` query parameter of the legacy Pricing routes");

const couponConfigurationSchema = z
  .object({
    couponCode: idSchema.describe("Coupon code"),
    expirationIntervalPerUse: z.string().min(1).describe("Expiration interval per use, e.g. 00:00:00"),
    isArchived: z.boolean().optional().describe("Whether the coupon is archived"),
    maxItemsPerClient: z.number().int().positive().describe("Maximum items per client"),
    utmCampaign: z.string().describe("UTM campaign code"),
    utmSource: z.string().describe("UTM source code"),
  })
  .strict();

const multipleCouponsEntrySchema = z
  .object({
    couponConfiguration: couponConfigurationSchema,
    quantity: z.number().int().min(1).max(1000).describe("Quantity of coupons to create"),
  })
  .strict();

const multipleSkuHeaderFields = {
  calculatorName: idSchema.describe("Promotion name (X-VTEX-calculator-name)"),
  cumulative: z.boolean().optional().describe("Accumulates with other promotions (X-VTEX-cumulative)"),
  clusterOperator: z
    .enum(["all", "any"])
    .optional()
    .describe("How cluster expressions combine (X-VTEX-cluster-operator)"),
  clusterExpression: z
    .string()
    .min(1)
    .optional()
    .describe("Cluster expression included in the promotion (X-VTEX-cluster-expression)"),
  startDate: z.string().min(1).describe("Promotion start date (X-VTEX-start-date)"),
  endDate: z.string().min(1).describe("Promotion end date (X-VTEX-end-date)"),
  accumulateWithManualPrices: z
    .boolean()
    .describe("Accumulates with manual prices (X-VTEX-accumulate-with-manual-prices)"),
  csv: z.string().min(1).describe("Raw CSV body: `sku,effect` header then one SKU id and discount per line"),
};

interface MultipleSkuHeaders {
  calculatorName: string;
  cumulative?: boolean;
  clusterOperator?: "all" | "any";
  clusterExpression?: string;
  startDate: string;
  endDate: string;
  accumulateWithManualPrices: boolean;
}

function authHeaders(input: { appKey?: string; appToken?: string }): CallHeaders {
  const headers: CallHeaders = {};
  if (input.appKey !== undefined) {
    headers.appKey = input.appKey;
  }
  if (input.appToken !== undefined) {
    headers.appToken = input.appToken;
  }
  return headers;
}

function multipleSkuHeadersOf(input: MultipleSkuHeaders): CallHeaders {
  const headers: CallHeaders = {
    contentType: "text/csv",
    "X-VTEX-calculator-name": input.calculatorName,
    "X-VTEX-start-date": input.startDate,
    "X-VTEX-end-date": input.endDate,
    "X-VTEX-accumulate-with-manual-prices": String(input.accumulateWithManualPrices),
  };
  if (input.cumulative !== undefined) {
    headers["X-VTEX-cumulative"] = String(input.cumulative);
  }
  if (input.clusterOperator !== undefined) {
    headers["X-VTEX-cluster-operator"] = input.clusterOperator;
  }
  if (input.clusterExpression !== undefined) {
    headers["X-VTEX-cluster-expression"] = input.clusterExpression;
  }
  return headers;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const emptySchema = z.object({ ...authFields }).strict();

  const usageSchema = z
    .object({
      ...authFields,
      orderId: idSchema.describe("Order ID"),
      profileId: idSchema.describe("Profile ID"),
      accountId: idSchema.describe("Account ID"),
      calculatorIds: z.array(idSchema).min(1).describe("Promotion or tax IDs used"),
      used: z.boolean().describe("Whether the promotion was used"),
      coupon: z.string().describe("Coupon code, empty when none"),
      itemsCount: z.number().int().nonnegative().describe("Number of items affected"),
    })
    .strict();

  const promotionIdSchema = z
    .object({ ...authFields, idCalculatorConfiguration: idSchema.describe("Promotion or tax ID") })
    .strict();

  const couponCodeSchema = z.object({ ...authFields, couponCode: idSchema.describe("Coupon code") }).strict();

  const calculatorBodySchema = z.object({ ...authFields, body: bodySchema }).strict();

  const couponUpdateSchema = z
    .object({
      ...authFields,
      couponCode: idSchema,
      expirationIntervalPerUse: z.string().min(1),
      isArchived: z.boolean(),
      maxItemsPerClient: z.number().int().positive(),
      utmCampaign: z.string(),
      utmSource: z.string(),
    })
    .strict();

  const couponCreateSchema = z
    .object({
      ...authFields,
      couponCode: idSchema,
      expirationIntervalPerUse: z.string().min(1),
      maxItemsPerClient: z.number().int().positive(),
      utmCampaign: z.string().optional(),
      utmSource: z.string(),
    })
    .strict();

  const massiveGenerationSchema = z
    .object({
      ...authFields,
      quantity: z.number().int().positive().describe("How many coupons to generate"),
      couponCode: idSchema,
      expirationIntervalPerUse: z.string().min(1),
      maxItemsPerClient: z.number().int().positive(),
      utmCampaign: z.string(),
      utmSource: z.string(),
    })
    .strict();

  const multipleSkuSchema = z.object({ ...authFields, ...multipleSkuHeaderFields }).strict();

  const multipleSkuUpdateSchema = z
    .object({ ...authFields, promotionId: idSchema.describe("Promotion ID"), ...multipleSkuHeaderFields })
    .strict();

  const multipleCouponsSchema = z
    .object({ ...authFields, entries: z.array(multipleCouponsEntrySchema).min(1) })
    .strict();

  const savePriceSchema = z
    .object({ ...authFields, an: accountField, prices: z.array(z.unknown()).min(1) })
    .strict();

  const pagedSchema = z
    .object({ ...authFields, an: accountField, page: idSchema.describe("Page number"), pageSize: idSchema.describe("Items per page") })
    .strict();

  const contextSchema = z.object({ ...authFields, an: accountField, body: bodySchema }).strict();

  const skuIdSchema = z.object({ ...authFields, an: accountField, skuId: idSchema.describe("SKU ID") }).strict();

  const skuTradePolicySchema = z
    .object({
      ...authFields,
      an: accountField,
      skuId: idSchema.describe("SKU ID"),
      tradePolicy: idSchema.describe("Trade policy ID"),
    })
    .strict();

  const campaignIdSchema = z.object({ ...authFields, campaignId: idSchema.describe("Campaign audience ID") }).strict();

  return [
    {
      name: "usage_notification",
      description: "Notify coupon and promotion usage for an order (POST /api/rnb/pub/notifications).",
      method: "POST",
      path: "/api/rnb/pub/notifications",
      operationId: "Usagenotification",
      inputSchema: usageSchema,
      handler: (input) =>
        run(usageSchema, input, async (parsed) =>
          client.usageNotification(
            {
              orderId: parsed.orderId,
              profileId: parsed.profileId,
              accountId: parsed.accountId,
              calculatorIds: parsed.calculatorIds,
              used: parsed.used,
              coupon: parsed.coupon,
              itemsCount: parsed.itemsCount,
            },
            { headers: authHeaders(parsed) }
          )
        ),
    },
    {
      name: "get_archived_promotions",
      description:
        "List every archived promotion of the account (GET /api/rnb/pvt/archive/benefits/calculatorConfiguration).",
      method: "GET",
      path: "/api/rnb/pvt/archive/benefits/calculatorConfiguration",
      operationId: "GetArchivedPromotions",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          client.getArchivedPromotions({ headers: authHeaders(parsed) })
        ),
    },
    {
      name: "archive_promotion",
      description:
        "Archive a promotion or tax by ID (POST /api/rnb/pvt/archive/calculatorConfiguration/{idCalculatorConfiguration}).",
      method: "POST",
      path: "/api/rnb/pvt/archive/calculatorConfiguration/{idCalculatorConfiguration}",
      operationId: "ArchivePromotion",
      inputSchema: promotionIdSchema,
      handler: (input) =>
        run(promotionIdSchema, input, async (parsed) =>
          client.archivePromotion(parsed.idCalculatorConfiguration, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "get_archived_coupon_by_code",
      description: "Retrieve an archived coupon by code (GET /api/rnb/pvt/archive/coupon/{couponCode}).",
      method: "GET",
      path: "/api/rnb/pvt/archive/coupon/{couponCode}",
      operationId: "Getarchivedbycouponcode",
      inputSchema: couponCodeSchema,
      handler: (input) =>
        run(couponCodeSchema, input, async (parsed) =>
          client.getArchivedCouponByCode(parsed.couponCode, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "archive_coupon_by_code",
      description: "Archive a coupon by code (POST /api/rnb/pvt/archive/coupon/{couponCode}).",
      method: "POST",
      path: "/api/rnb/pvt/archive/coupon/{couponCode}",
      operationId: "Archivebycouponcode",
      inputSchema: couponCodeSchema,
      handler: (input) =>
        run(couponCodeSchema, input, async (parsed) =>
          client.archiveCouponByCode(parsed.couponCode, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "get_archived_taxes",
      description:
        "List every archived tax of the account (GET /api/rnb/pvt/archive/taxes/calculatorConfiguration).",
      method: "GET",
      path: "/api/rnb/pvt/archive/taxes/calculatorConfiguration",
      operationId: "GetArchivedTaxes",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.getArchivedTaxes({ headers: authHeaders(parsed) })),
    },
    {
      name: "get_all_benefits",
      description:
        "List every active promotion of the account (GET /api/rnb/pvt/benefits/calculatorconfiguration).",
      method: "GET",
      path: "/api/rnb/pvt/benefits/calculatorconfiguration",
      operationId: "GetAllBenefits",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.getAllBenefits({ headers: authHeaders(parsed) })),
    },
    {
      name: "create_or_update_calculator_configuration",
      description: "Create or update a promotion or tax (POST /api/rnb/pvt/calculatorconfiguration).",
      method: "POST",
      path: "/api/rnb/pvt/calculatorconfiguration",
      operationId: "CreateOrUpdateCalculatorConfiguration",
      inputSchema: calculatorBodySchema,
      handler: (input) =>
        run(calculatorBodySchema, input, async (parsed) =>
          client.createOrUpdateCalculatorConfiguration(parsed.body as JsonBody, {
            headers: authHeaders(parsed),
          })
        ),
    },
    {
      name: "get_calculator_configuration_by_id",
      description:
        "Retrieve a promotion or tax by ID (GET /api/rnb/pvt/calculatorconfiguration/{idCalculatorConfiguration}).",
      method: "GET",
      path: "/api/rnb/pvt/calculatorconfiguration/{idCalculatorConfiguration}",
      operationId: "GetCalculatorConfigurationById",
      inputSchema: promotionIdSchema,
      handler: (input) =>
        run(promotionIdSchema, input, async (parsed) =>
          client.getCalculatorConfigurationById(parsed.idCalculatorConfiguration, {
            headers: authHeaders(parsed),
          })
        ),
    },
    {
      name: "get_campaign_audiences",
      description: "List every campaign audience (GET /api/rnb/pvt/campaignConfiguration).",
      method: "GET",
      path: "/api/rnb/pvt/campaignConfiguration",
      operationId: "Getcampaignaudiences",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.getCampaignAudiences({ headers: authHeaders(parsed) })),
    },
    {
      name: "set_campaign_configuration",
      description: "Create a campaign audience (POST /api/rnb/pvt/campaignConfiguration).",
      method: "POST",
      path: "/api/rnb/pvt/campaignConfiguration",
      operationId: "Setcampaignconfiguration",
      inputSchema: calculatorBodySchema,
      handler: (input) =>
        run(calculatorBodySchema, input, async (parsed) =>
          client.setCampaignConfiguration(parsed.body as JsonBody, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "get_campaign_configuration",
      description: "Retrieve a campaign audience by ID (GET /api/rnb/pvt/campaignConfiguration/{campaignId}).",
      method: "GET",
      path: "/api/rnb/pvt/campaignConfiguration/{campaignId}",
      operationId: "Getcampaignconfiguration",
      inputSchema: campaignIdSchema,
      handler: (input) =>
        run(campaignIdSchema, input, async (parsed) =>
          client.getCampaignConfiguration(parsed.campaignId, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "get_all_coupons",
      description: "List every coupon of the account (GET /api/rnb/pvt/coupon).",
      method: "GET",
      path: "/api/rnb/pvt/coupon",
      operationId: "Getall",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.getAllCoupons({ headers: authHeaders(parsed) })),
    },
    {
      name: "update_coupon",
      description: "Update an existing coupon (POST /api/rnb/pvt/coupon).",
      method: "POST",
      path: "/api/rnb/pvt/coupon",
      operationId: "Update",
      inputSchema: couponUpdateSchema,
      handler: (input) =>
        run(couponUpdateSchema, input, async (parsed) =>
          client.updateCoupon(
            {
              couponCode: parsed.couponCode,
              expirationIntervalPerUse: parsed.expirationIntervalPerUse,
              isArchived: parsed.isArchived,
              maxItemsPerClient: parsed.maxItemsPerClient,
              utmCampaign: parsed.utmCampaign,
              utmSource: parsed.utmSource,
            },
            { headers: authHeaders(parsed) }
          )
        ),
    },
    {
      name: "create_coupon",
      description: "Create a single coupon (POST /api/rnb/pvt/coupon/).",
      method: "POST",
      path: "/api/rnb/pvt/coupon/",
      operationId: "post_api-rnb-pvt-coupon",
      inputSchema: couponCreateSchema,
      handler: (input) =>
        run(couponCreateSchema, input, async (parsed) =>
          client.createCoupon(
            {
              couponCode: parsed.couponCode,
              expirationIntervalPerUse: parsed.expirationIntervalPerUse,
              maxItemsPerClient: parsed.maxItemsPerClient,
              utmCampaign: parsed.utmCampaign ?? "",
              utmSource: parsed.utmSource,
            },
            { headers: authHeaders(parsed) }
          )
        ),
    },
    {
      name: "get_coupon_usage",
      description: "Retrieve coupon usage (GET /api/rnb/pvt/coupon/usage/{couponCode}).",
      method: "GET",
      path: "/api/rnb/pvt/coupon/usage/{couponCode}",
      operationId: "Getusage",
      inputSchema: couponCodeSchema,
      handler: (input) =>
        run(couponCodeSchema, input, async (parsed) =>
          client.getCouponUsage(parsed.couponCode, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "get_coupon_by_code",
      description: "Retrieve a coupon by code (GET /api/rnb/pvt/coupon/{couponCode}).",
      method: "GET",
      path: "/api/rnb/pvt/coupon/{couponCode}",
      operationId: "Getbycouponcode",
      inputSchema: couponCodeSchema,
      handler: (input) =>
        run(couponCodeSchema, input, async (parsed) =>
          client.getCouponByCode(parsed.couponCode, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "massive_generation",
      description: "Generate a large amount of coupons (POST /api/rnb/pvt/coupons).",
      method: "POST",
      path: "/api/rnb/pvt/coupons",
      operationId: "MassiveGeneration",
      inputSchema: massiveGenerationSchema,
      handler: (input) =>
        run(massiveGenerationSchema, input, async (parsed) =>
          client.massiveGeneration(
            parsed.quantity,
            {
              couponCode: parsed.couponCode,
              expirationIntervalPerUse: parsed.expirationIntervalPerUse,
              maxItemsPerClient: parsed.maxItemsPerClient,
              utmCampaign: parsed.utmCampaign,
              utmSource: parsed.utmSource,
            },
            { headers: authHeaders(parsed) }
          )
        ),
    },
    {
      name: "create_multiple_sku_promotion",
      description:
        "Create a multiple SKU promotion from CSV (POST /api/rnb/pvt/import/calculatorConfiguration).",
      method: "POST",
      path: "/api/rnb/pvt/import/calculatorConfiguration",
      operationId: "post_api-rnb-pvt-import-calculatorconfiguration",
      inputSchema: multipleSkuSchema,
      handler: (input) =>
        run(multipleSkuSchema, input, async (parsed) =>
          client.createMultipleSkuPromotion(parsed.csv, {
            ...authHeaders(parsed),
            ...multipleSkuHeadersOf(parsed),
          })
        ),
    },
    {
      name: "update_multiple_sku_promotion",
      description:
        "Update a multiple SKU promotion from CSV (PUT /api/rnb/pvt/import/calculatorConfiguration/{promotionId}).",
      method: "PUT",
      path: "/api/rnb/pvt/import/calculatorConfiguration/{promotionId}",
      operationId: "put_api-rnb-pvt-import-calculatorconfiguration-promotionid",
      inputSchema: multipleSkuUpdateSchema,
      handler: (input) =>
        run(multipleSkuUpdateSchema, input, async (parsed) =>
          client.updateMultipleSkuPromotion(parsed.promotionId, parsed.csv, {
            ...authHeaders(parsed),
            ...multipleSkuHeadersOf(parsed),
          })
        ),
    },
    {
      name: "create_multiple_coupons",
      description: "Create multiple coupons at once (POST /api/rnb/pvt/multiple-coupons).",
      method: "POST",
      path: "/api/rnb/pvt/multiple-coupons",
      operationId: "post_api-rnb-pvt-multiple-coupons",
      inputSchema: multipleCouponsSchema,
      handler: (input) =>
        run(multipleCouponsSchema, input, async (parsed) =>
          client.createMultipleCoupons(
            parsed.entries.map((entry) => ({
              couponConfiguration: entry.couponConfiguration,
              quantity: entry.quantity,
            })),
            { headers: authHeaders(parsed) }
          )
        ),
    },
    {
      name: "get_all_taxes",
      description: "List every tax of the account (GET /api/rnb/pvt/taxes/calculatorconfiguration).",
      method: "GET",
      path: "/api/rnb/pvt/taxes/calculatorconfiguration",
      operationId: "GetAllTaxes",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.getAllTaxes({ headers: authHeaders(parsed) })),
    },
    {
      name: "unarchive_promotion",
      description:
        "Unarchive a promotion or tax by ID (POST /api/rnb/pvt/unarchive/calculatorConfiguration/{idCalculatorConfiguration}).",
      method: "POST",
      path: "/api/rnb/pvt/unarchive/calculatorConfiguration/{idCalculatorConfiguration}",
      operationId: "UnarchivePromotion",
      inputSchema: promotionIdSchema,
      handler: (input) =>
        run(promotionIdSchema, input, async (parsed) =>
          client.unarchivePromotion(parsed.idCalculatorConfiguration, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "unarchive_coupon_by_code",
      description: "Unarchive a coupon by code (POST /api/rnb/pvt/unarchive/coupon/{couponCode}).",
      method: "POST",
      path: "/api/rnb/pvt/unarchive/coupon/{couponCode}",
      operationId: "Unarchivebycouponcode",
      inputSchema: couponCodeSchema,
      handler: (input) =>
        run(couponCodeSchema, input, async (parsed) =>
          client.unarchiveCouponByCode(parsed.couponCode, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "save_price",
      description: "Save prices (POST /price-sheet).",
      method: "POST",
      path: "/price-sheet",
      operationId: "Saveprice",
      inputSchema: savePriceSchema,
      handler: (input) =>
        run(savePriceSchema, input, async (parsed) =>
          client.savePrice(parsed.prices, parsed.an, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "get_all_paged",
      description: "List paged prices (GET /price-sheet/all/{page}/{pageSize}).",
      method: "GET",
      path: "/price-sheet/all/{page}/{pageSize}",
      operationId: "Getallpaged",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed) =>
          client.getAllPaged(parsed.page, parsed.pageSize, parsed.an, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "price_by_context",
      description: "Get a price by context (POST /price-sheet/context).",
      method: "POST",
      path: "/price-sheet/context",
      operationId: "Pricebycontext",
      inputSchema: contextSchema,
      handler: (input) =>
        run(contextSchema, input, async (parsed) =>
          client.priceByContext(parsed.body as JsonBody, parsed.an, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "delete_price_by_sku_id",
      description: "Delete every price of an SKU (DELETE /price-sheet/{skuId}).",
      method: "DELETE",
      path: "/price-sheet/{skuId}",
      operationId: "DeletebyskuId",
      inputSchema: skuIdSchema,
      handler: (input) =>
        run(skuIdSchema, input, async (parsed) =>
          client.deleteBySkuId(parsed.skuId, parsed.an, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "get_price_by_sku_id",
      description: "Get the price of an SKU (GET /price-sheet/{skuId}).",
      method: "GET",
      path: "/price-sheet/{skuId}",
      operationId: "PricebyskuId",
      inputSchema: skuIdSchema,
      handler: (input) =>
        run(skuIdSchema, input, async (parsed) =>
          client.priceBySkuId(parsed.skuId, parsed.an, { headers: authHeaders(parsed) })
        ),
    },
    {
      name: "get_price_by_sku_id_and_trade_policy",
      description: "Get the price of an SKU for a trade policy (GET /price-sheet/{skuId}/{tradePolicy}).",
      method: "GET",
      path: "/price-sheet/{skuId}/{tradePolicy}",
      operationId: "PricebyskuIdandtradePolicy",
      inputSchema: skuTradePolicySchema,
      handler: (input) =>
        run(skuTradePolicySchema, input, async (parsed) =>
          client.priceBySkuIdAndTradePolicy(parsed.skuId, parsed.tradePolicy, parsed.an, {
            headers: authHeaders(parsed),
          })
        ),
    },
    {
      name: "calculate_discounts_and_taxes",
      description: "Calculate discounts and taxes for a shopping cart (POST /pub/bundles).",
      method: "POST",
      path: "/pub/bundles",
      operationId: "Calculatediscountsandtaxes(Bundles)",
      inputSchema: calculatorBodySchema,
      handler: (input) =>
        run(calculatorBodySchema, input, async (parsed) =>
          client.calculateDiscountsAndTaxes(parsed.body as JsonBody, { headers: authHeaders(parsed) })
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
