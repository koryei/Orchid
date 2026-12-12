/**
 * Semantic MCP server for AWS Network Firewall (2020-11-12).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool set is generated from the same operation table as the SDK, so the
 * two surfaces can never drift.
 */
import type { z } from "zod";
import { NetworkFirewallClient, SDK_ENDPOINTS } from "./client";
import {
  buildTools,
  callTool as callToolOn,
  findTool as findToolIn,
  getSharedClient,
  listTools as listToolsOf,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/mcp";
import type { JsonObject } from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/transport";

export type { McpTool } from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/mcp";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: NetworkFirewallClient;
}

const create = (): NetworkFirewallClient => new NetworkFirewallClient();

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = buildTools(SDK_ENDPOINTS, create);

/** Lazily created default client used when a handler gets no explicit one. */
export function getShared(): NetworkFirewallClient {
  return getSharedClient(create) as NetworkFirewallClient;
}

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return findToolIn(MCP_TOOLS, name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export function callTool(
  name: string,
  input: JsonObject,
  client?: NetworkFirewallClient
): Promise<unknown> {
  return callToolOn(MCP_TOOLS, name, input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return listToolsOf(MCP_TOOLS);
}
