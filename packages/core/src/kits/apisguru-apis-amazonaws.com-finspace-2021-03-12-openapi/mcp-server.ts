/**
 * Semantic MCP server for the Amazon FinSpace API (2021-03-12), shared through
 * @factory/core.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client. The tool factory, the schema vocabulary and the input sanitizer come
 * from the sibling core modules, so this file only declares the shared client
 * and publishes the generated surface.
 */
import { defineMcpSurface, type McpTool } from "./mcp-surface";
import { FinSpaceClient } from "./sdk-client";
import { ENDPOINT_ROWS } from "./endpoint-rows";
import type { ClientToken, JsonObject, TagMap } from "./types";

export type { McpTool };

let sharedClient: FinSpaceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FinSpaceClient {
  sharedClient ??= new FinSpaceClient();
  return sharedClient;
}

const surface = defineMcpSurface(ENDPOINT_ROWS, () => getSharedClient());

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = surface.tools;

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return surface.find(name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export function callTool(
  name: string,
  input: JsonObject,
  client?: FinSpaceClient
): Promise<unknown> {
  return surface.call(name, input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: McpTool["inputSchema"] }> {
  return surface.list();
}

/** Tag map type, re-exported for tool consumers. */
export type FinSpaceTagMap = TagMap;
/** Idempotency token type, re-exported for tool consumers. */
export type FinSpaceClientToken = ClientToken;
