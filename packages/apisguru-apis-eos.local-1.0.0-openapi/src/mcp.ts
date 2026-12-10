/**
 * Semantic MCP (Model Context Protocol) server surface for the EOSIO Net API
 * (1.0.0).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link EosNetClient}.
 */
import { z } from "zod";
import { EosNetClient } from "./client";

/** A single MCP tool exposing one Net API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: EosNetClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  call: (client: EosNetClient, input: z.infer<S>) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function op<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (args: unknown, client: EosNetClient): Promise<unknown> =>
      spec.call(client, spec.inputSchema.parse(args)),
  };
}

// ---- shared input schemas --------------------------------------------------

const endpoint = z
  .string()
  .min(1)
  .describe("Peer endpoint expressed as either an IP address or a URL");

const connectBody = z
  .object({ endpoint })
  .strict()
  .describe("Request body for /net/connect");

const disconnectBody = z
  .object({ endpoint })
  .strict()
  .describe("Request body for /net/disconnect");

const statusBody = z
  .object({ endpoint })
  .strict()
  .describe("Request body for /net/status");

const connectionsBody = z
  .object({})
  .strict()
  .optional()
  .describe("Empty request body; the OpenAPI document declares no properties");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  op({
    name: "connect",
    description: "Initiate a connection to a specified peer.",
    method: "POST",
    path: "/net/connect",
    inputSchema: connectBody,
    call: (c, i) => c.connect(i),
  }),
  op({
    name: "connections",
    description: "Returns an array of all peer connection statuses.",
    method: "POST",
    path: "/net/connections",
    inputSchema: connectionsBody,
    call: (c, i) => c.connections(i ?? {}),
  }),
  op({
    name: "disconnect",
    description: "Initiate disconnection from a specified peer.",
    method: "POST",
    path: "/net/disconnect",
    inputSchema: disconnectBody,
    call: (c, i) => c.disconnect(i),
  }),
  op({
    name: "status",
    description: "Retrieves the connection status for a specified peer.",
    method: "POST",
    path: "/net/status",
    inputSchema: statusBody,
    call: (c, i) => c.status(i),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: EosNetClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
