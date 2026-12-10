import { z } from "zod";
import {
  InventoryClient,
  type ClientOptions,
  type FeedAcknowledgement,
  type InventoryItem,
  type MultiNodeInventory,
  type MultiNodeInventoryList,
  type MultiNodeInventoryUpdateResponse,
  type SupplyQuantity,
  type WfsInventoryResponse,
} from "./client.js";

const authShape = {
  accessToken: z.string().min(1).describe("OAuth access token from the Walmart Token API."),
  correlationId: z
    .string()
    .min(1)
    .describe("Unique correlation GUID used to track and debug each call."),
  svcName: z.string().min(1).describe("Walmart service name, for example 'Walmart Marketplace'."),
  channelType: z
    .string()
    .min(1)
    .optional()
    .describe("Consumer channel type received during seller onboarding."),
};

const quantitySchema = z
  .object({
    amount: z.number().describe("Inventory count."),
    unit: z.literal("EACH").describe("Unit of measurement, always EACH."),
  })
  .strict();

const nodeSchema = z
  .object({
    shipNode: z.string().describe("Ship node identifier."),
    inputQty: quantitySchema,
  })
  .strict();

export const UpdateBulkInventoryInput = z
  .object({
    ...authShape,
    feedType: z.enum(["inventory", "MP_INVENTORY"]).describe("Feed type: inventory (1.4) or MP_INVENTORY (1.5)."),
    shipNode: z
      .string()
      .min(1)
      .optional()
      .describe("Ship node to update. Not used with feedType MP_INVENTORY."),
    file: z.instanceof(Blob).describe("Inventory feed payload (XML or JSON) to upload."),
    fileName: z.string().min(1).optional().describe("File name used in the multipart upload."),
  })
  .strict();

export const GetWfsInventoryInput = z
  .object({
    ...authShape,
    sku: z.string().min(1).optional().describe("Seller SKU to filter the WFS inventory response."),
    fromModifiedDate: z.string().min(1).optional().describe("Start of the last-modified range."),
    toModifiedDate: z.string().min(1).optional().describe("End of the last-modified range."),
    limit: z.string().min(1).optional().describe("Number of SKUs to return, at most 300."),
    offset: z.string().min(1).optional().describe("Records to skip before selecting results."),
  })
  .strict();

export const ListInventoriesInput = z
  .object({
    ...authShape,
    limit: z.string().min(1).optional().describe("Number of items returned, at most 50."),
    nextCursor: z.string().min(1).optional().describe("Pagination cursor from the previous call."),
  })
  .strict();

export const GetInventoryBySkuInput = z
  .object({
    ...authShape,
    sku: z.string().min(1).describe("Seller SKU identifying the inventory item."),
    shipNode: z.string().min(1).optional().describe("Ship node to restrict the lookup to."),
  })
  .strict();

export const UpdateMultiNodeInventoryInput = z
  .object({
    ...authShape,
    sku: z.string().min(1).describe("Seller SKU to update."),
    inventories: z
      .object({ nodes: z.array(nodeSchema).min(1) })
      .strict()
      .describe("Per ship node input quantities to apply."),
  })
  .strict();

export const GetInventoryInput = z
  .object({
    ...authShape,
    sku: z.string().min(1).describe("Seller SKU to look up."),
    shipNode: z.string().min(1).optional().describe("Ship node to restrict the lookup to."),
  })
  .strict();

export const UpdateInventoryInput = z
  .object({
    ...authShape,
    sku: z.string().min(1).describe("Seller SKU to update."),
    shipNode: z.string().min(1).optional().describe("Ship node whose inventory is updated."),
    quantity: quantitySchema.describe("New on-hand quantity for the item."),
    contentType: z
      .enum(["application/json", "application/xml"])
      .optional()
      .describe("Payload media type sent to the API."),
  })
  .strict();

export type UpdateBulkInventoryInput = z.infer<typeof UpdateBulkInventoryInput>;
export type GetWfsInventoryInput = z.infer<typeof GetWfsInventoryInput>;
export type ListInventoriesInput = z.infer<typeof ListInventoriesInput>;
export type GetInventoryBySkuInput = z.infer<typeof GetInventoryBySkuInput>;
export type UpdateMultiNodeInventoryInput = z.infer<typeof UpdateMultiNodeInventoryInput>;
export type GetInventoryInput = z.infer<typeof GetInventoryInput>;
export type UpdateInventoryInput = z.infer<typeof UpdateInventoryInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function makeTool<TInput, TOutput>(
  options: ClientOptions,
  tool: Omit<McpTool<TInput, TOutput>, "handler">,
  run: (client: InventoryClient, input: TInput) => Promise<TOutput>,
): McpTool<TInput, TOutput> {
  return {
    ...tool,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = tool.inputSchema.parse(input);
      return run(new InventoryClient(options), parsed);
    },
  };
}

