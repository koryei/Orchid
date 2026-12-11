import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MatchedOffer,
  type SalesChannelMapping,
} from "./client";
import {
  MAX_PARAM_LENGTH,
  assertSafeHostSegment,
  assertSafeJson,
  assertSafePathParam,
} from "./security";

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

/** Semantic MCP server exposing every operation of the Marketplace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-marketplace-apis-1.0-openapi";
const SERVER_VERSION = "1.0";
const MAX_ARRAY_ITEMS = 500;

function isSafePathParam(value: string): boolean {
  try {
    assertSafePathParam("param", value);
    return true;
  } catch {
    return false;
  }
}

function isSafeHostSegment(value: string): boolean {
  try {
    assertSafeHostSegment("segment", value);
    return true;
  } catch {
    return false;
  }
}

function isBoundedJson(value: unknown): boolean {
  try {
    assertSafeJson(value);
    return true;
  } catch {
    return false;
  }
}

/** A path parameter: bounded length, no traversal, no encoded slash. */
const pathParam = (description: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(MAX_PARAM_LENGTH)
    .refine(isSafePathParam, "unsafe path parameter")
    .describe(description) as unknown as z.ZodString;

/** Free text query value, bounded so oversized payloads are refused. */
const queryText = (): z.ZodOptional<z.ZodString> => z.string().max(MAX_PARAM_LENGTH).optional();

const tenantFields = {
  accountName: z
    .string()
    .min(1)
    .max(253)
    .refine(isSafeHostSegment, "unsafe account name")
    .optional()
    .describe("VTEX account name used in the URL"),
  environment: z
    .string()
    .min(1)
    .max(253)
    .refine(isSafeHostSegment, "unsafe environment")
    .optional()
    .describe("VTEX environment used in the URL, e.g. vtexcommercestable"),
};

const notificationSchema = z
  .object({
    sellerId: pathParam("Marketplace-side seller identifier"),
    skuId: pathParam("Marketplace-side SKU identifier"),
    ...tenantFields,
  })
  .strict();

const offersListSchema = z
  .object({
    sort: queryText().describe("Sorting criteria, e.g. availability,desc"),
    rows: z.number().int().positive().max(50).optional().describe("Number of offers per page"),
    start: z.number().int().nonnegative().optional().describe("Pagination start row"),
    fq: queryText().describe("Filter query, e.g. skuId:172"),
    ...tenantFields,
  })
  .strict();

const productOffersSchema = z
  .object({
    productId: pathParam("Seller product identifier"),
    ...tenantFields,
  })
  .strict();

const skuOffersSchema = z
  .object({
    productId: pathParam("Seller product identifier"),
    skuId: pathParam("Seller SKU identifier"),
    ...tenantFields,
  })
  .strict();

const sellerLeadsListSchema = z
  .object({
    offset: z.number().int().nonnegative().optional().describe("Pagination offset"),
    limit: z.number().int().positive().max(1000).optional().describe("Pagination limit"),
    isConnected: queryText().describe("Filter by connection state"),
    search: queryText().describe("Filter by marketplace operator email"),
    status: z.enum(["accepted", "connected", "invited"]).optional(),
    orderBy: queryText().describe("namesort or idsort, asc or desc"),
    ...tenantFields,
  })
  .strict();

const addressSchema = z
  .object({
    postalcode: z.string().max(MAX_PARAM_LENGTH),
    complement: z.string().max(MAX_PARAM_LENGTH),
    street: z.string().max(MAX_PARAM_LENGTH),
    number: z.string().max(MAX_PARAM_LENGTH),
    neighborhood: z.string().max(MAX_PARAM_LENGTH),
    state: z.string().max(MAX_PARAM_LENGTH),
    city: z.string().max(MAX_PARAM_LENGTH),
  })
  .strict();

const accountableSchema = z
  .object({
    name: z.string().max(MAX_PARAM_LENGTH),
    email: z.string().max(MAX_PARAM_LENGTH),
    phone: z.string().max(MAX_PARAM_LENGTH),
  })
  .strict();

const sellerLeadInputSchema = z
  .object({
    sellerEmail: z.string().min(1).max(MAX_PARAM_LENGTH).describe("Seller contact email"),
    sellerName: z.string().min(1).max(MAX_PARAM_LENGTH).describe("Seller store name"),
    sellerAccountName: z.string().min(1).max(MAX_PARAM_LENGTH).describe("Seller account name"),
    salesChannel: z.string().min(1).max(MAX_PARAM_LENGTH).describe("Sales channel of the seller"),
    email: z.string().min(1).max(MAX_PARAM_LENGTH).describe("Email of the seller admin"),
    sellerType: z.number().int().min(1).max(2).describe("1 for regular, 2 for whitelabel"),
    accountId: z.string().min(1).max(MAX_PARAM_LENGTH).describe("Marketplace account ID"),
    document: z.string().min(1).max(MAX_PARAM_LENGTH).describe("Company legal document code"),
    hasAcceptedLegalTerms: z.boolean(),
    address: addressSchema,
    accountable: accountableSchema,
    affiliateId: z.string().max(MAX_PARAM_LENGTH).optional().describe("Affiliate ID"),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (!isBoundedJson(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "unsafe JSON payload" });
    }
  });

