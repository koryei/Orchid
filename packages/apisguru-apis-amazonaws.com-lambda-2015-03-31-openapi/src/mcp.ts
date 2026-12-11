/**
 * Semantic MCP server for the AWS Lambda OpenAPI description.
 * Every SDK endpoint becomes one MCP tool whose Zod input schema is derived
 * from the path placeholders of its endpoint row.
 */
import { z } from "zod";

import {
  ENDPOINT_ROWS,
  LambdaClient,
  pathParameterNames,
  type HttpMethod,
  type QueryValue,
  type RequestOptions,
  type SDKResponse,
} from "./client.js";

export interface McpTool {
  name: string;
  description: string;
  method: HttpMethod;
  path: string;
  inputSchema: z.ZodType;
  handler: (args: Record<string, unknown>) => Promise<SDKResponse>;
}

/** Builds a strict Zod object schema from a path's `{Placeholder}` segments plus query/body slots. */
export function schemaForPath(path: string): z.ZodType {
  const shape: Record<string, z.ZodType> = {};
  for (const name of pathParameterNames(path)) {
    shape[name] = z.union([z.string(), z.number()]).describe(`Path parameter ${name}`);
  }
  shape["query"] = z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query string parameters");
  shape["body"] = z.unknown().optional().describe("JSON request body");
  return z.object(shape);
}

/** Splits validated tool arguments into path parameters, query values and a body. */
export function toRequestOptions(path: string, args: Record<string, unknown>): RequestOptions {
  const pathParams: Record<string, string | number> = {};
  for (const name of pathParameterNames(path)) {
    const value = args[name];
    if (typeof value === "string" || typeof value === "number") pathParams[name] = value;
  }
  const options: RequestOptions = { pathParams };
  const query = args["query"];
  if (query !== undefined && query !== null && typeof query === "object") {
    options.query = query as unknown as Record<string, QueryValue>;
  }
  if (Object.prototype.hasOwnProperty.call(args, "body")) {
    options.body = args["body"];
  }
  return options;
}

/** Builds the MCP tool table for a client. */
export function buildTools(client: LambdaClient): McpTool[] {
  return ENDPOINT_ROWS.map(([method, path, operationId]) => {
    const inputSchema = schemaForPath(path);
    const handler = async (args: Record<string, unknown>): Promise<SDKResponse> =>
      client.request(method, path, toRequestOptions(path, args));
    return {
      name: operationId,
      description: `${method} ${path} (AWS Lambda ${operationId})`,
      method,
      path,
      inputSchema,
      handler,
    };
  });
}

export const MCP_TOOLS: McpTool[] = buildTools(new LambdaClient());

/** Semantic MCP server: lists the tool table and dispatches validated calls. */
export class LambdaMcpServer {
  readonly client: LambdaClient;
  readonly tools: McpTool[];
  private readonly byName: Map<string, McpTool>;

  constructor(client: LambdaClient = new LambdaClient()) {
    this.client = client;
    this.tools = buildTools(client);
    this.byName = new Map(this.tools.map((tool) => [tool.name, tool]));
  }

  listTools(): Array<{ name: string; description: string; method: HttpMethod; path: string }> {
    return this.tools.map(({ name, description, method, path }) => ({ name, description, method, path }));
  }

  /** Validates arguments with the tool's Zod schema before executing its handler. */
  async callTool(name: string, args: Record<string, unknown>): Promise<SDKResponse> {
    const tool = this.byName.get(name);
    if (tool === undefined) throw new Error(`unknown MCP tool: ${name}`);
    const parsed = tool.inputSchema.safeParse(args);
    if (!parsed.success) throw new Error(`invalid arguments for ${name}: ${parsed.error.message}`);
    return tool.handler(args);
  }
}

export const createMcpServer = (client?: LambdaClient): LambdaMcpServer =>
  client === undefined ? new LambdaMcpServer() : new LambdaMcpServer(client);
