import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Virtual Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2017-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBNET_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}";
const PEERING_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const virtualNetworkNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the virtual network.");

const subnetNameSchema = z.string().min(1).max(80).describe("The name of the subnet.");

const peeringNameSchema = z.string().min(1).max(80).describe("The name of the virtual network peering.");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced resources.");

const ipAddressSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The private IP address to be verified.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-08-01).");

const resourceReferenceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
  })
  .strict();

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
    dnsServers: z.array(z.string()).optional().describe("The list of DNS server IP addresses."),
  })
  .strict();

const serviceEndpointSchema = z
  .object({
    locations: z.array(z.string()).optional().describe("A list of locations."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    service: z.string().optional().describe("The type of the endpoint service."),
  })
  .strict();

const resourceNavigationLinkSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        link: z.string().optional().describe("Link to the external resource."),
        linkedResourceType: z.string().optional().describe("Resource type of the linked resource."),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subnetPropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("The address prefix for the subnet."),
    networkSecurityGroup: resourceReferenceSchema.optional(),
    provisioningState: z.string().optional(),
    resourceNavigationLinks: z.array(resourceNavigationLinkSchema).optional(),
    routeTable: resourceReferenceSchema.optional(),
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
    peeringState: z.enum(["Initiated", "Connected", "Disconnected"]).optional(),
    provisioningState: z.string().optional(),
    remoteVirtualNetwork: resourceReferenceSchema.optional(),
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

const virtualNetworkPropertiesSchema = z
  .object({
    addressSpace: addressSpaceSchema.optional(),
    dhcpOptions: dhcpOptionsSchema.optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    subnets: z.array(subnetBodySchema).optional(),
    virtualNetworkPeerings: z.array(peeringBodySchema).optional(),
  })
  .strict();

const virtualNetworkBodySchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional(),
    properties: virtualNetworkPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional(),
  })
  .strict();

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

const vnetGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetIpSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    ipAddress: ipAddressSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    body: virtualNetworkBodySchema,
    apiVersion: apiVersionSchema,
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

const subnetGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    body: subnetBodySchema,
    apiVersion: apiVersionSchema,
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

const peeringWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    virtualNetworkPeeringName: peeringNameSchema,
    body: peeringBodySchema,
    apiVersion: apiVersionSchema,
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

/** Narrow a validated JSON payload to a typed SDK request body. */
function toBody<T>(value: unknown): T {
  return value as T;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_networks_list_all",
      description: "Gets all virtual networks in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<VirtualNetworkListResult> =>
          client.virtualNetworksListAll(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_networks_list",
      description: "Gets all virtual networks in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
      operationId: "VirtualNetworks_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<VirtualNetworkListResult> =>
          client.virtualNetworksList(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_delete",
      description: "Deletes the specified virtual network (long running operation).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Delete",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, async (parsed): Promise<void> =>
          client.virtualNetworksDelete(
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
      name: "virtual_networks_get",
      description: "Gets the specified virtual network by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_Get",
      inputSchema: vnetGetSchema,
      handler: (input) =>
        run(vnetGetSchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            parsed.expand,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_create_or_update",
      description: "Creates or updates a virtual network in the specified resource group (long running operation).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
      operationId: "VirtualNetworks_CreateOrUpdate",
      inputSchema: vnetWithBodySchema,
      handler: (input) =>
        run(vnetWithBodySchema, input, async (parsed): Promise<VirtualNetwork> =>
          client.virtualNetworksCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
            },
            toBody<VirtualNetwork>(parsed.body),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_check_ip_address_availability",
      description: "Checks whether a private IP address is available for use in the virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
      operationId: "VirtualNetworks_CheckIPAddressAvailability",
      inputSchema: vnetIpSchema,
      handler: (input) =>
        run(vnetIpSchema, input, async (parsed): Promise<IPAddressAvailabilityResult> =>
          client.virtualNetworksCheckIpAddressAvailability(
            {
              subscriptionId: parsed.subscriptionId,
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
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
      operationId: "Subnets_List",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, async (parsed): Promise<SubnetListResult> =>
          client.subnetsList(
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
      description: "Deletes the specified subnet (long running operation).",
      method: "DELETE",
      path: SUBNET_BASE,
      operationId: "Subnets_Delete",
      inputSchema: subnetSchema,
      handler: (input) =>
        run(subnetSchema, input, async (parsed): Promise<void> =>
          client.subnetsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subnets_get",
      description: "Gets the specified subnet by virtual network and resource group.",
      method: "GET",
      path: SUBNET_BASE,
      operationId: "Subnets_Get",
      inputSchema: subnetGetSchema,
      handler: (input) =>
        run(subnetGetSchema, input, async (parsed): Promise<Subnet> =>
          client.subnetsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
            },
            parsed.expand,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subnets_create_or_update",
      description: "Creates or updates a subnet in the specified virtual network (long running operation).",
      method: "PUT",
      path: SUBNET_BASE,
      operationId: "Subnets_CreateOrUpdate",
      inputSchema: subnetWithBodySchema,
      handler: (input) =>
        run(subnetWithBodySchema, input, async (parsed): Promise<Subnet> =>
          client.subnetsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              subnetName: parsed.subnetName,
            },
            toBody<Subnet>(parsed.body),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_networks_list_usage",
      description: "Lists usage stats for the virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/usages",
      operationId: "VirtualNetworks_ListUsage",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, async (parsed): Promise<VirtualNetworkListUsageResult> =>
          client.virtualNetworksListUsage(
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
      description: "Gets all virtual network peerings in a virtual network.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
      operationId: "VirtualNetworkPeerings_List",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, async (parsed): Promise<VirtualNetworkPeeringListResult> =>
          client.virtualNetworkPeeringsList(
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
      description: "Deletes the specified virtual network peering (long running operation).",
      method: "DELETE",
      path: PEERING_BASE,
      operationId: "VirtualNetworkPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<void> =>
          client.virtualNetworkPeeringsDelete(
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
      name: "virtual_network_peerings_get",
      description: "Gets the specified virtual network peering.",
      method: "GET",
      path: PEERING_BASE,
      operationId: "VirtualNetworkPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<VirtualNetworkPeering> =>
          client.virtualNetworkPeeringsGet(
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
      description: "Creates or updates a peering in the specified virtual network (long running operation).",
      method: "PUT",
      path: PEERING_BASE,
      operationId: "VirtualNetworkPeerings_CreateOrUpdate",
      inputSchema: peeringWithBodySchema,
      handler: (input) =>
        run(peeringWithBodySchema, input, async (parsed): Promise<VirtualNetworkPeering> =>
          client.virtualNetworkPeeringsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkName: parsed.virtualNetworkName,
              virtualNetworkPeeringName: parsed.virtualNetworkPeeringName,
            },
            toBody<VirtualNetworkPeering>(parsed.body),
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
