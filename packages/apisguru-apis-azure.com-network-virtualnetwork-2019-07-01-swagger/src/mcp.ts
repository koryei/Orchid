import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type IPAddressAvailabilityResult,
  type JsonObject,
  type ResourceNavigationLinksListResult,
  type ServiceAssociationLinksListResult,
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

/** Semantic MCP server exposing every operation of the Azure Virtual Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const VNET_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";

const subscription = z.string().min(1).optional().describe("Azure subscription id (falls back to the client default)");
const resourceGroup = z.string().min(1).describe("Resource group name");
const vnetName = z.string().min(1).describe("Virtual network name");
const subnetName = z.string().min(1).describe("Subnet name");
const peeringName = z.string().min(1).describe("Virtual network peering name");
const jsonObject = z.record(z.string(), z.unknown()).describe("Arbitrary Azure resource JSON payload");

const subscriptionOnly = z.object({ subscriptionId: subscription }).strict();
const vnetScope = z.object({ subscriptionId: subscription, resourceGroupName: resourceGroup, virtualNetworkName: vnetName }).strict();
const subnetScope = vnetScope.extend({ subnetName }).strict();
const peeringScope = vnetScope.extend({ virtualNetworkPeeringName: peeringName }).strict();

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
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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
      description: "List all virtual networks in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, (p): Promise<VirtualNetworkListResult> => client.listVirtualNetworks({ subscriptionId: p.subscriptionId })),
    },
    {
      name: "virtual_networks_list",
      description: "List all virtual networks in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_List",
      inputSchema: vnetScope.omit({ virtualNetworkName: true }),
      handler: (input) =>
        run(vnetScope.omit({ virtualNetworkName: true }), input, (p): Promise<VirtualNetworkListResult> =>
          client.listVirtualNetworksInResourceGroup(p.resourceGroupName, { subscriptionId: p.subscriptionId })
        ),
    },
    {
      name: "virtual_networks_get",
      description: "Get a virtual network by resource group and name.",
      method: "GET",
      path: VNET_BASE,
      operationId: "VirtualNetworks_Get",
      inputSchema: vnetScope.extend({ expand: z.string().min(1).optional() }).strict(),
      handler: (input) =>
        run(vnetScope.extend({ expand: z.string().min(1).optional() }).strict(), input, (p): Promise<VirtualNetwork> =>
          client.getVirtualNetwork({ ...p, expand: p.expand })
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Create or update a virtual network in a resource group.",
      method: "PUT",
      path: VNET_BASE,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: vnetScope.extend({ body: jsonObject }).strict(),
      handler: (input) =>
        run(vnetScope.extend({ body: jsonObject }).strict(), input, (p): Promise<VirtualNetwork> =>
          client.createOrUpdateVirtualNetwork({ ...p, body: p.body as VirtualNetwork })
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: "Update the tags of a virtual network.",
      method: "PATCH",
      path: VNET_BASE,
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: vnetScope.extend({ tags: z.record(z.string(), z.string()) }).strict(),
      handler: (input) =>
        run(vnetScope.extend({ tags: z.record(z.string(), z.string()) }).strict(), input, (p): Promise<VirtualNetwork> =>
          client.updateVirtualNetworkTags({ ...p, tags: p.tags })
        ),
    },
    {
      name: "virtual_networks_delete",
      description: "Delete a virtual network.",
      method: "DELETE",
      path: VNET_BASE,
      operationId: "VirtualNetworks_Delete",
      inputSchema: vnetScope,
      handler: (input) => run(vnetScope, input, (p): Promise<void> => client.deleteVirtualNetwork(p)),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: "Check whether a private IP address is available inside a virtual network.",
      method: "GET",
      path: `${VNET_BASE}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: vnetScope.extend({ ipAddress: z.string().min(1) }).strict(),
      handler: (input) =>
        run(vnetScope.extend({ ipAddress: z.string().min(1) }).strict(), input, (p): Promise<IPAddressAvailabilityResult> =>
          client.checkIpAddressAvailability(p)
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: "List usage statistics of a virtual network.",
      method: "GET",
      path: `${VNET_BASE}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: vnetScope,
      handler: (input) =>
        run(vnetScope, input, (p): Promise<VirtualNetworkListUsageResult> => client.listVirtualNetworkUsage(p)),
    },
    {
      name: "subnets_list",
      description: "List all subnets of a virtual network.",
      method: "GET",
      path: `${VNET_BASE}/subnets`,
      operationId: "Subnets_List",
      inputSchema: vnetScope,
      handler: (input) => run(vnetScope, input, (p): Promise<SubnetListResult> => client.listSubnets(p)),
    },
    {
      name: "subnets_get",
      description: "Get a subnet by virtual network and resource group.",
      method: "GET",
      path: `${VNET_BASE}/subnets/{subnetName}`,
      operationId: "Subnets_Get",
      inputSchema: subnetScope.extend({ expand: z.string().min(1).optional() }).strict(),
      handler: (input) =>
        run(subnetScope.extend({ expand: z.string().min(1).optional() }).strict(), input, (p): Promise<Subnet> =>
          client.getSubnet({ ...p, expand: p.expand })
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Create or update a subnet in a virtual network.",
      method: "PUT",
      path: `${VNET_BASE}/subnets/{subnetName}`,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: subnetScope.extend({ body: jsonObject }).strict(),
      handler: (input) =>
        run(subnetScope.extend({ body: jsonObject }).strict(), input, (p): Promise<Subnet> =>
          client.createOrUpdateSubnet({ ...p, body: p.body as Subnet })
        ),
    },
    {
      name: "subnets_delete",
      description: "Delete a subnet.",
      method: "DELETE",
      path: `${VNET_BASE}/subnets/{subnetName}`,
      operationId: "Subnets_Delete",
      inputSchema: subnetScope,
      handler: (input) => run(subnetScope, input, (p): Promise<void> => client.deleteSubnet(p)),
    },
    {
      name: "subnets_prepare_network_policies",
      description: "Prepare a subnet by applying network intent policies.",
      method: "POST",
      path: `${VNET_BASE}/subnets/{subnetName}/PrepareNetworkPolicies`,
      operationId: "Subnets_PrepareNetworkPolicies",
      inputSchema: subnetScope
        .extend({
          serviceName: z.string().min(1).optional(),
          networkIntentPolicyConfigurations: z.array(jsonObject).optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          subnetScope
            .extend({
              serviceName: z.string().min(1).optional(),
              networkIntentPolicyConfigurations: z.array(jsonObject).optional(),
            })
            .strict(),
          input,
          (p): Promise<void> =>
            client.prepareNetworkPolicies({
              ...p,
              serviceName: p.serviceName,
              networkIntentPolicyConfigurations: p.networkIntentPolicyConfigurations as JsonObject[] | undefined,
            })
        ),
    },
    {
      name: "subnets_unprepare_network_policies",
      description: "Unprepare a subnet by removing network intent policies.",
      method: "POST",
      path: `${VNET_BASE}/subnets/{subnetName}/UnprepareNetworkPolicies`,
      operationId: "Subnets_UnprepareNetworkPolicies",
      inputSchema: subnetScope.extend({ serviceName: z.string().min(1).optional() }).strict(),
      handler: (input) =>
        run(subnetScope.extend({ serviceName: z.string().min(1).optional() }).strict(), input, (p): Promise<void> =>
          client.unprepareNetworkPolicies({ ...p, serviceName: p.serviceName })
        ),
    },
    {
      name: "resource_navigation_links_list",
      description: "List the resource navigation links of a subnet.",
      method: "GET",
      path: `${VNET_BASE}/subnets/{subnetName}/ResourceNavigationLinks`,
      operationId: "ResourceNavigationLinks_List",
      inputSchema: subnetScope,
      handler: (input) =>
        run(subnetScope, input, (p): Promise<ResourceNavigationLinksListResult> => client.listResourceNavigationLinks(p)),
    },
    {
      name: "service_association_links_list",
      description: "List the service association links of a subnet.",
      method: "GET",
      path: `${VNET_BASE}/subnets/{subnetName}/ServiceAssociationLinks`,
      operationId: "ServiceAssociationLinks_List",
      inputSchema: subnetScope,
      handler: (input) =>
        run(subnetScope, input, (p): Promise<ServiceAssociationLinksListResult> => client.listServiceAssociationLinks(p)),
    },
    {
      name: "virtual_network_peerings_list",
      description: "List all peerings of a virtual network.",
      method: "GET",
      path: `${VNET_BASE}/virtualNetworkPeerings`,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: vnetScope,
      handler: (input) =>
        run(vnetScope, input, (p): Promise<VirtualNetworkPeeringListResult> => client.listVirtualNetworkPeerings(p)),
    },
    {
      name: "virtual_network_peerings_get",
      description: "Get a virtual network peering.",
      method: "GET",
      path: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringScope,
      handler: (input) =>
        run(peeringScope, input, (p): Promise<VirtualNetworkPeering> => client.getVirtualNetworkPeering(p)),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: "Create or update a virtual network peering.",
      method: "PUT",
      path: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: peeringScope.extend({ body: jsonObject }).strict(),
      handler: (input) =>
        run(peeringScope.extend({ body: jsonObject }).strict(), input, (p): Promise<VirtualNetworkPeering> =>
          client.createOrUpdateVirtualNetworkPeering({ ...p, body: p.body as VirtualNetworkPeering })
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Delete a virtual network peering.",
      method: "DELETE",
      path: `${VNET_BASE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringScope,
      handler: (input) => run(peeringScope, input, (p): Promise<void> => client.deleteVirtualNetworkPeering(p)),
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
