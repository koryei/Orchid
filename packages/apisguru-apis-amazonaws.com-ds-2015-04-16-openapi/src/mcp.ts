/**
 * Semantic MCP server for AWS Directory Service (2015-04-16).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The catalogue itself is assembled by `@factory/core` from the shared route
 * table, so the MCP surface can not drift from the SDK surface.
 */
import type { z } from "zod";
import { assembleToolCatalogue, type McpTool, type ToolClient } from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/mcp";
import { emptyInput } from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/schemas";
import { DESCRIPTIONS } from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/descriptions";
import { ROUTES } from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/endpoints";
import { DsClient } from "./client";
import { INPUTS } from "./mcp-schemas";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DsClient;
}

export type { McpTool };

let sharedClient: DsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DsClient {
  if (sharedClient === null) {
    sharedClient = new DsClient();
  }
  return sharedClient;
}

const catalogue = assembleToolCatalogue({
  routes: ROUTES,
  schemas: INPUTS,
  descriptions: DESCRIPTIONS,
  fallbackSchema: emptyInput(),
  serviceName: "AWS Directory Service",
  getClient: (): ToolClient => getSharedClient(),
});

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = catalogue.tools;

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return catalogue.findTool(name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: DsClient
): Promise<unknown> {
  return catalogue.callTool(name, input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return catalogue.listTools();
}