const sellerLeadIdSchema = z
  .object({
    sellerLeadId: pathParam("ID of the seller lead"),
    ...tenantFields,
  })
  .strict();

const acceptSellerLeadSchema = z
  .object({
    sellerLeadId: pathParam("ID of the seller lead"),
    body: sellerLeadInputSchema,
    ...tenantFields,
  })
  .strict();

const createSellerFromLeadSchema = z
  .object({
    sellerLeadId: pathParam("ID of the seller lead"),
    isActive: z.boolean().optional().describe("Only false is supported"),
    ...tenantFields,
  })
  .strict();

const resendSellerLeadSchema = z
  .object({
    sellerLeadId: pathParam("ID of the seller lead"),
    status: z.enum(["accepted", "connected", "invited"]),
    ...tenantFields,
  })
  .strict();

const sellersListSchema = z
  .object({
    from: z.number().int().nonnegative().optional().describe("Pagination start"),
    to: z.number().int().nonnegative().optional().describe("Pagination end"),
    keyword: queryText().describe("Search in sellerId or sellerName"),
    integration: queryText().describe("vtex-sellerportal, vtex-seller, vtex-franchise"),
    group: queryText().describe("Seller group filter"),
    isActive: z.boolean().optional(),
    isBetterScope: z.boolean().optional(),
    isVtex: z.boolean().optional(),
    sc: queryText().describe("Sales channel (trade policy)"),
    sellerType: z.number().int().min(1).max(2).optional().describe("1 regular, 2 whitelabel"),
    sort: queryText().describe("id:asc, name:desc, pendingoffers:asc"),
    ...tenantFields,
  })
  .strict();

const sellerInputSchema = z
  .object({
    id: pathParam("Seller ID assigned by the marketplace"),
    name: z.string().min(1).max(MAX_PARAM_LENGTH).describe("Seller store name"),
  })
  .catchall(z.unknown())
  .describe("Seller account configuration; extra VTEX fields are forwarded as-is")
  .superRefine((value, ctx) => {
    if (!isBoundedJson(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "unsafe seller payload" });
    }
  });

const sellerSchema = z
  .object({
    sellerId: pathParam("Seller identifier"),
    sc: queryText().describe("Sales channel (trade policy) filter"),
    ...tenantFields,
  })
  .strict();

const sellerPatchSchema = z
  .object({
    operation: z.enum(["replace", "add", "remove"]).describe("Patch operation"),
    path: z
      .string()
      .min(1)
      .max(MAX_PARAM_LENGTH)
      .refine((value) => !value.includes(".."), "unsafe patch path")
      .describe("Field path, e.g. /name"),
    value: z.union([z.string().max(MAX_PARAM_LENGTH), z.number(), z.boolean(), z.null()]),
  })
  .strict();

const updateSellerSchema = z
  .object({
    sellerId: pathParam("Seller identifier"),
    body: z.array(sellerPatchSchema).min(1).max(MAX_ARRAY_ITEMS),
    ...tenantFields,
  })
  .strict();

const commissionSchema = z
  .object({
    categoryId: pathParam("Category identifier"),
    categoryFullPath: z.string().max(MAX_PARAM_LENGTH).nullable(),
    productCommissionPercentage: z.number().min(0).max(100),
    freightCommissionPercentage: z.number().min(0).max(100),
  })
  .strict();

const sellerCommissionSchema = z
  .object({
    sellerId: pathParam("Seller identifier"),
    categoryId: pathParam("Category identifier"),
    ...tenantFields,
  })
  .strict();

