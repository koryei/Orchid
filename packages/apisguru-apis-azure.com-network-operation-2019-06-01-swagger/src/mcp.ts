import { z } from "zod";
import { NetworkOperationsClient, type ClientOptions } from "./client.js";

const apiVersion = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/, "api-version must look like 2019-06-01")
  .describe("Client API version, for example 2019-06-01.");

export const OperationsListInput = z
  .object({
    apiVersion: apiVersion.optional(),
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
  const client = new NetworkOperationsClient(options);
  return [
    {
      name: "network_operations_list",
      description: "Lists all of the available Microsoft.Network REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Network/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = OperationsListInput.parse(input);
        return client.listOperations(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
