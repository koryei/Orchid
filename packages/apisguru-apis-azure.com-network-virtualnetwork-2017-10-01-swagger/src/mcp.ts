import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IPAddressAvailabilityResult,
  type Subnet,
  type SubnetListResult,
  type VirtualNetwork,
  type VirtualNetworkListResult,
  type VirtualNetworkListUsageResult,
  type VirtualNetworkPeering,
  type VirtualNetworkPeeringListResult,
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

/** Semantic MCP server exposing every operation of the Azure Virtual Network service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_SCOPE = "/subscriptions/{subscriptionId}";
const VNET_COLLECTION = `${SUBSCRIPTION_SCOPE}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`;
const VNET = `${VNET_COLLECTION}/{virtualNetworkName}`;
const SUBNET_COLLECTION = `${VNET}/subnets`;
const SUBNET = `${SUBNET_COLLECTION}/{subnetName}`;
const PEERING_COLLECTION = `${VNET}/virtualNetworkPeerings`;
const PEERING = `${PEERING_COLLECTION}/{virtualNetworkPeeringName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const virtualNetworkNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the virtual network");

const subnetNameSchema = z.string().min(1).max(80).describe("The name of the subnet");

const peeringNameSchema = z.string().min(1).max(80).describe("The name of the virtual network peering");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-10-01)");

const expandSchema = z.string().min(1).optional().describe("Expands referenced resources");

const tagsSchema = z.record(z.string(), z.string()).describe("Resource tags");

const subscriptionFields = { subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema };
const resourceGroupFields = { ...subscriptionFields, resourceGroupName: resourceGroupNameSchema };
const vnetFields = { ...resourceGroupFields, virtualNetworkName: virtualNetworkNameSchema };
const subnetFields = { ...vnetFields, subnetName: subnetNameSchema };
const peeringFields = { ...vnetFields, virtualNetworkPeeringName: peeringNameSchema };

const subscriptionSchema = z.object(subscriptionFields).strict();
const resourceGroupSchema = z.object(resourceGroupFields).strict();
const vnetSchema = z.object(vnetFields).strict();
const subnetSchema = z.object(subnetFields).strict();
const peeringSchema = z.object(peeringFields).strict();

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const addressSpaceSchema = z.object({ addressPrefixes: z.array(z.string()).optional() }).strict();

const dhcpOptionsSchema = z.object({ dnsServers: z.array(z.string()).optional() }).strict();

const serviceEndpointSchema = z
  .object({
    locations: z.array(z.string()).optional(),
    provisioningState: z.string().optional(),
    service: z.string().optional(),
  })
  .strict();

const subnetPropertiesSchema = z
  .object({
    addressPrefix: z.string().optional(),
    networkSecurityGroup: subResourceSchema.optional(),
    provisioningState: z.string().optional(),
    serviceEndpoints: z.array(serviceEndpointSchema).optional(),
  })
  .strict();

const subnetBodySchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: subnetPropertiesSchema.optional(),
  })
  .strict();

const peeringPropertiesSchema = z
  .object({
    allowForwardedTraffic: z.boolean().optional(),
    allowGatewayTransit: z.boolean().optional(),
    allowVirtualNetworkAccess: z.boolean().optional(),
    peeringState: z.string().optional(),
    provisioningState: z.string().optional(),
    remoteAddressSpace: addressSpaceSchema.optional(),
    remoteVirtualNetwork: subResourceSchema.optional(),
    useRemoteGateways: z.boolean().optional(),
  })
  .strict();

const peeringBodySchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const vnetPropertiesSchema = z
  .object({
    addressSpace: addressSpaceSchema.optional(),
    dhcpOptions: dhcpOptionsSchema.optional(),
    enableDdosProtection: z.boolean().optional(),
    enableVmProtection: z.boolean().optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    subnets: z.array(subnetBodySchema).optional(),
    virtualNetworkPeerings: z.array(peeringBodySchema).optional(),
  })
  .strict();

const vnetBodySchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    properties: vnetPropertiesSchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "virtual_networks_list_all",
      description:
        "Gets all virtual networks in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks.",
      method: "GET",
      path: `${SUBSCRIPTION_SCOPE}/providers/Microsoft.Network/virtualNetworks`,
      operationId: "VirtualNetworks_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<VirtualNetworkListResult> =>
          client.listAllVirtualNetworks(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_list",
      description:
        "Gets all virtual networks in a resource group from GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks.",
      method: "GET",
      path: VNET_COLLECTION,
      operationId: "VirtualNetworks_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<VirtualNetworkListResult> =>
          client.listVirtualNetworks(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network via DELETE .../virtualNetworks/{virtualNetworkName}.",
      method: "DELETE",
      path: VNET,
      operationId: "VirtualNetworks_Delete",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, async (parsed) => {
          await client.deleteVirtualNetwork(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true, virtualNetworkName: parsed.virtualNetworkName };
        }),
    },
    {
      name: "virtual_networks_get",
      description:
        "Gets the specified virtual network by resource group via GET .../virtualNetworks/{virtualNetworkName}, optionally expanding referenced resources.",
      method: "GET",
      path: VNET,
      operationId: "VirtualNetworks_Get",
      inputSchema: z.object({ ...vnetFields, $expand: expandSchema }).strict(),
      handler: (input) =>
        run(z.object({ ...vnetFields, $expand: expandSchema }).strict(), input, (parsed): Promise<VirtualNetwork> =>
          client.getVirtualNetwork(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              expand: parsed.$expand,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: "Updates virtual network tags via PATCH .../virtualNetworks/{virtualNetworkName}.",
      method: "PATCH",
      path: VNET,
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: z.object({ ...vnetFields, tags: tagsSchema.optional() }).strict(),
      handler: (input) =>
        run(z.object({ ...vnetFields, tags: tagsSchema.optional() }).strict(), input, (parsed): Promise<VirtualNetwork> =>
          client.updateVirtualNetworkTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              tags: parsed.tags,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description:
        "Creates or updates a virtual network via PUT .../virtualNetworks/{virtualNetworkName} with a VirtualNetwork body.",
      method: "PUT",
      path: VNET,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: z.object({ ...vnetFields, virtualNetwork: vnetBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...vnetFields, virtualNetwork: vnetBodySchema }).strict(),
          input,
          (parsed): Promise<VirtualNetwork> =>
            client.createOrUpdateVirtualNetwork(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                virtualNetwork: parsed.virtualNetwork as VirtualNetwork,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description:
        "Checks whether a private IP address is available for use via GET .../virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability.",
      method: "GET",
      path: `${VNET}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: z.object({ ...vnetFields, ipAddress: z.string().min(1).optional() }).strict(),
      handler: (input) =>
        run(
          z.object({ ...vnetFields, ipAddress: z.string().min(1).optional() }).strict(),
          input,
          (parsed): Promise<IPAddressAvailabilityResult> =>
            client.checkIpAddressAvailability(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                ipAddress: parsed.ipAddress,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "subnets_list",
      description: "Gets all subnets in a virtual network via GET .../virtualNetworks/{virtualNetworkName}/subnets.",
      method: "GET",
      path: SUBNET_COLLECTION,
      operationId: "Subnets_List",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, (parsed): Promise<SubnetListResult> =>
          client.listSubnets(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subnets_delete",
      description: "Deletes the specified subnet via DELETE .../subnets/{subnetName}.",
      method: "DELETE",
      path: SUBNET,
      operationId: "Subnets_Delete",
      inputSchema: subnetSchema,
      handler: (input) =>
        run(subnetSchema, input, async (parsed) => {
          await client.deleteSubnet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true, subnetName: parsed.subnetName };
        }),
    },
    {
      name: "subnets_get",
      description:
        "Gets the specified subnet by virtual network and resource group via GET .../subnets/{subnetName}, optionally expanding referenced resources.",
      method: "GET",
      path: SUBNET,
      operationId: "Subnets_Get",
      inputSchema: z.object({ ...subnetFields, $expand: expandSchema }).strict(),
      handler: (input) =>
        run(z.object({ ...subnetFields, $expand: expandSchema }).strict(), input, (parsed): Promise<Subnet> =>
          client.getSubnet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              expand: parsed.$expand,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet via PUT .../subnets/{subnetName} with a Subnet body.",
      method: "PUT",
      path: SUBNET,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: z.object({ ...subnetFields, subnet: subnetBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...subnetFields, subnet: subnetBodySchema }).strict(),
          input,
          (parsed): Promise<Subnet> =>
            client.createOrUpdateSubnet(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
                subnet: parsed.subnet as Subnet,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: "Lists usage stats via GET .../virtualNetworks/{virtualNetworkName}/usages.",
      method: "GET",
      path: `${VNET}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, (parsed): Promise<VirtualNetworkListUsageResult> =>
          client.listUsage(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description:
        "Gets all virtual network peerings in a virtual network via GET .../virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings.",
      method: "GET",
      path: PEERING_COLLECTION,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, (parsed): Promise<VirtualNetworkPeeringListResult> =>
          client.listPeerings(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Deletes the specified virtual network peering via DELETE .../virtualNetworkPeerings/{virtualNetworkPeeringName}.",
      method: "DELETE",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed) => {
          await client.deletePeering(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true, virtualNetworkPeeringName: parsed.virtualNetworkPeeringName };
        }),
    },
    {
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering via GET .../virtualNetworkPeerings/{virtualNetworkPeeringName}.",
      method: "GET",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, (parsed): Promise<VirtualNetworkPeering> =>
          client.getPeering(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description:
        "Creates or updates a peering in the specified virtual network via PUT .../virtualNetworkPeerings/{virtualNetworkPeeringName}.",
      method: "PUT",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: z.object({ ...peeringFields, peering: peeringBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...peeringFields, peering: peeringBodySchema }).strict(),
          input,
          (parsed): Promise<VirtualNetworkPeering> =>
            client.createOrUpdatePeering(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
                peering: parsed.peering as VirtualNetworkPeering,
              },
              { apiVersion: parsed.apiVersion }
            )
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
