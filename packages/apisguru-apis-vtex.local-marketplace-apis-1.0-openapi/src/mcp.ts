import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MatchedOffer,
  type SalesChannelMapping,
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

const tenantFields = {
  accountName: z.string().min(1).optional().describe("VTEX account name used in the URL"),
  environment: z
    .string()
    .min(1)
    .optional()
    .describe("VTEX environment used in the URL, e.g. vtexcommercestable"),
};

const notificationSchema = z
  .object({
    sellerId: z.string().min(1).describe("Marketplace-side seller identifier"),
    skuId: z.string().min(1).describe("Marketplace-side SKU identifier"),
    ...tenantFields,
  })
  .strict();

const offersListSchema = z
  .object({
    sort: z.string().min(1).optional().describe("Sorting criteria, e.g. availability,desc"),
    rows: z.number().int().positive().optional().describe("Number of offers per page (max 50)"),
    start: z.number().int().nonnegative().optional().describe("Pagination start row"),
    fq: z.string().min(1).optional().describe("Filter query, e.g. skuId:172"),
    ...tenantFields,
  })
  .strict();

const productOffersSchema = z
  .object({
    productId: z.string().min(1).describe("Seller product identifier"),
    ...tenantFields,
  })
  .strict();

const skuOffersSchema = z
  .object({
    productId: z.string().min(1).describe("Seller product identifier"),
    skuId: z.string().min(1).describe("Seller SKU identifier"),
    ...tenantFields,
  })
  .strict();

const sellerLeadsListSchema = z
  .object({
    offset: z.number().int().nonnegative().optional().describe("Pagination offset"),
    limit: z.number().int().positive().optional().describe("Pagination limit"),
    isConnected: z.string().optional().describe("Filter by connection state"),
    search: z.string().optional().describe("Filter by marketplace operator email"),
    status: z.enum(["accepted", "connected", "invited"]).optional(),
    orderBy: z.string().optional().describe("namesort or idsort, asc or desc"),
    ...tenantFields,
  })
  .strict();

const addressSchema = z
  .object({
    postalcode: z.string(),
    complement: z.string(),
    street: z.string(),
    number: z.string(),
    neighborhood: z.string(),
    state: z.string(),
    city: z.string(),
  })
  .strict();

const accountableSchema = z
  .object({
    name: z.string(),
    email: z.string(),
    phone: z.string(),
  })
  .strict();

const sellerLeadInputSchema = z
  .object({
    sellerEmail: z.string().min(1).describe("Seller contact email"),
    sellerName: z.string().min(1).describe("Seller store name"),
    sellerAccountName: z.string().min(1).describe("Seller account name"),
    salesChannel: z.string().min(1).describe("Sales channel associated to the seller"),
    email: z.string().min(1).describe("Email of the seller admin"),
    sellerType: z.number().int().describe("1 for regular, 2 for whitelabel"),
    accountId: z.string().min(1).describe("Marketplace account ID"),
    document: z.string().min(1).describe("Company legal document code"),
    hasAcceptedLegalTerms: z.boolean(),
    address: addressSchema,
    accountable: accountableSchema,
    affiliateId: z.string().optional().describe("Affiliate ID of the seller"),
  })
  .strict();

const sellerLeadIdSchema = z
  .object({
    sellerLeadId: z.string().min(1).describe("ID of the seller lead"),
    ...tenantFields,
  })
  .strict();

const acceptSellerLeadSchema = z
  .object({
    sellerLeadId: z.string().min(1),
    body: sellerLeadInputSchema,
    ...tenantFields,
  })
  .strict();

const createSellerFromLeadSchema = z
  .object({
    sellerLeadId: z.string().min(1),
    isActive: z.boolean().optional().describe("Only false is supported"),
    ...tenantFields,
  })
  .strict();

const resendSellerLeadSchema = z
  .object({
    sellerLeadId: z.string().min(1),
    status: z.enum(["accepted", "connected", "invited"]),
    ...tenantFields,
  })
  .strict();

const sellersListSchema = z
  .object({
    from: z.number().optional().describe("Pagination start"),
    to: z.number().optional().describe("Pagination end"),
    keyword: z.string().optional().describe("Search in sellerId or sellerName"),
    integration: z.string().optional().describe("vtex-sellerportal, vtex-seller, vtex-franchise"),
    group: z.string().optional().describe("Seller group filter"),
    isActive: z.boolean().optional(),
    isBetterScope: z.boolean().optional(),
    isVtex: z.boolean().optional(),
    sc: z.string().optional().describe("Sales channel (trade policy)"),
    sellerType: z.number().int().optional().describe("1 regular, 2 whitelabel"),
    sort: z.string().optional().describe("id:asc, name:desc, pendingoffers:asc"),
    ...tenantFields,
  })
  .strict();

const sellerInputSchema = z
  .object({
    id: z.string().min(1).describe("Seller ID assigned by the marketplace"),
    name: z.string().min(1).describe("Seller store name"),
  })
  .catchall(z.unknown())
  .describe("Seller account configuration; extra VTEX fields are forwarded as-is");

const sellerSchema = z
  .object({
    sellerId: z.string().min(1),
    sc: z.string().optional().describe("Sales channel (trade policy) filter"),
    ...tenantFields,
  })
  .strict();

const sellerPatchSchema = z
  .object({
    operation: z.string().min(1).describe("Always replace"),
    path: z.string().min(1).describe("Field path, e.g. /name"),
    value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  })
  .strict();

const updateSellerSchema = z
  .object({
    sellerId: z.string().min(1),
    body: z.array(sellerPatchSchema).min(1),
    ...tenantFields,
  })
  .strict();

const commissionSchema = z
  .object({
    categoryId: z.string().min(1),
    categoryFullPath: z.string().nullable(),
    productCommissionPercentage: z.number(),
    freightCommissionPercentage: z.number(),
  })
  .strict();

const sellerCommissionSchema = z
  .object({
    sellerId: z.string().min(1),
    categoryId: z.string().min(1),
    ...tenantFields,
  })
  .strict();

const upsertCommissionSchema = z
  .object({
    sellerId: z.string().min(1),
    categoryId: z.string().min(1),
    body: commissionSchema,
    ...tenantFields,
  })
  .strict();

const bulkCommissionsSchema = z
  .object({
    sellerId: z.string().min(1),
    body: z.array(commissionSchema).min(1),
    ...tenantFields,
  })
  .strict();

const sellerOnlySchema = z
  .object({
    sellerId: z.string().min(1),
    ...tenantFields,
  })
  .strict();

const mappingEntrySchema = z
  .object({
    marketplaceSalesChannel: z.number().int(),
    sellerChannel: z.string().min(1),
  })
  .strict();

const upsertMappingSchema = z
  .object({
    sellerId: z.string().min(1),
    body: z.array(mappingEntrySchema).min(1),
    ...tenantFields,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
        run(acceptSellerLeadSchema, input, (parsed) =>
          client.acceptSellerLead(parsed, parsed.body)
        ),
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
        run(createSellerFromLeadSchema, input, (parsed) =>
          client.createSellerFromSellerLead(parsed)
        ),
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
