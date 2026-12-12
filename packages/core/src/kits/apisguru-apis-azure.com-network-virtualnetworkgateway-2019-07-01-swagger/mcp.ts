/**
 * Semantic MCP server over the Virtual Network Gateway SDK.
 *
 * Every tool is generated from one row of the operation table: its Zod input
 * schema comes from the row's path parameters (plus body and query fields) and
 * its handler calls the SDK with the parsed input.
 */
import type { z } from "zod";
import { VirtualNetworkGatewayClient } from "./client";
import { ARM, ROUTES } from "./routes";
import { QUERY_FIELDS, rowSchema } from "./schemas";
import { ApiError, UnsafeInputError, redactSecrets } from "./security";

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

/** Name advertised by the MCP server. */
export const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger";

/** Version advertised by the MCP server. */
export const SERVER_VERSION = "2019-07-01";

const MAX_INPUT_DEPTH = 16;
const MAX_INPUT_ENTRIES = 10_000;
const MAX_TEXT_LENGTH = 8192;
const POLLUTED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Tool name of every table row, in table order. */
export const TOOL_NAMES: readonly string[] = [
  "virtual_network_gateway_connections_list",
  "virtual_network_gateway_connections_delete",
  "virtual_network_gateway_connections_get",
  "virtual_network_gateway_connections_update_tags",
  "virtual_network_gateway_connections_create_or_update",
  "virtual_network_gateway_connections_get_shared_key",
  "virtual_network_gateway_connections_set_shared_key",
  "virtual_network_gateway_connections_reset_shared_key",
  "virtual_network_gateway_connections_start_packet_capture",
  "virtual_network_gateway_connections_stop_packet_capture",
  "virtual_network_gateways_vpn_device_configuration_script",
  "local_network_gateways_list",
  "local_network_gateways_delete",
  "local_network_gateways_get",
  "local_network_gateways_update_tags",
  "local_network_gateways_create_or_update",
  "virtual_network_gateways_list",
  "virtual_network_gateways_delete",
  "virtual_network_gateways_get",
  "virtual_network_gateways_update_tags",
  "virtual_network_gateways_create_or_update",
  "virtual_network_gateways_list_connections",
  "virtual_network_gateways_generate_vpn_client_package",
  "virtual_network_gateways_generate_vpn_profile",
  "virtual_network_gateways_get_advertised_routes",
  "virtual_network_gateways_get_bgp_peer_status",
  "virtual_network_gateways_get_learned_routes",
  "virtual_network_gateways_get_vpn_client_connection_health",
  "virtual_network_gateways_get_vpn_client_ipsec_parameters",
  "virtual_network_gateways_get_vpn_profile_package_url",
  "virtual_network_gateways_reset",
  "virtual_network_gateways_reset_vpn_client_shared_key",
  "virtual_network_gateways_set_vpn_client_ipsec_parameters",
  "virtual_network_gateways_start_packet_capture",
  "virtual_network_gateways_stop_packet_capture",
  "virtual_network_gateways_supported_vpn_devices",
];

