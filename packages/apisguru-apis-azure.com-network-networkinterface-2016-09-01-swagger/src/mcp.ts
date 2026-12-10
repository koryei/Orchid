import { z } from "zod";
import {
  ApiError,
  NetworkInterfacesClient,
  type EffectiveNetworkSecurityGroupListResult,
  type EffectiveRouteListResult,
  type NetworkInterface,
  type NetworkInterfaceListResult,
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

/** Semantic MCP server exposing every operation of the Network Interfaces API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkinterface-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const NETWORK_INTERFACES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces";
const NETWORK_INTERFACE = `${NETWORK_INTERFACES}/{networkInterfaceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const networkInterfaceNameSchema = z.string().min(1).describe("The name of the network interface.");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .strict();

const networkInterfaceSchema: z.ZodType<NetworkInterface> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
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
          .optional()
          .describe("DNS settings of a network interface."),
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
                    applicationGatewayBackendAddressPools: z.array(subResourceSchema).optional(),
                    loadBalancerBackendAddressPools: z.array(subResourceSchema).optional(),
                    loadBalancerInboundNatRules: z.array(subResourceSchema).optional(),
                    primary: z.boolean().optional(),
                    privateIPAddress: z.string().optional(),
                    privateIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
                    privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                    provisioningState: z.string().optional(),
                    publicIPAddress: subResourceSchema.optional(),
                    subnet: subResourceSchema.optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional()
          .describe("A list of IPConfigurations of the network interface."),
        macAddress: z.string().optional(),
        networkSecurityGroup: subResourceSchema.optional(),
        primary: z.boolean().optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        virtualMachine: subResourceSchema.optional(),
      })
      .strict()
      .optional()
      .describe("Network interface properties."),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    body: networkInterfaceSchema.describe("Parameters supplied to the create or update network interface operation."),
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
  })
  .strict();

const effectiveSecurityGroupsSchema = deleteSchema;

const effectiveRouteTableSchema = deleteSchema;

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
export function createMcpTools(client: NetworkInterfacesClient): readonly McpTool[] {
  return [
    {
      name: "network_interfaces_list_all",
      description: "Gets all network interfaces in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(
          listAllSchema,
          input,
          async (parsed): Promise<NetworkInterfaceListResult> => client.listAll(parsed.subscriptionId)
        ),
    },
    {
      name: "network_interfaces_list",
      description: "Gets all network interfaces in a resource group.",
      method: "GET",
      path: NETWORK_INTERFACES,
      operationId: "NetworkInterfaces_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<NetworkInterfaceListResult> =>
            client.list(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "network_interfaces_get",
      description: "Gets information about the specified network interface.",
      method: "GET",
      path: NETWORK_INTERFACE,
      operationId: "NetworkInterfaces_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<NetworkInterface> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkInterfaceName,
              { expand: parsed.expand }
            )
        ),
    },
    {
      name: "network_interfaces_create_or_update",
      description: "Creates or updates a network interface.",
      method: "PUT",
      path: NETWORK_INTERFACE,
      operationId: "NetworkInterfaces_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<NetworkInterface> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkInterfaceName,
              parsed.body
            )
        ),
    },
    {
      name: "network_interfaces_delete",
      description: "Deletes the specified network interface.",
      method: "DELETE",
      path: NETWORK_INTERFACE,
      operationId: "NetworkInterfaces_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<null> => {
          await client.remove(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkInterfaceName);
          return null;
        }),
    },
    {
      name: "network_interfaces_list_effective_network_security_groups",
      description: "Gets all network security groups applied to a network interface.",
      method: "POST",
      path: `${NETWORK_INTERFACE}/effectiveNetworkSecurityGroups`,
      operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
      inputSchema: effectiveSecurityGroupsSchema,
      handler: (input) =>
        run(
          effectiveSecurityGroupsSchema,
          input,
          async (parsed): Promise<EffectiveNetworkSecurityGroupListResult> =>
            client.listEffectiveNetworkSecurityGroups(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkInterfaceName
            )
        ),
    },
    {
      name: "network_interfaces_get_effective_route_table",
      description: "Gets all route tables applied to a network interface.",
      method: "POST",
      path: `${NETWORK_INTERFACE}/effectiveRouteTable`,
      operationId: "NetworkInterfaces_GetEffectiveRouteTable",
      inputSchema: effectiveRouteTableSchema,
      handler: (input) =>
        run(
          effectiveRouteTableSchema,
          input,
          async (parsed): Promise<EffectiveRouteListResult> =>
            client.getEffectiveRouteTable(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkInterfaceName
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkInterfacesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkInterfacesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkInterfacesClient());
