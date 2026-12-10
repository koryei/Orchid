import { z } from "zod";
import {
  ApiManagementClient,
  APIS_BY_TAGS_PATH,
  createClient,
  type ApiManagementClientOptions,
} from "./client";

export const ListByTagsInputSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id that owns the API Management service."),
    resourceGroupName: z.string().min(1).describe("Resource group that contains the API Management service."),
    serviceName: z.string().min(1).describe("Name of the API Management service instance."),
    filter: z
      .string()
      .optional()
      .describe("OData filter, e.g. \"name eq 'my-api'\" or \"startswith(displayName,'pet')\"."),
    top: z.number().int().min(1).optional().describe("Maximum number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
    includeNotTaggedApis: z.boolean().optional().describe("Include APIs that carry no tags."),
    apiVersion: z.string().optional().describe("Override the api-version query value."),
  })
  .strict();

export type ListByTagsInput = z.infer<typeof ListByTagsInputSchema>;

export type ToolSchema = typeof ListByTagsInputSchema;

export interface McpToolContext {
  readonly client?: ApiManagementClient;
  readonly clientOptions?: ApiManagementClientOptions;
}

export interface McpTool<TSchema extends z.ZodTypeAny = ToolSchema> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: TSchema;
  readonly handler: (input: z.infer<TSchema>, context?: McpToolContext) => Promise<unknown>;
}

export const apiListByTagsTool: McpTool = {
  name: "api_list_by_tags",
  description: "Lists a collection of APIs associated with tags in an Azure API Management service.",
  method: "GET",
  path: APIS_BY_TAGS_PATH,
  operationId: "Api_ListByTags",
  inputSchema: ListByTagsInputSchema,
  handler: async (input, context) => {
    const client =
      context?.client ??
      createClient({
        ...context?.clientOptions,
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        serviceName: input.serviceName,
      });
    return client.apiListByTags({
      subscriptionId: input.subscriptionId,
      resourceGroupName: input.resourceGroupName,
      serviceName: input.serviceName,
      filter: input.filter,
      top: input.top,
      skip: input.skip,
      includeNotTaggedApis: input.includeNotTaggedApis,
      apiVersion: input.apiVersion,
    });
  },
};

export const MCP_TOOLS: readonly McpTool[] = [apiListByTagsTool];

export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown, context?: McpToolContext): Promise<unknown> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.parse(input);
  return tool.handler(parsed, context);
}
