import type { z } from "zod";
import { SDK_ENDPOINTS, type EndpointSpec } from "./client";
import { ApiError, redactText } from "./guards";
import { OrchidClient } from "./operations";
import {
  UnsafeMcpInputError,
  advertisedRoutesSchema,
  assertSafeInput,
  bgpPeerStatusSchema,
  connectionBodySchema,
  connectionResetSharedKeyBodySchema,
  connectionSchema,
  connectionSharedKeyBodySchema,
  connectionTagsSchema,
  localGatewayBodySchema,
  localGatewaySchema,
  localGatewayTagsSchema,
  resetGatewaySchema,
  resourceGroupOnlySchema,
  vpnClientIPsecBodySchema,
  vpnClientParametersBodySchema,
  vpnDeviceScriptBodySchema,
  vpnGatewayBodySchema,
  vpnGatewaySchema,
  vpnGatewayTagsSchema,
} from "./mcp-schemas";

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

/** Semantic MCP server exposing every operation of the Azure Network Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Name advertised by the MCP server. */
export const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger";
/** Version advertised by the MCP server. */
export const SERVER_VERSION = "0.0.1";

/** Strict input schema of every operation, keyed by operation id. */
const SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  VirtualNetworkGatewayConnections_List: resourceGroupOnlySchema,
  VirtualNetworkGatewayConnections_Delete: connectionSchema,
  VirtualNetworkGatewayConnections_Get: connectionSchema,
  VirtualNetworkGatewayConnections_UpdateTags: connectionTagsSchema,
  VirtualNetworkGatewayConnections_CreateOrUpdate: connectionBodySchema,
  VirtualNetworkGatewayConnections_GetSharedKey: connectionSchema,
  VirtualNetworkGatewayConnections_SetSharedKey: connectionSharedKeyBodySchema,
  VirtualNetworkGatewayConnections_ResetSharedKey: connectionResetSharedKeyBodySchema,
  VirtualNetworkGateways_VpnDeviceConfigurationScript: vpnDeviceScriptBodySchema,
  LocalNetworkGateways_List: resourceGroupOnlySchema,
  LocalNetworkGateways_Delete: localGatewaySchema,
  LocalNetworkGateways_Get: localGatewaySchema,
  LocalNetworkGateways_UpdateTags: localGatewayTagsSchema,
  LocalNetworkGateways_CreateOrUpdate: localGatewayBodySchema,
  VirtualNetworkGateways_List: resourceGroupOnlySchema,
  VirtualNetworkGateways_Delete: vpnGatewaySchema,
  VirtualNetworkGateways_Get: vpnGatewaySchema,
  VirtualNetworkGateways_UpdateTags: vpnGatewayTagsSchema,
  VirtualNetworkGateways_CreateOrUpdate: vpnGatewayBodySchema,
  VirtualNetworkGateways_ListConnections: vpnGatewaySchema,
  VirtualNetworkGateways_Generatevpnclientpackage: vpnClientParametersBodySchema,
  VirtualNetworkGateways_GenerateVpnProfile: vpnClientParametersBodySchema,
  VirtualNetworkGateways_GetAdvertisedRoutes: advertisedRoutesSchema,
  VirtualNetworkGateways_GetBgpPeerStatus: bgpPeerStatusSchema,
  VirtualNetworkGateways_GetLearnedRoutes: vpnGatewaySchema,
  VirtualNetworkGateways_GetVpnclientConnectionHealth: vpnGatewaySchema,
  VirtualNetworkGateways_GetVpnclientIpsecParameters: vpnGatewaySchema,
  VirtualNetworkGateways_GetVpnProfilePackageUrl: vpnGatewaySchema,
  VirtualNetworkGateways_Reset: resetGatewaySchema,
  VirtualNetworkGateways_ResetVpnClientSharedKey: vpnGatewaySchema,
  VirtualNetworkGateways_SetVpnclientIpsecParameters: vpnClientIPsecBodySchema,
  VirtualNetworkGateways_SupportedVpnDevices: vpnGatewaySchema,
};

/** Input field carrying the JSON body of an operation that accepts one. */
const BODY_KEYS: Readonly<Record<string, string>> = {
  VirtualNetworkGatewayConnections_UpdateTags: "parameters",
  VirtualNetworkGatewayConnections_CreateOrUpdate: "connection",
  VirtualNetworkGatewayConnections_SetSharedKey: "parameters",
  VirtualNetworkGatewayConnections_ResetSharedKey: "parameters",
  VirtualNetworkGateways_VpnDeviceConfigurationScript: "parameters",
  LocalNetworkGateways_UpdateTags: "parameters",
  LocalNetworkGateways_CreateOrUpdate: "localNetworkGateway",
  VirtualNetworkGateways_UpdateTags: "parameters",
  VirtualNetworkGateways_CreateOrUpdate: "virtualNetworkGateway",
  VirtualNetworkGateways_Generatevpnclientpackage: "parameters",
  VirtualNetworkGateways_GenerateVpnProfile: "parameters",
  VirtualNetworkGateways_SetVpnclientIpsecParameters: "parameters",
};

/** `VirtualNetworkGateways_Get` becomes `virtual_network_gateways_get`. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = error instanceof UnsafeMcpInputError ? raw : redactText(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Builds one MCP tool from an endpoint manifest entry. */
function buildTool(endpoint: EndpointSpec, client: OrchidClient): McpTool {
  const schema = SCHEMAS[endpoint.operationId] ?? resourceGroupOnlySchema;
  const bodyKey = BODY_KEYS[endpoint.operationId];
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: Record<string, unknown>;
      try {
        assertSafeInput(input);
        parsed = schema.parse(input) as Record<string, unknown>;
      } catch (error) {
        return errorResult(error);
      }
      const apiVersion = parsed["apiVersion"];
      try {
        const data = await client.call(
          endpoint.operationId,
          parsed,
          bodyKey === undefined ? undefined : parsed[bodyKey],
          { apiVersion: typeof apiVersion === "string" ? apiVersion : undefined }
        );
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(endpoint, client));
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
