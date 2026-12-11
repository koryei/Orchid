import { z } from "zod";
import { SDK_ENDPOINTS, createClient } from "./client";
import type { Method, RequestOptions, SDKResponse } from "./client";
import { pathParamNames } from "./endpoints";

export interface MCPToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
  structuredContent?: unknown;
}

export interface MCPTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (input: Record<string, unknown>) => Promise<MCPToolResult>;
}

export interface MCPClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

function buildSchema(path: string): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query string parameters forwarded to the upstream endpoint");
  shape.body = z.unknown().optional().describe("Optional JSON request body");
  return z.object(shape) as unknown as z.ZodType<Record<string, unknown>>;
}

function toQuery(value: unknown): Record<string, string | number | boolean> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean") {
      out[key] = entry;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function createTools(options: MCPClientOptions = {}): MCPTool[] {
  const client = createClient({
    baseUrl: options.baseUrl,
    headers: options.headers,
    timeoutMs: options.timeoutMs,
  });

  return SDK_ENDPOINTS.map((endpoint) => {
    const names = pathParamNames(endpoint.path);
    const paramHint = names.length > 0 ? ` Path parameters: ${names.join(", ")}.` : "";
    return {
      name: endpoint.operationId,
      description: `${endpoint.method} ${endpoint.path} on the NBA Stats API.${paramHint}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: buildSchema(endpoint.path),
      handler: async (input: Record<string, unknown>): Promise<MCPToolResult> => {
        const pathParams: Record<string, string> = {};
        for (const name of names) {
          const raw = input[name];
          if (raw !== undefined) pathParams[name] = String(raw);
        }
        const requestOptions: RequestOptions = {
          pathParams,
          query: toQuery(input.query),
        };
        if (input.body !== undefined) requestOptions.body = input.body;
        try {
          const response: SDKResponse<unknown> = await client.request(
            endpoint.method as Method,
            endpoint.path,
            requestOptions
          );
          return {
            content: [{ type: "text", text: JSON.stringify(response.data) }],
            structuredContent: response.data,
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : "request failed";
          return { content: [{ type: "text", text: message }], isError: true };
        }
      },
    };
  });
}

export const MCP_TOOLS: MCPTool[] = createTools();

export function getTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(
  name: string,
  input: Record<string, unknown>,
  options: MCPClientOptions = {}
): Promise<MCPToolResult> {
  const tool = createTools(options).find((entry) => entry.name === name);
  if (!tool) {
    return { content: [{ type: "text", text: `unknown tool: ${name}` }], isError: true };
  }
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    return { content: [{ type: "text", text: parsed.error.message }], isError: true };
  }
  return tool.handler(parsed.data);
}

export function listTools(): Array<{ name: string; description: string }> {
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description }));
}
