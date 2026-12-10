import { z } from "zod";
import {
  ApiManagementClient,
  PRODUCTS_BY_TAGS_PATH,
  type ClientOptions,
  type TagResourceCollection,
} from "./client.js";

export const ProductListByTagsInput = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("Azure subscription identifier that owns the API Management service."),
    resourceGroupName: z
      .string()
      .min(1)
      .describe("Resource group containing the API Management service instance."),
    serviceName: z.string().min(1).describe("Name of the API Management service instance."),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "OData filter over name, displayName, description, terms and state, for example \"name eq 'starter'\"."
      ),
    top: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Maximum number of product entities to return in a single page."),
    skip: z.number().int().nonnegative().optional().describe("Number of product entities to skip."),
    includeNotTaggedProducts: z
      .boolean()
      .optional()
      .describe("Include products that have no tags assigned when true."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Azure REST api-version override; defaults to 2020-06-01-preview."),
  })
  .strict();

export type ProductListByTagsInput = z.infer<typeof ProductListByTagsInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TagResourceCollection>;
}

export function createProductListByTagsTool(
  options: ClientOptions = {}
): McpTool<ProductListByTagsInput> {
  return {
    name: "product_list_by_tags",
    description:
      "Lists the API Management products associated with tags in a service instance, supporting OData filtering, paging, and inclusion of untagged products.",
    method: "GET",
    path: PRODUCTS_BY_TAGS_PATH,
    operationId: "Product_ListByTags",
    inputSchema: ProductListByTagsInput,
    handler: async (input: ProductListByTagsInput): Promise<TagResourceCollection> => {
      const parsed = ProductListByTagsInput.parse(input);
      const client = new ApiManagementClient(options);
      return client.productListByTags(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ProductListByTagsInput>[] = [
  createProductListByTagsTool(),
];

export function findTool(name: string): McpTool<ProductListByTagsInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
