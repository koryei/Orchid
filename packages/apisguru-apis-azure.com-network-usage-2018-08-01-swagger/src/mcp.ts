import { z } from "zod";
import { NetworkUsageClient, type ClientOptions, type UsagesListResult } from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const location = z
  .string()
  .min(1)
  .regex(/^[-\w._ ]+$/, "location must match ^[-\\w\\._ ]+$")
  .describe("The location where resource usage is queried, for example westus or \"West US\".");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version; defaults to 2018-08-01.");

export const UsagesListInput = z
  .object({
    subscriptionId,
    location,
    apiVersion,
  })
  .strict();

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
      description:
        "List network usages for a subscription in a location: returns current value, limit, unit and name for every quota.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: UsagesListInput,
      handler: async (input: unknown): Promise<UsagesListResult | undefined> => {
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
