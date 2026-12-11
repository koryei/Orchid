import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the API Management workspace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-31";
const SERVER_VERSION = "0.0.1";

const COMMON_PARAMS: readonly string[] = ["subscriptionId", "resourceGroupName", "serviceName", "workspaceId"];

const WRITE_METHODS = new Set<string>(["PUT", "PATCH", "POST", "DELETE"]);

function pathParams(path: string): string[] {
  const names: string[] = [];
  const template = path.split("?")[0] ?? path;
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function queryParams(path: string): string[] {
  const queryAt = path.indexOf("?");
  if (queryAt < 0) {
    return [];
  }
  return path
    .slice(queryAt + 1)
    .split("&")
    .map((pair) => pair.split("=")[0] ?? "")
    .filter((name) => name.length > 0);
}

/** Build a strict Zod schema from a row's path and query parameters. */
function buildSchema(method: string, path: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = COMMON_PARAMS.includes(name)
      ? z.string().min(1).optional().describe(`Path parameter {${name}}; falls back to the client default.`)
      : z.string().min(1).describe(`Path parameter {${name}}.`);
  }
  for (const name of queryParams(path)) {
    shape[name] = z.string().min(1).describe(`Query parameter ${name}.`);
  }
  shape.query = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Extra query-string parameters, e.g. $filter, $top, $skip.");
  if (WRITE_METHODS.has(method)) {
    shape.body = z.unknown().optional().describe("JSON request body.");
  }
  return z.object(shape).strict();
}

function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/[^A-Za-z0-9]+/g, "_").toLowerCase();
}

function describe(method: string, path: string, operationId: string): string {
  return `${operationId}: ${method} ${path} on the Azure API Management workspace resource provider.`;
}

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((row) => {
    const schema = buildSchema(row.method, row.path);
    const params = pathParams(row.path);
    return {
      name: toolName(row.operationId),
      description: describe(row.method, row.path, row.operationId),
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data;
        const pathParamsOut: Record<string, string> = {};
        for (const name of params) {
          const value = values[name];
          if (typeof value === "string") {
            pathParamsOut[name] = value;
          }
        }
        const query: Record<string, string | number | boolean> = {};
        const extra = values.query;
        if (extra !== undefined && typeof extra === "object" && extra !== null) {
          for (const [key, value] of Object.entries(extra as Record<string, string | number | boolean>)) {
            query[key] = value;
          }
        }
        for (const name of queryParams(row.path)) {
          const value = values[name];
          if (typeof value === "string") {
            query[name] = value;
          }
        }
        try {
          const response = await client.call(row.operationId, {
            pathParams: pathParamsOut,
            query,
            body: values.body,
          });
          return textResult(response.data ?? { status: response.status });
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
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions };
