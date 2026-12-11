import { z } from "zod";
import {
  ApiError,
  ComputeClient,
  OPERATIONS,
  pathParamNames,
  toolName,
  type ApiResponse,
  type OperationMeta,
} from "./client";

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

/** A semantic MCP tool bound to exactly one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every Compute operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-2016-04-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Build the strict Zod input schema of one operation from its path template. */
export function buildInputSchema(
  operation: OperationMeta
): z.ZodObject<Record<string, z.ZodTypeAny>, "strict"> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(operation.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\`.`);
  }
  for (const name of operation.query ?? []) {
    shape[name] = queryValueSchema.optional().describe(`Optional query parameter \`${name}\`.`);
  }
  if (operation.body !== undefined) {
    const bodySchema = z.unknown().describe("JSON request body.");
    shape.body = operation.body === "required" ? bodySchema : bodySchema.optional();
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text === undefined ? "null" : text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function buildTool(client: ComputeClient, operation: OperationMeta): McpTool {
  const inputSchema = buildInputSchema(operation);
  const pathNames = pathParamNames(operation.path);
  return {
    name: toolName(operation.operationId),
    description: `${operation.operationId} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const path: Record<string, string> = {};
      for (const name of pathNames) {
        const value = values[name];
        path[name] = typeof value === "string" ? value : "";
      }
      const query: Record<string, string | number | boolean> = {};
      for (const name of operation.query ?? []) {
        const value = values[name];
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          query[name] = value;
        }
      }
      try {
        const response: ApiResponse = await client.request(operation.operationId, {
          path,
          query,
          body: values.body,
        });
        return textResult(response.data === undefined ? { status: response.status } : response.data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ComputeClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => buildTool(client, operation));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ComputeClient): McpServer {
  const tools = createMcpTools(client);
  const index = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = index.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ComputeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ComputeClient());
