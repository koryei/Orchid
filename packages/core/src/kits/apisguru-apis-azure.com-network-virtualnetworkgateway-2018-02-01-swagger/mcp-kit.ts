/**
 * Shared MCP catalogue of the Azure Virtual Network Gateway API.
 *
 * One semantic tool per endpoint-table row. The input schema is assembled from
 * the row's path placeholders (a strict Zod object), plus the row's query
 * parameter and body schema, so no schema is typed out by hand and no operation
 * can be forgotten.
 */
import { z } from "zod";
import { OPS, BODY, type OpRow } from "./routes";
import {
  MAX_TEXT_LENGTH,
  PATH_SCHEMAS,
  connectionBodySchema,
  gatewayBodySchema,
  localNetworkGatewayBodySchema,
  resetSharedKeySchema,
  safeSegment,
  sharedKeySchema,
  tagsSchema,
  vpnClientIpsecSchema,
  vpnClientParametersSchema,
  vpnDeviceScriptSchema,
} from "./segments";
import { SECRET_SHAPE, redactSecrets } from "./guards";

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

/** Semantic MCP server exposing every operation of the Virtual Network Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Name of the generated MCP server. */
export const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-02-01-swagger";
/** Version of the generated MCP server. */
export const SERVER_VERSION = "0.0.1";

/** Body schema of a write row, keyed by its public method name. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  updateConnectionTags: tagsSchema,
  createOrUpdateConnection: connectionBodySchema,
  setSharedKey: sharedKeySchema,
  resetSharedKey: resetSharedKeySchema,
  vpnDeviceConfigurationScript: vpnDeviceScriptSchema,
  updateLocalNetworkGatewayTags: tagsSchema,
  createOrUpdateLocalNetworkGateway: localNetworkGatewayBodySchema,
  updateGatewayTags: tagsSchema,
  createOrUpdateGateway: gatewayBodySchema,
  generateVpnClientPackage: vpnClientParametersSchema,
  generateVpnProfile: vpnClientParametersSchema,
  setVpnclientIpsecParameters: vpnClientIpsecSchema,
};

/** Query parameter schema of a row, keyed by its public method name. */
const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  getAdvertisedRoutes: safeSegment("The peer address.").describe("The IP address of the peer."),
  getBgpPeerStatus: safeSegment("The peer address.").optional().describe("The IP address of the peer to query."),
  resetGateway: safeSegment("The gateway VIP.").optional().describe("The virtual network gateway VIP address."),
};

/** Tool name of every operation, preserving the published catalogue names. */
const TOOL_NAMES: Readonly<Record<string, string>> = {
  VirtualNetworkGatewayConnections_List: "connections_list",
  VirtualNetworkGatewayConnections_Delete: "connections_delete",
  VirtualNetworkGatewayConnections_Get: "connections_get",
  VirtualNetworkGatewayConnections_UpdateTags: "connections_update_tags",
  VirtualNetworkGatewayConnections_CreateOrUpdate: "connections_create_or_update",
  VirtualNetworkGatewayConnections_GetSharedKey: "connections_get_shared_key",
  VirtualNetworkGatewayConnections_SetSharedKey: "connections_set_shared_key",
  VirtualNetworkGatewayConnections_ResetSharedKey: "connections_reset_shared_key",
  VirtualNetworkGateways_VpnDeviceConfigurationScript: "connections_vpn_device_configuration_script",
  LocalNetworkGateways_List: "local_network_gateways_list",
  LocalNetworkGateways_Delete: "local_network_gateways_delete",
  LocalNetworkGateways_Get: "local_network_gateways_get",
  LocalNetworkGateways_UpdateTags: "local_network_gateways_update_tags",
  LocalNetworkGateways_CreateOrUpdate: "local_network_gateways_create_or_update",
  VirtualNetworkGateways_List: "virtual_network_gateways_list",
  VirtualNetworkGateways_Delete: "virtual_network_gateways_delete",
  VirtualNetworkGateways_Get: "virtual_network_gateways_get",
  VirtualNetworkGateways_UpdateTags: "virtual_network_gateways_update_tags",
  VirtualNetworkGateways_CreateOrUpdate: "virtual_network_gateways_create_or_update",
  VirtualNetworkGateways_ListConnections: "virtual_network_gateways_list_connections",
  VirtualNetworkGateways_Generatevpnclientpackage: "virtual_network_gateways_generate_vpn_client_package",
  VirtualNetworkGateways_GenerateVpnProfile: "virtual_network_gateways_generate_vpn_profile",
  VirtualNetworkGateways_GetAdvertisedRoutes: "virtual_network_gateways_get_advertised_routes",
  VirtualNetworkGateways_GetBgpPeerStatus: "virtual_network_gateways_get_bgp_peer_status",
  VirtualNetworkGateways_GetLearnedRoutes: "virtual_network_gateways_get_learned_routes",
  VirtualNetworkGateways_GetVpnclientIpsecParameters: "virtual_network_gateways_get_vpnclient_ipsec_parameters",
  VirtualNetworkGateways_GetVpnProfilePackageUrl: "virtual_network_gateways_get_vpn_profile_package_url",
  VirtualNetworkGateways_Reset: "virtual_network_gateways_reset",
  VirtualNetworkGateways_SetVpnclientIpsecParameters: "virtual_network_gateways_set_vpnclient_ipsec_parameters",
  VirtualNetworkGateways_SupportedVpnDevices: "virtual_network_gateways_supported_vpn_devices",
};

