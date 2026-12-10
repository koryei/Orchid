import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AzureResource,
  type ClientOptions,
  type ResourceGroupScope,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";
const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

const scopeSchema = z
  .object({
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id (overrides the client default)"),
    resourceGroupName: z.string().min(1).describe("Name of the Azure resource group"),
  })
  .strict();

const tagsBodySchema = z
  .object({
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags to apply"),
  })
  .strict();

const resourceBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    location: z.string().optional().describe("Resource location"),
    etag: z.string().optional().describe("Resource etag"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
    properties: z.record(z.string(), z.unknown()).optional().describe("Resource-specific properties"),
  })
  .strict();

const sharedKeyBodySchema = z
  .object({
    value: z.string().min(1).describe("The virtual network connection shared key value"),
  })
  .strict();

const resetSharedKeyBodySchema = z
  .object({
    keyLength: z.number().int().min(1).max(128).describe("Desired shared key length, between 1 and 128"),
  })
  .strict();

const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional().describe("VPN client authentication method"),
    clientRootCertificates: z
      .array(z.string().min(1))
      .optional()
      .describe("Client root certificate public data as Base-64 strings"),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional().describe("VPN client processor architecture"),
    radiusServerAuthCertificate: z
      .string()
      .optional()
      .describe("Radius server authentication certificate as a Base-64 encoded string"),
  })
  .strict();

