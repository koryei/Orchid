/** Shape of a tool handler bound to an already-parsed argument object. */
export type ToolInvoke<C> = (client: C, params: Record<string, unknown>) => Promise<unknown>;

/** A single MCP tool definition bound to a client of type `C`. */
export interface McpTool<C = unknown> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: import("zod").ZodType<unknown, import("zod").ZodTypeDef, unknown>;
  readonly handler: (client: C, args: unknown) => Promise<unknown>;
}

/** Minimal MCP server facade bound to one SDK client. */
export interface McpServer<C = unknown> {
  readonly tools: readonly McpTool<C>[];
  callTool(name: string, args: unknown): Promise<unknown>;
}
