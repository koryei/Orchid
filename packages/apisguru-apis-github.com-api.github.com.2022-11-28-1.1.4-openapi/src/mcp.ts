import { z } from "zod";
import {
  GitHubClient,
  OPERATIONS,
  SDK_ENDPOINTS,
  type ClientOptions,
  type RequestOptions,
} from "./client.js";

export type PathParamValue = string | number;
export type QueryParamValue = string | number | boolean;

const PathParamsSchema = z.record(z.union([z.string(), z.number()]));
const QueryParamsSchema = z.record(z.union([z.string(), z.number(), z.boolean()]));

export interface McpToolInput {
  pathParams?: Record<string, PathParamValue>;
  query?: Record<string, QueryParamValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<McpToolInput>;
  readonly handler: (input: McpToolInput) => Promise<unknown>;
}

/** Extract `{placeholder}` names from an OpenAPI path template. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

/** Strict Zod schema for one operation: typed path parameters plus optional query/body/headers. */
export function buildInputSchema(template: string): z.ZodType<McpToolInput> {
  const names = pathParamNames(template);
  const shape: Record<string, z.ZodTypeAny> = {
    query: QueryParamsSchema.optional(),
    body: z.unknown().optional(),
    headers: z.record(z.string()).optional(),
  };
  if (names.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of names) {
      pathShape[name] = z.union([z.string(), z.number()]);
    }
    shape["pathParams"] = z.object(pathShape).strict();
  }
  return z.object(shape).strict() as unknown as z.ZodType<McpToolInput>;
}

/** Turn an OpenAPI operationId into a unique, MCP-safe tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

export function createTool(
  method: string,
  path: string,
  operationId: string,
  options: ClientOptions = {}
): McpTool {
  const inputSchema = buildInputSchema(path);
  return {
    name: toolName(operationId),
    description: `${method} ${path} - GitHub REST API operation ${operationId}.`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: McpToolInput): Promise<unknown> => {
      const parsed = inputSchema.parse(input);
      const client = new GitHubClient(options);
      const requestOptions: RequestOptions = {
        pathParams: parsed.pathParams,
        query: parsed.query,
        body: parsed.body,
        headers: parsed.headers,
      };
      return client.request(method, path, requestOptions);
    },
  };
}

/** Every GitHub REST operation exposed as a semantic MCP tool. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map(([method, path, operationId]) =>
  createTool(method, path, operationId)
);

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(
  name: string,
  input: McpToolInput,
  options: ClientOptions = {}
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.parse(input);
  const client = new GitHubClient(options);
  return client.request(tool.method, tool.path, {
    pathParams: parsed.pathParams,
    query: parsed.query,
    body: parsed.body,
    headers: parsed.headers,
  });
}

/** Tool descriptors without executable handlers, suitable for MCP `tools/list`. */
export function listToolDescriptors(): Array<{ name: string; description: string }> {
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description }));
}

export { SDK_ENDPOINTS };
