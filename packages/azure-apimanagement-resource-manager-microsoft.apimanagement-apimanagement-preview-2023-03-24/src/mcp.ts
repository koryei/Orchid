import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  methodName,
  operationPathParams,
  resolveOperation,
  type ClientOptions,
  type EndpointSpec,
  type OperationInput,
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

/** Semantic MCP server exposing every operation of the Workspace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-workspace";
const SERVER_VERSION = "2023-03-01-preview";

/** Zod schema for the path placeholders of one operation. */
const pathSchemaCache = new Map<string, z.ZodObject<Record<string, z.ZodString>>>();

function pathSchema(operationId: string): z.ZodObject<Record<string, z.ZodString>> {
  const cached = pathSchemaCache.get(operationId);
  if (cached) {
    return cached;
  }
  const shape: Record<string, z.ZodString> = {};
  for (const name of operationPathParams(operationId)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  const built = z.object(shape).strict();
  pathSchemaCache.set(operationId, built);
  return built;
}

/** Strict input schema generated from an operation's path, query and body slots. */
export function inputSchemaFor(operationId: string): z.ZodTypeAny {
  return z
    .object({
      path: pathSchema(operationId),
      query: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
      body: z.unknown().optional(),
      headers: z.record(z.string(), z.string()).optional(),
    })
    .strict();
}

/** `WorkspaceApi_Get` becomes `workspace_api_get`, the tool name. */
export function toolNameFor(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "null" }] };
  }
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

/** Builds one MCP tool for an endpoint, bound to a client. */
function buildTool(endpoint: EndpointSpec, client: OrchidClient): McpTool {
  const schema = inputSchemaFor(endpoint.operationId);
  return {
    name: toolNameFor(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const value = parsed.data as OperationInput;
      try {
        return textResult(await client.call(endpoint.operationId, value));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(endpoint, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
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
      const tool = tools.find((entry) => entry.name === name);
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

/** Operation id of every tool, handy for discovery. */
export const MCP_OPERATION_IDS: readonly string[] = MCP_TOOLS.map((tool) => tool.operationId);

/** Looks up a tool by its OpenAPI operation id. */
export function findTool(operationId: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.operationId === operationId);
}

/** Resolves an operation id through the SDK manifest (re-exported for tools). */
export { resolveOperation, methodName, type ClientOptions, type EndpointSpec };
