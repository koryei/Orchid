import { z } from "zod";
import {
  ApiManagementClient,
  type ClientOptions,
  type TagResourceCollection,
} from "./client.js";

const APIS_BY_TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apisByTags";

export const ListApisByTagsInput = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier."),
    resourceGroupName: z.string().min(1).describe("Resource group that contains the API Management service."),
    serviceName: z.string().min(1).describe("Name of the API Management service instance."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Management API version, defaults to 2023-09-01-preview."),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter such as \"name eq 'echo'\" applied to the tag resource collection."),
    top: z.number().int().positive().optional().describe("Maximum number of records to return."),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip."),
    includeNotTaggedApis: z
      .boolean()
      .optional()
      .describe("When true, also include APIs that carry no tags."),
  })
  .strict();

export type ListApisByTagsInput = z.infer<typeof ListApisByTagsInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TagResourceCollection>;
}

export function createListApisByTagsTool(
  options: ClientOptions = {}
): McpTool<ListApisByTagsInput> {
  return {
    name: "list_apis_by_tags",
    description:
      "Lists the APIs of an Azure API Management service that are associated with tags, with OData filtering and paging.",
    method: "GET",
    path: APIS_BY_TAGS_PATH,
    operationId: "Api_ListByTags",
    inputSchema: ListApisByTagsInput,
    handler: async (input: ListApisByTagsInput): Promise<TagResourceCollection> => {
      const parsed = ListApisByTagsInput.parse(input);
      const client = new ApiManagementClient(options);
      return client.listApisByTags(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ListApisByTagsInput>[] = [createListApisByTagsTool()];

export function findTool(name: string): McpTool<ListApisByTagsInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
