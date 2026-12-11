import { z } from "zod";
import { ENDPOINTS } from "./endpoints/index";
import {
  createClient,
  type ClientOptions,
  type ParamValue,
  type QueryMap,
  type SdkResponse,
} from "./client";

export interface McpToolInput {
  pathParams: Record<string, string>;
  query?: Record<string, string | string[]>;
  body?: unknown;
}

export interface McpToolResult {
  operationId: string;
  method: string;
  path: string;
  status: number;
  data: unknown;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<McpToolInput>;
  handler: (input: McpToolInput) => Promise<McpToolResult>;
}

const pathParamNames = (path: string): string[] =>
  path
    .split("/")
    .filter((segment) => segment.startsWith("{") && segment.endsWith("}"))
    .map((segment) => segment.slice(1, -1));

const schemaFor = (path: string): z.ZodType<McpToolInput> => {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return z.object({
    pathParams: z.object(shape),
    query: z.record(z.union([z.string(), z.array(z.string())])).optional(),
    body: z.unknown().optional(),
  });
};

const toQueryMap = (query: Record<string, string | string[]> | undefined): QueryMap => {
  const out: QueryMap = {};
  if (!query) return out;
  for (const key of Object.keys(query)) {
    out[key] = query[key];
  }
  return out;
};

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  const client = createClient(options);
  return ENDPOINTS.map(([method, path, operationId]) => ({
    name: operationId,
    description: `${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schemaFor(path),
    handler: async (input: McpToolInput): Promise<McpToolResult> => {
      const pathParams: Record<string, ParamValue> = { ...input.pathParams };
      const response: SdkResponse<unknown> = await client.request<unknown>(method, path, {
        pathParams,
        query: toQueryMap(input.query),
        body: input.body,
      });
      return { operationId, method, path, status: response.status, data: response.data };
    },
  }));
}

export const MCP_TOOLS: McpTool[] = createMcpTools();
