import { z } from "zod";
import { ApiError, AutotaskClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Autotask PSA REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-autotask.net-v1-swagger";
const SERVER_VERSION = "0.0.1";

const requestInputSchema = z
  .object({
    pathParams: z
      .record(z.string(), z.union([z.string(), z.number()]))
      .optional()
      .describe("Values for {placeholder} segments of the path"),
    query: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
      .optional()
      .describe("Query-string parameters"),
    body: z.unknown().optional().describe("JSON request body"),
  })
  .strict();

type RequestInput = z.infer<typeof requestInputSchema>;

function toToolName(method: string, path: string): string {
  const slug = path
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${method.toLowerCase()}_${slug}`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: RequestInput) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: RequestInput;
  try {
    parsed = requestInputSchema.parse(schema.parse(input));
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AutotaskClient): readonly McpTool[] {
  const used = new Set<string>();
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    let name = toToolName(endpoint.method, endpoint.path);
    let suffix = 1;
    while (used.has(name)) {
      suffix += 1;
      name = `${toToolName(endpoint.method, endpoint.path)}_${suffix}`;
    }
    used.add(name);
    return {
      name,
      description: `${endpoint.method} ${endpoint.path} of the Autotask PSA REST API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: requestInputSchema,
      handler: (input) =>
        run(requestInputSchema, input, (parsed) =>
          client.request(endpoint.method, endpoint.path, {
            pathParams: parsed.pathParams,
            query: parsed.query,
            body: parsed.body,
          })
        ),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AutotaskClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AutotaskClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AutotaskClient());

export type { ClientOptions };
