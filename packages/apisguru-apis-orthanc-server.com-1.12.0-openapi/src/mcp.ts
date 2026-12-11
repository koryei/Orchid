import { z } from "zod";
import { ENDPOINTS, pathParamsFor } from "./endpoints";
import type { Endpoint } from "./endpoints";
import { OrthancClient, OrthancError, createClient } from "./client";
import type { ParamValue, RequestOptions } from "./client";

export type ToolInput = {
  params: Record<string, string>;
  query?: Record<string, ParamValue>;
  headers?: Record<string, string>;
  body?: unknown;
};

export interface McpTool extends Endpoint {
  name: string;
  description: string;
  inputSchema: z.ZodType<ToolInput>;
  handler: (input: unknown, client?: OrthancClient) => Promise<unknown>;
}

const QUERY_VALUE = z.union([z.string(), z.number(), z.boolean()]);

function schemaForEndpoint(endpoint: Endpoint): z.ZodType<ToolInput> {
  const shape: Record<string, z.ZodTypeAny> = {
    params: z.object(
      Object.fromEntries(pathParamsFor(endpoint.path).map((name) => [name, z.string().min(1)]))
    ),
    query: z.record(QUERY_VALUE).optional(),
    headers: z.record(z.string()).optional(),
    body: z.unknown().optional(),
  };
  return z.object(shape) as unknown as z.ZodType<ToolInput>;
}

async function readResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok) return { status: response.status, body: text };
  if (text.length === 0) return { status: response.status };
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

async function invoke(endpoint: Endpoint, input: ToolInput, client: OrthancClient): Promise<unknown> {
  const options: RequestOptions = {
    query: input.query,
    headers: input.headers,
    body: input.body as RequestOptions["body"],
  };
  const response = await client.call(endpoint.operationId, input.params, options);
  return readResponse(response);
}

function toolName(endpoint: Endpoint): string {
  const suffix = endpoint.path
    .replace(/[{}]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${endpoint.method.toLowerCase()}_${suffix}`;
}

export const MCP_TOOLS: McpTool[] = ENDPOINTS.map((endpoint) => {
  const schema = schemaForEndpoint(endpoint);
  return {
    ...endpoint,
    name: toolName(endpoint),
    description: `${endpoint.method} ${endpoint.path}`,
    inputSchema: schema,
    handler: async (input: unknown, client?: OrthancClient) => {
      const parsed = schema.parse(input);
      return invoke(endpoint, parsed, client ?? defaultClient());
    },
  };
});

let shared: OrthancClient | undefined;

function defaultClient(): OrthancClient {
  if (!shared) shared = createClient();
  return shared;
}

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown, client?: OrthancClient): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`Unknown MCP tool "${name}"`);
  return tool.handler(input, client);
}

export { OrthancError };

export const MCP_SERVER_INFO = {
  name: "orthanc-server",
  version: "1.12.0",
  tools: MCP_TOOLS.length,
} as const;