const upsertCommissionSchema = z
  .object({
    sellerId: pathParam("Seller identifier"),
    categoryId: pathParam("Category identifier"),
    body: commissionSchema,
    ...tenantFields,
  })
  .strict();

const bulkCommissionsSchema = z
  .object({
    sellerId: pathParam("Seller identifier"),
    body: z.array(commissionSchema).min(1).max(MAX_ARRAY_ITEMS),
    ...tenantFields,
  })
  .strict();

const sellerOnlySchema = z
  .object({
    sellerId: pathParam("Seller identifier"),
    ...tenantFields,
  })
  .strict();

const mappingEntrySchema = z
  .object({
    marketplaceSalesChannel: z.number().int().nonnegative(),
    sellerChannel: z.string().min(1).max(MAX_PARAM_LENGTH),
  })
  .strict();

const upsertMappingSchema = z
  .object({
    sellerId: pathParam("Seller identifier"),
    body: z.array(mappingEntrySchema).min(1).max(MAX_ARRAY_ITEMS),
    ...tenantFields,
  })
  .strict();

/** Every hardened schema, keyed for the red-team regression suite. */
export const MCP_SCHEMAS = {
  notificationSchema,
  offersListSchema,
  productOffersSchema,
  skuOffersSchema,
  sellerLeadsListSchema,
  sellerLeadInputSchema,
  sellerLeadIdSchema,
  acceptSellerLeadSchema,
  createSellerFromLeadSchema,
  resendSellerLeadSchema,
  sellersListSchema,
  sellerInputSchema,
  sellerSchema,
  sellerPatchSchema,
  updateSellerSchema,
  commissionSchema,
  sellerCommissionSchema,
  upsertCommissionSchema,
  bulkCommissionsSchema,
  sellerOnlySchema,
  mappingEntrySchema,
  upsertMappingSchema,
} as const;

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/**
 * Turn any failure into a tool error.
 *
 * Only the message (already redacted by the client) is echoed back: the body
 * of the failed response is dropped so a token can never leak through a log.
 */
