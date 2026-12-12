/**
 * Semantic MCP server for Amazon WorkLink (2018-09-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool table, the schema assembly and the dispatch guards are shared
 * through @factory/core; this module only wires them to the WorkLink client.
 */
import { z } from "zod";
import { WorklinkClient, type JsonObject } from "./client";
import {
  FIELD_SCHEMAS,
  TOOL_FIELDS,
  isValidDomainName,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/mcp-vocabulary";
import {
  defineTool,
  dispatchTool,
  parseFieldList,
  toolInputSchema,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/mcp-tools";
import {
  SDK_ENDPOINTS,
  methodName,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/routes";
import { operationArgs } from "@factory/core/kits/apisguru-apis-amazonaws.com-worklink-2018-09-25-openapi/transport";

export { isValidDomainName };
export type { McpTool };

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: WorklinkClient;
}

let sharedClient: WorklinkClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): WorklinkClient {
  if (sharedClient === null) {
    sharedClient = new WorklinkClient();
  }
  return sharedClient;
}

const FIELDS = new Map(
  TOOL_FIELDS.map((line) => {
    const at = line.indexOf(":");
    return [line.slice(0, at), parseFieldList(line.slice(at + 1))] as const;
  })
);

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const list = FIELDS.get(endpoint.operationId);
  if (list === undefined) {
    throw new Error(`No field list for operation: ${endpoint.operationId}`);
  }
  return defineTool({
    name: endpoint.operationId,
    description: `Calls ${endpoint.operationId}: ${endpoint.method} ${endpoint.path} on Amazon WorkLink.`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: toolInputSchema(list, FIELD_SCHEMAS),
    handler: (input, client) => {
      const active = (client as WorklinkClient | undefined) ?? getSharedClient();
      const args = operationArgs(endpoint.operationId, input);
      const method = active[methodName(endpoint.operationId)];
      if (method === undefined) {
        throw new Error(`No SDK method for operation: ${endpoint.operationId}`);
      }
      return method(...args);
    },
  });
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/**
 * Invokes a tool by name with raw input.
 *
 * The payload is bounded before schema validation, and validation failures are
 * reported without echoing the offending input, so secrets in a malformed
 * payload never reach an error message or log.
 */
export function callTool(
  name: string,
  input: JsonObject,
  client?: WorklinkClient
): Promise<unknown> {
  return dispatchTool(MCP_TOOLS, name, input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
