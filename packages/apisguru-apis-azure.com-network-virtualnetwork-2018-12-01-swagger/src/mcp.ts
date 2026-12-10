import { z } from "zod";
import {
  ApiError,
  VirtualNetworkClient,
  type IPAddressAvailabilityResult,
  type PrepareNetworkPoliciesRequest,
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

/** Semantic MCP server exposing every operation of the Virtual Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const virtualNetworkNameSchema = z.string().min(1).describe("The name of the virtual network.");
const subnetNameSchema = z.string().min(1).describe("The name of the subnet.");
const peeringNameSchema = z.string().min(1).describe("The name of the virtual network peering.");

const vnetPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
  })
  .strict();

const subnetPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
  })
  .strict();

const peeringPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    virtualNetworkPeeringName: peeringNameSchema,
  })
  .strict();

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const addressSpaceSchema = z
  .object({
    addressPrefixes: z
      .array(z.string())
      .optional()
      .describe("A list of address blocks in CIDR notation."),
  })
  .strict();

const dhcpOptionsSchema = z
  .object({
    dnsServers: z.array(z.string()).optional().describe("The list of DNS server IP addresses."),
  })
  .strict();

const subnetPropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The address prefix for the subnet."),
    addressPrefixes: z.array(z.string()).optional().describe("List of address prefixes."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    purpose: z.string().optional().describe("A read-only string identifying the intention of use."),
    serviceEndpoints: z
      .array(
        z
          .object({
            locations: z.array(z.string()).optional(),
            provisioningState: z.string().optional(),
            service: z.string().optional(),
          })
          .strict()
      )
      .optional()
      .describe("An array of service endpoints."),
  })
  .strict();

const subnetSchema: z.ZodType<Subnet> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    properties: subnetPropertiesSchema.optional().describe("Properties of the subnet."),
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
    remoteVirtualNetwork: z.object({ id: z.string().optional() }).strict().optional(),
    useRemoteGateways: z.boolean().optional(),
  })
  .strict();

const peeringSchema: z.ZodType<VirtualNetworkPeering> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    properties: peeringPropertiesSchema.optional().describe("Properties of the peering."),
  })
  .strict();

const virtualNetworkSchema: z.ZodType<VirtualNetwork> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    properties: z
      .object({
        addressSpace: addressSpaceSchema.optional(),
        dhcpOptions: dhcpOptionsSchema.optional(),
        enableDdosProtection: z.boolean().optional(),
        enableVmProtection: z.boolean().optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        subnets: z.array(subnetSchema).optional(),
      })
      .strict()
      .optional()
      .describe("Properties of the virtual network."),
  })
  .strict();

const prepareNetworkPoliciesSchema: z.ZodType<PrepareNetworkPoliciesRequest> = z
  .object({
    networkIntentPolicyConfigurations: z
      .array(
        z
          .object({
            networkIntentPolicyName: z.string().optional(),
            sourceNetworkIntentPolicy: z.object({}).passthrough().optional(),
          })
          .strict()
      )
      .optional()
      .describe("A list of NetworkIntentPolicyConfiguration."),
    resourceGroupName: z.string().optional().describe("Resource group storing the policy."),
    serviceName: z.string().optional().describe("The service the subnet is prepared for."),
  })
  .strict();

const listAllVirtualNetworksSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listVirtualNetworksSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const getVirtualNetworkSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();

const createVirtualNetworkSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    body: virtualNetworkSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const updateVirtualNetworkTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    body: tagsObjectSchema.describe("Parameters supplied to update virtual network tags."),
  })
  .strict();

const getSubnetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();

const createSubnetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    body: subnetSchema.describe("Parameters supplied to the create or update subnet operation."),
  })
  .strict();

const prepareNetworkPoliciesToolSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    body: prepareNetworkPoliciesSchema.describe("Parameters supplied to prepare the subnet."),
  })
  .strict();

const checkIpSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    ipAddress: z.string().min(1).describe("The private IP address to be verified."),
  })
  .strict();

const createPeeringSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    virtualNetworkPeeringName: peeringNameSchema,
    body: peeringSchema.describe("Parameters supplied to create or update the peering."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
      inputSchema: listAllVirtualNetworksSchema,
      handler: (input) =>
        run(
          listAllVirtualNetworksSchema,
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
      inputSchema: listVirtualNetworksSchema,
      handler: (input) =>
        run(
          listVirtualNetworksSchema,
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
      inputSchema: vnetPathSchema,
      handler: (input) =>
        run(vnetPathSchema, input, async (parsed): Promise<null> => {
          await client.deleteVirtualNetwork(parsed);
          return null;
        }),
    },
    {
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Get",
      inputSchema: getVirtualNetworkSchema,
      handler: (input) =>
        run(
          getVirtualNetworkSchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.getVirtualNetwork(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
              parsed.expand
            )
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: "Updates virtual network tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: updateVirtualNetworkTagsSchema,
      handler: (input) =>
        run(
          updateVirtualNetworkTagsSchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.updateVirtualNetworkTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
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
      inputSchema: createVirtualNetworkSchema,
      handler: (input) =>
        run(
          createVirtualNetworkSchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.createOrUpdateVirtualNetwork(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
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
      inputSchema: checkIpSchema,
      handler: (input) =>
        run(
          checkIpSchema,
          input,
          async (parsed): Promise<IPAddressAvailabilityResult> =>
            client.checkIPAddressAvailability(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
              },
              parsed.ipAddress
            )
        ),
    },
    {
      name: "subnets_list",
      description: "Gets all subnets in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
      operationId: "Subnets_List",
      inputSchema: vnetPathSchema,
      handler: (input) =>
        run(
          vnetPathSchema,
          input,
          async (parsed): Promise<SubnetListResult> => client.listSubnets(parsed)
        ),
    },
    {
      name: "subnets_delete",
      description: "Deletes the specified subnet.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Delete",
      inputSchema: subnetPathSchema,
      handler: (input) =>
        run(subnetPathSchema, input, async (parsed): Promise<null> => {
          await client.deleteSubnet(parsed);
          return null;
        }),
    },
    {
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_Get",
      inputSchema: getSubnetSchema,
      handler: (input) =>
        run(
          getSubnetSchema,
          input,
          async (parsed): Promise<Subnet> =>
            client.getSubnet(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
              },
              parsed.expand
            )
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: createSubnetSchema,
      handler: (input) =>
        run(
          createSubnetSchema,
          input,
          async (parsed): Promise<Subnet> =>
            client.createOrUpdateSubnet(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "subnets_prepare_network_policies",
      description: "Prepares a subnet by applying network intent policies.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/PrepareNetworkPolicies",
      operationId: "Subnets_PrepareNetworkPolicies",
      inputSchema: prepareNetworkPoliciesToolSchema,
      handler: (input) =>
        run(prepareNetworkPoliciesToolSchema, input, async (parsed): Promise<null> => {
          await client.prepareNetworkPolicies(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
            },
            parsed.body
          );
          return null;
        }),
    },
    {
      name: "virtual_networks_list_usage",
      description: "Lists usage stats for a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: vnetPathSchema,
      handler: (input) =>
        run(
          vnetPathSchema,
          input,
          async (parsed): Promise<VirtualNetworkListUsageResult> =>
            client.listVirtualNetworkUsage(parsed)
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: "Gets all virtual network peerings in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: vnetPathSchema,
      handler: (input) =>
        run(
          vnetPathSchema,
          input,
          async (parsed): Promise<VirtualNetworkPeeringListResult> =>
            client.listVirtualNetworkPeerings(parsed)
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: "Deletes the specified virtual network peering.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringPathSchema,
      handler: (input) =>
        run(peeringPathSchema, input, async (parsed): Promise<null> => {
          await client.deleteVirtualNetworkPeering(parsed);
          return null;
        }),
    },
    {
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringPathSchema,
      handler: (input) =>
        run(
          peeringPathSchema,
          input,
          async (parsed): Promise<VirtualNetworkPeering> =>
            client.getVirtualNetworkPeering(parsed)
        ),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: "Creates or updates a peering in the specified virtual network.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: createPeeringSchema,
      handler: (input) =>
        run(
          createPeeringSchema,
          input,
          async (parsed): Promise<VirtualNetworkPeering> =>
            client.createOrUpdateVirtualNetworkPeering(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
              },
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
