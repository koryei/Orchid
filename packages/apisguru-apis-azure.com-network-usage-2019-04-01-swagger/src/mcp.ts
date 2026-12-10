import { z } from "zod";
import {
  API_VERSION,
  NetworkUsageClient,
  type ClientOptions,
  type UsagesListResult,
} from "./client.js";

export const ListUsagesInput = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription."),
    location: z
      .string()
      .min(1)
      .regex(/^[-\w._ ]+$/, "location must match ^[-\\w\\._ ]+$")
      .describe("The location where resource usage is queried, for example westus or 'West US'."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe(`Client API version. Defaults to ${API_VERSION}.`),
  })
  .strict();

export type ListUsagesInput = z.infer<typeof ListUsagesInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<UsagesListResult>;
}

export function createListUsagesTool(options: ClientOptions = {}): McpTool<ListUsagesInput> {
  return {
    name: "list_network_usages",
    description:
      "List network resource usages (current value, limit, unit and name) for an Azure subscription in a given location.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
    operationId: "Usages_List",
    inputSchema: ListUsagesInput,
    handler: async (input: ListUsagesInput): Promise<UsagesListResult> => {
      const parsed = ListUsagesInput.parse(input);
      const client = new NetworkUsageClient(options);
      return client.listUsages(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ListUsagesInput>[] = [createListUsagesTool()];

export function findTool(name: string): McpTool<ListUsagesInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
