import { z } from "zod";
import { createSqsClient } from "./client.js";
import { ENDPOINTS, actionName, pathParamNames } from "./endpoints/index.js";
import type { EndpointParams, SdkClient, SdkResponse } from "./types.js";

const ScalarSchema = z.union([z.string(), z.number(), z.boolean()]);

const ParamsSchema = z.record(z.string(), ScalarSchema);

export const RequestInputSchema = z.object({
  pathParams: ParamsSchema.optional(),
  query: ParamsSchema.optional(),
  body: z.string().optional(),
  headers: z.record(z.string(), z.string()).optional(),
});

export type RequestInput = z.infer<typeof RequestInputSchema>;

const pathSchemaFor = (path: string): z.ZodType<RequestInput> => {
  const names = pathParamNames(path);
  if (names.length === 0) {
    return RequestInputSchema;
  }
  const shape: Record<string, z.ZodType<EndpointParams[string]>> = {};
  for (const name of names) {
    shape[name] = ScalarSchema;
  }
  return RequestInputSchema.extend({
    pathParams: z.object(shape),
  }) as unknown as z.ZodType<RequestInput>;
};

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType<RequestInput>;
  handler: (input: unknown) => Promise<{ content: Array<{ type: "text"; text: string }>; isError?: boolean }>;
}

const toolNameFor = (operationId: string): string =>
  operationId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const summarize = (response: SdkResponse): string =>
  JSON.stringify({ status: response.status, ok: response.ok, body: response.text.slice(0, 4000) });

export const createMcpTools = (client: SdkClient): McpTool[] =>
  ENDPOINTS.map((endpoint) => {
    const inputSchema = pathSchemaFor(endpoint.path);
    return {
      name: toolNameFor(endpoint.operationId),
      description: `Amazon SQS ${actionName(endpoint.path)} via ${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      inputSchema,
      handler: async (input: unknown) => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return {
            content: [{ type: "text" as const, text: JSON.stringify(parsed.error.flatten()) }],
            isError: true,
          };
        }
        const response = await client.request(endpoint.method, endpoint.path, parsed.data);
        return {
          content: [{ type: "text" as const, text: summarize(response) }],
          isError: !response.ok,
        };
      },
    };
  });

export const MCP_TOOLS: McpTool[] = createMcpTools(createSqsClient());

export const findTool = (name: string): McpTool | undefined => MCP_TOOLS.find((tool) => tool.name === name);

export const callTool = async (
  name: string,
  input: unknown
): Promise<{ content: Array<{ type: "text"; text: string }>; isError?: boolean }> => {
  const tool = findTool(name);
  if (!tool) {
    return { content: [{ type: "text", text: `unknown tool: ${name}` }], isError: true };
  }
  return tool.handler(input);
};
