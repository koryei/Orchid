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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const VNETS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const VNET = `${VNETS}/{virtualNetworkName}`;
const SUBNET = `${VNET}/subnets/{subnetName}`;
const PEERING = `${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-11-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const virtualNetworkNameSchema = z.string().min(1).describe("The name of the virtual network");

const subnetNameSchema = z.string().min(1).describe("The name of the subnet");

const peeringNameSchema = z.string().min(1).describe("The name of the virtual network peering");

const expandSchema = z.string().min(1).optional().describe("Expands referenced resources");

const subscriptionParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetGetParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    $expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetGetParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    $expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    virtualNetworkPeeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkIpParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    ipAddress: z.string().min(1).describe("The private IP address to be verified"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Resource tags");

const virtualNetworkBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema.optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .passthrough()
  .describe("Virtual Network resource payload");

const subnetBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .passthrough()
  .describe("Subnet payload");

const peeringBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .passthrough()
  .describe("Virtual network peering payload");

const tagsBody = z
  .object({ tags: tagsSchema.optional() })
  .strict()
  .describe("Tags object for patch operations");

const vnetWithBody = vnetParams.extend({ body: virtualNetworkBody }).strict();
const vnetWithTagsBody = vnetParams.extend({ body: tagsBody }).strict();
const subnetWithBody = subnetParams.extend({ body: subnetBody }).strict();
const peeringWithBody = peeringParams.extend({ body: peeringBody }).strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_networks_list_all",
      description:
        "Gets all virtual networks in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: subscriptionParams,
      handler: (input) =>
        run(subscriptionParams, input, (parsed): Promise<VirtualNetworkListResult> =>
          client.virtualNetworksListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_list",
      description: `Gets all virtual networks in a resource group from GET ${VNETS}.`,
      method: "GET",
      path: VNETS,
      operationId: "VirtualNetworks_List",
      inputSchema: resourceGroupParams,
      handler: (input) =>
        run(resourceGroupParams, input, (parsed): Promise<VirtualNetworkListResult> =>
          client.virtualNetworksList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_get",
      description: `Gets the specified virtual network by resource group from GET ${VNET}.`,
      method: "GET",
      path: VNET,
      operationId: "VirtualNetworks_Get",
      inputSchema: vnetGetParams,
      handler: (input) =>
        run(vnetGetParams, input, (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            $expand: parsed.$expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: `Creates or updates a virtual network in the specified resource group from PUT ${VNET}.`,
      method: "PUT",
      path: VNET,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: vnetWithBody,
      handler: (input) =>
        run(vnetWithBody, input, (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as VirtualNetwork
          )
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description: `Updates a virtual network tags from PATCH ${VNET}.`,
      method: "PATCH",
      path: VNET,
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: vnetWithTagsBody,
      handler: (input) =>
        run(vnetWithTagsBody, input, (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "virtual_networks_delete",
      description: `Deletes the specified virtual network from DELETE ${VNET}.`,
      method: "DELETE",
      path: VNET,
      operationId: "VirtualNetworks_Delete",
      inputSchema: vnetParams,
      handler: (input) =>
        run(vnetParams, input, (parsed): Promise<void> =>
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
      description: `Checks whether a private IP address is available for use from GET ${VNET}/CheckIPAddressAvailability.`,
      method: "GET",
      path: `${VNET}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: checkIpParams,
      handler: (input) =>
        run(checkIpParams, input, (parsed): Promise<IPAddressAvailabilityResult> =>
          client.virtualNetworksCheckIPAddressAvailability({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            ipAddress: parsed.ipAddress,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subnets_list",
      description: `Gets all subnets in a virtual network from GET ${VNET}/subnets.`,
      method: "GET",
      path: `${VNET}/subnets`,
      operationId: "Subnets_List",
      inputSchema: vnetParams,
      handler: (input) =>
        run(vnetParams, input, (parsed): Promise<SubnetListResult> =>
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
      description: `Gets the specified subnet by virtual network and resource group from GET ${SUBNET}.`,
      method: "GET",
      path: SUBNET,
      operationId: "Subnets_Get",
      inputSchema: subnetGetParams,
      handler: (input) =>
        run(subnetGetParams, input, (parsed): Promise<Subnet> =>
          client.subnetsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            $expand: parsed.$expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subnets_create_or_update",
      description: `Creates or updates a subnet in the specified virtual network from PUT ${SUBNET}.`,
      method: "PUT",
      path: SUBNET,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: subnetWithBody,
      handler: (input) =>
        run(subnetWithBody, input, (parsed): Promise<Subnet> =>
          client.subnetsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Subnet
          )
        ),
    },
    {
      name: "subnets_delete",
      description: `Deletes the specified subnet from DELETE ${SUBNET}.`,
      method: "DELETE",
      path: SUBNET,
      operationId: "Subnets_Delete",
      inputSchema: subnetParams,
      handler: (input) =>
        run(subnetParams, input, (parsed): Promise<void> =>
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
      name: "virtual_networks_list_usage",
      description: `Lists usage stats from GET ${VNET}/usages.`,
      method: "GET",
      path: `${VNET}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: vnetParams,
      handler: (input) =>
        run(vnetParams, input, (parsed): Promise<VirtualNetworkListUsageResult> =>
          client.virtualNetworksListUsage({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "virtual_network_peerings_list",
      description: `Gets all virtual network peerings in a virtual network from GET ${VNET}/virtualNetworkPeerings.`,
      method: "GET",
      path: `${VNET}/virtualNetworkPeerings`,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: vnetParams,
      handler: (input) =>
        run(vnetParams, input, (parsed): Promise<VirtualNetworkPeeringListResult> =>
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
      description: `Gets the specified virtual network peering from GET ${PEERING}.`,
      method: "GET",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringParams,
      handler: (input) =>
        run(peeringParams, input, (parsed): Promise<VirtualNetworkPeering> =>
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
      description: `Creates or updates a peering in the specified virtual network from PUT ${PEERING}.`,
      method: "PUT",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: peeringWithBody,
      handler: (input) =>
        run(peeringWithBody, input, (parsed): Promise<VirtualNetworkPeering> =>
          client.virtualNetworkPeeringsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as VirtualNetworkPeering
          )
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description: `Deletes the specified virtual network peering from DELETE ${PEERING}.`,
      method: "DELETE",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringParams,
      handler: (input) =>
        run(peeringParams, input, (parsed): Promise<void> =>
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
