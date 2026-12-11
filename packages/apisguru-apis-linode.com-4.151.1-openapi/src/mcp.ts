import { z } from "zod";
import { LinodeClient } from "./client";
import { ENDPOINTS } from "./endpoints/index";

export interface McpToolContext {
  readonly client: LinodeClient;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodObject<z.ZodRawShape>;
  readonly handler: (input: unknown, ctx?: McpToolContext) => Promise<unknown>;
}

export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

export function schemaForPath(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter "${name}" of ${path}`);
  }
  return z.object(shape);
}

const defaultContext = (): McpToolContext => ({ client: new LinodeClient() });

function buildTool(
  method: string,
  path: string,
  operationId: string,
  name: string,
): McpTool {
  const inputSchema = schemaForPath(path);
  return {
    name,
    description: `${operationId}: ${method.toUpperCase()} ${path}`,
    method: method.toUpperCase(),
    path,
    inputSchema,
    handler: async (input: unknown, ctx?: McpToolContext): Promise<unknown> => {
      const params = inputSchema.parse(input ?? {});
      const pathParams: Record<string, string | number> = {};
      for (const [key, value] of Object.entries(params)) {
        if (typeof value === "string" || typeof value === "number") pathParams[key] = value;
      }
      const client = (ctx ?? defaultContext()).client;
      const result = await client.request(method, path, { pathParams });
      return { status: result.status, data: result.data };
    },
  };
}

function buildTools(): McpTool[] {
  const tools: McpTool[] = [];
  const used = new Set<string>();
  for (const row of ENDPOINTS) {
    const [method, path, operationId] = row;
    let name = operationId;
    if (used.has(name)) name = `${operationId}_${method.toLowerCase()}`;
    let suffix = 2;
    while (used.has(name)) {
      name = `${operationId}_${method.toLowerCase()}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    tools.push(buildTool(method, path, operationId, name));
  }
  return tools;
}

export const MCP_TOOLS: readonly McpTool[] = buildTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export const SERVER_INFO = {
  name: "linode-api-mcp",
  version: "4.151.1",
  description: "Semantic MCP server exposing every Linode API v4 endpoint as a typed tool.",
} as const;
