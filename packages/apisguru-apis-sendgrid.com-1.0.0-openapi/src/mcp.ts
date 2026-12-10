import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type RequestInput,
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

/** Semantic MCP server exposing every operation of the SendGrid API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sendgrid.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const scalar = z.union([z.string(), z.number(), z.boolean()]);

/** Keys that could pollute an object prototype if copied blindly. */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const safeRecord = <Value extends z.ZodTypeAny>(value: Value, description: string) =>
  z
    .record(z.string().refine((key) => !UNSAFE_KEYS.has(key), "unsafe object key"), value)
    .optional()
    .describe(description);

/**
 * Strict input schema shared by every tool: path placeholders, query-string
 * parameters, an optional JSON body and optional request headers.
 */
export const toolInputSchema = z
  .object({
    path: safeRecord(scalar, "Values for {placeholder} segments of the endpoint path"),
    query: safeRecord(scalar, "Query-string parameters"),
    body: z.unknown().optional().describe("JSON request body"),
    headers: safeRecord(z.string(), "Additional request headers"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

/** Tool names are lowercase snake_case derived from the operationId. */
export function toToolName(operationId: string): string {
  const cleaned = operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .toLowerCase();
  return cleaned.length > 0 ? cleaned : "operation";
}

async function executeTool(client: OrchidClient, endpoint: EndpointSpec, input: unknown): Promise<McpToolResult> {
  const parsed = toolInputSchema.safeParse(input ?? {});
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${details}` }], isError: true };
  }
  const payload: RequestInput = {
    path: parsed.data.path,
    query: parsed.data.query,
    body: parsed.data.body,
    headers: parsed.data.headers,
  };
  try {
    const response = await client.request(endpoint.method, endpoint.path, payload);
    return textResult(response.data ?? { status: response.status });
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool(client: OrchidClient, endpoint: EndpointSpec, name: string): McpTool {
  return {
    name,
    description: `${endpoint.method} ${endpoint.path} — SendGrid operation ${endpoint.operationId}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: toolInputSchema,
    handler: (input) => executeTool(client, endpoint, input),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const seen = new Set<string>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = toToolName(endpoint.operationId);
    let name = base;
    let suffix = 2;
    while (seen.has(name)) {
      name = `${base}_${suffix}`;
      suffix += 1;
    }
    seen.add(name);
    return defineTool(client, endpoint, name);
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
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions };
