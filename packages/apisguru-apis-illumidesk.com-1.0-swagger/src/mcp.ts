import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  toolNameFor,
  type ClientOptions,
  type EndpointSpec,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the IllumiDesk API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-illumidesk.com-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Placeholder names of a path template, in order. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}

/** Build a strict Zod input schema from a row's path parameters. */
export function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}" of ${endpoint.path}`);
  }
  shape["query"] = z
    .record(queryValueSchema)
    .optional()
    .describe("Query string parameters for this operation");
  shape["body"] = z.unknown().optional().describe("JSON request body, when the operation accepts one");
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

interface ParsedInput {
  readonly path: Record<string, string>;
  readonly query: Record<string, string | number | boolean> | undefined;
  readonly body: unknown;
}

function readInput(endpoint: EndpointSpec, input: unknown): ParsedInput {
  const parsed = schemaFor(endpoint).parse(input) as Record<string, unknown>;
  const pathValues: Record<string, string> = {};
  for (const name of pathParamNames(endpoint.path)) {
    pathValues[name] = String(parsed[name]);
  }
  const query = parsed["query"] as Record<string, string | number | boolean> | undefined;
  return { path: pathValues, query, body: parsed["body"] };
}

/** Build one MCP tool per OpenAPI operation, all sharing the generic request path. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const seen = new Set<string>();
  return SDK_ENDPOINTS.map((endpoint) => {
    let name = toolNameFor(endpoint.operationId);
    if (seen.has(name)) {
      name = `${name}_${endpoint.method.toLowerCase()}`;
    }
    seen.add(name);
    const inputSchema = schemaFor(endpoint);
    return {
      name,
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          const parsed = readInput(endpoint, input);
          const data = await client.request(endpoint.method, endpoint.path, {
            path: parsed.path,
            query: parsed.query,
            body: parsed.body,
          });
          return textResult(data);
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

export type { ClientOptions };
