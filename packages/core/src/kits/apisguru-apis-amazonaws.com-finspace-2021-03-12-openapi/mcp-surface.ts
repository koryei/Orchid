/**
 * MCP tool factory shared through @factory/core.
 *
 * Every OpenAPI operation becomes exactly one tool with a strict Zod input
 * schema and an executable handler wired to the SDK transport. Untrusted tool
 * input is sanitized (prototype keys dropped, nesting bounded) before it is
 * validated or forwarded. Handlers are async so a schema rejection always
 * surfaces as a rejected promise, never as a synchronous throw.
 */
import { z } from "zod";
import { buildInputSchema } from "./schemas";
import { parseRows } from "./catalog";
import { sanitizeInput } from "./security";
import type { FinSpaceTransport, JsonObject } from "./transport";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, transport?: FinSpaceTransport) => Promise<unknown>;
}

/** Tool surface built from one endpoint table. */
export interface McpSurface {
  readonly tools: McpTool[];
  readonly byName: ReadonlyMap<string, McpTool>;
  find(name: string): McpTool | undefined;
  call(name: string, input: unknown, transport?: FinSpaceTransport): Promise<unknown>;
  list(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }>;
}

/**
 * Builds the tool surface of an endpoint table. `rows` are the same row
 * strings the SDK dispatches, so the tool schemas can never drift from the
 * endpoints the client actually speaks.
 */
export function defineMcpSurface(
  rows: readonly string[],
  makeTransport: () => FinSpaceTransport
): McpSurface {
  let shared: FinSpaceTransport | null = null;
  const defaultTransport = (): FinSpaceTransport => {
    shared ??= makeTransport();
    return shared;
  };

  const tools: McpTool[] = parseRows(rows).map((row) => {
    const inputSchema = buildInputSchema(row);
    return {
      name: row.n,
      description: row.d,
      method: row.m,
      path: row.p,
      inputSchema,
      handler: async (input: unknown, transport?: FinSpaceTransport): Promise<unknown> => {
        const parsed = inputSchema.parse(sanitizeInput(input)) as JsonObject;
        return (transport ?? defaultTransport()).call<unknown>(row.n, parsed);
      },
    };
  });

  const byName = new Map(tools.map((tool) => [tool.name, tool]));

  return {
    tools,
    byName,
    find(name: string): McpTool | undefined {
      return byName.get(name);
    },
    async call(name: string, input: unknown, transport?: FinSpaceTransport): Promise<unknown> {
      const tool = byName.get(name);
      if (tool === undefined) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(input, transport);
    },
    list(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
      return tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      }));
    },
  };
}
