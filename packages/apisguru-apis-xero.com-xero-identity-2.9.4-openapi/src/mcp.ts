/**
 * Semantic MCP (Model Context Protocol) server surface for the Xero OAuth 2
 * Identity Service API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link XeroIdentityClient}.
 */
import { z } from "zod";
import { XeroIdentityClient } from "./client";

/** A single MCP tool exposing one identity-service operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: XeroIdentityClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: XeroIdentityClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: XeroIdentityClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const connectionId = z
  .string()
  .min(1)
  .max(128)
  .describe("Unique identifier of the tenant connection to disconnect");

const authEventId = z
  .string()
  .uuid()
  .describe("Only return connections authorised by this shared auth event identifier");

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_connections",
    description: "Retrieves the tenant connections authorised for this user, optionally filtered by auth event id.",
    method: "GET",
    path: "/Connections",
    inputSchema: z.object({ authEventId: authEventId.optional() }).strict(),
    handler: (input, client) => client.getConnections(input.authEventId),
  }),
  defineTool({
    name: "delete_connection",
    description: "Deletes a tenant connection for this user, disconnecting that tenant from the application.",
    method: "DELETE",
    path: "/Connections/{id}",
    inputSchema: z.object({ id: connectionId }).strict(),
    handler: (input, client) => client.deleteConnection(input.id),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: XeroIdentityClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
