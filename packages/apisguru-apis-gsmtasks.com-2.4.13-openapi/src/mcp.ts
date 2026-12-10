import { z } from "zod";
import {
  GsmtasksClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type RequestOptions,
  type SdkEndpoint,
} from "./client.js";

const PATH_PARAM_RE = /\{([^}]+)\}/g;

export const QueryValue = z.union([z.string(), z.number(), z.boolean()]);
export type QueryValue = z.infer<typeof QueryValue>;

export interface ToolInput {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: ToolInput) => Promise<unknown>;
}

export function pathParamNames(template: string): string[] {
  return [...template.matchAll(PATH_PARAM_RE)].map((match) => String(match[1]));
}

export function buildInputSchema(template: string): z.ZodType<ToolInput> {
  const names = pathParamNames(template);
  const shape: Record<string, z.ZodTypeAny> = {};
  if (names.length > 0) {
    const params: Record<string, z.ZodTypeAny> = {};
    for (const name of names) {
      params[name] = z.string().min(1).describe(`Path parameter ${name}.`);
    }
    shape.pathParams = z.object(params).strict().describe("Values substituted into the URL template.");
  } else {
    shape.pathParams = z
      .record(z.string(), z.string())
      .optional()
      .describe("This operation has no path parameters; omit or leave empty.");
  }
  shape.query = z
    .record(z.string(), QueryValue)
    .optional()
    .describe("Query string filters, pagination cursor, page size and format selector.");
  shape.body = z
    .unknown()
    .optional()
    .describe("JSON request body for create, update and action operations.");
  return z.object(shape).strict();
}

function describeTool(endpoint: SdkEndpoint): string {
  return `GSMtasks ${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`;
}

export function createTool(endpoint: SdkEndpoint, options: ClientOptions = {}): McpTool {
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name: endpoint.operationId,
    description: describeTool(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: ToolInput): Promise<unknown> => {
      const parsed = inputSchema.parse(input);
      const request: RequestOptions = {
        pathParams: parsed.pathParams,
        query: parsed.query,
        body: parsed.body,
      };
      const sdk = new GsmtasksClient(options);
      return sdk.request(endpoint.method, endpoint.path, request);
    },
  };
}

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => createTool(endpoint, options));
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
