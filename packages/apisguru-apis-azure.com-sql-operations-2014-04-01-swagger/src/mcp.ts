import { z } from "zod";
import {
  SqlOperationsClient,
  type ClientOptions,
  type OperationListResult,
} from "./client.js";

export const ListOperationsInput = z
  .object({
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe('The API version to use for the request, for example "2014-04-01". Defaults to 2014-04-01.'),
  })
  .strict();

export type ListOperationsInput = z.infer<typeof ListOperationsInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<OperationListResult>;
}

export function createListOperationsTool(options: ClientOptions = {}): McpTool<ListOperationsInput> {
  return {
    name: "sql_operations_list",
    description:
      "Lists all of the available SQL REST API operations exposed by the Microsoft.Sql resource provider, including display metadata for each operation.",
    method: "GET",
    path: "/providers/Microsoft.Sql/operations",
    operationId: "Operations_List",
    inputSchema: ListOperationsInput,
    handler: async (input: ListOperationsInput): Promise<OperationListResult> => {
      const parsed = ListOperationsInput.parse(input);
      const client = new SqlOperationsClient(options);
      return client.listOperations(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ListOperationsInput>[] = [createListOperationsTool()];

export function findTool(name: string): McpTool<ListOperationsInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
