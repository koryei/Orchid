/**
 * Local MCP execution glue: the shared runner in `./tool-runner` does the
 * validating, scanning and error wrapping; this module only binds a schema
 * and a client call into an `McpTool`.
 */
import { z } from "zod";
import { OrchidClient } from "./client";
import type { McpTool } from "./mcp-types";
import { runTool } from "./tool-runner";

interface ToolOptions<S extends z.ZodTypeAny, Out> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: S;
  call: (client: OrchidClient, input: z.output<S>) => Promise<Out>;
}

/** Bind one schema and one SDK call into a callable MCP tool. */
export function makeTool<S extends z.ZodTypeAny, Out>(
  client: OrchidClient,
  opts: ToolOptions<S, Out>
): McpTool {
  return {
    name: opts.name,
    description: opts.description,
    method: opts.method,
    path: opts.path,
    operationId: opts.operationId,
    inputSchema: opts.schema,
    handler: (input: unknown) =>
      runTool(opts.schema, input, (parsed) => opts.call(client, parsed)),
  };
}
