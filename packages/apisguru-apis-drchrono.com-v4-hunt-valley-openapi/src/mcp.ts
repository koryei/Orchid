import { z } from "zod";
import { ApiError, OrchidClient, pathParameterNames, type ClientOptions, type EndpointSpec } from "./client";
import { ENDPOINTS } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the drchrono API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-drchrono.com-v4-hunt-valley-openapi";
const SERVER_VERSION = "0.0.1";

const valueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Strict Zod input schema for one endpoint: path params, query params, body. */
export function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParameterNames(endpoint.path)) {
    pathShape[name] = z
      .union([z.string(), z.number()])
      .describe(`Path parameter "${name}" of ${endpoint.method} ${endpoint.path}`);
  }
  const queryShape: Record<string, z.ZodTypeAny> = {};
  for (const name of endpoint.query) {
    queryShape[name] = valueSchema.optional().describe(`Query parameter "${name}"`);
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  if (Object.keys(pathShape).length > 0) {
    shape.pathParams = z.object(pathShape).strict().describe("Values for the path placeholders");
  }
  if (Object.keys(queryShape).length > 0) {
    shape.query = z.object(queryShape).strict().optional().describe("Query-string filters");
  }
  shape.body = z.unknown().optional().describe("JSON request body");
  return z.object(shape).strict();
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

function describeTool(endpoint: EndpointSpec): string {
  const query = endpoint.query.length > 0 ? ` Query parameters: ${endpoint.query.join(", ")}.` : "";
  return `${endpoint.method} ${endpoint.path} (${endpoint.operationId}).${query}`;
}

/** Build the MCP tool for one endpoint bound to a specific SDK client. */
export function createTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = schemaFor(endpoint);
  return {
    name: endpoint.operationId,
    description: describeTool(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: unknown;
      try {
        parsed = inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      const fields = parsed as {
        pathParams?: Record<string, string | number>;
        query?: Record<string, string | number | boolean>;
        body?: unknown;
      };
      try {
        const data = await client.request(endpoint.method, endpoint.path, {
          pathParams: fields.pathParams,
          query: fields.query,
          body: fields.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map((endpoint) => createTool(client, endpoint));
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
      if (tool === undefined) {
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
