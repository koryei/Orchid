import { z } from "zod";
import { ManagementGroupsClient, type ClientOptions } from "./client.js";

const groupId = z
  .string()
  .min(1)
  .describe(
    "Management group ID. E.g. 20000000-0001-0000-0000-000000000000 or a tenant root group identifier."
  );

export const ManagementGroupsListInput = z
  .object({
    skipToken: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Page continuation token from a previous partial result's nextLink. Only used to page through results."
      ),
  })
  .strict();

export const ManagementGroupsGetInput = z
  .object({
    groupId,
    expand: z
      .enum(["children"])
      .optional()
      .describe(
        "The $expand=children query string parameter requests inclusion of children in the response payload."
      ),
    recurse: z
      .boolean()
      .optional()
      .describe(
        "The $recurse=true query string parameter requests inclusion of the entire hierarchy in the response payload."
      ),
  })
  .strict();

export const OperationsListInput = z.object({}).strict();

export interface McpTool<TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown>[] {
  const client = new ManagementGroupsClient(options);
  return [
    {
      name: "management_groups_list",
      description: "Lists management groups for the authenticated user, optionally paged by skip token.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups",
      operationId: "ManagementGroups_List",
      inputSchema: ManagementGroupsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagementGroupsListInput.parse(input);
        return client.listManagementGroups(parsed);
      },
    },
    {
      name: "management_groups_get",
      description:
        "Gets the details of a management group, optionally expanding children and recursing the hierarchy.",
      method: "GET",
      path: "/providers/Microsoft.Management/managementGroups/{groupId}",
      operationId: "ManagementGroups_Get",
      inputSchema: ManagementGroupsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ManagementGroupsGetInput.parse(input);
        return client.getManagementGroup(parsed);
      },
    },
    {
      name: "management_operations_list",
      description: "Lists all of the available management REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Management/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
