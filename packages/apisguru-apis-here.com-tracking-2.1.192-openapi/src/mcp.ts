import { z } from "zod";
import { ApiError, OrchidClient, type OperationInput } from "./client";
import { GENERATED_OPERATIONS, type GeneratedOperation } from "./endpoints.generated";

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

/** Semantic MCP server exposing every operation of the HERE Tracking API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-here.com-tracking-2.1.192-openapi";
const SERVER_VERSION = "2.1.192";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Query parameter value accepted by any operation. */
const queryValueSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))]);

/** Build the strict Zod input schema for one generated operation. */
function buildInputSchema(operation: GeneratedOperation): z.ZodObject<z.ZodRawShape, "strict"> {
  const pathShape: z.ZodRawShape = {};
  for (const name of operation.pathParams) {
    pathShape[name] = z.union([z.string().min(1), z.number()]);
  }
  const queryShape: z.ZodRawShape = {};
  for (const name of operation.queryParams) {
    queryShape[name] = queryValueSchema.optional();
  }
  const headerShape: z.ZodRawShape = {};
  for (const name of operation.headerParams) {
    headerShape[name] = z.string().optional();
  }
  const shape: z.ZodRawShape = {
    pathParams:
      operation.pathParams.length > 0
        ? z.object(pathShape).strict()
        : z.object({}).strict().optional(),
    query: z.object(queryShape).strict().optional(),
    headers: z.object(headerShape).strict().optional(),
  };
  if (operation.hasBody) {
    shape.body = z.unknown().optional();
  }
  return z.object(shape).strict();
}

function toolName(operation: GeneratedOperation): string {
  return operation.operationId
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

function toolDescription(operation: GeneratedOperation): string {
  const summary = operation.summary.length > 0 ? `${operation.summary} ` : "";
  return `${summary}(${operation.tag}) ${operation.method} ${operation.path}`.trim();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return GENERATED_OPERATIONS.map((operation): McpTool => {
    const schema = buildInputSchema(operation);
    return {
      name: toolName(operation),
      description: toolDescription(operation),
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const payload: OperationInput = parsed.data;
        try {
          return textResult(await client.call(operation.operationId, payload));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
