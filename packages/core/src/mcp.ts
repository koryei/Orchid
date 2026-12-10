import type { z } from "zod";
import { ApiError } from "./index";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of an API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Method, path template and operation id of one OpenAPI operation. */
export interface OperationRef {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Declarative definition of one MCP tool, bound to a client at build time. */
export interface ToolDefinition<Client, Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (client: Client, input: z.output<Schema>) => Promise<unknown>;
}

/** A definition bound lazily to a client, so a catalogue stays client-agnostic. */
export type ToolFactory<Client> = (client: Client) => McpTool;

/** Encodes a tool result as JSON text content. */
export function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Encodes a failure as an MCP tool error, prefixing the HTTP status when known. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Resolves the HTTP method, path template and operation id of a known operation. */
export function resolveOperation(endpoints: readonly OperationRef[], operationId: string): OperationRef {
  const found = endpoints.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path, operationId: found.operationId };
}

/** Binds one declarative definition to a client, validating input with its Zod schema. */
export function bindTool<Client, Schema extends z.ZodTypeAny>(
  def: ToolDefinition<Client, Schema>,
  endpoints: readonly OperationRef[],
  client: Client
): McpTool {
  const operation = resolveOperation(endpoints, def.operationId);
  return {
    name: def.name,
    description: def.description,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: def.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = def.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        return textResult(await def.run(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Builds a client-bound tool catalogue from lazy factories. */
export function buildToolCatalogue<Client>(factories: readonly ToolFactory<Client>[], client: Client): readonly McpTool[] {
  return factories.map((factory) => factory(client));
}

/** Builds a semantic MCP server over a tool catalogue. */
export function buildMcpServer(config: {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
}): McpServer {
  const tools = config.tools;
  return {
    name: config.name,
    version: config.version,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}
