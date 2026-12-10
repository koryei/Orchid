import { z } from "zod";
import { SqlCapabilitiesClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const locationName = z
  .string()
  .min(1)
  .describe("The location name whose capabilities are retrieved, for example eastus2euap.");
const include = z
  .enum([
    "supportedEditions",
    "supportedElasticPoolEditions",
    "supportedManagedInstanceVersions",
    "supportedInstancePoolEditions",
    "supportedManagedInstanceEditions",
  ])
  .optional()
  .describe("If specified, restricts the response to only include the selected item.");

export const CapabilitiesListByLocationInput = z.object({ subscriptionId, locationName, include }).strict();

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
  const client = new SqlCapabilitiesClient(options);
  return [
    {
      name: "sql_capabilities_list_by_location",
      description:
        "Gets the subscription capabilities available for the specified location, optionally restricted to one capability group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/capabilities",
      operationId: "Capabilities_ListByLocation",
      inputSchema: CapabilitiesListByLocationInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CapabilitiesListByLocationInput.parse(input);
        return client.listByLocation(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
