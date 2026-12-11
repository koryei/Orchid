import { z } from "zod";
import { SDK_ENDPOINTS, createClient, pathParams, type KubernetesClient, type ParamValue } from "./client.js";

export interface McpToolDefinition {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (input: Record<string, unknown>) => Promise<unknown>;
}

const CLIENT_HEADER = "x-orchid-base-url";

function resolveClient(input: Record<string, unknown>): KubernetesClient {
  const baseUrl = typeof input[CLIENT_HEADER] === "string" ? input[CLIENT_HEADER] : "https://kubernetes.local";
  const token = typeof input["authorization"] === "string" ? input["authorization"] : undefined;
  return createClient({ baseUrl, token });
}

function paramValue(value: unknown): ParamValue | undefined {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  return undefined;
}

function buildSchema(path: string): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {
    [CLIENT_HEADER]: z.string().optional(),
    authorization: z.string().optional(),
    query: z.record(z.string(), z.string()).optional(),
    body: z.unknown().optional(),
  };
  for (const name of pathParams(path)) {
    shape[name] = z.string().min(1);
  }
  return z.object(shape).passthrough() as unknown as z.ZodType<Record<string, unknown>>;
}

function createTool(method: string, path: string, operationId: string): McpToolDefinition {
  return {
    name: operationId,
    description: `${method} ${path} — ${operationId} (Kubernetes API)`,
    method,
    path,
    operationId,
    inputSchema: buildSchema(path),
    async handler(input: Record<string, unknown>): Promise<unknown> {
      const parsed = buildSchema(path).parse(input);
      const params: Record<string, ParamValue> = {};
      for (const name of pathParams(path)) {
        const value = paramValue(parsed[name]);
        if (value !== undefined) params[name] = value;
      }
      const query: Record<string, ParamValue | undefined> = {};
      const rawQuery = parsed["query"];
      if (rawQuery && typeof rawQuery === "object") {
        for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
          const normalized = paramValue(value);
          if (normalized !== undefined) query[key] = normalized;
        }
      }
      const client = resolveClient(parsed);
      return client.json(method, path, { params, query, body: parsed["body"] });
    },
  };
}

export const MCP_TOOLS: McpToolDefinition[] = SDK_ENDPOINTS.map((endpoint) =>
  createTool(endpoint.method, endpoint.path, endpoint.operationId)
);

export function findTool(name: string): McpToolDefinition | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export function listTools(): Array<{ name: string; description: string }> {
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description }));
}
