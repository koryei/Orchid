import { z } from "zod";
import { OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_ROWS, pathParamNames, type EndpointRow } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Content API for Shopping. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-content-v2-openapi";
const SERVER_VERSION = "0.0.1";

/** Zod schema generated from a row's path parameters plus query and body. */
export function buildInputSchema(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query string parameters, e.g. { maxResults: 25 }");
  shape.body = z.unknown().optional().describe("JSON request body, serialized when present");
  return z.object(shape);
}

/** Stable, MCP-safe tool name derived from an operationId. */
export function toolName(operationId: string, taken: Set<string>): string {
  const base = operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
  let name = base.length > 0 ? base : "operation";
  let suffix = 2;
  while (taken.has(name)) {
    name = `${base}_${suffix}`;
    suffix += 1;
  }
  taken.add(name);
  return name;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

interface ParsedInput {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, string | number | boolean>;
  readonly body: unknown;
}

function parseInput(schema: z.ZodTypeAny, path: string, input: unknown): ParsedInput {
  const parsed = schema.parse(input) as Record<string, unknown>;
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(path)) {
    pathParams[name] = String(parsed[name]);
  }
  const query = (parsed.query ?? {}) as Record<string, string | number | boolean>;
  return { pathParams, query, body: parsed.body };
}

function buildTool(client: OrchidClient, row: EndpointRow, name: string): McpTool {
  const [method, path, operationId] = row;
  const inputSchema = buildInputSchema(path);
  return {
    name,
    description: `${method} ${path} — ${operationId} of the Content API for Shopping.`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: ParsedInput;
      try {
        parsed = parseInput(inputSchema, path, input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        const data = await client.call(method, path, {
          pathParams: parsed.pathParams,
          query: parsed.query,
          body: parsed.body,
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
  const taken = new Set<string>();
  return ENDPOINT_ROWS.map((row) => buildTool(client, row, toolName(row[2], taken)));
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
