import { z } from "zod";
import { ApiManagementTagResourcesClient, type ClientOptions, type TagResourceCollection } from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe(
    "Subscription credentials which uniquely identify Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
  );

const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group.");

const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");

const filter = z
  .string()
  .min(1)
  .optional()
  .describe(
    "OData filter. Supported fields: id, name, aid, apiName, apiRevision, path, description, serviceUrl, method, urlTemplate, terms, state, isCurrent. Supported operators: ge, le, eq, ne, gt, lt. Supported functions: substringof, contains, startswith, endswith."
  );

const top = z.number().int().min(1).optional().describe("Number of records to return.");
const skip = z.number().int().min(0).optional().describe("Number of records to skip.");

export const TagResourceListByServiceInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    $filter: filter,
    $top: top,
    $skip: skip,
  })
  .strict();

export type TagResourceListByServiceInputType = z.infer<typeof TagResourceListByServiceInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const TAG_RESOURCES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ApiManagementTagResourcesClient(options);
  return [
    {
      name: "apim_tag_resource_list_by_service",
      description:
        "Lists a collection of resources associated with tags in the specified Azure API Management service instance.",
      method: "GET",
      path: TAG_RESOURCES_PATH,
      operationId: "TagResource_ListByService",
      inputSchema: TagResourceListByServiceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = TagResourceListByServiceInput.parse(input);
        const result: TagResourceCollection | undefined = await client.listByService(parsed);
        return result;
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
