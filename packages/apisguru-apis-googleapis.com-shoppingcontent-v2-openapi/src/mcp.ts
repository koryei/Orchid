/**
 * Semantic MCP server for the Google Content API for Shopping (v2).
 * Every tool is generated from the endpoint table with a strict Zod schema.
 */
import { z, type ZodTypeAny } from "zod";
import { ENDPOINT_ROWS, OrchidClient, pathParams, type RequestOptions } from "./client";

/** A single MCP tool: name, endpoint identity, strict schema and handler. */
export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: ZodTypeAny;
  handler: (input: unknown) => Promise<unknown>;
}

export interface McpServerOptions {
  client?: OrchidClient;
  baseUrl?: string;
}

function schemaFor(template: string): ZodTypeAny {
  const shape: Record<string, ZodTypeAny> = {};
  for (const name of pathParams(template)) {
    shape[name] = z.union([z.string().min(1), z.number().int()]);
  }
  shape.query = z.record(z.union([z.string(), z.number(), z.boolean()])).optional();
  shape.body = z.unknown().optional();
  shape.headers = z.record(z.string()).optional();
  return z.object(shape).strict();
}

function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_");
}

function toRequestOptions(template: string, input: Record<string, unknown>): RequestOptions {
  const pathParamsValue: Record<string, string | number> = {};
  for (const name of pathParams(template)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") pathParamsValue[name] = value;
  }
  const options: RequestOptions = { pathParams: pathParamsValue };
  const query = input.query;
  if (query && typeof query === "object") {
    options.query = query as RequestOptions["query"];
  }
  if (input.body !== undefined) options.body = input.body;
  const headers = input.headers;
  if (headers && typeof headers === "object") {
    options.headers = headers as Record<string, string>;
  }
  return options;
}

/** Builds the full tool catalogue for a client instance. */
export function createMcpTools(options: McpServerOptions = {}): McpTool[] {
  const client = options.client ?? new OrchidClient({ baseUrl: options.baseUrl });
  return ENDPOINT_ROWS.map(([method, path, operationId]) => {
    const inputSchema = schemaFor(path);
    return {
      name: toolName(operationId),
      description: `${method} ${path} (${operationId})`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = inputSchema.parse(input ?? {}) as Record<string, unknown>;
        return client.request(method, path, toRequestOptions(path, parsed));
      },
    };
  });
}

/** Every MCP tool, backed by the default client. */
export const MCP_TOOLS: McpTool[] = createMcpTools();

/** Minimal semantic MCP server facade. */
export class OrchidMcpServer {
  readonly tools: McpTool[];
  private readonly byName: Map<string, McpTool>;

  constructor(tools: McpTool[] = MCP_TOOLS) {
    this.tools = tools;
    this.byName = new Map(tools.map((tool) => [tool.name, tool]));
  }

  /** Lists tool descriptors (JSON-schema-free summary). */
  listTools(): Array<{ name: string; description: string; method: string; path: string }> {
    return this.tools.map(({ name, description, method, path }) => ({ name, description, method, path }));
  }

  /** Invokes a tool by name with validated input. */
  async callTool(name: string, input: unknown): Promise<unknown> {
    const tool = this.byName.get(name);
    if (!tool) throw new Error(`Unknown MCP tool "${name}"`);
    return tool.handler(input);
  }
}
