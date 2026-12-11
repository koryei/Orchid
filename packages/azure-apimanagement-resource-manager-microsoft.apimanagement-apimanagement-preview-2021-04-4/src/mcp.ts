import { z } from "zod";
import {
  ApiManagementClient,
  SDK_ENDPOINTS,
  SKUS_PATH,
  type ApiManagementSkusResult,
  type ClientConfig,
  type RequestOptions,
} from "./client";

export interface McpTool<TInput> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<TInput>;
  handler: (input: TInput, context?: RequestOptions) => Promise<ApiManagementSkusResult>;
}

const listSkusInput = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription id that owns the ApiManagement SKUs."),
  skipToken: z.string().min(1).optional().describe("Continuation token from a previous nextLink page."),
  apiVersion: z.string().min(1).optional().describe("ApiManagement api-version, defaults to 2021-04-01-preview."),
});

export type ListSkusInput = z.infer<typeof listSkusInput>;

function clientFor(input: ListSkusInput, context?: RequestOptions & { config?: Partial<ClientConfig> }): ApiManagementClient {
  return new ApiManagementClient({
    subscriptionId: input.subscriptionId,
    apiVersion: input.apiVersion,
    ...context?.config,
  });
}

export const listSkusTool: McpTool<ListSkusInput> = {
  name: "api_management_skus_list",
  description:
    "Gets the list of Microsoft.ApiManagement SKUs available for your Subscription, including tier, capacity and location restrictions.",
  method: "GET",
  path: SKUS_PATH,
  operationId: "ApiManagementSkus_List",
  inputSchema: listSkusInput,
  handler: async (input, context) => clientFor(input, context).listSkus({ signal: context?.signal, skipToken: input.skipToken }),
};

export const MCP_TOOLS: readonly McpTool<ListSkusInput>[] = Object.freeze([listSkusTool]);

export interface McpCallResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

export async function callTool(
  name: string,
  args: unknown,
  context?: RequestOptions & { config?: Partial<ClientConfig> }
): Promise<McpCallResult> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) {
    return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  }
  const parsed = tool.inputSchema.safeParse(args);
  if (!parsed.success) {
    return { content: [{ type: "text", text: `Invalid arguments: ${parsed.error.message}` }], isError: true };
  }
  try {
    const result = await tool.handler(parsed.data, context);
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tool execution failed";
    return { content: [{ type: "text", text: message }], isError: true };
  }
}

export function listToolDefinitions(): Array<{ name: string; description: string; method: string; path: string }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
  }));
}

export const MCP_ENDPOINT_COVERAGE: readonly string[] = Object.freeze(
  SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
);
