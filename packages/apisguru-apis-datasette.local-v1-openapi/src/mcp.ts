/**
 * Semantic MCP (Model Context Protocol) server surface for the Datasette API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link DatasetteClient}.
 */
import { z } from "zod";
import { DatasetteClient } from "./client";

/** A single MCP tool exposing one Datasette operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DatasetteClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: DatasetteClient) => Promise<unknown>;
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
    handler: (args: unknown, client: DatasetteClient): Promise<unknown> => config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/**
 * A SQLite SQL statement. The Datasette server rejects PRAGMA statements, so
 * they are refused locally too instead of being sent over the wire.
 */
const sqlStatement = z
  .string()
  .min(1)
  .max(100_000)
  .refine((value) => !/^\s*pragma\b/i.test(value), { message: "PRAGMA statements are not allowed" })
  .describe("The SQLite SQL query to execute against the content database");

/** The only response shape the endpoint supports is `array`. */
const responseShape = z.enum(["array"]).describe('The shape of the response data. Must be "array"');

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "query_content",
    description: "Executes a SQLite SQL query against the Datasette content database and returns the rows as JSON.",
    method: "GET",
    path: "/content.json",
    inputSchema: z
      .object({
        sql: sqlStatement,
        _shape: responseShape.optional(),
      })
      .strict(),
    handler: (input, client) => client.query({ sql: input.sql, _shape: input._shape }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: DatasetteClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
