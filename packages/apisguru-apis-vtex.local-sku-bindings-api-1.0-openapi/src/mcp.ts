/**
 * Semantic MCP (Model Context Protocol) server surface for the VTEX SKU
 * Bindings API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link SkuBindingsClient}.
 */
import { z } from "zod";
import { SkuBindingsClient } from "./client";

/** A single MCP tool exposing one SKU Bindings operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: SkuBindingsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: SkuBindingsClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: SkuBindingsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const sellerId = z
  .string()
  .min(1)
  .max(128)
  .describe("ID that identifies the seller in the marketplace, e.g. vtxkfj7352");
const skuSellerId = z.string().min(1).max(128).describe("SKU ID in the seller's store");
const sellerSkuId = z.string().min(1).max(128).describe("ID of the binding of the seller with the SKU");
const skuId = z.string().min(1).max(128).describe("SKU's unique identifier in the marketplace");

const insertBody = z
  .object({
    IsActive: z.boolean().describe("Defines if the SKU binding is active"),
    SellerId: sellerId,
    SellerStockKeepingUnitId: z.string().min(1).describe("SKU seller ID"),
    StockKeepingUnitId: z.number().int().describe("SKU ID in the VTEX marketplace"),
  })
  .strict();

const bindBody = z
  .object({
    StockKeepingUnitId: z.number().int().describe("SKU ID in the marketplace to bind to"),
  })
  .strict();

const adminFilters = {
  sellerId: sellerId.optional(),
  skuId: skuId.optional(),
  sellerSkuId: sellerSkuId.optional(),
  isActive: z.boolean().optional().describe("Filters results by binding status"),
  size: z.string().min(1).optional().describe("Amount of results"),
};

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_sku_bindings_by_sku_id",
    description: "Retrieves SKU Bindings details by SKU ID.",
    method: "GET",
    path: "/catalog/pvt/skusellers/{skuId}",
    inputSchema: z.object({ skuId }).strict(),
    handler: (input, client) => client.getBySkuId(input.skuId),
  }),
  defineTool({
    name: "activate_sku_binding",
    description: "Changes the status of an SKU Binding to active, setting isActive to true.",
    method: "POST",
    path: "/sku-binding/pvt/skuseller/activate/{sellerId}/{skuSellerId}",
    inputSchema: z.object({ sellerId, skuSellerId }).strict(),
    handler: (input, client) => client.activateSkuBinding(input.sellerId, input.skuSellerId),
  }),
  defineTool({
    name: "get_admin_sku_bindings",
    description: "Retrieves SKU Bindings administrative information filtered by seller, SKU and status.",
    method: "GET",
    path: "/sku-binding/pvt/skuseller/admin",
    inputSchema: z.object(adminFilters).strict(),
    handler: (input, client) => client.getPagedAdmin(input),
  }),
  defineTool({
    name: "change_notification_by_seller_sku",
    description: "Notifies the marketplace that a seller's SKU changed, identifying it by seller and seller SKU ID.",
    method: "POST",
    path: "/sku-binding/pvt/skuseller/changenotification/{sellerId}/{sellerSkuId}",
    inputSchema: z.object({ sellerId, sellerSkuId }).strict(),
    handler: (input, client) => client.changeNotificationWithSellerSku(input.sellerId, input.sellerSkuId),
  }),
  defineTool({
    name: "change_notification",
    description: "Notifies the marketplace that a SKU changed, identifying it by marketplace SKU ID.",
    method: "POST",
    path: "/sku-binding/pvt/skuseller/changenotification/{skuId}",
    inputSchema: z.object({ skuId }).strict(),
    handler: (input, client) => client.changeNotification(input.skuId),
  }),
  defineTool({
    name: "deactivate_sku_binding",
    description: "Changes the status of an SKU Binding to inactive, setting isActive to false.",
    method: "POST",
    path: "/sku-binding/pvt/skuseller/inactivate/{sellerId}/{skuSellerId}",
    inputSchema: z.object({ sellerId, skuSellerId }).strict(),
    handler: (input, client) => client.deactivateSkuBinding(input.sellerId, input.skuSellerId),
  }),
  defineTool({
    name: "insert_sku_binding",
    description: "Creates an SKU Binding, associating a seller's SKU with a marketplace's SKU.",
    method: "POST",
    path: "/sku-binding/pvt/skuseller/insertion",
    inputSchema: z.object({ body: insertBody }).strict(),
    handler: (input, client) => client.insertSkuBinding(input.body),
  }),
  defineTool({
    name: "list_sku_bindings_by_seller_id",
    description: "Retrieves a list of SKU Bindings given a specific Seller ID.",
    method: "GET",
    path: "/sku-binding/pvt/skuseller/list/bysellerId/{sellerId}",
    inputSchema: z.object({ sellerId }).strict(),
    handler: (input, client) => client.getAllBySellerId(input.sellerId),
  }),
  defineTool({
    name: "get_paged_sku_bindings_by_seller_id",
    description: "Retrieves a paged list of SKU Bindings given a specific Seller ID.",
    method: "GET",
    path: "/sku-binding/pvt/skuseller/paged/sellerid/{sellerId}",
    inputSchema: z
      .object({
        sellerId,
        page: z.string().min(1).describe("Page number"),
        size: z.string().min(1).describe("Amount of results per page"),
      })
      .strict(),
    handler: (input, client) => client.getPagedBySellerId(input.sellerId, { page: input.page, size: input.size }),
  }),
  defineTool({
    name: "remove_sku_binding",
    description: "Removes a seller's SKU binding, given the Seller ID and the SKU ID in the seller's store.",
    method: "POST",
    path: "/sku-binding/pvt/skuseller/remove/{sellerId}/{sellerSkuId}",
    inputSchema: z.object({ sellerId, sellerSkuId }).strict(),
    handler: (input, client) => client.deleteSkuSellerAssociation(input.sellerId, input.sellerSkuId),
  }),
  defineTool({
    name: "get_sku_seller",
    description: "Retrieves the details of a seller's SKU given a seller ID and the SKU ID in the seller's store.",
    method: "GET",
    path: "/sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}",
    inputSchema: z.object({ sellerId, sellerSkuId }).strict(),
    handler: (input, client) => client.getSkuSeller(input.sellerId, input.sellerSkuId),
  }),
  defineTool({
    name: "bind_seller_sku_to_another_sku",
    description: "Associates a seller's SKU to another marketplace SKU.",
    method: "PUT",
    path: "/sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}",
    inputSchema: z.object({ sellerId, sellerSkuId, body: bindBody }).strict(),
    handler: (input, client) => client.bindToAnotherSku(input.sellerId, input.sellerSkuId, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: SkuBindingsClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