/** Human readable summary of every table row, in table order. */
export const TOOL_DESCRIPTIONS: readonly string[] = [
  "List every virtual network gateway connection in a resource group.",
  "Delete a virtual network gateway connection.",
  "Get a virtual network gateway connection by name.",
  "Update the tags of a virtual network gateway connection.",
  "Create or update a virtual network gateway connection.",
  "Read the shared key of a virtual network gateway connection.",
  "Set the shared key of a virtual network gateway connection.",
  "Reset the shared key of a virtual network gateway connection.",
  "Start packet capture on a virtual network gateway connection.",
  "Stop packet capture on a virtual network gateway connection.",
  "Generate a VPN device configuration script for a connection.",
  "List the local network gateways of a resource group.",
  "Delete a local network gateway.",
  "Get a local network gateway by name.",
  "Update the tags of a local network gateway.",
  "Create or update a local network gateway.",
  "List the virtual network gateways of a resource group.",
  "Delete a virtual network gateway.",
  "Get a virtual network gateway by name.",
  "Update the tags of a virtual network gateway.",
  "Create or update a virtual network gateway.",
  "List the connections attached to a virtual network gateway.",
  "Generate a VPN client package for a P2S client of the gateway.",
  "Generate a VPN profile for a P2S client of the gateway.",
  "List the routes the virtual network gateway advertises to a peer.",
  "Retrieve the status of all BGP peers of the gateway.",
  "List the routes the virtual network gateway has learned.",
  "Get VPN client connection health details for P2S clients of the gateway.",
  "Read the VPN client IPSec policy of a P2S gateway.",
  "Get the pre-generated VPN profile package URL of the gateway.",
  "Reset the primary instance of a virtual network gateway.",
  "Reset the VPN client shared key of the virtual network gateway.",
  "Set the VPN client IPSec policy of a P2S gateway.",
  "Start packet capture on a virtual network gateway.",
  "Stop packet capture on a virtual network gateway.",
  "Get the XML representation of the supported VPN devices.",
];

/**
 * Iterative (non-recursive) hostile-input guard: rejects `__proto__`,
 * `constructor` and `prototype` keys at any depth, enforces depth and total
 * entry budgets, and refuses cyclic structures without ever blowing the stack.
 */
export function assertSafeToolInput(input: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  const seen = new WeakSet<object>();
  let entries = 0;
  while (stack.length > 0) {
    const next = stack.pop();
    if (!next) break;
    const { value, depth } = next;
    if (value === null || typeof value !== "object") continue;
    if (depth > MAX_INPUT_DEPTH) {
      throw new UnsafeInputError("Deeply nested tool input rejected");
    }
    if (seen.has(value)) {
      throw new UnsafeInputError("Cyclic tool input rejected");
    }
    seen.add(value);
    const pairs: readonly (readonly [string, unknown])[] = Array.isArray(value)
      ? value.map((item) => [String(item), item] as const)
      : Object.entries(value);
    entries += pairs.length;
    if (entries > MAX_INPUT_ENTRIES) {
      throw new UnsafeInputError("Tool input exceeds the maximum size");
    }
    for (const [key, item] of pairs) {
      if (POLLUTED_KEYS.has(key)) {
        throw new UnsafeInputError("Prototype pollution attempt rejected");
      }
      stack.push({ value: item, depth: depth + 1 });
    }
  }
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  const clipped = text.length > MAX_TEXT_LENGTH ? text.slice(0, MAX_TEXT_LENGTH) : text;
  return { content: [{ type: "text", text: clipped }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Query parameters of one row, read from the parsed input. */
function queryOf(index: number, parsed: Record<string, unknown>): Record<string, string> {
  const query: Record<string, string> = {};
  for (const key of QUERY_FIELDS[index] ?? []) {
    const value = parsed[key];
    if (typeof value === "string") {
      query[key] = value;
    }
  }
  return query;
}

/** Builds one MCP tool from a table row and an SDK client. */
function buildTool(index: number, client: VirtualNetworkGatewayClient): McpTool {
  const row = ROUTES[index];
  const schema = rowSchema(index);
  const name = TOOL_NAMES[index] ?? `operation_${index}`;
  return {
    name,
    description: TOOL_DESCRIPTIONS[index] ?? name,
    method: row?.[0] ?? "GET",
    path: `${ARM}${row?.[1] ?? ""}`,
    operationId: row?.[2] ?? name,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: Record<string, unknown>;
      try {
        assertSafeToolInput(input);
        parsed = schema.parse(input) as Record<string, unknown>;
      } catch (error) {
        return errorResult(error);
      }
      try {
        const data = await client.call<unknown>(index, parsed, queryOf(index, parsed));
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VirtualNetworkGatewayClient): readonly McpTool[] {
  return ROUTES.map((_row, index) => buildTool(index, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VirtualNetworkGatewayClient): McpServer {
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VirtualNetworkGatewayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VirtualNetworkGatewayClient());
