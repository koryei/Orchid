import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type IPAddressAvailabilityResult,
  type Subnet,
  type SubnetListResult,
  type TagsObject,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_VNETS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks";
const RESOURCE_GROUP_VNETS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const VIRTUAL_NETWORK = `${RESOURCE_GROUP_VNETS}/{virtualNetworkName}`;
const SUBNET = `${VIRTUAL_NETWORK}/subnets/{subnetName}`;
const PEERING = `${VIRTUAL_NETWORK}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-04-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const virtualNetworkNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[-\w.]+$/)
  .describe("The name of the virtual network");

const subnetNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.]+$/)
  .describe("The name of the subnet");

const peeringNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.]+$/)
  .describe("The name of the virtual network peering");

const expandSchema = z.string().min(1).optional().describe("Expands referenced resources");

const tagsSchema = z.record(z.string()).describe("Resource tags as key-value pairs");

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
  })
  .strict();

const addressSpaceSchema = z
  .object({
    addressPrefixes: z.array(z.string()).optional().describe("A list of address blocks in CIDR notation"),
  })
  .strict();

const dhcpOptionsSchema = z
  .object({
    dnsServers: z.array(z.string()).optional().describe("The list of DNS servers IP addresses"),
  })
  .strict();

const serviceEndpointSchema = z
  .object({
    locations: z.array(z.string()).optional(),
    provisioningState: z.string().optional(),
    service: z.string().optional().describe("The type of the endpoint service"),
  })
  .strict();

const subnetPropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The address prefix for the subnet"),
    networkSecurityGroup: subResourceSchema.optional(),
    routeTable: subResourceSchema.optional(),
    provisioningState: z.string().optional(),
    serviceEndpoints: z.array(serviceEndpointSchema).optional(),
  })
  .strict();

const subnetSchema = z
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
    peeringState: z.enum(["Initiated", "Connected", "Disconnected"]).optional(),
    provisioningState: z.string().optional(),
    remoteAddressSpace: addressSpaceSchema.optional(),
    remoteVirtualNetwork: subResourceSchema.optional(),
    useRemoteGateways: z.boolean().optional(),
  })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const virtualNetworkPropertiesSchema = z
  .object({
    addressSpace: addressSpaceSchema.optional(),
    ddosProtectionPlan: subResourceSchema.optional(),
    dhcpOptions: dhcpOptionsSchema.optional(),
    enableDdosProtection: z.boolean().optional(),
    enableVmProtection: z.boolean().optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    subnets: z.array(subnetSchema).optional(),
    virtualNetworkPeerings: z.array(peeringSchema).optional(),
  })
  .strict();

const virtualNetworkSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    properties: virtualNetworkPropertiesSchema.optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const virtualNetworkInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const virtualNetworkExpandSchema = virtualNetworkInputSchema
  .extend({ expand: expandSchema })
  .strict();

const updateTagsInputSchema = virtualNetworkInputSchema.extend({ tags: tagsSchema }).strict();

const checkAvailabilityInputSchema = virtualNetworkInputSchema
  .extend({ ipAddress: z.string().min(1).optional().describe("The private IP address to be verified") })
  .strict();

const createVirtualNetworkInputSchema = virtualNetworkInputSchema
  .extend({ virtualNetwork: virtualNetworkSchema })
  .strict();

const subnetInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetExpandSchema = subnetInputSchema.extend({ expand: expandSchema }).strict();

const createSubnetInputSchema = subnetInputSchema.extend({ subnet: subnetSchema }).strict();

const peeringInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    virtualNetworkPeeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createPeeringInputSchema = peeringInputSchema.extend({ peering: peeringSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      description: "Gets all virtual networks in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_VNETS,
      operationId: "VirtualNetworks_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<VirtualNetworkListResult> =>
          client.listAllVirtualNetworks({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_networks_list",
      description: "Gets all virtual networks in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_VNETS,
      operationId: "VirtualNetworks_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<VirtualNetworkListResult> =>
          client.listVirtualNetworks(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network (long running operation).",
      method: "DELETE",
      path: VIRTUAL_NETWORK,
      operationId: "VirtualNetworks_Delete",
      inputSchema: virtualNetworkInputSchema,
      handler: (input) =>
        run(virtualNetworkInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteVirtualNetwork(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: VIRTUAL_NETWORK,
      operationId: "VirtualNetworks_Get",
      inputSchema: virtualNetworkExpandSchema,
      handler: (input) =>
        run(virtualNetworkExpandSchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.getVirtualNetwork(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
          )
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: "Updates virtual network tags (long running operation).",
      method: "PATCH",
      path: VIRTUAL_NETWORK,
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: updateTagsInputSchema,
      handler: (input) =>
        run(updateTagsInputSchema, input, async (parsed): Promise<VirtualNetwork> => {
          const body: TagsObject = { tags: parsed.tags };
          return client.updateVirtualNetworkTags(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Creates or updates a virtual network in the specified resource group (long running operation).",
      method: "PUT",
      path: VIRTUAL_NETWORK,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: createVirtualNetworkInputSchema,
      handler: (input) =>
        run(createVirtualNetworkInputSchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.createOrUpdateVirtualNetwork(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            parsed.virtualNetwork,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: "Checks whether a private IP address is available for use.",
      method: "GET",
      path: `${VIRTUAL_NETWORK}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: checkAvailabilityInputSchema,
      handler: (input) =>
        run(checkAvailabilityInputSchema, input, async (parsed): Promise<IPAddressAvailabilityResult> =>
          client.checkIPAddressAvailability(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            parsed.ipAddress,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subnets_list",
      description: "Gets all subnets in a virtual network.",
      method: "GET",
      path: `${VIRTUAL_NETWORK}/subnets`,
      operationId: "Subnets_List",
      inputSchema: virtualNetworkInputSchema,
      handler: (input) =>
        run(virtualNetworkInputSchema, input, async (parsed): Promise<SubnetListResult> =>
          client.listSubnets(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subnets_delete",
      description: "Deletes the specified subnet (long running operation).",
      method: "DELETE",
      path: SUBNET,
      operationId: "Subnets_Delete",
      inputSchema: subnetInputSchema,
      handler: (input) =>
        run(subnetInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteSubnet(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: SUBNET,
      operationId: "Subnets_Get",
      inputSchema: subnetExpandSchema,
      handler: (input) =>
        run(subnetExpandSchema, input, async (parsed): Promise<Subnet> =>
          client.getSubnet(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
            },
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
          )
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network (long running operation).",
      method: "PUT",
      path: SUBNET,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: createSubnetInputSchema,
      handler: (input) =>
        run(createSubnetInputSchema, input, async (parsed): Promise<Subnet> =>
          client.createOrUpdateSubnet(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
            },
            parsed.subnet,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: "Lists usage stats for a virtual network.",
      method: "GET",
      path: `${VIRTUAL_NETWORK}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: virtualNetworkInputSchema,
      handler: (input) =>
        run(virtualNetworkInputSchema, input, async (parsed): Promise<VirtualNetworkListUsageResult> =>
          client.listUsage(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: "Gets all virtual network peerings in a virtual network.",
      method: "GET",
      path: `${VIRTUAL_NETWORK}/virtualNetworkPeerings`,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: virtualNetworkInputSchema,
      handler: (input) =>
        run(virtualNetworkInputSchema, input, async (parsed): Promise<VirtualNetworkPeeringListResult> =>
          client.listPeerings(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Deletes the specified virtual network peering (long running operation).",
      method: "DELETE",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringInputSchema,
      handler: (input) =>
        run(peeringInputSchema, input, async (parsed): Promise<null> => {
          await client.deletePeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering.",
      method: "GET",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringInputSchema,
      handler: (input) =>
        run(peeringInputSchema, input, async (parsed): Promise<VirtualNetworkPeering> =>
          client.getPeering(
            {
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
      description: "Creates or updates a peering in the specified virtual network (long running operation).",
      method: "PUT",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: createPeeringInputSchema,
      handler: (input) =>
        run(createPeeringInputSchema, input, async (parsed): Promise<VirtualNetworkPeering> =>
          client.createOrUpdatePeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            },
            parsed.peering,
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
