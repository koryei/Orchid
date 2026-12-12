import { z } from "zod";
import { WisdomClient, SDK_ENDPOINTS, type EndpointSpec, type WisdomResponse } from "./client";
import { operationSchema } from "./schemas";

export { operationSchema } from "./schemas";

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

/** Semantic MCP server exposing every operation of Amazon Connect Wisdom. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi";
const SERVER_VERSION = "2020-10-19";

/** `CreateAssistant` becomes `create_assistant`, the MCP tool naming convention. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status?: unknown }).status ?? 0)
      : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** One SDK operation call, as the MCP handler sees it. */
type Invoke = (
  input: Record<string, unknown>,
  options: { signal?: AbortSignal }
) => Promise<WisdomResponse>;

/** Builds one tool: schema validation, dispatch and result envelope. */
function buildTool(endpoint: EndpointSpec, invoke: Invoke): McpTool {
  const inputSchema = operationSchema(endpoint);
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await invoke(parsed.data as Record<string, unknown>, {}));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: WisdomClient): readonly McpTool[] {
  const methods = client as unknown as Record<string, Invoke | undefined>;
  return SDK_ENDPOINTS.map((endpoint) => {
    const key = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
    const fn = methods[key];
    if (!fn) {
      throw new Error(`Missing SDK method for ${endpoint.operationId}`);
    }
    return buildTool(endpoint, (input, options) => fn(input, options));
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WisdomClient): McpServer {
  const tools = createMcpTools(client);
  const byName: ReadonlyMap<string, McpTool> = new Map(tools.map((tool) => [tool.name, tool]));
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WisdomClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WisdomClient());
