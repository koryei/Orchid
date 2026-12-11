/**
 * Semantic MCP server for the aigateways resource provider.
 *
 * Every OpenAPI operation becomes one MCP tool. Tool input schemas are
 * generated from the path template of the operation, so each tool gets a
 * strict Zod object schema requiring exactly its `{param}` placeholders.
 */
import { z } from "zod";
import { AiGatewayClient, SDK_ENDPOINTS } from "./client.js";
import { pathParamNames } from "./endpoints/table.js";

export interface McpTool {
  readonly name: string;
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly inputSchema: z.ZodObject<z.ZodRawShape>;
  readonly handler: (input: Record<string, unknown>) => Promise<unknown>;
}

export type ToolHandler = McpTool["handler"];

interface ToolContext {
  readonly client: AiGatewayClient;
  readonly passthrough?: Map<string, ToolHandler>;
}

const MUTATING = new Set(["PUT", "POST", "PATCH", "DELETE"]);

function describe(method: string, path: string, operationId: string): string {
  const verb = MUTATING.has(method) ? "Mutates" : "Reads";
  return `${operationId}: ${verb} ${method} ${path} on the AI Gateway resource provider.`;
}

/** Build the strict Zod schema for one operation from its path template. */
export function schemaForPath(template: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(template)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape["query"] = z.record(z.union([z.string(), z.number(), z.boolean()])).optional();
  shape["headers"] = z.record(z.string()).optional();
  shape["body"] = z.unknown().optional();
  return z.object(shape);
}

function buildHandler(method: string, path: string, operationId: string, ctx: ToolContext): ToolHandler {
  return async (input: Record<string, unknown>): Promise<unknown> => {
    const override = ctx.passthrough?.get(operationId);
    if (override) return override(input);
    const pathParams: Record<string, string | number> = {};
    for (const name of pathParamNames(path)) {
      const value = input[name];
      if (typeof value === "string" || typeof value === "number") pathParams[name] = value;
    }
    const query = input["query"];
    const headers = input["headers"];
    const response = await ctx.client.request(method, path, {
      pathParams,
      query: query && typeof query === "object" ? (query as Record<string, string | number | boolean>) : undefined,
      headers: headers && typeof headers === "object" ? (headers as Record<string, string>) : undefined,
      body: input["body"],
    });
    return { status: response.status, data: response.data };
  };
}

/** Create the full MCP tool list, optionally bound to a client instance. */
export function createMcpTools(ctx: ToolContext): McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = schemaForPath(endpoint.path);
    return {
      name: endpoint.operationId,
      operationId: endpoint.operationId,
      method: endpoint.method,
      path: endpoint.path,
      description: describe(endpoint.method, endpoint.path, endpoint.operationId),
      inputSchema: schema,
      handler: buildHandler(endpoint.method, endpoint.path, endpoint.operationId, ctx),
    } satisfies McpTool;
  });
}

const defaultClient = new AiGatewayClient();

/** MCP tools backed by a lazily created default client. */
export const MCP_TOOLS: McpTool[] = createMcpTools({ client: defaultClient });

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invoke an MCP tool by name after validating its input schema. */
export async function callTool(name: string, input: Record<string, unknown>): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(`Invalid input for MCP tool ${name}: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
  }
  return tool.handler(parsed.data as Record<string, unknown>);
}
