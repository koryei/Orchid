import { z } from "zod";
import { NetworkUsageClient, type ClientOptions } from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const location = z
  .string()
  .min(1)
  .regex(/^[-\w. ]+$/, "location must match ^[-\\w\\._ ]+$")
  .describe("The location where resource usage is queried, for example 'westus' or 'West US'.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version. Defaults to 2019-07-01.");

const usageNameSchema = z
  .object({
    localizedValue: z.string().optional().describe("A localized string describing the resource name."),
    value: z.string().optional().describe("A string describing the resource name."),
  })
  .strict();

const usageSchema = z
  .object({
    currentValue: z.number().int().describe("The current value of the usage."),
    id: z.string().optional().describe("Resource identifier."),
    limit: z.number().int().describe("The limit of usage."),
    name: usageNameSchema.describe("The usage names."),
    unit: z.literal("Count").describe("An enum describing the unit of measurement."),
  })
  .strict();

const usagesListResultSchema = z
  .object({
    nextLink: z.string().optional().describe("URL to get the next set of results."),
    value: z.array(usageSchema).optional().describe("The list network resource usages."),
  })
  .strict();

export const UsagesListInput = z.object({ subscriptionId, location, apiVersion }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly outputSchema?: z.ZodType<TOutput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type UsagesListOutput = z.infer<typeof usagesListResultSchema>;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new NetworkUsageClient(options);
  return [
    {
      name: "network_usages_list",
      description:
        "List network usages for a subscription: returns the current value and limit of every Network resource type in a location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: UsagesListInput,
      outputSchema: usagesListResultSchema,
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
