import { z } from "zod";
import { OrchidClient, type CallParams, type ClientOptions } from "./client";
import { ENDPOINTS } from "./endpoints.generated";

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

/** Semantic MCP server exposing every operation of the WebApps API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-webapps-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Path parameters that fall back to client configuration when omitted. */
const OPTIONAL_PATH_PARAMS = new Set(["subscriptionId"]);

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function toSnakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function buildSchema(path: string, queryNames: string[], hasBody: boolean): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    const field = z.string().min(1).describe(`Path parameter \`${name}\`.`);
    shape[name] = name === "subscriptionId" ? field.optional() : field;
  }
  for (const name of queryNames) {
    shape[name] = z
      .union([z.string(), z.number(), z.boolean()])
      .optional()
      .describe(`Query parameter \`${name}\`.`);
  }
  if (hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body for this operation.");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

function splitParams(
  parsed: Record<string, unknown>,
  pathParams: readonly string[],
  queryNames: readonly string[],
  hasBody: boolean
): CallParams {
  const path: Record<string, string> = {};
  for (const name of pathParams) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number") {
      path[name] = String(value);
    }
  }
  const query: Record<string, string | number | boolean> = {};
  for (const name of queryNames) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[name] = value;
    }
  }
  const params: { path: Record<string, string>; query: Record<string, string | number | boolean>; body?: unknown } = {
    path,
    query,
  };
  if (hasBody && parsed.body !== undefined) {
    params.body = parsed.body;
  }
  return params;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const usedNames = new Set<string>();
  return ENDPOINTS.map(([method, path, operationId, query, hasBody]) => {
    const queryNames = query.length > 0 ? query.split(",") : [];
    const pathParams = pathParamNames(path);
    const schema = buildSchema(path, queryNames, hasBody);
    const baseName = toSnakeCase(operationId);
    let name = baseName;
    let suffix = 2;
    while (usedNames.has(name)) {
      name = `${baseName}_${suffix}`;
      suffix += 1;
    }
    usedNames.add(name);
    const description = `${method} ${path} — Azure App Service operation \`${operationId}\`.`;
    return {
      name,
      description,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const data = await client.call(operationId, splitParams(parsed.data, pathParams, queryNames, hasBody));
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient, options: ClientOptions = {}): McpServer {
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

/** Number of operations exposed as MCP tools. */
export const MCP_TOOL_COUNT: number = MCP_TOOLS.length;

/** Path parameters that may be omitted because the client supplies them. */
export const OPTIONAL_PATH_PARAMETERS: readonly string[] = [...OPTIONAL_PATH_PARAMS];
