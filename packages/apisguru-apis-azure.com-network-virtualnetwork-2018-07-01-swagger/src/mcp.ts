import { z } from "zod";
import {
  ApiError,
  VirtualNetworkClient,
  type IPAddressAvailabilityResult,
  type Subnet,
  type SubnetListResult,
  type VirtualNetwork,
  type VirtualNetworkListResult,
  type VirtualNetworkListUsageResult,
  type VirtualNetworkPeering,
  type VirtualNetworkPeeringListResult,
} from "./client.js";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2018-07-01-swagger";
const SERVER_VERSION = "0.1.0";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const virtualNetworkNameSchema = z.string().min(1).describe("The name of the virtual network.");
const subnetNameSchema = z.string().min(1).describe("The name of the subnet.");
const virtualNetworkPeeringNameSchema = z.string().min(1).describe("The name of the virtual network peering.");
const expandSchema = z.string().optional().describe("Expands referenced resources.");
const ipAddressSchema = z.string().optional().describe("The private IP address to be verified.");

const addressSpaceSchema = z
  .object({
    addressPrefixes: z
      .array(z.string())
      .optional()
      .describe("A list of address blocks reserved for this virtual network in CIDR notation."),
  })
  .strict();

const dhcpOptionsSchema = z
  .object({
    dnsServers: z.array(z.string()).optional().describe("The list of DNS servers IP addresses."),
  })
  .strict();

const subResourceSchema = z.object({ id: z.string().optional().describe("Resource ID.") }).strict();

const serviceEndpointSchema = z
  .object({
    locations: z.array(z.string()).optional().describe("A list of locations."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    service: z.string().optional().describe("The type of the endpoint service."),
  })
  .strict();

const subnetPropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The address prefix for the subnet."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    serviceEndpoints: z.array(serviceEndpointSchema).optional().describe("An array of service endpoints."),
  })
  .strict();

const subnetSchema: z.ZodType<Subnet> = z
  .object({
    etag: z
      .string()
      .optional()
      .describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    properties: subnetPropertiesSchema.optional().describe("Properties of the subnet."),
  })
  .strict();

const virtualNetworkPropertiesSchema = z
  .object({
    addressSpace: addressSpaceSchema.optional().describe("The address space of the virtual network."),
    dhcpOptions: dhcpOptionsSchema.optional().describe("The DHCP options of the virtual network."),
    enableDdosProtection: z.boolean().optional().describe("Indicates if DDoS protection is enabled."),
    enableVmProtection: z.boolean().optional().describe("Indicates if VM protection is enabled."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    resourceGuid: z.string().optional().describe("The resourceGuid property of the Virtual Network resource."),
    subnets: z.array(subnetSchema).optional().describe("A list of subnets in a Virtual Network."),
  })
  .strict();

const virtualNetworkSchema: z.ZodType<VirtualNetwork> = z
  .object({
    etag: z
      .string()
      .optional()
      .describe("Gets a unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: virtualNetworkPropertiesSchema.optional().describe("Properties of the virtual network."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const peeringPropertiesSchema = z
  .object({
    allowForwardedTraffic: z
      .boolean()
      .optional()
      .describe("Whether forwarded traffic from remote VMs is allowed."),
    allowGatewayTransit: z
      .boolean()
      .optional()
      .describe("If gateway links can be used in remote virtual networking."),
    allowVirtualNetworkAccess: z
      .boolean()
      .optional()
      .describe("Whether the VMs in the linked space can access the local space."),
    peeringState: z
      .enum(["Initiated", "Connected", "Disconnected"])
      .optional()
      .describe("The status of the virtual network peering."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    remoteAddressSpace: addressSpaceSchema
      .optional()
      .describe("The reference to the remote virtual network address space."),
    remoteVirtualNetwork: subResourceSchema
      .optional()
      .describe("The reference to the remote virtual network."),
    useRemoteGateways: z.boolean().optional().describe("If remote gateways can be used on this virtual network."),
  })
  .strict();

const peeringSchema: z.ZodType<VirtualNetworkPeering> = z
  .object({
    etag: z
      .string()
      .optional()
      .describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource that is unique within a resource group."),
    properties: peeringPropertiesSchema.optional().describe("Properties of the virtual network peering."),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const virtualNetworkKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
  })
  .strict();

const virtualNetworkWithExpandSchema = virtualNetworkKeySchema.extend({ expand: expandSchema }).strict();

const virtualNetworkWithTagsSchema = virtualNetworkKeySchema
  .extend({
    body: tagsObjectSchema.describe("Parameters supplied to update virtual network tags."),
  })
  .strict();

const virtualNetworkWithBodySchema = virtualNetworkKeySchema
  .extend({
    body: virtualNetworkSchema.describe("Parameters supplied to the create or update virtual network operation."),
  })
  .strict();

const checkIpAddressAvailabilitySchema = virtualNetworkKeySchema
  .extend({ ipAddress: ipAddressSchema })
  .strict();

const subnetKeySchema = virtualNetworkKeySchema.extend({ subnetName: subnetNameSchema }).strict();

const subnetWithExpandSchema = subnetKeySchema.extend({ expand: expandSchema }).strict();

const subnetWithBodySchema = subnetKeySchema
  .extend({
    body: subnetSchema.describe("Parameters supplied to the create or update subnet operation."),
  })
  .strict();

const peeringKeySchema = virtualNetworkKeySchema
  .extend({ virtualNetworkPeeringName: virtualNetworkPeeringNameSchema })
  .strict();

const peeringWithBodySchema = peeringKeySchema
  .extend({
    body: peeringSchema.describe(
      "Parameters supplied to the create or update virtual network peering operation."
    ),
  })
  .strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VirtualNetworkClient): readonly McpTool[] {
  return [
    {
      name: "virtual_networks_list_all",
      description: "Gets all virtual networks in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<VirtualNetworkListResult> =>
            client.listAllVirtualNetworks(parsed.subscriptionId)
        ),
    },
    {
      name: "virtual_networks_list",
      description: "Gets all virtual networks in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<VirtualNetworkListResult> =>
            client.listVirtualNetworks(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Delete",
      inputSchema: virtualNetworkKeySchema,
      handler: (input) =>
        run(virtualNetworkKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteVirtualNetwork(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.virtualNetworkName
          );
          return null;
        }),
    },
    {
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Get",
      inputSchema: virtualNetworkWithExpandSchema,
      handler: (input) =>
        run(
          virtualNetworkWithExpandSchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.getVirtualNetwork(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.virtualNetworkName,
              { expand: parsed.expand }
            )
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: "Updates a virtual network tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: virtualNetworkWithTagsSchema,
      handler: (input) =>
        run(
          virtualNetworkWithTagsSchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.updateVirtualNetworkTags(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.virtualNetworkName,
              parsed.body
            )
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Creates or updates a virtual network in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: virtualNetworkWithBodySchema,
      handler: (input) =>
        run(
          virtualNetworkWithBodySchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.createOrUpdateVirtualNetwork(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.virtualNetworkName,
              parsed.body
            )
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: "Checks whether a private IP address is available for use.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: checkIpAddressAvailabilitySchema,
      handler: (input) =>
        run(
          checkIpAddressAvailabilitySchema,
          input,
          async (parsed): Promise<IPAddressAvailabilityResult> =>
            client.checkIpAddressAvailability(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.virtualNetworkName,
              { ipAddress: parsed.ipAddress }
            )
        ),
    },
    {
      name: "subnets_list",
      description: "Gets all subnets in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
      operationId: "Subnets_List",
      inputSchema: virtualNetworkKeySchema,
      handler: (input) =>
        run(
          virtualNetworkKeySchema,
          input,
          async (parsed): Promise<SubnetListResult> =>
            client.listSubnets(parsed.subscriptionId, parsed.resourceGroupName, parsed.virtualNetworkName)
        ),
    },
    {
      name: "subnets_delete",
      description: "Deletes the specified subnet.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Delete",
      inputSchema: subnetKeySchema,
      handler: (input) =>
        run(subnetKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteSubnet(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.virtualNetworkName,
            parsed.subnetName
          );
          return null;
        }),
    },
    {
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Get",
      inputSchema: subnetWithExpandSchema,
      handler: (input) =>
        run(
          subnetWithExpandSchema,
          input,
          async (parsed): Promise<Subnet> =>
            client.getSubnet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.virtualNetworkName,
              parsed.subnetName,
              { expand: parsed.expand }
            )
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: subnetWithBodySchema,
      handler: (input) =>
        run(
          subnetWithBodySchema,
          input,
          async (parsed): Promise<Subnet> =>
            client.createOrUpdateSubnet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.virtualNetworkName,
              parsed.subnetName,
              parsed.body
            )
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: "Lists usage stats.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: virtualNetworkKeySchema,
      handler: (input) =>
        run(
          virtualNetworkKeySchema,
          input,
          async (parsed): Promise<VirtualNetworkListUsageResult> =>
            client.listVirtualNetworkUsage(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.virtualNetworkName
            )
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: "Gets all virtual network peerings in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: virtualNetworkKeySchema,
      handler: (input) =>
        run(
          virtualNetworkKeySchema,
          input,
          async (parsed): Promise<VirtualNetworkPeeringListResult> =>
            client.listVirtualNetworkPeerings(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.virtualNetworkName
            )
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Deletes the specified virtual network peering.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(peeringKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteVirtualNetworkPeering(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.virtualNetworkName,
            parsed.virtualNetworkPeeringName
          );
          return null;
        }),
    },
    {
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(
          peeringKeySchema,
          input,
          async (parsed): Promise<VirtualNetworkPeering> =>
            client.getVirtualNetworkPeering(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.virtualNetworkName,
              parsed.virtualNetworkPeeringName
            )
        ),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: "Creates or updates a peering in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: peeringWithBodySchema,
      handler: (input) =>
        run(
          peeringWithBodySchema,
          input,
          async (parsed): Promise<VirtualNetworkPeering> =>
            client.createOrUpdateVirtualNetworkPeering(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.virtualNetworkName,
              parsed.virtualNetworkPeeringName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VirtualNetworkClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VirtualNetworkClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VirtualNetworkClient());
