import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Virtual Networks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_VNETS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks";
const GROUP_VNETS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const VNET =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";
const VNET_IP_CHECK = `${VNET}/CheckIPAddressAvailability`;
const VNET_SUBNETS = `${VNET}/subnets`;
const SUBNET = `${VNET_SUBNETS}/{subnetName}`;
const VNET_USAGES = `${VNET}/usages`;
const VNET_PEERINGS = `${VNET}/virtualNetworkPeerings`;
const PEERING = `${VNET_PEERINGS}/{virtualNetworkPeeringName}`;

const jsonValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ])
);

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const virtualNetworkNameSchema = z
  .string()
  .min(1)
  .describe("The name of the virtual network");

const subnetNameSchema = z.string().min(1).describe("The name of the subnet");

const peeringNameSchema = z.string().min(1).describe("The name of the virtual network peering");

const expandSchema = z
  .string()
  .optional()
  .describe("Expands referenced resources");

const ipAddressSchema = z
  .string()
  .optional()
  .describe("The private IP address to be verified");

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetExpandSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    apiVersion: apiVersionSchema,
    $expand: expandSchema,
  })
  .strict();

const vnetIpCheckSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    apiVersion: apiVersionSchema,
    ipAddress: ipAddressSchema,
  })
  .strict();

const vnetBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .record(z.string(), jsonValueSchema)
      .describe("Parameters supplied to the create or update virtual network operation"),
  })
  .strict();

const vnetTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    apiVersion: apiVersionSchema,
    tags: z.record(z.string(), z.string()).describe("Resource tags to apply"),
  })
  .strict();

const subnetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetExpandSchema = subnetSchema
  .extend({
    $expand: expandSchema,
  })
  .strict();

const subnetBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    apiVersion: apiVersionSchema,
    body: z.record(z.string(), jsonValueSchema).describe("Parameters supplied to the subnet operation"),
  })
  .strict();

const peeringSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    virtualNetworkPeeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    virtualNetworkPeeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .record(z.string(), jsonValueSchema)
      .describe("Parameters supplied to the create or update peering operation"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

function asVirtualNetwork(body: Record<string, unknown>): VirtualNetwork {
  return body as VirtualNetwork;
}

function asSubnet(body: Record<string, unknown>): Subnet {
  return body as Subnet;
}

function asPeering(body: Record<string, unknown>): VirtualNetworkPeering {
  return body as VirtualNetworkPeering;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_networks_list_all",
      description: `Gets all virtual networks in a subscription. GET ${SUBSCRIPTION_VNETS}`,
      method: "GET",
      path: SUBSCRIPTION_VNETS,
      operationId: "VirtualNetworks_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<VirtualNetworkListResult> =>
            client.virtualNetworksListAll({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_networks_list",
      description: `Gets all virtual networks in a resource group. GET ${GROUP_VNETS}`,
      method: "GET",
      path: GROUP_VNETS,
      operationId: "VirtualNetworks_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<VirtualNetworkListResult> =>
            client.virtualNetworksList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_networks_get",
      description: `Gets the specified virtual network by resource group. GET ${VNET}`,
      method: "GET",
      path: VNET,
      operationId: "VirtualNetworks_Get",
      inputSchema: vnetExpandSchema,
      handler: (input) =>
        run(
          vnetExpandSchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.virtualNetworksGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
              $expand: parsed.$expand,
            })
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: `Creates or updates a virtual network in the specified resource group. PUT ${VNET}`,
      method: "PUT",
      path: VNET,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: vnetBodySchema,
      handler: (input) =>
        run(
          vnetBodySchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.virtualNetworksCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                apiVersion: parsed.apiVersion,
              },
              asVirtualNetwork(parsed.body)
            )
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: `Updates a virtual network tags. PATCH ${VNET}`,
      method: "PATCH",
      path: VNET,
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: vnetTagsSchema,
      handler: (input) =>
        run(
          vnetTagsSchema,
          input,
          async (parsed): Promise<VirtualNetwork> => {
            const body: TagsObject = { tags: parsed.tags };
            return client.virtualNetworksUpdateTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                apiVersion: parsed.apiVersion,
              },
              body
            );
          }
        ),
    },
    {
      name: "virtual_networks_delete",
      description: `Deletes the specified virtual network. DELETE ${VNET}`,
      method: "DELETE",
      path: VNET,
      operationId: "VirtualNetworks_Delete",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, async (parsed): Promise<void> =>
          client.virtualNetworksDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: `Checks whether a private IP address is available for use. GET ${VNET_IP_CHECK}`,
      method: "GET",
      path: VNET_IP_CHECK,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: vnetIpCheckSchema,
      handler: (input) =>
        run(
          vnetIpCheckSchema,
          input,
          async (parsed): Promise<IPAddressAvailabilityResult> =>
            client.virtualNetworksCheckIpAddressAvailability({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
              ipAddress: parsed.ipAddress,
            })
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: `Lists usage stats. GET ${VNET_USAGES}`,
      method: "GET",
      path: VNET_USAGES,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(
          vnetSchema,
          input,
          async (parsed): Promise<VirtualNetworkListUsageResult> =>
            client.virtualNetworksListUsage({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "subnets_list",
      description: `Gets all subnets in a virtual network. GET ${VNET_SUBNETS}`,
      method: "GET",
      path: VNET_SUBNETS,
      operationId: "Subnets_List",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(
          vnetSchema,
          input,
          async (parsed): Promise<SubnetListResult> =>
            client.subnetsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "subnets_get",
      description: `Gets the specified subnet by virtual network and resource group. GET ${SUBNET}`,
      method: "GET",
      path: SUBNET,
      operationId: "Subnets_Get",
      inputSchema: subnetExpandSchema,
      handler: (input) =>
        run(
          subnetExpandSchema,
          input,
          async (parsed): Promise<Subnet> =>
            client.subnetsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              apiVersion: parsed.apiVersion,
              $expand: parsed.$expand,
            })
        ),
    },
    {
      name: "subnets_create_or_update",
      description: `Creates or updates a subnet in the specified virtual network. PUT ${SUBNET}`,
      method: "PUT",
      path: SUBNET,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: subnetBodySchema,
      handler: (input) =>
        run(
          subnetBodySchema,
          input,
          async (parsed): Promise<Subnet> =>
            client.subnetsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                subnetName: parsed.subnetName,
                apiVersion: parsed.apiVersion,
              },
              asSubnet(parsed.body)
            )
        ),
    },
    {
      name: "subnets_delete",
      description: `Deletes the specified subnet. DELETE ${SUBNET}`,
      method: "DELETE",
      path: SUBNET,
      operationId: "Subnets_Delete",
      inputSchema: subnetSchema,
      handler: (input) =>
        run(subnetSchema, input, async (parsed): Promise<void> =>
          client.subnetsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: `Gets all virtual network peerings in a virtual network. GET ${VNET_PEERINGS}`,
      method: "GET",
      path: VNET_PEERINGS,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(
          vnetSchema,
          input,
          async (parsed): Promise<VirtualNetworkPeeringListResult> =>
            client.virtualNetworkPeeringsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_network_peerings_get",
      description: `Gets the specified virtual network peering. GET ${PEERING}`,
      method: "GET",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(
          peeringSchema,
          input,
          async (parsed): Promise<VirtualNetworkPeering> =>
            client.virtualNetworkPeeringsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_network_peerings_create_or_update",
      description: `Creates or updates a peering in the specified virtual network. PUT ${PEERING}`,
      method: "PUT",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: peeringBodySchema,
      handler: (input) =>
        run(
          peeringBodySchema,
          input,
          async (parsed): Promise<VirtualNetworkPeering> =>
            client.virtualNetworkPeeringsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkName: parsed.virtualNetworkName,
                virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
                apiVersion: parsed.apiVersion,
              },
              asPeering(parsed.body)
            )
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: `Deletes the specified virtual network peering. DELETE ${PEERING}`,
      method: "DELETE",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<void> =>
          client.virtualNetworkPeeringsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            apiVersion: parsed.apiVersion,
          })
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