function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return { content: [{ type: "text", text }], isError: true };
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
      name: "inventory_notification",
      description:
        "Notify a marketplace that a SKU's inventory changed for one seller (POST /notificator/{sellerId}/changenotification/{skuId}/inventory).",
      method: "POST",
      path: "/notificator/{sellerId}/changenotification/{skuId}/inventory",
      operationId: "InventoryNotification",
      inputSchema: notificationSchema,
      handler: (input) =>
        run(notificationSchema, input, async (parsed) => {
          await client.notifyInventoryChange(parsed);
          return undefined;
        }),
    },
    {
      name: "price_notification",
      description:
        "Notify a marketplace that a SKU's price changed for one seller (POST /notificator/{sellerId}/changenotification/{skuId}/price).",
      method: "POST",
      path: "/notificator/{sellerId}/changenotification/{skuId}/price",
      operationId: "PriceNotification",
      inputSchema: notificationSchema,
      handler: (input) =>
        run(notificationSchema, input, async (parsed) => {
          await client.notifyPriceChange(parsed);
          return undefined;
        }),
    },
    {
      name: "get_matched_offers",
      description:
        "List offers already matched into the marketplace catalog, filterable and paginated (GET /offer-manager/pvt/offers).",
      method: "GET",
      path: "/offer-manager/pvt/offers",
      operationId: "Getofferslist",
      inputSchema: offersListSchema,
      handler: (input) =>
        run(
          offersListSchema,
          input,
          (parsed): Promise<MatchedOffer[]> => client.listMatchedOffers(parsed)
        ),
    },
    {
      name: "get_product_offers",
      description:
        "Get every matched offer of one product ID (GET /offer-manager/pvt/product/{productId}).",
      method: "GET",
      path: "/offer-manager/pvt/product/{productId}",
      operationId: "GetProductoffers",
      inputSchema: productOffersSchema,
      handler: (input) =>
        run(productOffersSchema, input, (parsed) => client.getProductOffers(parsed)),
    },
    {
      name: "get_sku_offers",
      description:
        "Get every matched offer of one SKU ID inside a product (GET /offer-manager/pvt/product/{productId}/sku/{skuId}).",
      method: "GET",
      path: "/offer-manager/pvt/product/{productId}/sku/{skuId}",
      operationId: "GetSKUoffers",
      inputSchema: skuOffersSchema,
      handler: (input) => run(skuOffersSchema, input, (parsed) => client.getSkuOffers(parsed)),
    },
    {
      name: "list_seller_leads",
      description:
        "List sellers invited by the marketplace operator, filterable by status, connection and operator email (GET /seller-register/pvt/seller-leads).",
      method: "GET",
      path: "/seller-register/pvt/seller-leads",
      operationId: "ListSellerLeads",
      inputSchema: sellerLeadsListSchema,
      handler: (input) =>
        run(sellerLeadsListSchema, input, (parsed) => client.listSellerLeads(parsed)),
    },
    {
      name: "create_seller_lead",
      description:
        "Invite a seller to join the marketplace by email (POST /seller-register/pvt/seller-leads).",
      method: "POST",
      path: "/seller-register/pvt/seller-leads",
      operationId: "CreateSellerLead",
      inputSchema: sellerLeadInputSchema,
      handler: (input) =>
        run(sellerLeadInputSchema, input, (parsed) => client.createSellerLead(parsed)),
    },
    {
      name: "remove_seller_lead",
      description:
        "Permanently delete a not yet accepted seller lead (DELETE /seller-register/pvt/seller-leads/{sellerLeadId}).",
      method: "DELETE",
      path: "/seller-register/pvt/seller-leads/{sellerLeadId}",
      operationId: "RemoveSellerLead",
      inputSchema: sellerLeadIdSchema,
      handler: (input) =>
        run(sellerLeadIdSchema, input, (parsed) => client.removeSellerLead(parsed)),
    },
    {
      name: "retrieve_seller_lead",
      description:
        "Get one seller lead by ID (GET /seller-register/pvt/seller-leads/{sellerLeadId}).",
      method: "GET",
      path: "/seller-register/pvt/seller-leads/{sellerLeadId}",
      operationId: "RetrieveSellerLead",
      inputSchema: sellerLeadIdSchema,
      handler: (input) =>
        run(sellerLeadIdSchema, input, (parsed) => client.retrieveSellerLead(parsed)),
    },
    {
      name: "accept_seller_lead",
      description:
        "Accept a seller lead and move it forward in onboarding (PUT /seller-register/pvt/seller-leads/{sellerLeadId}).",
      method: "PUT",
      path: "/seller-register/pvt/seller-leads/{sellerLeadId}",
      operationId: "AcceptSellerLead",
      inputSchema: acceptSellerLeadSchema,
      handler: (input) =>
        run(acceptSellerLeadSchema, input, (parsed) => client.acceptSellerLead(parsed, parsed.body)),
    },
    {
      name: "create_seller_from_lead",
      description:
        "Create the seller account of an accepted lead (PUT /seller-register/pvt/seller-leads/{sellerLeadId}/seller).",
      method: "PUT",
      path: "/seller-register/pvt/seller-leads/{sellerLeadId}/seller",
      operationId: "CreateSellerFromSellerLead",
      inputSchema: createSellerFromLeadSchema,
      handler: (input) =>
        run(createSellerFromLeadSchema, input, (parsed) => client.createSellerFromSellerLead(parsed)),
    },
    {
      name: "resend_seller_lead_invite",
      description:
        "Resend the invitation to an invited seller lead (PUT /seller-register/pvt/seller-leads/{sellerLeadId}/status).",
      method: "PUT",
      path: "/seller-register/pvt/seller-leads/{sellerLeadId}/status",
      operationId: "ResendSellerLeadRequest",
      inputSchema: resendSellerLeadSchema,
      handler: (input) =>
        run(resendSellerLeadSchema, input, (parsed) =>
          client.resendSellerLeadInvite(parsed, { status: parsed.status })
        ),
    },
    {
      name: "list_sellers",
      description:
        "List all sellers of the marketplace, filterable by trade policy, group, type and activity (GET /seller-register/pvt/sellers).",
      method: "GET",
      path: "/seller-register/pvt/sellers",
      operationId: "GetListSellers",
      inputSchema: sellersListSchema,
      handler: (input) => run(sellersListSchema, input, (parsed) => client.listSellers(parsed)),
    },
    {
      name: "upsert_seller",
      description:
        "Configure the account of a seller that accepted the invitation (POST /seller-register/pvt/sellers).",
      method: "POST",
      path: "/seller-register/pvt/sellers",
      operationId: "UpsertSellerRequest",
      inputSchema: sellerInputSchema,
      handler: (input) => run(sellerInputSchema, input, (parsed) => client.upsertSeller(parsed)),
    },
    {
      name: "get_seller",
      description: "Get one seller by ID (GET /seller-register/pvt/sellers/{sellerId}).",
      method: "GET",
      path: "/seller-register/pvt/sellers/{sellerId}",
      operationId: "GetRetrieveSeller",
      inputSchema: sellerSchema,
      handler: (input) => run(sellerSchema, input, (parsed) => client.getSeller(parsed)),
    },
    {
      name: "update_seller",
      description:
        "Patch individual fields of a seller (PATCH /seller-register/pvt/sellers/{sellerId}).",
      method: "PATCH",
      path: "/seller-register/pvt/sellers/{sellerId}",
      operationId: "UpdateSeller",
      inputSchema: updateSellerSchema,
      handler: (input) =>
        run(updateSellerSchema, input, (parsed) => client.updateSeller(parsed, parsed.body)),
    },
    {
      name: "list_seller_commissions",
      description:
        "List every commission configured for a seller (GET /seller-register/pvt/sellers/{sellerId}/commissions).",
      method: "GET",
      path: "/seller-register/pvt/sellers/{sellerId}/commissions",
      operationId: "ListSellerCommissions",
      inputSchema: sellerOnlySchema,
      handler: (input) =>
        run(sellerOnlySchema, input, (parsed) => client.listSellerCommissions(parsed)),
    },
    {
      name: "bulk_upsert_seller_commissions",
      description:
        "Define commissions for many categories at once (PUT /seller-register/pvt/sellers/{sellerId}/commissions/categories).",
      method: "PUT",
      path: "/seller-register/pvt/sellers/{sellerId}/commissions/categories",
      operationId: "BulkUpsertSellerCommissions",
      inputSchema: bulkCommissionsSchema,
      handler: (input) =>
        run(bulkCommissionsSchema, input, (parsed) =>
          client.bulkUpsertSellerCommissions(parsed, parsed.body)
        ),
    },
    {
      name: "remove_seller_commission",
      description:
        "Remove the commission of one category (DELETE /seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}).",
      method: "DELETE",
      path: "/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}",
      operationId: "RemoveSellerCommissions",
      inputSchema: sellerCommissionSchema,
      handler: (input) =>
        run(sellerCommissionSchema, input, (parsed) => client.removeSellerCommission(parsed)),
    },
    {
      name: "get_seller_commission",
      description:
        "Get the commission applied to one category (GET /seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}).",
      method: "GET",
      path: "/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}",
      operationId: "RetrieveSellerCommissions",
      inputSchema: sellerCommissionSchema,
      handler: (input) =>
        run(sellerCommissionSchema, input, (parsed) => client.getSellerCommission(parsed)),
    },
    {
      name: "upsert_seller_commission",
      description:
        "Define the commission of a single category (PUT /seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}).",
      method: "PUT",
      path: "/seller-register/pvt/sellers/{sellerId}/commissions/{categoryId}",
      operationId: "UpsertSellerCommissions",
      inputSchema: upsertCommissionSchema,
      handler: (input) =>
        run(upsertCommissionSchema, input, (parsed) =>
          client.upsertSellerCommission(parsed, parsed.body)
        ),
    },
    {
      name: "get_sales_channel_mapping",
      description:
        "Retrieve the mapping between marketplace sales channels and a seller (GET /seller-register/pvt/sellers/{sellerId}/sales-channel/mapping).",
      method: "GET",
      path: "/seller-register/pvt/sellers/{sellerId}/sales-channel/mapping",
      operationId: "RetrieveMapping",
      inputSchema: sellerOnlySchema,
      handler: (input) =>
        run(
          sellerOnlySchema,
          input,
          (parsed): Promise<SalesChannelMapping[]> => client.getSalesChannelMapping(parsed)
        ),
    },
    {
      name: "upsert_sales_channel_mapping",
      description:
        "Map marketplace sales channels to a seller's affiliates (PUT /seller-register/pvt/sellers/{sellerId}/sales-channel/mapping).",
      method: "PUT",
      path: "/seller-register/pvt/sellers/{sellerId}/sales-channel/mapping",
      operationId: "UpsertMapping",
      inputSchema: upsertMappingSchema,
      handler: (input) =>
        run(upsertMappingSchema, input, (parsed) =>
          client.upsertSalesChannelMapping(parsed, parsed.body)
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