const vpnDeviceScriptParametersSchema = z
  .object({
    deviceFamily: z.string().optional().describe("The device family for the vpn device"),
    firmwareVersion: z.string().optional().describe("The firmware version for the vpn device"),
    vendor: z.string().optional().describe("The vendor for the vpn device"),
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = definition.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await definition.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

function scopeOf(input: ResourceGroupScope): ResourceGroupScope {
  return { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName };
}

function resourceOf(input: { body: AzureResource }): AzureResource {
  return input.body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "virtual_network_gateway_connections_list",
      description: "List every virtual network gateway connection in a resource group.",
      method: "GET",
      path: `${BASE}/connections`,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: scopeSchema,
      execute: (input) => client.virtualNetworkGatewayConnectionsList(scopeOf(input)),
    }),
    defineTool({
      name: "virtual_network_gateway_connections_delete",
      description: "Delete the specified virtual network gateway connection.",
      method: "DELETE",
      path: `${BASE}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayConnectionName: z.string().min(1).describe("Virtual network gateway connection name"),
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewayConnectionsDelete(scopeOf(input), input.virtualNetworkGatewayConnectionName),
    }),
    defineTool({
      name: "virtual_network_gateway_connections_get",
      description: "Get the specified virtual network gateway connection by resource group.",
      method: "GET",
      path: `${BASE}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayConnectionName: z.string().min(1).describe("Virtual network gateway connection name"),
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewayConnectionsGet(scopeOf(input), input.virtualNetworkGatewayConnectionName),
    }),
    defineTool({
      name: "virtual_network_gateway_connections_update_tags",
      description: "Update the tags of a virtual network gateway connection.",
      method: "PATCH",
      path: `${BASE}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayConnectionName: z.string().min(1).describe("Virtual network gateway connection name"),
          body: tagsBodySchema,
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewayConnectionsUpdateTags(
          scopeOf(input),
          input.virtualNetworkGatewayConnectionName,
          input.body
        ),
    }),
    defineTool({
      name: "virtual_network_gateway_connections_create_or_update",
      description: "Create or update a virtual network gateway connection in a resource group.",
      method: "PUT",
      path: `${BASE}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayConnectionName: z.string().min(1).describe("Virtual network gateway connection name"),
          body: resourceBodySchema,
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewayConnectionsCreateOrUpdate(
          scopeOf(input),
          input.virtualNetworkGatewayConnectionName,
          resourceOf(input)
        ),
    }),
    defineTool({
      name: "virtual_network_gateway_connections_get_shared_key",
      description: "Retrieve the shared key of a virtual network gateway connection.",
      method: "GET",
      path: `${BASE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayConnectionName: z.string().min(1).describe("Virtual network gateway connection name"),
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewayConnectionsGetSharedKey(
          scopeOf(input),
          input.virtualNetworkGatewayConnectionName
        ),
    }),
    defineTool({
      name: "virtual_network_gateway_connections_set_shared_key",
      description: "Set the shared key of a virtual network gateway connection.",
      method: "PUT",
      path: `${BASE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayConnectionName: z.string().min(1).describe("Virtual network gateway connection name"),
          body: sharedKeyBodySchema,
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewayConnectionsSetSharedKey(
          scopeOf(input),
          input.virtualNetworkGatewayConnectionName,
          input.body
        ),
    }),
    defineTool({
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: "Reset the shared key of a virtual network gateway connection.",
      method: "POST",
      path: `${BASE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayConnectionName: z.string().min(1).describe("Virtual network gateway connection name"),
          body: resetSharedKeyBodySchema,
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewayConnectionsResetSharedKey(
          scopeOf(input),
          input.virtualNetworkGatewayConnectionName,
          input.body
        ),
    }),
    defineTool({
      name: "virtual_network_gateways_vpn_device_configuration_script",
      description: "Get an XML representation of the VPN device configuration script.",
      method: "POST",
      path: `${BASE}/connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript`,
      operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayConnectionName: z.string().min(1).describe("Virtual network gateway connection name"),
          body: vpnDeviceScriptParametersSchema,
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewaysVpnDeviceConfigurationScript(
          scopeOf(input),
          input.virtualNetworkGatewayConnectionName,
          input.body
        ),
    }),
    defineTool({
      name: "local_network_gateways_list",
      description: "List every local network gateway in a resource group.",
      method: "GET",
      path: `${BASE}/localNetworkGateways`,
      operationId: "LocalNetworkGateways_List",
      inputSchema: scopeSchema,
      execute: (input) => client.localNetworkGatewaysList(scopeOf(input)),
    }),
    defineTool({
      name: "local_network_gateways_delete",
      description: "Delete the specified local network gateway.",
      method: "DELETE",
      path: `${BASE}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: scopeSchema
        .extend({
          localNetworkGatewayName: z.string().min(1).describe("Local network gateway name"),
        })
        .strict(),
      execute: (input) => client.localNetworkGatewaysDelete(scopeOf(input), input.localNetworkGatewayName),
    }),
    defineTool({
      name: "local_network_gateways_get",
      description: "Get the specified local network gateway in a resource group.",
      method: "GET",
      path: `${BASE}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: scopeSchema
        .extend({
          localNetworkGatewayName: z.string().min(1).describe("Local network gateway name"),
        })
        .strict(),
      execute: (input) => client.localNetworkGatewaysGet(scopeOf(input), input.localNetworkGatewayName),
    }),
    defineTool({
      name: "local_network_gateways_update_tags",
      description: "Update the tags of a local network gateway.",
      method: "PATCH",
      path: `${BASE}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_UpdateTags",
      inputSchema: scopeSchema
        .extend({
          localNetworkGatewayName: z.string().min(1).describe("Local network gateway name"),
          body: tagsBodySchema,
        })
        .strict(),
      execute: (input) => client.localNetworkGatewaysUpdateTags(scopeOf(input), input.localNetworkGatewayName, input.body),
    }),
    defineTool({
      name: "local_network_gateways_create_or_update",
      description: "Create or update a local network gateway in a resource group.",
      method: "PUT",
      path: `${BASE}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: scopeSchema
        .extend({
          localNetworkGatewayName: z.string().min(1).describe("Local network gateway name"),
          body: resourceBodySchema,
        })
        .strict(),
      execute: (input) =>
        client.localNetworkGatewaysCreateOrUpdate(scopeOf(input), input.localNetworkGatewayName, resourceOf(input)),
    }),
    defineTool({
      name: "virtual_network_gateways_list",
      description: "List every virtual network gateway in a resource group.",
      method: "GET",
      path: `${BASE}/virtualNetworkGateways`,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: scopeSchema,
      execute: (input) => client.virtualNetworkGatewaysList(scopeOf(input)),
    }),
    defineTool({
      name: "virtual_network_gateways_delete",
      description: "Delete the specified virtual network gateway.",
      method: "DELETE",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
        })
        .strict(),
      execute: (input) => client.virtualNetworkGatewaysDelete(scopeOf(input), input.virtualNetworkGatewayName),
    }),
    defineTool({
      name: "virtual_network_gateways_get",
      description: "Get the specified virtual network gateway by resource group.",
      method: "GET",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
        })
        .strict(),
      execute: (input) => client.virtualNetworkGatewaysGet(scopeOf(input), input.virtualNetworkGatewayName),
    }),
    defineTool({
      name: "virtual_network_gateways_update_tags",
      description: "Update the tags of a virtual network gateway.",
      method: "PATCH",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_UpdateTags",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
          body: tagsBodySchema,
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewaysUpdateTags(scopeOf(input), input.virtualNetworkGatewayName, input.body),
    }),
    defineTool({
      name: "virtual_network_gateways_create_or_update",
      description: "Create or update a virtual network gateway in a resource group.",
      method: "PUT",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
          body: resourceBodySchema,
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewaysCreateOrUpdate(scopeOf(input), input.virtualNetworkGatewayName, resourceOf(input)),
    }),
    defineTool({
      name: "virtual_network_gateways_list_connections",
      description: "List every connection of a virtual network gateway.",
      method: "GET",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/connections`,
      operationId: "VirtualNetworkGateways_ListConnections",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
        })
        .strict(),
      execute: (input) => client.virtualNetworkGatewaysListConnections(scopeOf(input), input.virtualNetworkGatewayName),
    }),
    defineTool({
      name: "virtual_network_gateways_generate_vpn_client_package",
      description: "Generate a VPN client package for a P2S client of the virtual network gateway.",
      method: "POST",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
          body: vpnClientParametersSchema,
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewaysGenerateVpnClientPackage(
          scopeOf(input),
          input.virtualNetworkGatewayName,
          input.body
        ),
    }),
    defineTool({
      name: "virtual_network_gateways_generate_vpn_profile",
      description: "Generate a VPN profile for a P2S client (IKEv2 and radius authentication).",
      method: "POST",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile`,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
          body: vpnClientParametersSchema,
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewaysGenerateVpnProfile(scopeOf(input), input.virtualNetworkGatewayName, input.body),
    }),
    defineTool({
      name: "virtual_network_gateways_get_advertised_routes",
      description: "List the routes the virtual network gateway advertises to the given peer.",
      method: "POST",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
          peer: z.string().min(1).describe("IP address of the peer"),
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewaysGetAdvertisedRoutes(scopeOf(input), input.virtualNetworkGatewayName, input.peer),
    }),
    defineTool({
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: "Retrieve the status of all BGP peers of the virtual network gateway.",
      method: "POST",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
          peer: z.string().min(1).optional().describe("IP address of the peer to retrieve the status of"),
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewaysGetBgpPeerStatus(scopeOf(input), input.virtualNetworkGatewayName, input.peer),
    }),
    defineTool({
      name: "virtual_network_gateways_get_learned_routes",
      description: "List the routes the virtual network gateway learned, including BGP peer routes.",
      method: "POST",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
        })
        .strict(),
      execute: (input) => client.virtualNetworkGatewaysGetLearnedRoutes(scopeOf(input), input.virtualNetworkGatewayName),
    }),
    defineTool({
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description: "Get a pre-generated VPN profile package URL for a P2S client.",
      method: "POST",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl`,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewaysGetVpnProfilePackageUrl(scopeOf(input), input.virtualNetworkGatewayName),
    }),
    defineTool({
      name: "virtual_network_gateways_reset",
      description: "Reset the primary of the virtual network gateway in a resource group.",
      method: "POST",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
          gatewayVip: z.string().min(1).optional().describe("VIP address for active-active enabled gateways"),
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewaysReset(scopeOf(input), input.virtualNetworkGatewayName, input.gatewayVip),
    }),
    defineTool({
      name: "virtual_network_gateways_supported_vpn_devices",
      description: "Get an XML representation of the supported VPN devices.",
      method: "POST",
      path: `${BASE}/virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices`,
      operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      inputSchema: scopeSchema
        .extend({
          virtualNetworkGatewayName: z.string().min(1).describe("Virtual network gateway name"),
        })
        .strict(),
      execute: (input) =>
        client.virtualNetworkGatewaysSupportedVpnDevices(scopeOf(input), input.virtualNetworkGatewayName),
    }),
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
