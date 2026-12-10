/**
 * Semantic MCP server for the Amazon Web Services Outposts API
 * (2019-12-03).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  OutpostsClient,
  type Address,
  type AddressType,
  type CreateOrderRequest,
  type CreateOutpostRequest,
  type CreateSiteRequest,
  type JsonObject,
  type PaymentOption,
  type StartConnectionRequest,
  type SupportedHardwareType,
} from "./client";

const arnishSchema = z
  .string()
  .min(1)
  .max(180)
  .describe("ID or ARN of the resource, e.g. op-0123456789abcdef0 or its full ARN.");

const outpostIdSchema = arnishSchema.describe("The ID or the ARN of the Outpost.");
const siteIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("The ID or the ARN of the site, e.g. os-0123456789abcdef0.");
const orderIdSchema = z
  .string()
  .min(1)
  .max(20)
  .regex(/^oo-[a-f0-9]{17}$/)
  .describe("The ID of the order, matching oo-[a-f0-9]{17}.");
const catalogItemIdSchema = z
  .string()
  .min(1)
  .max(10)
  .regex(/^OR-[A-Z0-9]{7}$/)
  .describe("The ID of the catalog item, matching OR-[A-Z0-9]{7}.");
const resourceArnSchema = z
  .string()
  .max(1011)
  .describe("The Amazon Resource Name (ARN) of the resource.");
const connectionIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[a-zA-Z0-9+/=]+$/)
  .describe("The ID of the connection.");
const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("Pagination token from a previous truncated response.");
const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("The maximum page size (1-1000).");
const tagMapSchema = z
  .record(z.string().max(128), z.string().max(256))
  .describe("Tags to apply, as a map of tag key to tag value.");
const addressTypeSchema = z
  .enum(["SHIPPING_ADDRESS", "OPERATING_ADDRESS"])
  .describe("The type of the address.");
const addressSchema = z
  .object({
    ContactName: z.string().max(255).optional().describe("The name of the contact."),
    ContactPhoneNumber: z.string().max(20).optional().describe("The phone number of the contact."),
    AddressLine1: z.string().min(1).max(180).describe("The first line of the address."),
    AddressLine2: z.string().max(60).optional().describe("The second line of the address."),
    AddressLine3: z.string().max(60).optional().describe("The third line of the address."),
    City: z.string().min(1).max(50).describe("The city for the address."),
    StateOrRegion: z.string().min(1).max(50).describe("The state for the address."),
    DistrictOrCounty: z.string().max(60).optional().describe("The district or county for the address."),
    PostalCode: z.string().min(1).max(20).describe("The postal code for the address."),
    CountryCode: z.string().length(2).describe("The ISO-3166 two-letter country code for the address."),
    Municipality: z.string().max(180).optional().describe("The municipality for the address."),
  })
  .describe("Information about an address.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: OutpostsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: OutpostsClient) => Promise<unknown>;
}

let sharedClient: OutpostsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): OutpostsClient {
  if (sharedClient === null) {
    sharedClient = new OutpostsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: OutpostsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelOrder",
    description: "Cancels the specified order for an Outpost.",
    method: "POST",
    path: "/orders/{OrderId}/cancel",
    inputSchema: z.object({ OrderId: orderIdSchema }),
    handler: (input, client): Promise<JsonObject> => client.cancelOrder(input),
  }),
  defineTool({
    name: "CreateOrder",
    description: "Creates an order for an Outpost with line items and a payment option.",
    method: "POST",
    path: "/orders",
    inputSchema: z.object({
      OutpostIdentifier: outpostIdSchema,
      LineItems: z
        .array(
          z.object({
            CatalogItemId: catalogItemIdSchema.optional(),
            Quantity: z.number().int().min(1).max(20).optional().describe("The quantity of the line item."),
          })
        )
        .min(1)
        .max(20)
        .describe("The line items that make up the order."),
      PaymentOption: z
        .enum(["ALL_UPFRONT", "NO_UPFRONT", "PARTIAL_UPFRONT"])
        .describe("The payment option."),
      PaymentTerm: z.enum(["THREE_YEARS", "ONE_YEAR"]).optional().describe("The payment terms."),
    }),
    handler: (input, client): Promise<unknown> => client.createOrder(input as CreateOrderRequest),
  }),
  defineTool({
    name: "CreateOutpost",
    description: "Creates an Outpost at a site, optionally pinning an Availability Zone or AZ ID.",
    method: "POST",
    path: "/outposts",
    inputSchema: z.object({
      Name: z.string().min(1).max(255).describe("The name of the Outpost."),
      Description: z.string().max(1000).optional().describe("The description of the Outpost."),
      SiteId: siteIdSchema,
      AvailabilityZone: z.string().max(1000).optional().describe("The Availability Zone."),
      AvailabilityZoneId: z.string().max(255).optional().describe("The ID of the Availability Zone."),
      Tags: tagMapSchema.optional(),
      SupportedHardwareType: z
        .enum(["RACK", "SERVER"])
        .optional()
        .describe("The type of hardware for this Outpost."),
    }),
    handler: (input, client): Promise<unknown> => client.createOutpost(input as CreateOutpostRequest),
  }),
  defineTool({
    name: "ListOutposts",
    description: "Lists the Outposts for your account, filtered by lifecycle status or AZ.",
    method: "GET",
    path: "/outposts",
    inputSchema: z.object({
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
      LifeCycleStatusFilter: z
        .array(z.string().min(1).max(20))
        .min(1)
        .max(5)
        .optional()
        .describe("Filters the results by the lifecycle status."),
      AvailabilityZoneFilter: z
        .array(z.string().min(1).max(1000))
        .min(1)
        .max(5)
        .optional()
        .describe("Filters the results by Availability Zone."),
      AvailabilityZoneIdFilter: z
        .array(z.string().min(1).max(255))
        .min(1)
        .max(5)
        .optional()
        .describe("Filters the results by AZ ID."),
    }),
    handler: (input, client): Promise<unknown> => client.listOutposts(input),
  }),
  defineTool({
    name: "CreateSite",
    description: "Creates a site for an Outpost, optionally with operating and shipping addresses.",
    method: "POST",
    path: "/sites",
    inputSchema: z.object({
      Name: z.string().min(1).max(1000).describe("The name of the site."),
      Description: z.string().min(1).max(1001).optional().describe("The description of the site."),
      Notes: z.string().min(1).max(2000).optional().describe("Site access notes for installers."),
      Tags: tagMapSchema.optional(),
      OperatingAddress: addressSchema.optional(),
      ShippingAddress: addressSchema.optional(),
      RackPhysicalProperties: z
        .record(z.string(), z.unknown())
        .optional()
        .describe("Physical and logistical rack details for the site."),
    }),
    handler: (input, client): Promise<unknown> => client.createSite(input as CreateSiteRequest),
  }),
  defineTool({
    name: "ListSites",
    description: "Lists the Outpost sites for your account, filtered by country, state or city.",
    method: "GET",
    path: "/sites",
    inputSchema: z.object({
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
      OperatingAddressCountryCodeFilter: z
        .array(z.string().length(2))
        .optional()
        .describe("Filters the results by country code."),
      OperatingAddressStateOrRegionFilter: z
        .array(z.string().min(1).max(50))
        .optional()
        .describe("Filters the results by state or region."),
      OperatingAddressCityFilter: z
        .array(z.string().min(1).max(50))
        .optional()
        .describe("Filters the results by city."),
    }),
    handler: (input, client): Promise<unknown> => client.listSites(input),
  }),
  defineTool({
    name: "DeleteOutpost",
    description: "Deletes the specified Outpost.",
    method: "DELETE",
    path: "/outposts/{OutpostId}",
    inputSchema: z.object({ OutpostId: outpostIdSchema }),
    handler: (input, client): Promise<JsonObject> => client.deleteOutpost(input),
  }),
  defineTool({
    name: "GetOutpost",
    description: "Gets information about the specified Outpost.",
    method: "GET",
    path: "/outposts/{OutpostId}",
    inputSchema: z.object({ OutpostId: outpostIdSchema }),
    handler: (input, client): Promise<unknown> => client.getOutpost(input),
  }),
  defineTool({
    name: "UpdateOutpost",
    description: "Updates the name, description or hardware type of an Outpost.",
    method: "PATCH",
    path: "/outposts/{OutpostId}",
    inputSchema: z.object({
      OutpostId: outpostIdSchema,
      Name: z.string().min(1).max(255).optional().describe("The name of the Outpost."),
      Description: z.string().max(1000).optional().describe("The description of the Outpost."),
      SupportedHardwareType: z
        .enum(["RACK", "SERVER"])
        .optional()
        .describe("The type of hardware for this Outpost."),
    }),
    handler: (input, client): Promise<unknown> => client.updateOutpost(input),
  }),
  defineTool({
    name: "DeleteSite",
    description: "Deletes the specified site.",
    method: "DELETE",
    path: "/sites/{SiteId}",
    inputSchema: z.object({ SiteId: siteIdSchema }),
    handler: (input, client): Promise<JsonObject> => client.deleteSite(input),
  }),
  defineTool({
    name: "GetSite",
    description: "Gets information about the specified Outpost site.",
    method: "GET",
    path: "/sites/{SiteId}",
    inputSchema: z.object({ SiteId: siteIdSchema }),
    handler: (input, client): Promise<unknown> => client.getSite(input),
  }),
  defineTool({
    name: "UpdateSite",
    description: "Updates the name, description or notes of the specified site.",
    method: "PATCH",
    path: "/sites/{SiteId}",
    inputSchema: z.object({
      SiteId: siteIdSchema,
      Name: z.string().min(1).max(1000).optional().describe("The name of the site."),
      Description: z.string().min(1).max(1001).optional().describe("The description of the site."),
      Notes: z.string().min(1).max(2000).optional().describe("Notes about a site."),
    }),
    handler: (input, client): Promise<unknown> => client.updateSite(input),
  }),
  defineTool({
    name: "GetCatalogItem",
    description: "Gets information about the specified catalog item.",
    method: "GET",
    path: "/catalog/item/{CatalogItemId}",
    inputSchema: z.object({ CatalogItemId: catalogItemIdSchema }),
    handler: (input, client): Promise<JsonObject> => client.getCatalogItem(input),
  }),
  defineTool({
    name: "GetConnection",
    description: "Gets information about the specified connection used for server installation.",
    method: "GET",
    path: "/connections/{ConnectionId}",
    inputSchema: z.object({ ConnectionId: connectionIdSchema }),
    handler: (input, client): Promise<JsonObject> => client.getConnection(input),
  }),
  defineTool({
    name: "GetOrder",
    description: "Gets information about the specified order.",
    method: "GET",
    path: "/orders/{OrderId}",
    inputSchema: z.object({ OrderId: orderIdSchema }),
    handler: (input, client): Promise<JsonObject> => client.getOrder(input),
  }),
  defineTool({
    name: "GetOutpostInstanceTypes",
    description: "Gets the instance types available for the specified Outpost.",
    method: "GET",
    path: "/outposts/{OutpostId}/instanceTypes",
    inputSchema: z.object({
      OutpostId: outpostIdSchema,
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
    handler: (input, client): Promise<JsonObject> => client.getOutpostInstanceTypes(input),
  }),
  defineTool({
    name: "GetSiteAddress",
    description: "Gets the shipping or operating address of the specified site.",
    method: "GET",
    path: "/sites/{SiteId}/address#AddressType",
    inputSchema: z.object({ SiteId: siteIdSchema, AddressType: addressTypeSchema }),
    handler: (input, client): Promise<JsonObject> => client.getSiteAddress(input),
  }),
  defineTool({
    name: "ListAssets",
    description: "Lists the hardware assets for the specified Outpost, filtered by host or state.",
    method: "GET",
    path: "/outposts/{OutpostId}/assets",
    inputSchema: z.object({
      OutpostId: outpostIdSchema,
      HostIdFilter: z
        .array(z.string().min(1).max(50))
        .optional()
        .describe("Filters the results by the host ID of a Dedicated Host."),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema,
      StatusFilter: z
        .array(z.enum(["ACTIVE", "RETIRING", "ISOLATED"]))
        .min(1)
        .max(3)
        .optional()
        .describe("Filters the results by state."),
    }),
    handler: (input, client): Promise<JsonObject> => client.listAssets(input),
  }),
  defineTool({
    name: "ListCatalogItems",
    description: "Lists the items in the catalog, filtered by item class, storage or EC2 family.",
    method: "GET",
    path: "/catalog/items",
    inputSchema: z.object({
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
      ItemClassFilter: z
        .array(z.enum(["RACK", "SERVER"]))
        .optional()
        .describe("Filters the results by item class."),
      SupportedStorageFilter: z
        .array(z.enum(["EBS", "S3"]))
        .optional()
        .describe("Filters the results by storage option."),
      EC2FamilyFilter: z
        .array(z.string().min(1).max(10))
        .optional()
        .describe("Filters the results by EC2 family."),
    }),
    handler: (input, client): Promise<JsonObject> => client.listCatalogItems(input),
  }),
  defineTool({
    name: "ListOrders",
    description: "Lists the Outpost orders for your account, optionally for one Outpost.",
    method: "GET",
    path: "/list-orders",
    inputSchema: z.object({
      OutpostIdentifierFilter: outpostIdSchema.optional(),
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
    handler: (input, client): Promise<JsonObject> => client.listOrders(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for the specified resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client): Promise<JsonObject> => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to the specified resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      Tags: tagMapSchema.describe("The tags to add to the resource."),
    }),
    handler: (input, client): Promise<JsonObject> => client.tagResource(input),
  }),
  defineTool({
    name: "StartConnection",
    description: "Starts the connection required for Outpost server installation.",
    method: "POST",
    path: "/connections",
    inputSchema: z.object({
      DeviceSerialNumber: z
        .string()
        .min(1)
        .max(100)
        .describe("The serial number of the dongle."),
      AssetId: z.string().min(1).max(100).describe("The ID of the Outpost server."),
      ClientPublicKey: z
        .string()
        .length(44)
        .describe("The base64 public key of the client."),
      NetworkInterfaceDeviceIndex: z
        .number()
        .int()
        .min(0)
        .max(1)
        .describe("The device index of the network interface on the Outpost server."),
    }),
    handler: (input, client): Promise<JsonObject> =>
      client.startConnection(input as StartConnectionRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the given tag keys from the specified resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(50)
        .describe("The tag keys to remove."),
    }),
    handler: (input, client): Promise<JsonObject> => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateSiteAddress",
    description: "Updates the shipping or operating address of the specified site.",
    method: "PUT",
    path: "/sites/{SiteId}/address",
    inputSchema: z.object({
      SiteId: siteIdSchema,
      AddressType: addressTypeSchema,
      Address: addressSchema,
    }),
    handler: (input, client): Promise<JsonObject> =>
      client.updateSiteAddress(input as { SiteId: string; AddressType: AddressType; Address: Address }),
  }),
  defineTool({
    name: "UpdateSiteRackPhysicalProperties",
    description: "Updates the physical and logistical details for a rack at a site.",
    method: "PATCH",
    path: "/sites/{SiteId}/rackPhysicalProperties",
    inputSchema: z.object({
      SiteId: siteIdSchema,
      PowerDrawKva: z
        .enum(["POWER_5_KVA", "POWER_10_KVA", "POWER_15_KVA", "POWER_30_KVA"])
        .optional()
        .describe("The power draw available at the hardware placement position for the rack."),
      PowerPhase: z
        .enum(["SINGLE_PHASE", "THREE_PHASE"])
        .optional()
        .describe("The power option that you can provide for hardware."),
      PowerConnector: z
        .enum(["L6_30P", "IEC309", "AH530P7W", "AH532P6W"])
        .optional()
        .describe("The power connector for the hardware."),
      PowerFeedDrop: z
        .enum(["ABOVE_RACK", "BELOW_RACK"])
        .optional()
        .describe("Whether the power feed comes above or below the rack."),
      UplinkGbps: z
        .enum(["UPLINK_1G", "UPLINK_10G", "UPLINK_40G", "UPLINK_100G"])
        .optional()
        .describe("The uplink speed the rack should support."),
      UplinkCount: z
        .enum([
          "UPLINK_COUNT_1",
          "UPLINK_COUNT_2",
          "UPLINK_COUNT_3",
          "UPLINK_COUNT_4",
          "UPLINK_COUNT_5",
          "UPLINK_COUNT_6",
          "UPLINK_COUNT_7",
          "UPLINK_COUNT_8",
          "UPLINK_COUNT_12",
          "UPLINK_COUNT_16",
        ])
        .optional()
        .describe("The number of uplinks for each Outpost network device."),
      FiberOpticCableType: z
        .enum(["SINGLE_MODE", "MULTI_MODE"])
        .optional()
        .describe("The type of fiber used to attach the Outpost to the network."),
      OpticalStandard: z
        .enum([
          "OPTIC_10GBASE_SR",
          "OPTIC_10GBASE_IR",
          "OPTIC_10GBASE_LR",
          "OPTIC_40GBASE_SR",
          "OPTIC_40GBASE_ESR",
          "OPTIC_40GBASE_IR4_LR4L",
          "OPTIC_40GBASE_LR4",
          "OPTIC_100GBASE_SR4",
          "OPTIC_100GBASE_CWDM4",
          "OPTIC_100GBASE_LR4",
          "OPTIC_100G_PSM4_MSA",
          "OPTIC_1000BASE_LX",
          "OPTIC_1000BASE_SX",
        ])
        .optional()
        .describe("The optical standard used to attach the Outpost to the network."),
      MaximumSupportedWeightLbs: z
        .enum(["NO_LIMIT", "MAX_1400_LBS", "MAX_1600_LBS", "MAX_1800_LBS", "MAX_2000_LBS"])
        .optional()
        .describe("The maximum rack weight this site can support."),
    }),
    handler: (input, client): Promise<JsonObject> =>
      client.updateSiteRackPhysicalProperties(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: OutpostsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Payment options accepted by the order tools. */
export type OutpostsPaymentOption = PaymentOption;
/** Hardware types accepted by the Outpost tools. */
export type OutpostsHardwareType = SupportedHardwareType;
