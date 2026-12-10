/**
 * Semantic MCP server for the Azure Network Virtual Networks API (2018-02-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  VirtualNetworkClient,
  type IPAddressAvailabilityResult,
  type JsonObject,
  type Subnet,
  type SubnetListResult,
  type VirtualNetwork,
  type VirtualNetworkListResult,
  type VirtualNetworkListUsageResult,
  type VirtualNetworkPeering,
  type VirtualNetworkPeeringListResult,
} from "./client";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const apiVersionSchema = z
  .string()
  .optional()
  .describe("Client API version. Defaults to 2018-02-01.");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");

const virtualNetworkNameSchema = z.string().min(1).describe("The name of the virtual network.");

const subnetNameSchema = z.string().min(1).describe("The name of the subnet.");

const peeringNameSchema = z.string().min(1).describe("The name of the virtual network peering.");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags as a string-to-string map.");

const addressSpaceSchema = z.object({
  addressPrefixes: z.array(z.string()).optional().describe("Address blocks in CIDR notation."),
});

const dhcpOptionsSchema = z.object({
  dnsServers: z.array(z.string()).optional().describe("The list of DNS server IP addresses."),
});

const serviceEndpointSchema = z.object({
  service: z.string().optional().describe("The type of the endpoint service."),
  locations: z.array(z.string()).optional().describe("A list of locations."),
  provisioningState: z.string().optional(),
});

const subResourceSchema = z.object({
  id: z.string().optional().describe("Resource ID."),
});

const subnetPropertiesSchema = z.object({
  addressPrefix: z.string().optional().describe("The address prefix for the subnet."),
  networkSecurityGroup: subResourceSchema.optional(),
  routeTable: subResourceSchema.optional(),
  serviceEndpoints: z.array(serviceEndpointSchema).optional(),
  provisioningState: z.string().optional(),
});

const subnetSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  etag: z.string().optional(),
  properties: subnetPropertiesSchema.optional(),
});

const peeringPropertiesSchema = z.object({
  allowVirtualNetworkAccess: z.boolean().optional(),
  allowForwardedTraffic: z.boolean().optional(),
  allowGatewayTransit: z.boolean().optional(),
  useRemoteGateways: z.boolean().optional(),
  remoteVirtualNetwork: subResourceSchema.optional(),
  remoteAddressSpace: addressSpaceSchema.optional(),
  peeringState: z.enum(["Initiated", "Connected", "Disconnected"]).optional(),
  provisioningState: z.string().optional(),
});

const peeringSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  etag: z.string().optional(),
  properties: peeringPropertiesSchema.optional(),
});

const virtualNetworkPropertiesSchema = z.object({
  addressSpace: addressSpaceSchema.optional(),
  dhcpOptions: dhcpOptionsSchema.optional(),
  subnets: z.array(subnetSchema).optional(),
  virtualNetworkPeerings: z.array(peeringSchema).optional(),
  enableDdosProtection: z.boolean().optional(),
  enableVmProtection: z.boolean().optional(),
  ddosProtectionPlan: subResourceSchema.optional(),
  resourceGuid: z.string().optional(),
  provisioningState: z.string().optional(),
});

const virtualNetworkSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  location: z.string().optional(),
  tags: tagsSchema,
  etag: z.string().optional(),
  properties: virtualNetworkPropertiesSchema.optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: VirtualNetworkClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: VirtualNetworkClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: VirtualNetworkClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: VirtualNetworkClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): VirtualNetworkClient {
  if (sharedClient === null) {
    sharedClient = new VirtualNetworkClient();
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
    handler: (input: unknown, client?: VirtualNetworkClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const VNET_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";
const SUBNETS_PATH = `${VNET_PATH}/subnets`;
const PEERINGS_PATH = `${VNET_PATH}/virtualNetworkPeerings`;

/**
 * Every MCP tool exposed by this server, one per OpenAPI operation.
 */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "virtualNetworksListAll",
    description: "Gets all virtual networks in a subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      apiVersion: apiVersionSchema,
    }),
    handler: (input, client) => client.virtualNetworksListAll(input) as Promise<VirtualNetworkListResult>,
  }),
  defineTool({
    name: "virtualNetworksList",
    description: "Gets all virtual networks in a resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      apiVersion: apiVersionSchema,
    }),
    handler: (input, client) => client.virtualNetworksList(input) as Promise<VirtualNetworkListResult>,
  }),
  defineTool({
    name: "virtualNetworksDelete",
    description: "Deletes the specified virtual network.",
    method: "DELETE",
    path: VNET_PATH,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      apiVersion: apiVersionSchema,
    }),
    handler: (input, client) => client.virtualNetworksDelete(input),
  }),
  defineTool({
    name: "virtualNetworksGet",
    description: "Gets the specified virtual network by resource group.",
    method: "GET",
    path: VNET_PATH,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      apiVersion: apiVersionSchema,
      expand: z.string().optional().describe("Expands referenced resources."),
    }),
    handler: (input, client) => client.virtualNetworksGet(input) as Promise<VirtualNetwork>,
  }),
  defineTool({
    name: "virtualNetworksUpdateTags",
    description: "Updates a virtual network tags.",
    method: "PATCH",
    path: VNET_PATH,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      apiVersion: apiVersionSchema,
      tags: tagsSchema,
    }),
    handler: (input, client) =>
      client.virtualNetworksUpdateTags({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        virtualNetworkName: input.virtualNetworkName,
        apiVersion: input.apiVersion,
        body: { tags: input.tags },
      }) as Promise<VirtualNetwork>,
  }),
  defineTool({
    name: "virtualNetworksCreateOrUpdate",
    description: "Creates or updates a virtual network in the specified resource group.",
    method: "PUT",
    path: VNET_PATH,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      apiVersion: apiVersionSchema,
      body: virtualNetworkSchema.describe("Parameters supplied to the create or update operation."),
    }),
    handler: (input, client) => client.virtualNetworksCreateOrUpdate(input) as Promise<VirtualNetwork>,
  }),
  defineTool({
    name: "virtualNetworksCheckIpAddressAvailability",
    description: "Checks whether a private IP address is available for use.",
    method: "GET",
    path: `${VNET_PATH}/CheckIPAddressAvailability`,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      apiVersion: apiVersionSchema,
      ipAddress: z.string().optional().describe("The private IP address to be verified."),
    }),
    handler: (input, client) =>
      client.virtualNetworksCheckIpAddressAvailability(input) as Promise<IPAddressAvailabilityResult>,
  }),
  defineTool({
    name: "subnetsList",
    description: "Gets all subnets in a virtual network.",
    method: "GET",
    path: SUBNETS_PATH,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      apiVersion: apiVersionSchema,
    }),
    handler: (input, client) => client.subnetsList(input) as Promise<SubnetListResult>,
  }),
  defineTool({
    name: "subnetsDelete",
    description: "Deletes the specified subnet.",
    method: "DELETE",
    path: `${SUBNETS_PATH}/{subnetName}`,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      subnetName: subnetNameSchema,
      apiVersion: apiVersionSchema,
    }),
    handler: (input, client) => client.subnetsDelete(input),
  }),
  defineTool({
    name: "subnetsGet",
    description: "Gets the specified subnet by virtual network and resource group.",
    method: "GET",
    path: `${SUBNETS_PATH}/{subnetName}`,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      subnetName: subnetNameSchema,
      apiVersion: apiVersionSchema,
      expand: z.string().optional().describe("Expands referenced resources."),
    }),
    handler: (input, client) => client.subnetsGet(input) as Promise<Subnet>,
  }),
  defineTool({
    name: "subnetsCreateOrUpdate",
    description: "Creates or updates a subnet in the specified virtual network.",
    method: "PUT",
    path: `${SUBNETS_PATH}/{subnetName}`,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      subnetName: subnetNameSchema,
      apiVersion: apiVersionSchema,
      body: subnetSchema.describe("Parameters supplied to the create or update subnet operation."),
    }),
    handler: (input, client) => client.subnetsCreateOrUpdate(input) as Promise<Subnet>,
  }),
  defineTool({
    name: "virtualNetworksListUsage",
    description: "Lists usage stats of a virtual network.",
    method: "GET",
    path: `${VNET_PATH}/usages`,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      apiVersion: apiVersionSchema,
    }),
    handler: (input, client) =>
      client.virtualNetworksListUsage(input) as Promise<VirtualNetworkListUsageResult>,
  }),
  defineTool({
    name: "virtualNetworkPeeringsList",
    description: "Gets all virtual network peerings in a virtual network.",
    method: "GET",
    path: PEERINGS_PATH,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      apiVersion: apiVersionSchema,
    }),
    handler: (input, client) =>
      client.virtualNetworkPeeringsList(input) as Promise<VirtualNetworkPeeringListResult>,
  }),
  defineTool({
    name: "virtualNetworkPeeringsDelete",
    description: "Deletes the specified virtual network peering.",
    method: "DELETE",
    path: `${PEERINGS_PATH}/{virtualNetworkPeeringName}`,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      virtualNetworkPeeringName: peeringNameSchema,
      apiVersion: apiVersionSchema,
    }),
    handler: (input, client) => client.virtualNetworkPeeringsDelete(input),
  }),
  defineTool({
    name: "virtualNetworkPeeringsGet",
    description: "Gets the specified virtual network peering.",
    method: "GET",
    path: `${PEERINGS_PATH}/{virtualNetworkPeeringName}`,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      virtualNetworkPeeringName: peeringNameSchema,
      apiVersion: apiVersionSchema,
    }),
    handler: (input, client) => client.virtualNetworkPeeringsGet(input) as Promise<VirtualNetworkPeering>,
  }),
  defineTool({
    name: "virtualNetworkPeeringsCreateOrUpdate",
    description: "Creates or updates a peering in the specified virtual network.",
    method: "PUT",
    path: `${PEERINGS_PATH}/{virtualNetworkPeeringName}`,
    inputSchema: z.object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      virtualNetworkName: virtualNetworkNameSchema,
      virtualNetworkPeeringName: peeringNameSchema,
      apiVersion: apiVersionSchema,
      body: peeringSchema.describe("Parameters supplied to the create or update peering operation."),
    }),
    handler: (input, client) =>
      client.virtualNetworkPeeringsCreateOrUpdate(input) as Promise<VirtualNetworkPeering>,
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
  client?: VirtualNetworkClient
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
