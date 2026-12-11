import { z } from "zod";
import { ENDPOINTS } from "./endpoints/index.js";
import { OrchidApiError, type OrchidClient } from "./client.js";
import type { HttpMethod } from "./types.js";

export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

export interface McpTool {
  name: string;
  description: string;
  method: HttpMethod;
  path: string;
  operationId: string;
  inputSchema: z.ZodObject<Record<string, z.ZodTypeAny>>;
  handler: (input: Record<string, unknown>, client: OrchidClient) => Promise<McpToolResult>;
}

const PATH_PARAM = /\{([^}]+)\}/g;

export function pathParameterNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

const HAS_BODY_METHODS = new Set<HttpMethod>(["POST", "PUT", "PATCH"]);

export function buildInputSchema(method: HttpMethod, path: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParameterNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = z.record(z.string(), z.string()).optional().describe("Additional query parameters");
  if (HAS_BODY_METHODS.has(method)) {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape);
}

function toolName(method: HttpMethod, operationId: string): string {
  const safe = operationId.replace(/[^A-Za-z0-9_]/g, "_");
  return `${method.toLowerCase()}_${safe}`;
}

function summarize(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export function createTool(method: HttpMethod, path: string, operationId: string): McpTool {
  const inputSchema = buildInputSchema(method, path);
  return {
    name: toolName(method, operationId),
    description: `${method} ${path} (${operationId})`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input, client) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return { content: [{ type: "text", text: `invalid input: ${parsed.error.message}` }], isError: true };
      }
      const values = parsed.data;
      const pathParams: Record<string, string> = {};
      for (const name of pathParameterNames(path)) {
        const raw = values[name];
        pathParams[name] = String(raw);
      }
      const query = values.query;
      try {
        const response = await client.request(method, path, {
          pathParams,
          ...(typeof query === "object" && query !== null ? { query: query as Record<string, string> } : {}),
          ...(values.body !== undefined ? { body: values.body } : {}),
        });
        return {
          content: [{ type: "text", text: summarize({ status: response.status, data: response.data }) }],
          ...(response.ok ? {} : { isError: true }),
        };
      } catch (error) {
        if (error instanceof OrchidApiError) {
          return { content: [{ type: "text", text: summarize({ status: error.status, data: error.body }) }], isError: true };
        }
        const message = error instanceof Error ? error.message : String(error);
        return { content: [{ type: "text", text: `request failed: ${message}` }], isError: true };
      }
    },
  };
}

export const MCP_TOOLS: McpTool[] = ENDPOINTS.map((row) => createTool(row.method, row.path, row.operationId));

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export const MCP_SERVER_INFO = {
  name: "orchid-cosmosdb-mcp",
  version: "0.1.0",
  toolCount: MCP_TOOLS.length,
} as const;
