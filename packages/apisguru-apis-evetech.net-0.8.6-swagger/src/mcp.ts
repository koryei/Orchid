import { z } from "zod";
import { EsiClient, type ClientOptions, type RequestOptions } from "./client.js";
import { ENDPOINT_SPECS } from "./endpoints.js";

export const PathParamsSchema = z.record(z.union([z.string(), z.number()]));
export const QuerySchema = z.record(z.union([z.string(), z.number(), z.boolean(), z.null()]));
export const HeadersSchema = z.record(z.string());

export const ToolInputSchema = z
  .object({
    pathParams: PathParamsSchema.optional().describe("Values for the {placeholders} in the endpoint path."),
    query: QuerySchema.optional().describe("Query string parameters such as datasource, page, language or token."),
    headers: HeadersSchema.optional().describe("Extra request headers such as If-None-Match."),
    body: z.unknown().optional().describe("JSON request body for POST and PUT operations."),
  })
  .strict();

export type ToolInput = z.infer<typeof ToolInputSchema>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: ToolInput) => Promise<unknown>;
}

function toRequestOptions(input: ToolInput): RequestOptions {
  return {
    pathParams: input.pathParams,
    query: input.query,
    headers: input.headers,
    body: input.body,
  };
}

function toolName(operationId: string): string {
  return operationId;
}

function toolDescription(method: string, path: string, operationId: string): string {
  return `EVE Online ESI operation ${operationId}: ${method} ${path}. Strict input schema validates path parameters, query parameters, headers and an optional JSON body before the request is issued.`;
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  const client = new EsiClient(options);
  return ENDPOINT_SPECS.map(([method, path, operationId]) => ({
    name: toolName(operationId),
    description: toolDescription(method, path, operationId),
    method,
    path,
    operationId,
    inputSchema: ToolInputSchema,
    handler: async (input: ToolInput): Promise<unknown> => {
      const parsed = ToolInputSchema.parse(input);
      return client.request<unknown>(method, path, toRequestOptions(parsed));
    },
  }));
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
