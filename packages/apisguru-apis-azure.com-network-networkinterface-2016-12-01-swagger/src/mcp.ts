import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkinterface-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces";
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces";
const ITEM_PATH = `${COLLECTION_PATH}/{networkInterfaceName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2016-12-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkInterfaceNameSchema = z.string().min(1).describe("The name of the network interface");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .describe("Reference to another Azure resource");

const nicSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        enableAcceleratedNetworking: z.boolean().optional(),
        enableIPForwarding: z.boolean().optional(),
        macAddress: z.string().optional(),
        primary: z.boolean().optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        dnsSettings: z
          .object({
            appliedDnsServers: z.array(z.string()).optional(),
            dnsServers: z.array(z.string()).optional(),
            internalDnsNameLabel: z.string().optional(),
            internalDomainNameSuffix: z.string().optional(),
            internalFqdn: z.string().optional(),
          })
          .optional(),
        ipConfigurations: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              etag: z.string().optional(),
              properties: z
                .object({
                  primary: z.boolean().optional(),
                  privateIPAddress: z.string().optional(),
                  privateIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
                  privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                  provisioningState: z.string().optional(),
                  publicIPAddress: subResourceSchema.optional(),
                  subnet: subResourceSchema.optional(),
                  applicationGatewayBackendAddressPools: z.array(subResourceSchema).optional(),
                  loadBalancerBackendAddressPools: z.array(subResourceSchema).optional(),
                  loadBalancerInboundNatRules: z.array(subResourceSchema).optional(),
                })
                .optional(),
            })
          )
          .optional(),
        networkSecurityGroup: subResourceSchema.optional(),
        virtualMachine: subResourceSchema.optional(),
      })
      .optional(),
  })
  .describe("A network interface in a resource group");

const listAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    expand: z.string().optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkInterfaceName: networkInterfaceNameSchema,
    body: nicSchema,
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
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.networkInterfacesListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_interfaces_list",
      description: `Gets all network interfaces in a resource group from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "NetworkInterfaces_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.networkInterfacesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_interfaces_delete",
      description: `Deletes the specified network interface from DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "NetworkInterfaces_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<NetworkInterface | undefined> =>
          client.networkInterfacesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkInterfaceName: parsed.networkInterfaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_interfaces_get",
      description: `Gets information about the specified network interface from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "NetworkInterfaces_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NetworkInterface> =>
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
      description: `Creates or updates a network interface from PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "NetworkInterfaces_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<NetworkInterface> =>
          client.networkInterfacesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkInterfaceName: parsed.networkInterfaceName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "network_interfaces_list_effective_network_security_groups",
      description:
        "Gets all network security groups applied to a network interface from POST " +
        `${ITEM_PATH}/effectiveNetworkSecurityGroups.`,
      method: "POST",
      path: `${ITEM_PATH}/effectiveNetworkSecurityGroups`,
      operationId: "NetworkInterfaces_ListEffectiveNetworkSecurityGroups",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<EffectiveNetworkSecurityGroupListResult> =>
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
      description:
        "Gets all route tables applied to a network interface from POST " +
        `${ITEM_PATH}/effectiveRouteTable.`,
      method: "POST",
      path: `${ITEM_PATH}/effectiveRouteTable`,
      operationId: "NetworkInterfaces_GetEffectiveRouteTable",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<EffectiveRouteListResult> =>
          client.networkInterfacesGetEffectiveRouteTable({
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
