import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ParamValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Virtual Network Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const pathParamSchema = z.record(z.string().min(1)).optional();
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(queryValueSchema).optional();
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]).optional();
const headersSchema = z.record(z.string()).optional();

/** Strict, shared input schema for every generated operation tool. */
export const TOOL_INPUT_SCHEMA = z
  .object({
    pathParams: pathParamSchema.describe("Values for {placeholder} segments of the operation path"),
    query: querySchema.describe("Query-string parameters such as peer or gatewayVip"),
    body: bodySchema.describe("JSON request body for PUT and POST operations"),
    headers: headersSchema.describe("Extra HTTP headers for this call"),
  })
  .strict();

/** Parsed input shared by every tool handler. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

interface OperationDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
}

const OPERATIONS: readonly OperationDefinition[] = [
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections", operationId: "VirtualNetworkGatewayConnections_List", description: "The List VirtualNetworkGatewayConnections operation retrieves all the virtual network gateways connections created." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_Delete", description: "Deletes the specified virtual network Gateway connection." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_Get", description: "Gets the specified virtual network gateway connection by resource group." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}", operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate", description: "Creates or updates a virtual network gateway connection in the specified resource group." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey", operationId: "VirtualNetworkGatewayConnections_GetSharedKey", description: "The Get VirtualNetworkGatewayConnectionSharedKey operation retrieves information about the specified virtual network gateway connection shared key through Network resource provider." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey", operationId: "VirtualNetworkGatewayConnections_SetSharedKey", description: "The Put VirtualNetworkGatewayConnectionSharedKey operation sets the virtual network gateway connection shared key for passed virtual network gateway connection in the specified resource group through Network resource provider." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset", operationId: "VirtualNetworkGatewayConnections_ResetSharedKey", description: "The VirtualNetworkGatewayConnectionResetSharedKey operation resets the virtual network gateway connection shared key for passed virtual network gateway connection in the specified resource group through Network resource provider." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways", operationId: "LocalNetworkGateways_List", description: "Gets all the local network gateways in a resource group." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_Delete", description: "Deletes the specified local network gateway." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_Get", description: "Gets the specified local network gateway in a resource group." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways/{localNetworkGatewayName}", operationId: "LocalNetworkGateways_CreateOrUpdate", description: "Creates or updates a local network gateway in the specified resource group." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways", operationId: "VirtualNetworkGateways_List", description: "Gets all virtual network gateways by resource group." },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_Delete", description: "Deletes the specified virtual network gateway." },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_Get", description: "Gets the specified virtual network gateway by resource group." },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}", operationId: "VirtualNetworkGateways_CreateOrUpdate", description: "Creates or updates a virtual network gateway in the specified resource group." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage", operationId: "VirtualNetworkGateways_Generatevpnclientpackage", description: "Generates VPN client package for P2S client of the virtual network gateway in the specified resource group." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes", operationId: "VirtualNetworkGateways_GetAdvertisedRoutes", description: "This operation retrieves a list of routes the virtual network gateway is advertising to the specified peer." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus", operationId: "VirtualNetworkGateways_GetBgpPeerStatus", description: "The GetBgpPeerStatus operation retrieves the status of all BGP peers." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes", operationId: "VirtualNetworkGateways_GetLearnedRoutes", description: "This operation retrieves a list of routes the virtual network gateway has learned, including routes learned from BGP peers." },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/reset", operationId: "VirtualNetworkGateways_Reset", description: "Resets the primary of the virtual network gateway in the specified resource group." },
];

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

function sanitizeName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function toPathParams(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.pathParams ?? {})) {
    out[key] = value;
  }
  return out;
}

function toQuery(input: ToolInput): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.query ?? {})) {
    out[key] = value;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => ({
    name: sanitizeName(operation.operationId),
    description: `${operation.description} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: TOOL_INPUT_SCHEMA,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = TOOL_INPUT_SCHEMA.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        const data = await client.call(operation.method, operation.path, toPathParams(parsed.data), {
          query: toQuery(parsed.data),
          body: parsed.data.body,
          headers: parsed.data.headers,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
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
