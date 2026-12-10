import { z } from "zod";
import {
  API_PATHS,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type JsonObject,
  type ResourceListResult,
  type VpnClientIPsecParameters,
  type VpnClientParameters,
  type VpnDeviceScriptParameters,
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

/** Semantic MCP server exposing every operation of the Azure Network gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const connectionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the virtual network gateway connection");

const localGatewayNameSchema = z.string().min(1).describe("The name of the local network gateway");

const gatewayNameSchema = z.string().min(1).describe("The name of the virtual network gateway");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  apiVersion: apiVersionSchema,
};

const scopeSchema = z.object(scopeShape).strict();

const connectionSchema = z
  .object({ ...scopeShape, virtualNetworkGatewayConnectionName: connectionNameSchema })
  .strict();

const localGatewaySchema = z
  .object({ ...scopeShape, localNetworkGatewayName: localGatewayNameSchema })
  .strict();

const gatewaySchema = z
  .object({ ...scopeShape, virtualNetworkGatewayName: gatewayNameSchema })
  .strict();

const advertisedRoutesSchema = gatewaySchema
  .extend({ peer: z.string().min(1).describe("The IP address of the peer") })
  .strict();

const bgpPeerStatusSchema = gatewaySchema
  .extend({ peer: z.string().optional().describe("The IP address of the peer to retrieve the status of") })
  .strict();

const resetSchema = gatewaySchema
  .extend({
    gatewayVip: z
      .string()
      .optional()
      .describe("Virtual network gateway vip address supplied to the begin reset of the active-active gateway"),
  })
  .strict();

const tagsBodySchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict()
  .describe("Tags object for patch operations");

const resourceBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: z.record(z.unknown()).optional().describe("Resource-specific properties"),
  })
  .strict()
  .describe("Azure resource payload");

const sharedKeyBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    value: z.string().describe("The virtual network connection shared key value"),
  })
  .strict();

const resetSharedKeyBodySchema = z
  .object({
    keyLength: z.number().int().min(1).max(128).describe("The virtual network connection reset shared key length"),
  })
  .strict();

const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z
      .enum(["EAPTLS", "EAPMSCHAPv2"])
      .optional()
      .describe("VPN client authentication method"),
    clientRootCertificates: z
      .array(z.string())
      .optional()
      .describe("Client root certificates public certificate data encoded as Base-64 strings"),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional().describe("VPN client processor architecture"),
    radiusServerAuthCertificate: z
      .string()
      .optional()
      .describe("Public certificate data for the radius server authentication certificate"),
  })
  .strict();

const vpnClientIpsecParametersSchema = z
  .object({
    saLifeTimeSeconds: z.number().int().describe("The IPSec Security Association lifetime in seconds"),
    saDataSizeKilobytes: z.number().int().describe("The IPSec Security Association payload size in KB"),
    ipsecEncryption: z.string().min(1).describe("The IPSec encryption algorithm"),
    ipsecIntegrity: z.string().min(1).describe("The IPSec integrity algorithm"),
    ikeEncryption: z.string().min(1).describe("The IKE encryption algorithm"),
    ikeIntegrity: z.string().min(1).describe("The IKE integrity algorithm"),
    dhGroup: z.string().min(1).describe("The DH Groups used in IKE Phase 1 for initial SA"),
    pfsGroup: z.string().min(1).describe("The Pfs Groups used in IKE Phase 2 for new child SA"),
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.schema,
    handler: (input) => run(definition.schema, input, definition.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "virtual_network_gateway_connections_list",
      description:
        "Retrieves all the virtual network gateways connections created in a resource group (GET .../connections).",
      method: "GET",
      path: API_PATHS.connections,
      operationId: "VirtualNetworkGatewayConnections_List",
      schema: scopeSchema,
      execute: async (p): Promise<ResourceListResult<JsonObject>> =>
        client.virtualNetworkGatewayConnectionsList({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_delete",
      description: "Deletes the specified virtual network Gateway connection (DELETE .../connections/{name}).",
      method: "DELETE",
      path: API_PATHS.connection,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      schema: connectionSchema,
      execute: async (p): Promise<void> =>
        client.virtualNetworkGatewayConnectionsDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_get",
      description: "Gets the specified virtual network gateway connection by resource group (GET .../connections/{name}).",
      method: "GET",
      path: API_PATHS.connection,
      operationId: "VirtualNetworkGatewayConnections_Get",
      schema: connectionSchema,
      execute: async (p): Promise<JsonObject> =>
        client.virtualNetworkGatewayConnectionsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_update_tags",
      description: "Updates a virtual network gateway connection tags (PATCH .../connections/{name}).",
      method: "PATCH",
      path: API_PATHS.connection,
      operationId: "VirtualNetworkGatewayConnections_UpdateTags",
      schema: connectionSchema.extend({ body: tagsBodySchema }).strict(),
      execute: async (p): Promise<JsonObject> =>
        client.virtualNetworkGatewayConnectionsUpdateTags(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
            apiVersion: p.apiVersion,
          },
          p.body
        ),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_create_or_update",
      description: "Creates or updates a virtual network gateway connection (PUT .../connections/{name}).",
      method: "PUT",
      path: API_PATHS.connection,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      schema: connectionSchema.extend({ body: resourceBodySchema }).strict(),
      execute: async (p): Promise<JsonObject> =>
        client.virtualNetworkGatewayConnectionsCreateOrUpdate(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
            apiVersion: p.apiVersion,
          },
          p.body
        ),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_get_shared_key",
      description:
        "Retrieves the shared key of a virtual network gateway connection (GET .../connections/{name}/sharedkey).",
      method: "GET",
      path: API_PATHS.connectionSharedKey,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      schema: connectionSchema,
      execute: async (p): Promise<ConnectionSharedKey> =>
        client.virtualNetworkGatewayConnectionsGetSharedKey({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_set_shared_key",
      description:
        "Sets the shared key of a virtual network gateway connection (PUT .../connections/{name}/sharedkey).",
      method: "PUT",
      path: API_PATHS.connectionSharedKey,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      schema: connectionSchema.extend({ body: sharedKeyBodySchema }).strict(),
      execute: async (p): Promise<ConnectionSharedKey> =>
        client.virtualNetworkGatewayConnectionsSetSharedKey(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
            apiVersion: p.apiVersion,
          },
          p.body
        ),
    }),
    makeTool({
      name: "virtual_network_gateway_connections_reset_shared_key",
      description:
        "Resets the shared key of a virtual network gateway connection (POST .../connections/{name}/sharedkey/reset).",
      method: "POST",
      path: API_PATHS.connectionSharedKeyReset,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      schema: connectionSchema.extend({ body: resetSharedKeyBodySchema }).strict(),
      execute: async (p): Promise<ConnectionResetSharedKey> =>
        client.virtualNetworkGatewayConnectionsResetSharedKey(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
            apiVersion: p.apiVersion,
          },
          p.body
        ),
    }),
    makeTool({
      name: "virtual_network_gateways_vpn_device_configuration_script",
      description:
        "Gets an xml format representation for vpn device configuration script " +
        "(POST .../connections/{name}/vpndeviceconfigurationscript).",
      method: "POST",
      path: API_PATHS.connectionVpnDeviceScript,
      operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
      schema: connectionSchema.extend({ body: vpnDeviceScriptParametersSchema }).strict(),
      execute: async (p): Promise<string> =>
        client.virtualNetworkGatewaysVpnDeviceConfigurationScript(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayConnectionName: p.virtualNetworkGatewayConnectionName,
            apiVersion: p.apiVersion,
          },
          p.body as VpnDeviceScriptParameters
        ),
    }),
    makeTool({
      name: "local_network_gateways_list",
      description: "Gets all the local network gateways in a resource group (GET .../localNetworkGateways).",
      method: "GET",
      path: API_PATHS.localNetworkGateways,
      operationId: "LocalNetworkGateways_List",
      schema: scopeSchema,
      execute: async (p): Promise<ResourceListResult<JsonObject>> =>
        client.localNetworkGatewaysList({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "local_network_gateways_delete",
      description: "Deletes the specified local network gateway (DELETE .../localNetworkGateways/{name}).",
      method: "DELETE",
      path: API_PATHS.localNetworkGateway,
      operationId: "LocalNetworkGateways_Delete",
      schema: localGatewaySchema,
      execute: async (p): Promise<void> =>
        client.localNetworkGatewaysDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          localNetworkGatewayName: p.localNetworkGatewayName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "local_network_gateways_get",
      description: "Gets the specified local network gateway in a resource group (GET .../localNetworkGateways/{name}).",
      method: "GET",
      path: API_PATHS.localNetworkGateway,
      operationId: "LocalNetworkGateways_Get",
      schema: localGatewaySchema,
      execute: async (p): Promise<JsonObject> =>
        client.localNetworkGatewaysGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          localNetworkGatewayName: p.localNetworkGatewayName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "local_network_gateways_update_tags",
      description: "Updates a local network gateway tags (PATCH .../localNetworkGateways/{name}).",
      method: "PATCH",
      path: API_PATHS.localNetworkGateway,
      operationId: "LocalNetworkGateways_UpdateTags",
      schema: localGatewaySchema.extend({ body: tagsBodySchema }).strict(),
      execute: async (p): Promise<JsonObject> =>
        client.localNetworkGatewaysUpdateTags(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            localNetworkGatewayName: p.localNetworkGatewayName,
            apiVersion: p.apiVersion,
          },
          p.body
        ),
    }),
    makeTool({
      name: "local_network_gateways_create_or_update",
      description: "Creates or updates a local network gateway (PUT .../localNetworkGateways/{name}).",
      method: "PUT",
      path: API_PATHS.localNetworkGateway,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      schema: localGatewaySchema.extend({ body: resourceBodySchema }).strict(),
      execute: async (p): Promise<JsonObject> =>
        client.localNetworkGatewaysCreateOrUpdate(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            localNetworkGatewayName: p.localNetworkGatewayName,
            apiVersion: p.apiVersion,
          },
          p.body
        ),
    }),
    makeTool({
      name: "virtual_network_gateways_list",
      description: "Gets all virtual network gateways by resource group (GET .../virtualNetworkGateways).",
      method: "GET",
      path: API_PATHS.virtualNetworkGateways,
      operationId: "VirtualNetworkGateways_List",
      schema: scopeSchema,
      execute: async (p): Promise<ResourceListResult<JsonObject>> =>
        client.virtualNetworkGatewaysList({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_delete",
      description: "Deletes the specified virtual network gateway (DELETE .../virtualNetworkGateways/{name}).",
      method: "DELETE",
      path: API_PATHS.virtualNetworkGateway,
      operationId: "VirtualNetworkGateways_Delete",
      schema: gatewaySchema,
      execute: async (p): Promise<void> =>
        client.virtualNetworkGatewaysDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_get",
      description: "Gets the specified virtual network gateway by resource group (GET .../virtualNetworkGateways/{name}).",
      method: "GET",
      path: API_PATHS.virtualNetworkGateway,
      operationId: "VirtualNetworkGateways_Get",
      schema: gatewaySchema,
      execute: async (p): Promise<JsonObject> =>
        client.virtualNetworkGatewaysGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_update_tags",
      description: "Updates a virtual network gateway tags (PATCH .../virtualNetworkGateways/{name}).",
      method: "PATCH",
      path: API_PATHS.virtualNetworkGateway,
      operationId: "VirtualNetworkGateways_UpdateTags",
      schema: gatewaySchema.extend({ body: tagsBodySchema }).strict(),
      execute: async (p): Promise<JsonObject> =>
        client.virtualNetworkGatewaysUpdateTags(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
            apiVersion: p.apiVersion,
          },
          p.body
        ),
    }),
    makeTool({
      name: "virtual_network_gateways_create_or_update",
      description: "Creates or updates a virtual network gateway (PUT .../virtualNetworkGateways/{name}).",
      method: "PUT",
      path: API_PATHS.virtualNetworkGateway,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      schema: gatewaySchema.extend({ body: resourceBodySchema }).strict(),
      execute: async (p): Promise<JsonObject> =>
        client.virtualNetworkGatewaysCreateOrUpdate(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
            apiVersion: p.apiVersion,
          },
          p.body
        ),
    }),
    makeTool({
      name: "virtual_network_gateways_list_connections",
      description: "Gets all the connections in a virtual network gateway (GET .../virtualNetworkGateways/{name}/connections).",
      method: "GET",
      path: API_PATHS.virtualNetworkGatewayConnections,
      operationId: "VirtualNetworkGateways_ListConnections",
      schema: gatewaySchema,
      execute: async (p): Promise<ResourceListResult<JsonObject>> =>
        client.virtualNetworkGatewaysListConnections({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_generatevpnclientpackage",
      description:
        "Generates a VPN client package for a P2S client of the gateway (POST .../virtualNetworkGateways/{name}/generatevpnclientpackage).",
      method: "POST",
      path: API_PATHS.generateVpnClientPackage,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      schema: gatewaySchema.extend({ body: vpnClientParametersSchema }).strict(),
      execute: async (p): Promise<string> =>
        client.virtualNetworkGatewaysGenerateVpnClientPackage(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
            apiVersion: p.apiVersion,
          },
          p.body as VpnClientParameters
        ),
    }),
    makeTool({
      name: "virtual_network_gateways_generate_vpn_profile",
      description:
        "Generates a VPN profile for a P2S client of the gateway (POST .../virtualNetworkGateways/{name}/generatevpnprofile).",
      method: "POST",
      path: API_PATHS.generateVpnProfile,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      schema: gatewaySchema.extend({ body: vpnClientParametersSchema }).strict(),
      execute: async (p): Promise<string> =>
        client.virtualNetworkGatewaysGenerateVpnProfile(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
            apiVersion: p.apiVersion,
          },
          p.body as VpnClientParameters
        ),
    }),
    makeTool({
      name: "virtual_network_gateways_get_advertised_routes",
      description:
        "Retrieves routes the gateway is advertising to a peer (POST .../virtualNetworkGateways/{name}/getAdvertisedRoutes).",
      method: "POST",
      path: API_PATHS.advertisedRoutes,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      schema: advertisedRoutesSchema,
      execute: async (p): Promise<JsonObject> =>
        client.virtualNetworkGatewaysGetAdvertisedRoutes({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          peer: p.peer,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_get_bgp_peer_status",
      description:
        "Retrieves the status of all BGP peers (POST .../virtualNetworkGateways/{name}/getBgpPeerStatus).",
      method: "POST",
      path: API_PATHS.bgpPeerStatus,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      schema: bgpPeerStatusSchema,
      execute: async (p) =>
        client.virtualNetworkGatewaysGetBgpPeerStatus({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          peer: p.peer,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_get_learned_routes",
      description:
        "Retrieves routes the gateway has learned, including BGP routes (POST .../virtualNetworkGateways/{name}/getLearnedRoutes).",
      method: "POST",
      path: API_PATHS.learnedRoutes,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      schema: gatewaySchema,
      execute: async (p) =>
        client.virtualNetworkGatewaysGetLearnedRoutes({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_get_vpnclient_ipsec_parameters",
      description:
        "Retrieves the vpnclient ipsec policy for a P2S client (POST .../virtualNetworkGateways/{name}/getvpnclientipsecparameters).",
      method: "POST",
      path: API_PATHS.vpnClientIpsecParameters,
      operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
      schema: gatewaySchema,
      execute: async (p): Promise<VpnClientIPsecParameters> =>
        client.virtualNetworkGatewaysGetVpnclientIpsecParameters({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_get_vpn_profile_package_url",
      description:
        "Gets a pre-generated VPN profile URL (POST .../virtualNetworkGateways/{name}/getvpnprofilepackageurl).",
      method: "POST",
      path: API_PATHS.vpnProfilePackageUrl,
      operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
      schema: gatewaySchema,
      execute: async (p): Promise<string> =>
        client.virtualNetworkGatewaysGetVpnProfilePackageUrl({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_reset",
      description: "Resets the primary of the virtual network gateway (POST .../virtualNetworkGateways/{name}/reset).",
      method: "POST",
      path: API_PATHS.reset,
      operationId: "VirtualNetworkGateways_Reset",
      schema: resetSchema,
      execute: async (p): Promise<JsonObject> =>
        client.virtualNetworkGatewaysReset({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          gatewayVip: p.gatewayVip,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_reset_vpn_client_shared_key",
      description:
        "Resets the VPN client shared key of the gateway (POST .../virtualNetworkGateways/{name}/resetvpnclientsharedkey).",
      method: "POST",
      path: API_PATHS.resetVpnClientSharedKey,
      operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
      schema: gatewaySchema,
      execute: async (p): Promise<void> =>
        client.virtualNetworkGatewaysResetVpnClientSharedKey({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "virtual_network_gateways_set_vpnclient_ipsec_parameters",
      description:
        "Sets the vpnclient ipsec policy for a P2S client (POST .../virtualNetworkGateways/{name}/setvpnclientipsecparameters).",
      method: "POST",
      path: API_PATHS.setVpnClientIpsecParameters,
      operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
      schema: gatewaySchema.extend({ body: vpnClientIpsecParametersSchema }).strict(),
      execute: async (p): Promise<VpnClientIPsecParameters> =>
        client.virtualNetworkGatewaysSetVpnclientIpsecParameters(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            virtualNetworkGatewayName: p.virtualNetworkGatewayName,
            apiVersion: p.apiVersion,
          },
          p.body
        ),
    }),
    makeTool({
      name: "virtual_network_gateways_supported_vpn_devices",
      description:
        "Gets an xml format representation for supported vpn devices (POST .../virtualNetworkGateways/{name}/supportedvpndevices).",
      method: "POST",
      path: API_PATHS.supportedVpnDevices,
      operationId: "VirtualNetworkGateways_SupportedVpnDevices",
      schema: gatewaySchema,
      execute: async (p): Promise<string> =>
        client.virtualNetworkGatewaysSupportedVpnDevices({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          virtualNetworkGatewayName: p.virtualNetworkGatewayName,
          apiVersion: p.apiVersion,
        }),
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