/** Short description of every operation, keyed by operationId. */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  VirtualNetworkGatewayConnections_List:
    "Retrieves all the virtual network gateway connections created in a resource group.",
  VirtualNetworkGatewayConnections_Delete: "Deletes the specified virtual network gateway connection.",
  VirtualNetworkGatewayConnections_Get: "Gets the specified virtual network gateway connection by resource group.",
  VirtualNetworkGatewayConnections_UpdateTags: "Updates the tags of a virtual network gateway connection.",
  VirtualNetworkGatewayConnections_CreateOrUpdate:
    "Creates or updates a virtual network gateway connection in a resource group.",
  VirtualNetworkGatewayConnections_GetSharedKey: "Retrieves the shared key of a virtual network gateway connection.",
  VirtualNetworkGatewayConnections_SetSharedKey: "Sets the shared key of a virtual network gateway connection.",
  VirtualNetworkGatewayConnections_ResetSharedKey: "Resets the shared key of a virtual network gateway connection.",
  VirtualNetworkGateways_VpnDeviceConfigurationScript:
    "Gets an XML representation of the VPN device configuration script.",
  LocalNetworkGateways_List: "Gets all the local network gateways in a resource group.",
  LocalNetworkGateways_Delete: "Deletes the specified local network gateway.",
  LocalNetworkGateways_Get: "Gets the specified local network gateway in a resource group.",
  LocalNetworkGateways_UpdateTags: "Updates the tags of a local network gateway.",
  LocalNetworkGateways_CreateOrUpdate: "Creates or updates a local network gateway in a resource group.",
  VirtualNetworkGateways_List: "Gets all virtual network gateways by resource group.",
  VirtualNetworkGateways_Delete: "Deletes the specified virtual network gateway.",
  VirtualNetworkGateways_Get: "Gets the specified virtual network gateway by resource group.",
  VirtualNetworkGateways_UpdateTags: "Updates the tags of a virtual network gateway.",
  VirtualNetworkGateways_CreateOrUpdate: "Creates or updates a virtual network gateway in a resource group.",
  VirtualNetworkGateways_ListConnections: "Gets all the connections in a virtual network gateway.",
  VirtualNetworkGateways_Generatevpnclientpackage:
    "Generates a VPN client package for a P2S client of the virtual network gateway.",
  VirtualNetworkGateways_GenerateVpnProfile:
    "Generates a VPN profile for a P2S client of the virtual network gateway.",
  VirtualNetworkGateways_GetAdvertisedRoutes:
    "Retrieves the routes the virtual network gateway advertises to a peer.",
  VirtualNetworkGateways_GetBgpPeerStatus: "Retrieves the status of all BGP peers of the virtual network gateway.",
  VirtualNetworkGateways_GetLearnedRoutes:
    "Retrieves the routes the virtual network gateway has learned, including BGP routes.",
  VirtualNetworkGateways_GetVpnclientIpsecParameters:
    "Retrieves the vpnclient IPsec policy for a P2S client of the virtual network gateway.",
  VirtualNetworkGateways_GetVpnProfilePackageUrl:
    "Gets a pre-generated VPN profile for a P2S client of the virtual network gateway.",
  VirtualNetworkGateways_Reset: "Resets the primary of the virtual network gateway in the specified resource group.",
  VirtualNetworkGateways_SetVpnclientIpsecParameters:
    "Sets the vpnclient IPsec policy for a P2S client of the virtual network gateway.",
  VirtualNetworkGateways_SupportedVpnDevices: "Gets an XML representation of the supported VPN devices.",
};

function pathNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

/** Strict input schema of one row: its path parameters, query parameter and body. */
export function rowInputSchema(row: OpRow): z.ZodTypeAny {
  const [, path, , name, , query, mode] = row;
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const placeholder of pathNames(path)) {
    shape[placeholder] = PATH_SCHEMAS[placeholder] ?? safeSegment(`The ${placeholder} path parameter.`);
  }
  if (query) {
    const querySchema = QUERY_SCHEMAS[name];
    if (querySchema !== undefined) shape[query] = querySchema;
  }
  if (mode !== undefined && (mode & BODY) !== 0) {
    const bodySchema = BODY_SCHEMAS[name];
    if (bodySchema !== undefined) shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

/** Serializes one handler result into an MCP text block. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Redact credentials and cap length so error results never leak a token. */
export function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const redacted = String(redactSecrets(raw)).replace(SECRET_SHAPE, "Bearer [REDACTED]");
  const message = redacted.length > MAX_TEXT_LENGTH ? redacted.slice(0, MAX_TEXT_LENGTH) : redacted;
  const status = typeof (error as { status?: unknown }).status === "number" ? (error as { status: number }).status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Untyped operation method used by the generated handlers. */
type OperationCall = (...args: unknown[]) => Promise<unknown>;

/**
 * Builds one MCP tool per endpoint row, bound to the matching method of
 * `surface`. The input schema is derived from the row, so no schema is typed by
 * hand and no operation can be forgotten.
 */
export function buildTools(surface: Record<string, OperationCall>): readonly McpTool[] {
  return OPS.map((row) => {
    const [method, path, operationId, name, param, query, mode] = row;
    const inputSchema = rowInputSchema(row);
    const call = surface[name];
    const wantsBody = mode !== undefined && (mode & BODY) !== 0;
    return {
      name: TOOL_NAMES[operationId] ?? name,
      description: DESCRIPTIONS[operationId] ?? `${method} ${path}`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const values = parsed.data as Record<string, unknown>;
        const args: unknown[] = [values.subscriptionId, values.resourceGroupName];
        if (param) args.push(values[param]);
        if (query) args.push(values[query]);
        if (wantsBody) args.push(values.body);
        if (call === undefined) return errorResult(new Error(`No SDK method for ${operationId}`));
        try {
          return textResult(await call(...args));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Builds the semantic MCP server over an SDK surface. */
export function buildServer(surface: Record<string, OperationCall>): McpServer {
  const tools = buildTools(surface);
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
