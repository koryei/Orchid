import { z } from "zod";
import { ENDPOINT_TABLE, pathParamNames, toolNameFor, type EndpointRow } from "./endpoints/index";
import { createClient, type ApiResponse, type ClientOptions } from "./client";

export interface McpToolResult {
  readonly content: Array<{ readonly type: "text"; readonly text: string }>;
  readonly isError?: boolean;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

export type Client = ReturnType<typeof createClient>;

function buildInputSchema(row: EndpointRow): z.ZodType<unknown> {
  const [method, path] = row;
  const shape: Record<string, z.ZodType<unknown>> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}" of ${method} ${path}`);
  }
  if (method !== "GET" && method !== "DELETE" && method !== "HEAD") {
    shape["body"] = z.unknown().optional().describe("JSON request body forwarded to the API");
  }
  shape["query"] = z
    .record(z.string(), z.string())
    .optional()
    .describe("Query string parameters forwarded to the API");
  return z.object(shape);
}

function readArgs(input: unknown): Record<string, unknown> {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    return input as Record<string, unknown>;
  }
  return {};
}

function toText(result: ApiResponse): McpToolResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({ status: result.status, data: result.data }),
      },
    ],
  };
}

function makeTool(client: Client, row: EndpointRow): McpTool {
  const [method, path, operationId] = row;
  const schema = buildInputSchema(row);
  const paramNames = pathParamNames(path);

  const handler = async (input: unknown): Promise<McpToolResult> => {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return {
        content: [{ type: "text", text: JSON.stringify({ error: "invalid_input", issues: parsed.error.issues }) }],
        isError: true,
      };
    }
    const args = readArgs(parsed.data);
    const pathParams: Record<string, string> = {};
    for (const name of paramNames) {
      pathParams[name] = String(args[name]);
    }
    const query: Record<string, string> = {};
    const rawQuery = args["query"];
    if (rawQuery && typeof rawQuery === "object" && !Array.isArray(rawQuery)) {
      for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
        query[key] = String(value);
      }
    }
    const opts = rawQuery === undefined ? {} : { query };
    const body = args["body"];
    try {
      const result = await client.request(method, path, pathParams, body === undefined ? opts : { ...opts, body });
      return toText(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "request failed";
      return { content: [{ type: "text", text: JSON.stringify({ error: message }) }], isError: true };
    }
  };

  return {
    name: toolNameFor(row),
    description: `${method} ${path} (${operationId})`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler,
  };
}

export function createMcpTools(client: Client): McpTool[] {
  return ENDPOINT_TABLE.map((row) => makeTool(client, row));
}

export const MCP_TOOLS: McpTool[] = createMcpTools(createClient());

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown): Promise<McpToolResult> {
  const tool = findTool(name);
  if (!tool) {
    return { content: [{ type: "text", text: JSON.stringify({ error: `unknown_tool:${name}` }) }], isError: true };
  }
  return tool.handler(input);
}

export function createMcpServer(options: ClientOptions = {}) {
  const tools = createMcpTools(createClient(options));
  return {
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = tools.find((candidate) => candidate.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: JSON.stringify({ error: `unknown_tool:${name}` }) }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