export function createUpdateBulkInventoryTool(
  options: ClientOptions = {},
): McpTool<UpdateBulkInventoryInput, FeedAcknowledgement> {
  return makeTool(
    options,
    {
      name: "update_bulk_inventory",
      description: "Upload a bulk inventory feed for many SKUs in a single multipart request.",
      method: "POST",
      path: "/v3/feeds",
      operationId: "updateBulkInventory",
      inputSchema: UpdateBulkInventoryInput,
    },
    (client, input) =>
      client.updateBulkInventory({
        feedType: input.feedType,
        shipNode: input.shipNode,
        file: input.file,
        fileName: input.fileName,
        accessToken: input.accessToken,
        correlationId: input.correlationId,
        svcName: input.svcName,
        channelType: input.channelType,
      }),
  );
}

export function createGetWfsInventoryTool(
  options: ClientOptions = {},
): McpTool<GetWfsInventoryInput, WfsInventoryResponse> {
  return makeTool(
    options,
    {
      name: "get_wfs_inventory",
      description: "Read available-to-sell Walmart Fulfillment Services inventory for the seller catalog.",
      method: "GET",
      path: "/v3/fulfillment/inventory",
      operationId: "getWFSInventory",
      inputSchema: GetWfsInventoryInput,
    },
    (client, input) => client.getWfsInventory(input),
  );
}

export function createListInventoriesTool(
  options: ClientOptions = {},
): McpTool<ListInventoriesInput, MultiNodeInventoryList> {
  return makeTool(
    options,
    {
      name: "list_inventories",
      description: "Page through inventory counts for every SKU across all ship nodes.",
      method: "GET",
      path: "/v3/inventories",
      operationId: "getMultiNodeInventoryForAllSkuAndAllShipNodes",
      inputSchema: ListInventoriesInput,
    },
    (client, input) => client.getMultiNodeInventoryForAllSkuAndAllShipNodes(input),
  );
}

export function createGetInventoryBySkuTool(
  options: ClientOptions = {},
): McpTool<GetInventoryBySkuInput, MultiNodeInventory> {
  return makeTool(
    options,
    {
      name: "get_inventory_by_sku",
      description: "Read the multi-node inventory for one SKU, optionally limited to a single ship node.",
      method: "GET",
      path: "/v3/inventories/{sku}",
      operationId: "getMultiNodeInventoryForSkuAndAllShipnodes",
      inputSchema: GetInventoryBySkuInput,
    },
    (client, input) => client.getMultiNodeInventoryForSkuAndAllShipnodes(input),
  );
}

export function createUpdateMultiNodeInventoryTool(
  options: ClientOptions = {},
): McpTool<UpdateMultiNodeInventoryInput, MultiNodeInventoryUpdateResponse> {
  return makeTool(
    options,
    {
      name: "update_multi_node_inventory",
      description: "Set per ship node inventory quantities for a single SKU.",
      method: "PUT",
      path: "/v3/inventories/{sku}",
      operationId: "updateMultiNodeInventory",
      inputSchema: UpdateMultiNodeInventoryInput,
    },
    (client, input) =>
      client.updateMultiNodeInventory({
        sku: input.sku,
        body: { inventories: input.inventories },
        accessToken: input.accessToken,
        correlationId: input.correlationId,
        svcName: input.svcName,
        channelType: input.channelType,
      }),
  );
}

export function createGetInventoryTool(
  options: ClientOptions = {},
): McpTool<GetInventoryInput, InventoryItem> {
  return makeTool(
    options,
    {
      name: "get_inventory",
      description: "Read the inventory quantity for one SKU at a ship node.",
      method: "GET",
      path: "/v3/inventory",
      operationId: "getInventory",
      inputSchema: GetInventoryInput,
    },
    (client, input) => client.getInventory(input),
  );
}

export function createUpdateInventoryTool(
  options: ClientOptions = {},
): McpTool<UpdateInventoryInput, InventoryItem> {
  return makeTool(
    options,
    {
      name: "update_inventory_for_an_item",
      description: "Update the inventory quantity for one SKU, as JSON or XML.",
      method: "PUT",
      path: "/v3/inventory",
      operationId: "updateInventoryForAnItem",
      inputSchema: UpdateInventoryInput,
    },
    (client, input) => {
      const quantity: SupplyQuantity = input.quantity;
      const body =
        input.contentType === "application/xml"
          ? `<inventory xmlns="http://walmart.com/"><sku>${input.sku}</sku><quantity><unit>${quantity.unit}</unit><amount>${quantity.amount}</amount></quantity></inventory>`
          : { sku: input.sku, quantity };
      return client.updateInventoryForAnItem({
        sku: input.sku,
        shipNode: input.shipNode,
        body,
        accessToken: input.accessToken,
        correlationId: input.correlationId,
        svcName: input.svcName,
        channelType: input.channelType,
      });
    },
  );
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createUpdateBulkInventoryTool() as McpTool<unknown, unknown>,
  createGetWfsInventoryTool() as McpTool<unknown, unknown>,
  createListInventoriesTool() as McpTool<unknown, unknown>,
  createGetInventoryBySkuTool() as McpTool<unknown, unknown>,
  createUpdateMultiNodeInventoryTool() as McpTool<unknown, unknown>,
  createGetInventoryTool() as McpTool<unknown, unknown>,
  createUpdateInventoryTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
