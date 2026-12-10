import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EffectiveNetworkSecurityGroupListResult,
  type EffectiveRouteListResult,
  type NetworkInterface,
  type NetworkInterfaceIPConfiguration,
  type NetworkInterfaceIPConfigurationListResult,
  type NetworkInterfaceListResult,
  type NetworkInterfaceLoadBalancerListResult,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the Azure Network Interfaces API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkinterface-2017-09-01-swagger";
const SERVER_VERSION = "2017-09-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The name of the Azure resource group");
const networkInterfaceName = z.string().min(1).describe("The name of the network interface");
const ipConfigurationName = z.string().min(1).describe("The name of the IP configuration");
const tagsObject = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();
const networkInterfaceBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        enableAcceleratedNetworking: z.boolean().optional(),
        enableIPForwarding: z.boolean().optional(),
        macAddress: z.string().optional(),
        primary: z.boolean().optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        virtualMachine: z.object({ id: z.string().optional() }).strict().optional(),
        networkSecurityGroup: z
          .object({ id: z.string().optional(), location: z.string().optional(), tags: z.record(z.string()).optional() })
          .strict()
          .optional(),
        dnsSettings: z
          .object({
            dnsServers: z.array(z.string()).optional(),
            appliedDnsServers: z.array(z.string()).optional(),
            internalDnsNameLabel: z.string().optional(),
            internalFqdn: z.string().optional(),
            internalDomainNameSuffix: z.string().optional(),
          })
          .strict()
          .optional(),
        ipConfigurations: z
          .array(
            z
              .object({
                id: z.string().optional(),
                name: z.string().optional(),
                etag: z.string().optional(),
                properties: z
                  .object({
                    privateIPAddress: z.string().optional(),
                    privateIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
                    privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                    primary: z.boolean().optional(),
                    provisioningState: z.string().optional(),
                    subnet: z.object({ id: z.string().optional() }).strict().optional(),
                    publicIPAddress: z.object({ id: z.string().optional() }).strict().optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listInSubscriptionSchema = z.object({ subscriptionId }).strict();
const listInResourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const getSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkInterfaceName,
    expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();
const deleteSchema = z.object({ subscriptionId, resourceGroupName, networkInterfaceName }).strict();
const createOrUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, networkInterfaceName, body: networkInterfaceBody })
  .strict();
const updateTagsSchema = z
  .object({ subscriptionId, resourceGroupName, networkInterfaceName, body: tagsObject })
  .strict();
const nicActionSchema = z.object({ subscriptionId, resourceGroupName, networkInterfaceName }).strict();
const ipConfigurationListSchema = z
  .object({ subscriptionId, resourceGroupName, networkInterfaceName })
  .strict();
const ipConfigurationGetSchema = z
  .object({ subscriptionId, resourceGroupName, networkInterfaceName, ipConfigurationName })
  .strict();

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
      name: "network_interfaces_list_all",
      description:
        "Gets all network interfaces in a subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_ListAll",
      inputSchema: listInSubscriptionSchema,
      handler: (input) =>
        run(
          listInSubscriptionSchema,
          input,
          async (parsed): Promise<NetworkInterfaceListResult> =>
            client.listNetworkInterfacesInSubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "network_interfaces_list",
      description:
        "Gets all network interfaces in a resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_List",
      inputSchema: listInResourceGroupSchema,
      handler: (input) =>
        run(
          listInResourceGroupSchema,
          input,
          async (parsed): Promise<NetworkInterfaceListResult> =>
            client.listNetworkInterfaces(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "network_interfaces_delete",
      description:
        "Deletes the specified network interface. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> => {
          await client.deleteNetworkInterface(
            parsed.resourceGroupName,
            parsed.networkInterfaceName,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "network_interfaces_get",
      description:
        "Gets information about the specified network interface. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<NetworkInterface> =>
            client.getNetworkInterface(
              parsed.resourceGroupName,
              parsed.networkInterfaceName,
              { subscriptionId: parsed.subscriptionId, expand: parsed.expand }
            )
        ),
    },
    {
      name: "network_interfaces_update_tags",
      description:
        "Updates a network interface tags. PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<NetworkInterface> =>
            client.updateNetworkInterfaceTags(
              parsed.resourceGroupName,
              parsed.networkInterfaceName,
              parsed.body as TagsObject,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "network_interfaces_create_or_update",
      description:
        "Creates or updates a network interface. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<NetworkInterface> =>
            client.createOrUpdateNetworkInterface(
              parsed.resourceGroupName,
              parsed.networkInterfaceName,
              parsed.body as NetworkInterface,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "network_interfaces_list_effective_network_security_groups",
      description:
        "Gets all network security groups applied to a network interface. POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups",
      operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
      inputSchema: nicActionSchema,
      handler: (input) =>
        run(
          nicActionSchema,
          input,
          async (parsed): Promise<EffectiveNetworkSecurityGroupListResult> =>
            client.listEffectiveNetworkSecurityGroups(
              parsed.resourceGroupName,
              parsed.networkInterfaceName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "network_interfaces_get_effective_route_table",
      description:
        "Gets all route tables applied to a network interface. POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable",
      operationId: "NetworkInterfaces_GetEffectiveRouteTable",
      inputSchema: nicActionSchema,
      handler: (input) =>
        run(
          nicActionSchema,
          input,
          async (parsed): Promise<EffectiveRouteListResult> =>
            client.getEffectiveRouteTable(
              parsed.resourceGroupName,
              parsed.networkInterfaceName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "network_interface_ip_configurations_list",
      description:
        "Get all ip configurations in a network interface. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations",
      operationId: "NetworkInterfaceIPConfigurations_List",
      inputSchema: ipConfigurationListSchema,
      handler: (input) =>
        run(
          ipConfigurationListSchema,
          input,
          async (parsed): Promise<NetworkInterfaceIPConfigurationListResult> =>
            client.listIpConfigurations(
              parsed.resourceGroupName,
              parsed.networkInterfaceName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "network_interface_ip_configurations_get",
      description:
        "Gets the specified network interface ip configuration. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}",
      operationId: "NetworkInterfaceIPConfigurations_Get",
      inputSchema: ipConfigurationGetSchema,
      handler: (input) =>
        run(
          ipConfigurationGetSchema,
          input,
          async (parsed): Promise<NetworkInterfaceIPConfiguration> =>
            client.getIpConfiguration(
              parsed.resourceGroupName,
              parsed.networkInterfaceName,
              parsed.ipConfigurationName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "network_interface_load_balancers_list",
      description:
        "List all load balancers in a network interface. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/loadBalancers",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/loadBalancers",
      operationId: "NetworkInterfaceLoadBalancers_List",
      inputSchema: nicActionSchema,
      handler: (input) =>
        run(
          nicActionSchema,
          input,
          async (parsed): Promise<NetworkInterfaceLoadBalancerListResult> =>
            client.listLoadBalancers(parsed.resourceGroupName, parsed.networkInterfaceName, parsed.subscriptionId)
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

export type { ClientOptions };
