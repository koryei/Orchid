import { z } from "zod";
import { NetworkOperationsClient, type ClientOptions, type Operation, type OperationListResult } from "./client.js";

const apiVersion = z
  .string()
  .min(1)
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version. Defaults to 2018-10-01.");

export const OperationsListInput = z.object({ apiVersion }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export interface OperationsListOutput {
  readonly nextLink?: string;
  readonly value: Operation[];
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new NetworkOperationsClient(options);
  return [
    {
      name: "network_operations_list",
      description:
        "Lists all of the available Microsoft.Network REST API operations exposed by the Network resource provider.",
      method: "GET",
      path: "/providers/Microsoft.Network/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<OperationsListOutput> => {
        const parsed = OperationsListInput.parse(input);
        const result: OperationListResult | undefined = await client.listOperations(parsed);
        const output: OperationsListOutput = { value: result?.value ?? [] };
        if (result?.nextLink !== undefined) {
          return { nextLink: result.nextLink, value: output.value };
        }
        return output;
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
