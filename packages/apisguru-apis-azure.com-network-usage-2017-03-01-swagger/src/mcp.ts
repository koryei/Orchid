import { z } from "zod";
import { NetworkUsageClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const location = z
  .string()
  .min(1)
  .regex(/^[-\w._]+$/, "location may only contain letters, digits, '-', '_' and '.'")
  .describe("The location where resource usage is queried.");

export const UsagesListInput = z.object({ subscriptionId, location }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new NetworkUsageClient(options);
  return [
    {
      name: "network_usage_usages_list",
      description: "Lists compute usages for a subscription at a given location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: UsagesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = UsagesListInput.parse(input);
        return client.listUsages(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
