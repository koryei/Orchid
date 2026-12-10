import { z } from "zod";
import { ExpressRouteCircuitClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const circuitName = z.string().min(1).describe("The name of the express route circuit.");
const authorizationName = z.string().min(1).describe("The name of the authorization.");
const peeringName = z.string().min(1).describe("The name of the peering.");
const devicePath = z
  .string()
  .min(1)
  .describe("The path of the device, for example 'primary'.");

const subResource = z.object({ id: z.string().optional().describe("Resource ID.") }).strict();

const stats = z
  .object({
    primarybytesIn: z.number().int().optional(),
    primarybytesOut: z.number().int().optional(),
    secondarybytesIn: z.number().int().optional(),
    secondarybytesOut: z.number().int().optional(),
  })
  .strict();

const authorizationBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional().describe("The authorization key."),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const peeringBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        azureASN: z.number().int().optional(),
        peerASN: z.number().int().optional(),
        vlanId: z.number().int().optional(),
        peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        sharedKey: z.string().optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        primaryAzurePort: z.string().optional(),
        secondaryAzurePort: z.string().optional(),
        gatewayManagerEtag: z.string().optional(),
        lastModifiedBy: z.string().optional(),
        provisioningState: z.string().optional(),
        routeFilter: subResource.optional(),
        stats: stats.optional(),
        microsoftPeeringConfig: z
          .object({
            advertisedPublicPrefixes: z.array(z.string()).optional(),
            advertisedCommunities: z.array(z.string()).optional(),
            customerASN: z.number().int().optional(),
            routingRegistryName: z.string().optional(),
            legacyMode: z.number().int().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const circuitBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional().describe("Resource location."),
    etag: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    sku: z
      .object({
        name: z.string().optional(),
        tier: z.enum(["Standard", "Premium", "Transport"]).optional(),
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        circuitProvisioningState: z.string().optional(),
        serviceProviderNotes: z.string().optional(),
        serviceKey: z.string().optional(),
        gatewayManagerEtag: z.string().optional(),
        provisioningState: z.string().optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
        serviceProviderProperties: z
          .object({
            serviceProviderName: z.string().optional(),
            peeringLocation: z.string().optional(),
            bandwidthInMbps: z.number().int().optional(),
          })
          .strict()
          .optional(),
        authorizations: z.array(authorizationBody).optional(),
        peerings: z.array(peeringBody).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionScope = { subscriptionId };
const resourceGroupScope = { subscriptionId, resourceGroupName };
const circuitScope = { subscriptionId, resourceGroupName, circuitName };
const authorizationScope = { ...circuitScope, authorizationName };
const peeringScope = { ...circuitScope, peeringName };
const deviceScope = { ...peeringScope, devicePath };

export const ExpressRouteCircuitsListAllInput = z.object(subscriptionScope).strict();
export const ExpressRouteServiceProvidersListInput = z.object(subscriptionScope).strict();
export const ExpressRouteCircuitsListInput = z.object(resourceGroupScope).strict();
export const ExpressRouteCircuitsDeleteInput = z.object(circuitScope).strict();
export const ExpressRouteCircuitsGetInput = z.object(circuitScope).strict();
export const ExpressRouteCircuitsCreateOrUpdateInput = z
  .object({ ...circuitScope, body: circuitBody.describe("Parameters supplied to the create or update operation.") })
  .strict();
export const ExpressRouteCircuitAuthorizationsListInput = z.object(circuitScope).strict();
export const ExpressRouteCircuitAuthorizationsDeleteInput = z.object(authorizationScope).strict();
export const ExpressRouteCircuitAuthorizationsGetInput = z.object(authorizationScope).strict();
export const ExpressRouteCircuitAuthorizationsCreateOrUpdateInput = z
  .object({ ...authorizationScope, body: authorizationBody.describe("The authorization parameters.") })
  .strict();
export const ExpressRouteCircuitPeeringsListInput = z.object(circuitScope).strict();
export const ExpressRouteCircuitPeeringsDeleteInput = z.object(peeringScope).strict();
export const ExpressRouteCircuitPeeringsGetInput = z.object(peeringScope).strict();
export const ExpressRouteCircuitPeeringsCreateOrUpdateInput = z
  .object({ ...peeringScope, body: peeringBody.describe("The peering parameters.") })
  .strict();
export const ExpressRouteCircuitsListArpTableInput = z.object(deviceScope).strict();
export const ExpressRouteCircuitsListRoutesTableInput = z.object(deviceScope).strict();
export const ExpressRouteCircuitsListRoutesTableSummaryInput = z.object(deviceScope).strict();
export const ExpressRouteCircuitsGetPeeringStatsInput = z.object(peeringScope).strict();
export const ExpressRouteCircuitsGetStatsInput = z.object(circuitScope).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ExpressRouteCircuitClient(options);
  return [
    {
      name: "expressroutecircuits_list_all",
      description: "Gets all the express route circuits in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: ExpressRouteCircuitsListAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitsListAllInput.parse(input);
        return client.listAllCircuits(parsed);
      },
    },
    {
      name: "expressrouteserviceproviders_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: ExpressRouteServiceProvidersListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteServiceProvidersListInput.parse(input);
        return client.listServiceProviders(parsed);
      },
    },
    {
      name: "expressroutecircuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
      operationId: "ExpressRouteCircuits_List",
      inputSchema: ExpressRouteCircuitsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitsListInput.parse(input);
        return client.listCircuits(parsed);
      },
    },
    {
      name: "expressroutecircuits_delete",
      description: "Deletes the specified express route circuit.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: ExpressRouteCircuitsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitsDeleteInput.parse(input);
        await client.deleteCircuit(parsed);
        return { deleted: true };
      },
    },
    {
      name: "expressroutecircuits_get",
      description: "Gets information about the specified express route circuit.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: ExpressRouteCircuitsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitsGetInput.parse(input);
        return client.getCircuit(parsed);
      },
    },
    {
      name: "expressroutecircuits_create_or_update",
      description: "Creates or updates an express route circuit.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: ExpressRouteCircuitsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateCircuit(parsed);
      },
    },
    {
      name: "expressroutecircuitauthorizations_list",
      description: "Gets all authorizations in an express route circuit.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations",
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: ExpressRouteCircuitAuthorizationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitAuthorizationsListInput.parse(input);
        return client.listAuthorizations(parsed);
      },
    },
    {
      name: "expressroutecircuitauthorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: ExpressRouteCircuitAuthorizationsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitAuthorizationsDeleteInput.parse(input);
        await client.deleteAuthorization(parsed);
        return { deleted: true };
      },
    },
    {
      name: "expressroutecircuitauthorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: ExpressRouteCircuitAuthorizationsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitAuthorizationsGetInput.parse(input);
        return client.getAuthorization(parsed);
      },
    },
    {
      name: "expressroutecircuitauthorizations_create_or_update",
      description: "Creates or updates an authorization in the specified express route circuit.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: ExpressRouteCircuitAuthorizationsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitAuthorizationsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateAuthorization(parsed);
      },
    },
    {
      name: "expressroutecircuitpeerings_list",
      description: "Gets all peerings in a specified express route circuit.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings",
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: ExpressRouteCircuitPeeringsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitPeeringsListInput.parse(input);
        return client.listPeerings(parsed);
      },
    },
    {
      name: "expressroutecircuitpeerings_delete",
      description: "Deletes the specified peering from the specified express route circuit.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: ExpressRouteCircuitPeeringsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitPeeringsDeleteInput.parse(input);
        await client.deletePeering(parsed);
        return { deleted: true };
      },
    },
    {
      name: "expressroutecircuitpeerings_get",
      description: "Gets the specified peering from the specified express route circuit.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: ExpressRouteCircuitPeeringsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitPeeringsGetInput.parse(input);
        return client.getPeering(parsed);
      },
    },
    {
      name: "expressroutecircuitpeerings_create_or_update",
      description: "Creates or updates a peering in the specified express route circuit.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: ExpressRouteCircuitPeeringsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitPeeringsCreateOrUpdateInput.parse(input);
        return client.createOrUpdatePeering(parsed);
      },
    },
    {
      name: "expressroutecircuits_list_arp_table",
      description: "Gets the currently advertised ARP table associated with the express route circuit in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}",
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: ExpressRouteCircuitsListArpTableInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitsListArpTableInput.parse(input);
        return client.listArpTable(parsed);
      },
    },
    {
      name: "expressroutecircuits_list_routes_table",
      description: "Gets the currently advertised routes table associated with the express route circuit in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}",
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: ExpressRouteCircuitsListRoutesTableInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitsListRoutesTableInput.parse(input);
        return client.listRoutesTable(parsed);
      },
    },
    {
      name: "expressroutecircuits_list_routes_table_summary",
      description: "Gets the currently advertised routes table summary associated with the express route circuit in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: ExpressRouteCircuitsListRoutesTableSummaryInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitsListRoutesTableSummaryInput.parse(input);
        return client.listRoutesTableSummary(parsed);
      },
    },
    {
      name: "expressroutecircuits_get_peering_stats",
      description: "Gets all stats from a peering of an express route circuit in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats",
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: ExpressRouteCircuitsGetPeeringStatsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitsGetPeeringStatsInput.parse(input);
        return client.getPeeringStats(parsed);
      },
    },
    {
      name: "expressroutecircuits_get_stats",
      description: "Gets all the stats from an express route circuit in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats",
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: ExpressRouteCircuitsGetStatsInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ExpressRouteCircuitsGetStatsInput.parse(input);
        return client.getCircuitStats(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
