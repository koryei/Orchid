import { z } from "zod";
import {
  ExpressRouteCrossConnectionClient,
  type ClientOptions,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group (peering location of the circuit).");
const crossConnectionName = z
  .string()
  .min(1)
  .describe("The name of the ExpressRouteCrossConnection (service key of the circuit).");
const peeringName = z.string().min(1).describe("The name of the peering.");
const devicePath = z.string().min(1).describe("The path of the device, for example primary or secondary.");

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const microsoftPeeringConfigSchema = z
  .object({
    advertisedCommunities: z.array(z.string()).optional(),
    advertisedPublicPrefixes: z.array(z.string()).optional(),
    advertisedPublicPrefixesState: z
      .enum(["NotConfigured", "Configuring", "Configured", "ValidationNeeded"])
      .optional(),
    customerASN: z.number().int().optional(),
    legacyMode: z.number().int().optional(),
    routingRegistryName: z.string().optional(),
  })
  .strict();

const ipv6PeeringConfigSchema = z
  .object({
    microsoftPeeringConfig: microsoftPeeringConfigSchema.optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    state: z.enum(["Disabled", "Enabled"]).optional(),
  })
  .strict();

const peeringPropertiesSchema = z
  .object({
    azureASN: z.number().int().optional(),
    gatewayManagerEtag: z.string().optional(),
    ipv6PeeringConfig: ipv6PeeringConfigSchema.optional(),
    lastModifiedBy: z.string().optional(),
    microsoftPeeringConfig: microsoftPeeringConfigSchema.optional(),
    peerASN: z.number().int().optional(),
    peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
    primaryAzurePort: z.string().optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    provisioningState: z.string().optional(),
    secondaryAzurePort: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    sharedKey: z.string().optional(),
    state: z.enum(["Disabled", "Enabled"]).optional(),
    vlanId: z.number().int().optional(),
  })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const circuitReferenceSchema = z
  .object({
    id: z.string().optional().describe("Corresponding Express Route Circuit Id."),
  })
  .strict();

const crossConnectionPropertiesSchema = z
  .object({
    bandwidthInMbps: z.number().int().optional(),
    expressRouteCircuit: circuitReferenceSchema.optional(),
    peeringLocation: z.string().optional(),
    peerings: z.array(peeringSchema).optional(),
    primaryAzurePort: z.string().optional(),
    provisioningState: z.string().optional(),
    sTag: z.number().int().optional(),
    secondaryAzurePort: z.string().optional(),
    serviceProviderNotes: z.string().optional(),
    serviceProviderProvisioningState: z
      .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
      .optional(),
  })
  .strict();

const crossConnectionSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: crossConnectionPropertiesSchema.optional(),
  })
  .strict();

export const ExpressRouteCrossConnectionsListInput = z.object({ subscriptionId }).strict();
export const ExpressRouteCrossConnectionsListByResourceGroupInput = z
  .object({ subscriptionId, resourceGroupName })
  .strict();
export const ExpressRouteCrossConnectionsGetInput = z
  .object({ subscriptionId, resourceGroupName, crossConnectionName })
  .strict();
export const ExpressRouteCrossConnectionsUpdateTagsInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    crossConnectionName,
    body: tagsObjectSchema.describe("Parameters supplied to update express route cross connection tags."),
  })
  .strict();
export const ExpressRouteCrossConnectionsCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    crossConnectionName,
    body: crossConnectionSchema.describe("Parameters supplied to the update express route crossConnection operation."),
  })
  .strict();
export const ExpressRouteCrossConnectionPeeringsListInput = z
  .object({ subscriptionId, resourceGroupName, crossConnectionName })
  .strict();
export const ExpressRouteCrossConnectionPeeringsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, crossConnectionName, peeringName })
  .strict();
export const ExpressRouteCrossConnectionPeeringsGetInput = z
  .object({ subscriptionId, resourceGroupName, crossConnectionName, peeringName })
  .strict();
export const ExpressRouteCrossConnectionPeeringsCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    crossConnectionName,
    peeringName,
    body: peeringSchema.describe("Parameters supplied to the create or update peering operation."),
  })
  .strict();
export const ExpressRouteCrossConnectionsListArpTableInput = z
  .object({ subscriptionId, resourceGroupName, crossConnectionName, peeringName, devicePath })
  .strict();
export const ExpressRouteCrossConnectionsListRoutesTableInput = z
  .object({ subscriptionId, resourceGroupName, crossConnectionName, peeringName, devicePath })
  .strict();
export const ExpressRouteCrossConnectionsListRoutesTableSummaryInput = z
  .object({ subscriptionId, resourceGroupName, crossConnectionName, peeringName, devicePath })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections";
