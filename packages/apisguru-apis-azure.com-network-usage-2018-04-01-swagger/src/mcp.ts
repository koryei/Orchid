import { z } from "zod";
import {
  NetworkUsageClient,
  type ClientOptions,
  type Usage,
  type UsageName,
  type UsagesListResult,
  type UsageUnit,
} from "./client.js";

const usageNameSchema = z
  .object({
    localizedValue: z.string().optional().describe("A localized string describing the resource name."),
    value: z.string().optional().describe("A string describing the resource name."),
  })
  .strict();

const usageSchema = z
  .object({
    currentValue: z.number().int().optional().describe("The current value of the usage."),
    id: z.string().optional().describe("Resource identifier."),
    limit: z.number().int().optional().describe("The limit of usage."),
    name: usageNameSchema.optional().describe("The usage names."),
    unit: z.enum(["Count"]).optional().describe("An enum describing the unit of measurement."),
  })
  .strict();

const usagesListResultSchema = z
  .object({
    nextLink: z.string().optional().describe("URL to get the next set of results."),
    value: z.array(usageSchema).optional().describe("The list network resource usages."),
  })
  .strict();

const subscriptionId = z
  .string()
  .min(1)
  .describe(
    "The subscription credentials which uniquely identify the Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
  );

const location = z
  .string()
  .min(1)
  .regex(/^[-\w._]+$/, "location must match ^[-\\w\\._]+$")
  .describe("The location where resource usage is queried.");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version. Defaults to the client's configured version (2018-04-01).");

export const UsagesListInput = z.object({ subscriptionId, location, apiVersion }).strict();

export const UsagesListAllInput = z
  .object({
    subscriptionId,
    location,
    apiVersion,
    maxPages: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Safety bound on the number of pages followed through nextLink."),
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

export interface NetworkUsageMcpServer {
  readonly tools: readonly McpTool<unknown, unknown>[];
  call(name: string, input: unknown): Promise<unknown>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new NetworkUsageClient(options);
  return [
    {
      name: "network_usages_list",
      description:
        "List network usages for a subscription at a location, returning the usage list result with an optional nextLink.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: UsagesListInput,
      handler: async (input: unknown): Promise<UsagesListResult | undefined> => {
        const parsed = UsagesListInput.parse(input);
        return client.listUsages(parsed);
      },
    },
    {
      name: "network_usages_list_all",
      description:
        "List every network usage page for a subscription at a location by following nextLink up to a bounded page count.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: UsagesListAllInput,
      handler: async (input: unknown): Promise<Usage[]> => {
        const parsed = UsagesListAllInput.parse(input);
        return client.listAllUsages(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

export function createServer(options: ClientOptions = {}): NetworkUsageMcpServer {
  const tools = createTools(options);
  return {
    tools,
    async call(name: string, input: unknown): Promise<unknown> {
      const tool = tools.find((entry) => entry.name === name);
      if (tool === undefined) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(input);
    },
  };
}

export { usageSchema, usageNameSchema, usagesListResultSchema };
export type { Usage, UsageName, UsagesListResult, UsageUnit };
