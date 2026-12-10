import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type ConnectionSharedKeyResult,
  type LocalNetworkGateway,
  type LocalNetworkGatewayListResult,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListResult,
  type VpnClientParameters,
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

/** Semantic MCP server exposing every operation of the Azure Network VNG provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2015-06-15-swagger";
const SERVER_VERSION = "0.0.1";

const GROUP_PREFIX = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTION_PATH = `${GROUP_PREFIX}/connections/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAY_PATH = `${GROUP_PREFIX}/localNetworkGateways/{localNetworkGatewayName}`;
const GATEWAY_PATH = `${GROUP_PREFIX}/virtualNetworkGateways/{virtualNetworkGatewayName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2015-06-15");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const connectionNameSchema = z.string().min(1).describe("The name of the virtual network gateway connection");

const localGatewayNameSchema = z.string().min(1).describe("The name of the local network gateway");

const gatewayNameSchema = z.string().min(1).describe("The name of the virtual network gateway");

const resourcePropertiesSchema = z
  .object({
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
  })
  .partial()
  .describe("Resource properties payload forwarded to the ARM provider");

const localNetworkGatewayBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: resourcePropertiesSchema
      .extend({
        gatewayIpAddress: z.string().optional(),
        localNetworkAddressSpace: z
          .object({ addressPrefixes: z.array(z.string()).optional() })
          .optional(),
        bgpSettings: z
          .object({
            asn: z.number().int().optional(),
            bgpPeeringAddress: z.string().optional(),
            peerWeight: z.number().int().optional(),
          })
          .optional(),
      })
      .optional(),
  })
  .strict()
  .describe("Local network gateway resource payload");

const gatewayBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        enableBgp: z.boolean().optional(),
        gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
        vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        sku: z
          .object({
            name: z.enum(["Basic", "HighPerformance", "Standard"]).optional(),
            tier: z.enum(["Basic", "HighPerformance", "Standard"]).optional(),
            capacity: z.number().int().optional(),
          })
          .optional(),
        ipConfigurations: z.array(z.object({ id: z.string().optional() })).optional(),
      })
      .optional(),
  })
  .strict()
  .describe("Virtual network gateway resource payload");

const connectionBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]).optional(),
        connectionStatus: z.enum(["Unknown", "Connecting", "Connected", "NotConnected"]).optional(),
        enableBgp: z.boolean().optional(),
        routingWeight: z.number().int().optional(),
        sharedKey: z.string().optional(),
        authorizationKey: z.string().optional(),
        virtualNetworkGateway1: z.object({ id: z.string().optional() }).optional(),
        virtualNetworkGateway2: z.object({ id: z.string().optional() }).optional(),
        localNetworkGateway2: z.object({ id: z.string().optional() }).optional(),
      })
      .optional(),
  })
  .strict()
  .describe("Virtual network gateway connection resource payload");

const sharedKeyBodySchema = z
  .object({ value: z.string().describe("The virtual network connection shared key value") })
  .strict()
  .describe("Connection shared key payload");

const resetSharedKeyBodySchema = z
  .object({ keyLength: z.number().int().describe("The virtual network connection reset shared key length") })
  .strict()
  .describe("Connection reset shared key payload");

const vpnClientParametersSchema = z
  .object({
    ProcessorArchitecture: z
      .enum(["Amd64", "X86"])
      .optional()
      .describe("VPN client processor architecture"),
  })
  .strict()
  .describe("Parameters supplied to the generate VPN client package operation");

function groupSchema(): { subscriptionId: z.ZodString; resourceGroupName: z.ZodString; apiVersion: z.ZodOptional<z.ZodString> } {
  return {
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  };
}

function connectionSchema(): ReturnType<typeof groupSchema> & { virtualNetworkGatewayConnectionName: z.ZodString } {
  return { ...groupSchema(), virtualNetworkGatewayConnectionName: connectionNameSchema };
}

function localGatewaySchema(): ReturnType<typeof groupSchema> & { localNetworkGatewayName: z.ZodString } {
  return { ...groupSchema(), localNetworkGatewayName: localGatewayNameSchema };
}

function gatewaySchema(): ReturnType<typeof groupSchema> & { virtualNetworkGatewayName: z.ZodString } {
  return { ...groupSchema(), virtualNetworkGatewayName: gatewayNameSchema };
}

const connectionListSchema = z.object(groupSchema()).strict();
const connectionItemSchema = z.object(connectionSchema()).strict();
const connectionPutSchema = z
  .object({ ...connectionSchema(), body: connectionBodySchema })
  .strict();
const sharedKeyPutSchema = z.object({ ...connectionSchema(), body: sharedKeyBodySchema }).strict();
const resetSharedKeySchema = z.object({ ...connectionSchema(), body: resetSharedKeyBodySchema }).strict();
const localGatewayListSchema = z.object(groupSchema()).strict();
const localGatewayItemSchema = z.object(localGatewaySchema()).strict();
const localGatewayPutSchema = z.object({ ...localGatewaySchema(), body: localNetworkGatewayBodySchema }).strict();
const gatewayListSchema = z.object(groupSchema()).strict();
const gatewayItemSchema = z.object(gatewaySchema()).strict();
const gatewayPutSchema = z.object({ ...gatewaySchema(), body: gatewayBodySchema }).strict();
const vpnClientPackageSchema = z.object({ ...gatewaySchema(), body: vpnClientParametersSchema }).strict();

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
      name: "virtual_network_gateway_connections_list",
      description: `Retrieves all the virtual network gateway connections created in a resource group from GET ${GROUP_PREFIX}/connections.`,
      method: "GET",
      path: `${GROUP_PREFIX}/connections`,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: connectionListSchema,
      handler: (input) =>
        run(
          connectionListSchema,
          input,
          async (parsed): Promise<VirtualNetworkGatewayConnectionListResult> =>
            client.virtualNetworkGatewayConnectionsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_network_gateway_connections_get",
      description: `Gets the specified virtual network gateway connection by resource group from GET ${CONNECTION_PATH}.`,
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connectionItemSchema,
      handler: (input) =>
        run(
          connectionItemSchema,
          input,
          async (parsed): Promise<VirtualNetworkGatewayConnection> =>
            client.virtualNetworkGatewayConnectionsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_network_gateway_connections_create_or_update",
      description: `Creates or updates a virtual network gateway connection in the specified resource group from PUT ${CONNECTION_PATH}.`,
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: connectionPutSchema,
      handler: (input) =>
        run(
          connectionPutSchema,
          input,
          async (parsed): Promise<VirtualNetworkGatewayConnection> =>
            client.virtualNetworkGatewayConnectionsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as VirtualNetworkGatewayConnection
            )
        ),
    },
    {
      name: "virtual_network_gateway_connections_delete",
      description: `Deletes the specified virtual network gateway connection from DELETE ${CONNECTION_PATH}.`,
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connectionItemSchema,
      handler: (input) =>
        run(connectionItemSchema, input, async (parsed): Promise<void> => {
          await client.virtualNetworkGatewayConnectionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "virtual_network_gateway_connections_get_shared_key",
      description: `Retrieves the shared key of a virtual network gateway connection from GET ${CONNECTION_PATH}/sharedkey.`,
      method: "GET",
      path: `${CONNECTION_PATH}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: connectionItemSchema,
      handler: (input) =>
        run(
          connectionItemSchema,
          input,
          async (parsed): Promise<ConnectionSharedKeyResult> =>
            client.virtualNetworkGatewayConnectionsGetSharedKey({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_network_gateway_connections_set_shared_key",
      description: `Sets the shared key of a virtual network gateway connection from PUT ${CONNECTION_PATH}/sharedkey.`,
      method: "PUT",
      path: `${CONNECTION_PATH}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: sharedKeyPutSchema,
      handler: (input) =>
        run(
          sharedKeyPutSchema,
          input,
          async (parsed): Promise<ConnectionSharedKey> =>
            client.virtualNetworkGatewayConnectionsSetSharedKey(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as ConnectionSharedKey
            )
        ),
    },
    {
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: `Resets the shared key of a virtual network gateway connection from POST ${CONNECTION_PATH}/sharedkey/reset.`,
      method: "POST",
      path: `${CONNECTION_PATH}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: resetSharedKeySchema,
      handler: (input) =>
        run(
          resetSharedKeySchema,
          input,
          async (parsed): Promise<ConnectionResetSharedKey> =>
            client.virtualNetworkGatewayConnectionsResetSharedKey(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as ConnectionResetSharedKey
            )
        ),
    },
    {
      name: "local_network_gateways_list",
      description: `Gets all the local network gateways in a resource group from GET ${GROUP_PREFIX}/localNetworkGateways.`,
      method: "GET",
      path: `${GROUP_PREFIX}/localNetworkGateways`,
      operationId: "LocalNetworkGateways_List",
      inputSchema: localGatewayListSchema,
      handler: (input) =>
        run(
          localGatewayListSchema,
          input,
          async (parsed): Promise<LocalNetworkGatewayListResult> =>
            client.localNetworkGatewaysList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "local_network_gateways_get",
      description: `Gets the specified local network gateway in a resource group from GET ${LOCAL_GATEWAY_PATH}.`,
      method: "GET",
      path: LOCAL_GATEWAY_PATH,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localGatewayItemSchema,
      handler: (input) =>
        run(
          localGatewayItemSchema,
          input,
          async (parsed): Promise<LocalNetworkGateway> =>
            client.localNetworkGatewaysGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "local_network_gateways_create_or_update",
      description: `Creates or updates a local network gateway in the specified resource group from PUT ${LOCAL_GATEWAY_PATH}.`,
      method: "PUT",
      path: LOCAL_GATEWAY_PATH,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: localGatewayPutSchema,
      handler: (input) =>
        run(
          localGatewayPutSchema,
          input,
          async (parsed): Promise<LocalNetworkGateway> =>
            client.localNetworkGatewaysCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                localNetworkGatewayName: parsed.localNetworkGatewayName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as LocalNetworkGateway
            )
        ),
    },
    {
      name: "local_network_gateways_delete",
      description: `Deletes the specified local network gateway from DELETE ${LOCAL_GATEWAY_PATH}.`,
      method: "DELETE",
      path: LOCAL_GATEWAY_PATH,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localGatewayItemSchema,
      handler: (input) =>
        run(localGatewayItemSchema, input, async (parsed): Promise<void> => {
          await client.localNetworkGatewaysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            localNetworkGatewayName: parsed.localNetworkGatewayName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "virtual_network_gateways_list",
      description: `Gets all virtual network gateways by resource group from GET ${GROUP_PREFIX}/virtualNetworkGateways.`,
      method: "GET",
      path: `${GROUP_PREFIX}/virtualNetworkGateways`,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: gatewayListSchema,
      handler: (input) =>
        run(
          gatewayListSchema,
          input,
          async (parsed): Promise<VirtualNetworkGatewayListResult> =>
            client.virtualNetworkGatewaysList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_network_gateways_get",
      description: `Gets the specified virtual network gateway by resource group from GET ${GATEWAY_PATH}.`,
      method: "GET",
      path: GATEWAY_PATH,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: gatewayItemSchema,
      handler: (input) =>
        run(
          gatewayItemSchema,
          input,
          async (parsed): Promise<VirtualNetworkGateway> =>
            client.virtualNetworkGatewaysGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "virtual_network_gateways_create_or_update",
      description: `Creates or updates a virtual network gateway in the specified resource group from PUT ${GATEWAY_PATH}.`,
      method: "PUT",
      path: GATEWAY_PATH,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: gatewayPutSchema,
      handler: (input) =>
        run(
          gatewayPutSchema,
          input,
          async (parsed): Promise<VirtualNetworkGateway> =>
            client.virtualNetworkGatewaysCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as VirtualNetworkGateway
            )
        ),
    },
    {
      name: "virtual_network_gateways_delete",
      description: `Deletes the specified virtual network gateway from DELETE ${GATEWAY_PATH}.`,
      method: "DELETE",
      path: GATEWAY_PATH,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: gatewayItemSchema,
      handler: (input) =>
        run(gatewayItemSchema, input, async (parsed): Promise<void> => {
          await client.virtualNetworkGatewaysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "virtual_network_gateways_generatevpnclientpackage",
      description: `Generates a VPN client package for a P2S client of the virtual network gateway from POST ${GATEWAY_PATH}/generatevpnclientpackage.`,
      method: "POST",
      path: `${GATEWAY_PATH}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: vpnClientPackageSchema,
      handler: (input) =>
        run(
          vpnClientPackageSchema,
          input,
          async (parsed): Promise<string> =>
            client.virtualNetworkGatewaysGeneratevpnclientpackage(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as VpnClientParameters
            )
        ),
    },
    {
      name: "virtual_network_gateways_reset",
      description: `Resets the primary of the virtual network gateway in the specified resource group from POST ${GATEWAY_PATH}/reset.`,
      method: "POST",
      path: `${GATEWAY_PATH}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: gatewayPutSchema,
      handler: (input) =>
        run(
          gatewayPutSchema,
          input,
          async (parsed): Promise<VirtualNetworkGateway> =>
            client.virtualNetworkGatewaysReset(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as VirtualNetworkGateway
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