const PEERING_PATH = `${RESOURCE_PATH}/{crossConnectionName}/peerings/{peeringName}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ExpressRouteCrossConnectionClient(options);
  return [
    {
      name: "express_route_cross_connections_list",
      description: "Retrieves all the ExpressRouteCrossConnections in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_List",
      inputSchema: ExpressRouteCrossConnectionsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionsListInput.parse(input);
        return client.list(parsed);
      },
    },
    {
      name: "express_route_cross_connections_list_by_resource_group",
      description: "Retrieves all the ExpressRouteCrossConnections in a resource group.",
      method: "GET",
      path: RESOURCE_PATH,
      operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
      inputSchema: ExpressRouteCrossConnectionsListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionsListByResourceGroupInput.parse(input);
        return client.listByResourceGroup(parsed);
      },
    },
    {
      name: "express_route_cross_connections_get",
      description: "Gets details about the specified ExpressRouteCrossConnection.",
      method: "GET",
      path: `${RESOURCE_PATH}/{crossConnectionName}`,
      operationId: "ExpressRouteCrossConnections_Get",
      inputSchema: ExpressRouteCrossConnectionsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionsGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "express_route_cross_connections_update_tags",
      description: "Updates an express route cross connection tags.",
      method: "PATCH",
      path: `${RESOURCE_PATH}/{crossConnectionName}`,
      operationId: "ExpressRouteCrossConnections_UpdateTags",
      inputSchema: ExpressRouteCrossConnectionsUpdateTagsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionsUpdateTagsInput.parse(input);
        return client.updateTags(parsed);
      },
    },
    {
      name: "express_route_cross_connections_create_or_update",
      description: "Update the specified ExpressRouteCrossConnection.",
      method: "PUT",
      path: `${RESOURCE_PATH}/{crossConnectionName}`,
      operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
      inputSchema: ExpressRouteCrossConnectionsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionsCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "express_route_cross_connection_peerings_list",
      description: "Gets all peerings in a specified ExpressRouteCrossConnection.",
      method: "GET",
      path: `${RESOURCE_PATH}/{crossConnectionName}/peerings`,
      operationId: "ExpressRouteCrossConnectionPeerings_List",
      inputSchema: ExpressRouteCrossConnectionPeeringsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionPeeringsListInput.parse(input);
        return client.listPeerings(parsed);
      },
    },
    {
      name: "express_route_cross_connection_peerings_delete",
      description: "Deletes the specified peering from the ExpressRouteCrossConnection.",
      method: "DELETE",
      path: PEERING_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_Delete",
      inputSchema: ExpressRouteCrossConnectionPeeringsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionPeeringsDeleteInput.parse(input);
        await client.deletePeering(parsed);
        return { deleted: true };
      },
    },
    {
      name: "express_route_cross_connection_peerings_get",
      description: "Gets the specified peering for the ExpressRouteCrossConnection.",
      method: "GET",
      path: PEERING_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_Get",
      inputSchema: ExpressRouteCrossConnectionPeeringsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionPeeringsGetInput.parse(input);
        return client.getPeering(parsed);
      },
    },
    {
      name: "express_route_cross_connection_peerings_create_or_update",
      description: "Creates or updates a peering in the specified ExpressRouteCrossConnection.",
      method: "PUT",
      path: PEERING_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
      inputSchema: ExpressRouteCrossConnectionPeeringsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionPeeringsCreateOrUpdateInput.parse(input);
        return client.createOrUpdatePeering(parsed);
      },
    },
    {
      name: "express_route_cross_connections_list_arp_table",
      description: "Gets the currently advertised ARP table associated with the express route cross connection.",
      method: "POST",
      path: `${PEERING_PATH}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListArpTable",
      inputSchema: ExpressRouteCrossConnectionsListArpTableInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionsListArpTableInput.parse(input);
        return client.listArpTable(parsed);
      },
    },
    {
      name: "express_route_cross_connections_list_routes_table",
      description: "Gets the currently advertised routes table associated with the express route cross connection.",
      method: "POST",
      path: `${PEERING_PATH}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListRoutesTable",
      inputSchema: ExpressRouteCrossConnectionsListRoutesTableInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionsListRoutesTableInput.parse(input);
        return client.listRoutesTable(parsed);
      },
    },
    {
      name: "express_route_cross_connections_list_routes_table_summary",
      description: "Gets the route table summary associated with the express route cross connection.",
      method: "POST",
      path: `${PEERING_PATH}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
      inputSchema: ExpressRouteCrossConnectionsListRoutesTableSummaryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCrossConnectionsListRoutesTableSummaryInput.parse(input);
        return client.listRoutesTableSummary(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
