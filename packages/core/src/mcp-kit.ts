/**
 * Generic MCP tool surface for table-driven SDKs.
 *
 * A package only supplies its endpoint rows and its per-operation Zod schema
 * builder; the tool naming, the result envelopes, the path-parameter fan-out
 * and the server object are assembled here so every generated package keeps
 * only its domain vocabulary.
 */
import { z } from "zod";
import { watcherParamNames } from "./network-watcher-params";

/** Text content block returned by an MCP tool handler. */
export interface ToolTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface ToolResult {
  readonly content: readonly ToolTextContent[];
  readonly isError?: boolean;
}

/** One OpenAPI operation a tool catalogue is built from. */
export interface ToolOperation {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly hasBody?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface ToolSpec<Op extends ToolOperation = ToolOperation> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly operation: Op;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<ToolResult>;
}

/** Semantic MCP server exposing every operation of an API. */
export interface ToolServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly ToolSpec[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<ToolResult>;
}

/** Executes one operation by its generated SDK method name. */
export type ToolInvoke = (
  method: string,
  params: Record<string, unknown>,
  options: { apiVersion?: string }
) => Promise<unknown>;

/** Builds the strict input schema of one operation through a package builder. */
export type ToolSchemaBuilder<Op extends ToolOperation> = (operation: Op) => z.ZodTypeAny;

/** Extracts the status of an error carrying an HTTP status, if it has one. */
function statusOf(error: unknown): number {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") {
      return status;
    }
  }
  return 0;
}

/** `NetworkWatchers_GetFlowLogStatus` -> `network_watchers_get_flow_log_status`. */
export function mcpToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** `NetworkWatchers_Get` -> `networkWatchersGet`. */
export function camelMethodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

/** Marker object returned for operations whose response body is empty. */
export function emptyMarker(method: string, path: string): Record<string, boolean> {
  if (method === "DELETE") return { deleted: true };
  if (path.endsWith("/start")) return { started: true };
  if (path.endsWith("/stop")) return { stopped: true };
  return { done: true };
}

/** Successful tool result carrying the JSON payload as text. */
export function toolTextResult(data: unknown): ToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Failed tool result; the HTTP status prefixes the message when known. */
export function toolErrorResult(error: unknown): ToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = statusOf(error);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Builds one MCP tool bound to an SDK invocation. */
export function assembleTool<Op extends ToolOperation>(
  operation: Op,
  invoke: ToolInvoke,
  buildSchema: ToolSchemaBuilder<Op>
): ToolSpec<Op> {
  const inputSchema = buildSchema(operation);
  return {
    name: mcpToolName(operation.operationId),
    description: `${operation.operationId}: ${operation.method} ${operation.path}`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    operation,
    inputSchema,
    handler: async (input: unknown): Promise<ToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return toolErrorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, unknown> = {};
      for (const key of watcherParamNames(operation.path)) {
        pathParams[key] = values[key];
      }
      if (values.body !== undefined) {
        pathParams.body = values.body;
      }
      const apiVersion = typeof values.apiVersion === "string" ? values.apiVersion : undefined;
      try {
        const data = await invoke(camelMethodName(operation.operationId), pathParams, { apiVersion });
        return toolTextResult(data === undefined ? emptyMarker(operation.method, operation.path) : data);
      } catch (error) {
        return toolErrorResult(error);
      }
    },
  };
}

/** Builds the MCP server object over a ready tool catalogue. */
export function assembleServer(name: string, version: string, tools: readonly ToolSpec[]): ToolServer {
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (toolNameValue, input) => {
      const tool = tools.find((entry) => entry.name === toolNameValue);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolNameValue}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
