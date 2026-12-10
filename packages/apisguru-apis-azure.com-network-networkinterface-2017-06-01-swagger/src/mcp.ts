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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkinterface-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces";
const INTERFACE_PATH = `${GROUP_PATH}/{networkInterfaceName}`;
const EFFECTIVE_NSG_PATH = `${INTERFACE_PATH}/effectiveNetworkSecurityGroups`;
const EFFECTIVE_ROUTE_PATH = `${INTERFACE_PATH}/effectiveRouteTable`;
const IP_CONFIGURATIONS_PATH = `${INTERFACE_PATH}/ipConfigurations`;
const IP_CONFIGURATION_PATH = `${IP_CONFIGURATIONS_PATH}/{ipConfigurationName}`;
const LOAD_BALANCERS_PATH = `${INTERFACE_PATH}/loadBalancers`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkInterfaceNameSchema = z.string().min(1).describe("The name of the network interface");

const ipConfigurationNameSchema = z
  .string()
  .min(1)
  .describe("The name of the ip configuration");

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const networkInterfacePropertiesSchema = z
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
    ipConfigurations: z
      .array(
        z
          .object({
            id: z.string().optional(),
            etag: z.string().optional(),
            name: z.string().optional(),
            properties: z
              .object({
                primary: z.boolean().optional(),
                privateIPAddress: z.string().optional(),
                privateIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
                privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                provisioningState: z.string().optional(),
                publicIPAddress: subResourceSchema.optional(),
                subnet: subResourceSchema.optional(),
                loadBalancerBackendAddressPools: z.array(subResourceSchema).optional(),
                loadBalancerInboundNatRules: z.array(subResourceSchema).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    macAddress: z.string().optional(),
    networkSecurityGroup: subResourceSchema.optional(),
    primary: z.boolean().optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    virtualMachine: subResourceSchema.optional(),
  })
  .strict();

const networkInterfaceBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: networkInterfacePropertiesSchema.optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update network interface operation");

const subscriptionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const interfaceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const interfaceGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    expand: z.string().optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const interfaceCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    body: networkInterfaceBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ipConfigurationGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    ipConfigurationName: ipConfigurationNameSchema,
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
      name: "network_interfaces_list_all",
      description: `Gets all network interfaces in a subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "NetworkInterfaces_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.networkInterfacesListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_interfaces_list",
      description: `Gets all network interfaces in a resource group from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "NetworkInterfaces_List",
      inputSchema: groupScopeSchema,
      handler: (input) =>
        run(groupScopeSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.networkInterfacesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_interfaces_get",
      description: `Gets information about the specified network interface from GET ${INTERFACE_PATH}.`,
      method: "GET",
      path: INTERFACE_PATH,
      operationId: "NetworkInterfaces_Get",
      inputSchema: interfaceGetSchema,
      handler: (input) =>
        run(interfaceGetSchema, input, async (parsed): Promise<NetworkInterface> =>
          client.networkInterfacesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_interfaces_create_or_update",
      description: `Creates or updates a network interface from PUT ${INTERFACE_PATH}.`,
      method: "PUT",
      path: INTERFACE_PATH,
      operationId: "NetworkInterfaces_CreateOrUpdate",
      inputSchema: interfaceCreateSchema,
      handler: (input) =>
        run(interfaceCreateSchema, input, async (parsed): Promise<NetworkInterface> =>
          client.networkInterfacesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_interfaces_delete",
      description: `Deletes the specified network interface from DELETE ${INTERFACE_PATH}.`,
      method: "DELETE",
      path: INTERFACE_PATH,
      operationId: "NetworkInterfaces_Delete",
      inputSchema: interfaceScopeSchema,
      handler: (input) =>
        run(interfaceScopeSchema, input, async (parsed): Promise<undefined> =>
          client.networkInterfacesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_interfaces_list_effective_network_security_groups",
      description: `Gets all network security groups applied to a network interface from POST ${EFFECTIVE_NSG_PATH}.`,
      method: "POST",
      path: EFFECTIVE_NSG_PATH,
      operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
      inputSchema: interfaceScopeSchema,
      handler: (input) =>
        run(
          interfaceScopeSchema,
          input,
          async (parsed): Promise<EffectiveNetworkSecurityGroupListResult> =>
            client.networkInterfacesListEffectiveNetworkSecurityGroups({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkInterfaceName: parsed.networkInterfaceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "network_interfaces_get_effective_route_table",
      description: `Gets all route tables applied to a network interface from POST ${EFFECTIVE_ROUTE_PATH}.`,
      method: "POST",
      path: EFFECTIVE_ROUTE_PATH,
      operationId: "NetworkInterfaces_GetEffectiveRouteTable",
      inputSchema: interfaceScopeSchema,
      handler: (input) =>
        run(interfaceScopeSchema, input, async (parsed): Promise<EffectiveRouteListResult> =>
          client.networkInterfacesGetEffectiveRouteTable({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_interface_ip_configurations_list",
      description: `Get all ip configurations in a network interface from GET ${IP_CONFIGURATIONS_PATH}.`,
      method: "GET",
      path: IP_CONFIGURATIONS_PATH,
      operationId: "NetworkInterfaceIPConfigurations_List",
      inputSchema: interfaceScopeSchema,
      handler: (input) =>
        run(
          interfaceScopeSchema,
          input,
          async (parsed): Promise<NetworkInterfaceIPConfigurationListResult> =>
            client.networkInterfaceIpConfigurationsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkInterfaceName: parsed.networkInterfaceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "network_interface_ip_configurations_get",
      description: `Gets the specified network interface ip configuration from GET ${IP_CONFIGURATION_PATH}.`,
      method: "GET",
      path: IP_CONFIGURATION_PATH,
      operationId: "NetworkInterfaceIPConfigurations_Get",
      inputSchema: ipConfigurationGetSchema,
      handler: (input) =>
        run(
          ipConfigurationGetSchema,
          input,
          async (parsed): Promise<NetworkInterfaceIPConfiguration> =>
            client.networkInterfaceIpConfigurationsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkInterfaceName: parsed.networkInterfaceName,
              ipConfigurationName: parsed.ipConfigurationName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "network_interface_load_balancers_list",
      description: `Get all load balancers in a network interface from GET ${LOAD_BALANCERS_PATH}.`,
      method: "GET",
      path: LOAD_BALANCERS_PATH,
      operationId: "NetworkInterfaceLoadBalancers_List",
      inputSchema: interfaceScopeSchema,
      handler: (input) =>
        run(
          interfaceScopeSchema,
          input,
          async (parsed): Promise<NetworkInterfaceLoadBalancerListResult> =>
            client.networkInterfaceLoadBalancersList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkInterfaceName: parsed.networkInterfaceName,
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
