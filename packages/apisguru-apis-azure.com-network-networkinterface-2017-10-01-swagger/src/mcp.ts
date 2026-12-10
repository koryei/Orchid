import { z } from "zod";
import {
  ApiError,
  NetworkClient,
  type ClientOptions,
  type EffectiveNetworkSecurityGroupListResult,
  type EffectiveRouteListResult,
  type NetworkInterface,
  type NetworkInterfaceIPConfiguration,
  type NetworkInterfaceIPConfigurationListResult,
  type NetworkInterfaceListResult,
  type NetworkInterfaceLoadBalancerListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkinterface-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const NIC_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Subscription id; falls back to the client default when omitted");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");
const networkInterfaceNameSchema = z.string().min(1).describe("The name of the network interface");

const subscriptionScope = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const resourceGroupScope = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();
const nicScope = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Resource tags");
const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const ipConfigurationBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        primary: z.boolean().optional(),
        privateIPAddress: z.string().optional(),
        privateIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        provisioningState: z.string().optional(),
        subnet: subResourceSchema.optional(),
        publicIPAddress: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const nicBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        dnsSettings: z
          .object({
            appliedDnsServers: z.array(z.string()).optional(),
            dnsServers: z.array(z.string()).optional(),
            internalDnsNameLabel: z.string().optional(),
            internalDomainNameSuffix: z.string().optional(),
            internalFqdn: z.string().optional(),
          })
          .strict()
          .optional(),
        enableAcceleratedNetworking: z.boolean().optional(),
        enableIPForwarding: z.boolean().optional(),
        ipConfigurations: z.array(ipConfigurationBodySchema).optional(),
        macAddress: z.string().optional(),
        primary: z.boolean().optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        virtualMachine: subResourceSchema.optional(),
        networkSecurityGroup: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("NetworkInterface resource payload");

const getSchema = nicScope
  .extend({ expand: z.string().min(1).optional().describe("Expands referenced resources") })
  .strict();
const createOrUpdateSchema = nicScope.extend({ body: nicBodySchema }).strict();
const updateTagsSchema = nicScope
  .extend({
    body: z
      .object({ tags: tagsSchema.optional() })
      .strict()
      .describe("Parameters supplied to update network interface tags"),
  })
  .strict();
const ipConfigurationGetSchema = nicScope
  .extend({ ipConfigurationName: z.string().min(1).describe("The name of the ip configuration") })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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
export function createMcpTools(client: NetworkClient): readonly McpTool[] {
  return [
    {
      name: "network_interfaces_list_all",
      description:
        "Gets all network interfaces in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_ListAll",
      inputSchema: subscriptionScope,
      handler: (input) =>
        run(subscriptionScope, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.networkInterfacesListAll({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "network_interfaces_list",
      description:
        "Gets all network interfaces in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_List",
      inputSchema: resourceGroupScope,
      handler: (input) =>
        run(resourceGroupScope, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.networkInterfacesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "network_interfaces_get",
      description:
        "Gets information about the specified network interface from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}.",
      method: "GET",
      path: NIC_PATH,
      operationId: "NetworkInterfaces_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NetworkInterface> =>
          client.networkInterfacesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "network_interfaces_create_or_update",
      description:
        "Creates or updates a network interface from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}.",
      method: "PUT",
      path: NIC_PATH,
      operationId: "NetworkInterfaces_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<NetworkInterface> =>
          client.networkInterfacesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "network_interfaces_update_tags",
      description:
        "Updates a network interface tags from PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}.",
      method: "PATCH",
      path: NIC_PATH,
      operationId: "NetworkInterfaces_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<NetworkInterface> =>
          client.networkInterfacesUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "network_interfaces_delete",
      description:
        "Deletes the specified network interface from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}.",
      method: "DELETE",
      path: NIC_PATH,
      operationId: "NetworkInterfaces_Delete",
      inputSchema: nicScope,
      handler: (input) =>
        run(nicScope, input, async (parsed): Promise<string> => {
          await client.networkInterfacesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
          });
          return "deleted";
        }),
    },
    {
      name: "network_interfaces_list_effective_network_security_groups",
      description:
        "Gets all network security groups applied to a network interface from POST .../networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups.",
      method: "POST",
      path: `${NIC_PATH}/effectiveNetworkSecurityGroups`,
      operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
      inputSchema: nicScope,
      handler: (input) =>
        run(nicScope, input, async (parsed): Promise<EffectiveNetworkSecurityGroupListResult> =>
          client.networkInterfacesListEffectiveNetworkSecurityGroups({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
          })
        ),
    },
    {
      name: "network_interfaces_get_effective_route_table",
      description:
        "Gets all route tables applied to a network interface from POST .../networkInterfaces/{networkInterfaceName}/effectiveRouteTable.",
      method: "POST",
      path: `${NIC_PATH}/effectiveRouteTable`,
      operationId: "NetworkInterfaces_GetEffectiveRouteTable",
      inputSchema: nicScope,
      handler: (input) =>
        run(nicScope, input, async (parsed): Promise<EffectiveRouteListResult> =>
          client.networkInterfacesGetEffectiveRouteTable({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
          })
        ),
    },
    {
      name: "network_interface_ip_configurations_list",
      description:
        "Get all ip configurations in a network interface from GET .../networkInterfaces/{networkInterfaceName}/ipConfigurations.",
      method: "GET",
      path: `${NIC_PATH}/ipConfigurations`,
      operationId: "NetworkInterfaceIPConfigurations_List",
      inputSchema: nicScope,
      handler: (input) =>
        run(nicScope, input, async (parsed): Promise<NetworkInterfaceIPConfigurationListResult> =>
          client.networkInterfaceIpConfigurationsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
          })
        ),
    },
    {
      name: "network_interface_ip_configurations_get",
      description:
        "Gets the specified network interface ip configuration from GET .../networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}.",
      method: "GET",
      path: `${NIC_PATH}/ipConfigurations/{ipConfigurationName}`,
      operationId: "NetworkInterfaceIPConfigurations_Get",
      inputSchema: ipConfigurationGetSchema,
      handler: (input) =>
        run(ipConfigurationGetSchema, input, async (parsed): Promise<NetworkInterfaceIPConfiguration> =>
          client.networkInterfaceIpConfigurationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
            ipConfigurationName: parsed.ipConfigurationName,
          })
        ),
    },
    {
      name: "network_interface_load_balancers_list",
      description:
        "List all load balancers in a network interface from GET .../networkInterfaces/{networkInterfaceName}/loadBalancers.",
      method: "GET",
      path: `${NIC_PATH}/loadBalancers`,
      operationId: "NetworkInterfaceLoadBalancers_List",
      inputSchema: nicScope,
      handler: (input) =>
        run(nicScope, input, async (parsed): Promise<NetworkInterfaceLoadBalancerListResult> =>
          client.networkInterfaceLoadBalancersList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkClient());

export type { ClientOptions };
