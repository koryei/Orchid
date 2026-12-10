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

/** Semantic MCP server exposing every operation of the Virtual Network RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const VNET = `${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`;
const PEERING = `${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-10-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const virtualNetworkNameSchema = z.string().min(1).describe("The name of the virtual network");

const subnetNameSchema = z.string().min(1).describe("The name of the subnet");

const peeringNameSchema = z.string().min(1).describe("The name of the virtual network peering");

const expandSchema = z.string().min(1).optional().describe("Expands referenced resources");

const tagsSchema = z.record(z.string()).describe("Resource tags as a string-to-string map");

const subResourceSchema = z
  .object({ id: z.string().optional() })
  .describe("Reference to another sub-resource by ARM resource id");

const addressSpaceSchema = z
  .object({ addressPrefixes: z.array(z.string()).optional() })
  .describe("Address blocks reserved for this virtual network in CIDR notation");

const subnetPropertiesSchema = z
  .object({
    addressPrefix: z.string().optional(),
    addressPrefixes: z.array(z.string()).optional(),
    delegations: z
      .array(
        z.object({
          id: z.string().optional(),
          name: z.string().optional(),
          properties: z
            .object({
              actions: z.array(z.string()).optional(),
              provisioningState: z.string().optional(),
              serviceName: z.string().optional(),
            })
            .optional(),
        })
      )
      .optional(),
    networkSecurityGroup: subResourceSchema.optional(),
    provisioningState: z.string().optional(),
    routeTable: subResourceSchema.optional(),
    serviceEndpointPolicies: z.array(subResourceSchema).optional(),
    serviceEndpoints: z
      .array(
        z.object({
          locations: z.array(z.string()).optional(),
          provisioningState: z.string().optional(),
          service: z.string().optional(),
        })
      )
      .optional(),
  })
  .describe("Properties of the subnet");

const subnetSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: subnetPropertiesSchema.optional(),
  })
  .describe("Subnet in a virtual network resource");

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
  .describe("Properties of the virtual network peering");

const peeringSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .describe("Peerings in a virtual network resource");

const virtualNetworkSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        addressSpace: addressSpaceSchema.optional(),
        dhcpOptions: z.object({ dnsServers: z.array(z.string()).optional() }).optional(),
        ddosProtectionPlan: subResourceSchema.optional(),
        enableDdosProtection: z.boolean().optional(),
        enableVmProtection: z.boolean().optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        subnets: z.array(subnetSchema).optional(),
        virtualNetworkPeerings: z.array(peeringSchema).optional(),
      })
      .optional(),
  })
  .describe("Virtual Network resource");

const listAllSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const collectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    body: virtualNetworkSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    body: z.object({ tags: tagsSchema.optional() }).describe("Tags object for patch operations"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkIpSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    ipAddress: z.string().min(1).describe("The private IP address to be verified"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    body: subnetSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringParamsSchema = z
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
    body: peeringSchema,
    apiVersion: apiVersionSchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_networks_list_all",
      description:
        `Gets all virtual networks in a subscription from GET ${SUBSCRIPTION}` +
        "/providers/Microsoft.Network/virtualNetworks.",
      method: "GET",
      path: `${SUBSCRIPTION}/providers/Microsoft.Network/virtualNetworks`,
      operationId: "VirtualNetworks_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(
          listAllSchema,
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
      description:
        "Gets all virtual networks in a resource group from GET " +
        `${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks.`,
      method: "GET",
      path: `${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks`,
      operationId: "VirtualNetworks_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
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
      description: `Gets the specified virtual network by resource group from GET ${VNET}.`,
      method: "GET",
      path: VNET,
      operationId: "VirtualNetworks_Get",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(
          vnetSchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.virtualNetworksGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              expand: parsed.expand,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description:
        `Creates or updates a virtual network in the specified resource group from PUT ${VNET}. ` +
        "This is a long-running operation.",
      method: "PUT",
      path: VNET,
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: vnetBodySchema,
      handler: (input) =>
        run(
          vnetBodySchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.virtualNetworksCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_networks_update_tags",
      description:
        `Updates a virtual network tags from PATCH ${VNET}. This is a long-running operation.`,
      method: "PATCH",
      path: VNET,
      operationId: "VirtualNetworks_UpdateTags",
      inputSchema: vnetTagsSchema,
      handler: (input) =>
        run(
          vnetTagsSchema,
          input,
          async (parsed): Promise<VirtualNetwork> =>
            client.virtualNetworksUpdateTags({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_networks_delete",
      description:
        `Deletes the specified virtual network from DELETE ${VNET}. This is a long-running operation.`,
      method: "DELETE",
      path: VNET,
      operationId: "VirtualNetworks_Delete",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, async (parsed): Promise<null> => {
          await client.virtualNetworksDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description:
        "Checks whether a private IP address is available for use from GET " +
        `${VNET}/CheckIPAddressAvailability.`,
      method: "GET",
      path: `${VNET}/CheckIPAddressAvailability`,
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: checkIpSchema,
      handler: (input) =>
        run(
          checkIpSchema,
          input,
          async (parsed): Promise<IPAddressAvailabilityResult> =>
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
      name: "virtual_networks_list_usage",
      description: `Lists usage stats for a virtual network from GET ${VNET}/usages.`,
      method: "GET",
      path: `${VNET}/usages`,
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(
          collectionSchema,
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
      description: `Gets all subnets in a virtual network from GET ${VNET}/subnets.`,
      method: "GET",
      path: `${VNET}/subnets`,
      operationId: "Subnets_List",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(
          collectionSchema,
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
      description:
        `Gets the specified subnet by virtual network and resource group from GET ` +
        `${VNET}/subnets/{subnetName}.`,
      method: "GET",
      path: `${VNET}/subnets/{subnetName}`,
      operationId: "Subnets_Get",
      inputSchema: subnetParamsSchema,
      handler: (input) =>
        run(
          subnetParamsSchema,
          input,
          async (parsed): Promise<Subnet> =>
            client.subnetsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              expand: parsed.expand,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "subnets_create_or_update",
      description:
        `Creates or updates a subnet in the specified virtual network from PUT ` +
        `${VNET}/subnets/{subnetName}. This is a long-running operation.`,
      method: "PUT",
      path: `${VNET}/subnets/{subnetName}`,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: subnetBodySchema,
      handler: (input) =>
        run(
          subnetBodySchema,
          input,
          async (parsed): Promise<Subnet> =>
            client.subnetsCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "subnets_delete",
      description:
        `Deletes the specified subnet from DELETE ${VNET}/subnets/{subnetName}. ` +
        "This is a long-running operation.",
      method: "DELETE",
      path: `${VNET}/subnets/{subnetName}`,
      operationId: "Subnets_Delete",
      inputSchema: subnetParamsSchema,
      handler: (input) =>
        run(subnetParamsSchema, input, async (parsed): Promise<null> => {
          await client.subnetsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            subnetName: parsed.subnetName,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "virtual_network_peerings_list",
      description:
        "Gets all virtual network peerings in a virtual network from GET " +
        `${VNET}/virtualNetworkPeerings.`,
      method: "GET",
      path: `${VNET}/virtualNetworkPeerings`,
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(
          collectionSchema,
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
      description: `Gets the specified virtual network peering from GET ${PEERING}.`,
      method: "GET",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringParamsSchema,
      handler: (input) =>
        run(
          peeringParamsSchema,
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
      description:
        `Creates or updates a peering in the specified virtual network from PUT ${PEERING}. ` +
        "This is a long-running operation.",
      method: "PUT",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: peeringBodySchema,
      handler: (input) =>
        run(
          peeringBodySchema,
          input,
          async (parsed): Promise<VirtualNetworkPeering> =>
            client.virtualNetworkPeeringsCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_network_peerings_delete",
      description:
        `Deletes the specified virtual network peering from DELETE ${PEERING}. ` +
        "This is a long-running operation.",
      method: "DELETE",
      path: PEERING,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringParamsSchema,
      handler: (input) =>
        run(peeringParamsSchema, input, async (parsed): Promise<null> => {
          await client.virtualNetworkPeeringsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkName: parsed.virtualNetworkName,
            virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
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
