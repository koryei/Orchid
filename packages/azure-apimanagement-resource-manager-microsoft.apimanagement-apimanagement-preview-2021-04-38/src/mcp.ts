import { z } from "zod";
import {
  ApiError,
  ApiManagementClient,
  type ClientOptions,
  type EntityTag,
  type ListQuery,
  type RequestBody,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the API Management product API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-38";
const SERVER_VERSION = "2021-04-01-preview";

const PRODUCTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products";
const PRODUCT = `${PRODUCTS}/{productId}`;

const scope = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const productScope = { ...scope, productId: z.string().min(1).describe("Product identifier") };
const apiScope = { ...productScope, apiId: z.string().min(1).describe("API identifier") };
const groupScope = { ...productScope, groupId: z.string().min(1).describe("Group identifier") };
const policyScope = { ...productScope, policyId: z.string().min(1).describe("Policy identifier") };
const tagScope = { ...productScope, tagId: z.string().min(1).describe("Tag identifier") };

const listFields = {
  filter: z.string().min(1).optional().describe("OData $filter expression"),
  top: z.number().int().nonnegative().optional().describe("OData $top page size"),
  skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
  tags: z.string().min(1).optional().describe("Only entities carrying this tag"),
  expandGroups: z.boolean().optional().describe("Include groups with visibility to the product"),
};

const listSchema = z.object({ ...scope, ...listFields }).strict();
const productListSchema = z.object({ ...productScope, ...listFields }).strict();
const productSchema = z.object({ ...productScope }).strict();
const apiSchema = z.object({ ...apiScope }).strict();
const groupSchema = z.object({ ...groupScope }).strict();
const policySchema = z.object({ ...policyScope }).strict();
const tagSchema = z.object({ ...tagScope }).strict();

const productWriteSchema = z
  .object({
    ...productScope,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
    body: z.record(z.unknown()).describe("ProductContract payload"),
  })
  .strict();

const productUpdateSchema = z
  .object({
    ...productScope,
    ifMatch: z.string().min(1).describe("ETag of the current product entity"),
    body: z.record(z.unknown()).describe("ProductUpdateParameters payload"),
  })
  .strict();

const productDeleteSchema = z
  .object({
    ...productScope,
    ifMatch: z.string().min(1).describe("ETag of the current product entity"),
    deleteSubscriptions: z.boolean().optional().describe("Also delete product subscriptions"),
  })
  .strict();

const policyWriteSchema = z
  .object({
    ...policyScope,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
    body: z.record(z.unknown()).describe("PolicyContract payload"),
  })
  .strict();

const policyDeleteSchema = z
  .object({
    ...policyScope,
    ifMatch: z.string().min(1).describe("ETag of the current policy entity"),
  })
  .strict();

const policyGetSchema = z
  .object({
    ...policyScope,
    format: z.string().min(1).optional().describe("Export format, e.g. rawxml"),
  })
  .strict();

const subscriptionListSchema = z.object({ ...productScope, ...listFields }).strict();
const tagListSchema = z.object({ ...productScope, ...listFields }).strict();

function toQuery(parsed: z.infer<typeof listSchema>): ListQuery {
  return {
    $filter: parsed.filter,
    $top: parsed.top,
    $skip: parsed.skip,
    tags: parsed.tags,
    expandGroups: parsed.expandGroups,
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function scopeOf(parsed: z.infer<typeof productSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  productId: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    productId: parsed.productId,
  };
}

function bodyOf(data: Record<string, unknown>): RequestBody {
  return data;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return [
    {
      name: "product_list_by_service",
      description: "Lists a collection of products in the specified API Management service instance.",
      method: "GET",
      path: PRODUCTS,
      operationId: "Product_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listProducts(scopeOf({ ...parsed, productId: "-" }), toQuery(parsed))
        ),
    },
    {
      name: "product_get_entity_tag",
      description: "Gets the entity state (ETag) version of the product specified by its identifier.",
      method: "HEAD",
      path: PRODUCT,
      operationId: "Product_GetEntityTag",
      inputSchema: productSchema,
      handler: (input): Promise<McpToolResult> =>
        run(productSchema, input, async (parsed): Promise<EntityTag> => client.getProductEntityTag(scopeOf(parsed))),
    },
    {
      name: "product_get",
      description: "Gets the details of the product specified by its identifier.",
      method: "GET",
      path: PRODUCT,
      operationId: "Product_Get",
      inputSchema: productSchema,
      handler: (input) => run(productSchema, input, async (parsed) => client.getProduct(scopeOf(parsed))),
    },
    {
      name: "product_create_or_update",
      description: "Creates or updates a product.",
      method: "PUT",
      path: PRODUCT,
      operationId: "Product_CreateOrUpdate",
      inputSchema: productWriteSchema,
      handler: (input) =>
        run(productWriteSchema, input, async (parsed) =>
          client.createOrUpdateProduct(scopeOf(parsed), bodyOf(parsed.body), { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "product_update",
      description: "Updates existing product details.",
      method: "PATCH",
      path: PRODUCT,
      operationId: "Product_Update",
      inputSchema: productUpdateSchema,
      handler: (input) =>
        run(productUpdateSchema, input, async (parsed) =>
          client.updateProduct(scopeOf(parsed), bodyOf(parsed.body), { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "product_delete",
      description: "Deletes a product.",
      method: "DELETE",
      path: PRODUCT,
      operationId: "Product_Delete",
      inputSchema: productDeleteSchema,
      handler: (input) =>
        run(productDeleteSchema, input, async (parsed) =>
          client.deleteProduct(scopeOf(parsed), { deleteSubscriptions: parsed.deleteSubscriptions }, {
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "product_api_list_by_product",
      description: "Lists a collection of the APIs associated with a product.",
      method: "GET",
      path: `${PRODUCT}/apis`,
      operationId: "ProductApi_ListByProduct",
      inputSchema: productListSchema,
      handler: (input) =>
        run(productListSchema, input, async (parsed) => client.listProductApis(scopeOf(parsed), toQuery(parsed))),
    },
    {
      name: "product_api_check_entity_exists",
      description: "Checks that the API entity specified by identifier is associated with the product.",
      method: "HEAD",
      path: `${PRODUCT}/apis/{apiId}`,
      operationId: "ProductApi_CheckEntityExists",
      inputSchema: apiSchema,
      handler: (input): Promise<McpToolResult> =>
        run(apiSchema, input, async (parsed): Promise<EntityTag> =>
          client.checkProductApiExists({ ...scopeOf(parsed), apiId: parsed.apiId })
        ),
    },
    {
      name: "product_api_create_or_update",
      description: "Adds an API to the specified product.",
      method: "PUT",
      path: `${PRODUCT}/apis/{apiId}`,
      operationId: "ProductApi_CreateOrUpdate",
      inputSchema: apiSchema,
      handler: (input) =>
        run(apiSchema, input, async (parsed) =>
          client.addApiToProduct({ ...scopeOf(parsed), apiId: parsed.apiId })
        ),
    },
    {
      name: "product_api_delete",
      description: "Deletes the specified API from the specified product.",
      method: "DELETE",
      path: `${PRODUCT}/apis/{apiId}`,
      operationId: "ProductApi_Delete",
      inputSchema: apiSchema,
      handler: (input) =>
        run(apiSchema, input, async (parsed) =>
          client.deleteApiFromProduct({ ...scopeOf(parsed), apiId: parsed.apiId })
        ),
    },
    {
      name: "product_group_list_by_product",
      description: "Lists the collection of developer groups associated with the specified product.",
      method: "GET",
      path: `${PRODUCT}/groups`,
      operationId: "ProductGroup_ListByProduct",
      inputSchema: productListSchema,
      handler: (input) =>
        run(productListSchema, input, async (parsed) => client.listProductGroups(scopeOf(parsed), toQuery(parsed))),
    },
    {
      name: "product_group_check_entity_exists",
      description: "Checks that the group entity specified by identifier is associated with the product.",
      method: "HEAD",
      path: `${PRODUCT}/groups/{groupId}`,
      operationId: "ProductGroup_CheckEntityExists",
      inputSchema: groupSchema,
      handler: (input): Promise<McpToolResult> =>
        run(groupSchema, input, async (parsed): Promise<EntityTag> =>
          client.checkProductGroupExists({ ...scopeOf(parsed), groupId: parsed.groupId })
        ),
    },
    {
      name: "product_group_create_or_update",
      description: "Adds the association between the specified developer group and the product.",
      method: "PUT",
      path: `${PRODUCT}/groups/{groupId}`,
      operationId: "ProductGroup_CreateOrUpdate",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed) =>
          client.addGroupToProduct({ ...scopeOf(parsed), groupId: parsed.groupId })
        ),
    },
    {
      name: "product_group_delete",
      description: "Deletes the association between the specified group and product.",
      method: "DELETE",
      path: `${PRODUCT}/groups/{groupId}`,
      operationId: "ProductGroup_Delete",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed) =>
          client.deleteGroupFromProduct({ ...scopeOf(parsed), groupId: parsed.groupId })
        ),
    },
    {
      name: "product_subscriptions_list",
      description: "Lists the collection of subscriptions to the specified product.",
      method: "GET",
      path: `${PRODUCT}/subscriptions`,
      operationId: "ProductSubscriptions_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed) =>
          client.listProductSubscriptions(scopeOf(parsed), toQuery(parsed))
        ),
    },
    {
      name: "product_policy_list_by_product",
      description: "Gets the policy configuration at the product level.",
      method: "GET",
      path: `${PRODUCT}/policies`,
      operationId: "ProductPolicy_ListByProduct",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (parsed) => client.listProductPolicies(scopeOf(parsed))),
    },
    {
      name: "product_policy_get_entity_tag",
      description: "Gets the ETag of the policy configuration at the product level.",
      method: "HEAD",
      path: `${PRODUCT}/policies/{policyId}`,
      operationId: "ProductPolicy_GetEntityTag",
      inputSchema: policySchema,
      handler: (input): Promise<McpToolResult> =>
        run(policySchema, input, async (parsed): Promise<EntityTag> =>
          client.getProductPolicyEntityTag({ ...scopeOf(parsed), policyId: parsed.policyId })
        ),
    },
    {
      name: "product_policy_get",
      description: "Gets the policy configuration at the product level.",
      method: "GET",
      path: `${PRODUCT}/policies/{policyId}`,
      operationId: "ProductPolicy_Get",
      inputSchema: policyGetSchema,
      handler: (input) =>
        run(policyGetSchema, input, async (parsed) =>
          client.getProductPolicy({ ...scopeOf(parsed), policyId: parsed.policyId }, { format: parsed.format })
        ),
    },
    {
      name: "product_policy_create_or_update",
      description: "Creates or updates policy configuration for the product.",
      method: "PUT",
      path: `${PRODUCT}/policies/{policyId}`,
      operationId: "ProductPolicy_CreateOrUpdate",
      inputSchema: policyWriteSchema,
      handler: (input) =>
        run(policyWriteSchema, input, async (parsed) =>
          client.createOrUpdateProductPolicy({ ...scopeOf(parsed), policyId: parsed.policyId }, bodyOf(parsed.body), {
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "product_policy_delete",
      description: "Deletes the policy configuration at the product.",
      method: "DELETE",
      path: `${PRODUCT}/policies/{policyId}`,
      operationId: "ProductPolicy_Delete",
      inputSchema: policyDeleteSchema,
      handler: (input) =>
        run(policyDeleteSchema, input, async (parsed) =>
          client.deleteProductPolicy({ ...scopeOf(parsed), policyId: parsed.policyId }, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "tag_list_by_product",
      description: "Lists all tags associated with the product.",
      method: "GET",
      path: `${PRODUCT}/tags`,
      operationId: "Tag_ListByProduct",
      inputSchema: tagListSchema,
      handler: (input) =>
        run(tagListSchema, input, async (parsed) => client.listProductTags(scopeOf(parsed), toQuery(parsed))),
    },
    {
      name: "tag_get_entity_state_by_product",
      description: "Gets the entity state version of the tag specified by its identifier.",
      method: "HEAD",
      path: `${PRODUCT}/tags/{tagId}`,
      operationId: "Tag_GetEntityStateByProduct",
      inputSchema: tagSchema,
      handler: (input): Promise<McpToolResult> =>
        run(tagSchema, input, async (parsed): Promise<EntityTag> =>
          client.getProductTagEntityTag({ ...scopeOf(parsed), tagId: parsed.tagId })
        ),
    },
    {
      name: "tag_get_by_product",
      description: "Gets the tag associated with the product.",
      method: "GET",
      path: `${PRODUCT}/tags/{tagId}`,
      operationId: "Tag_GetByProduct",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed) =>
          client.getProductTag({ ...scopeOf(parsed), tagId: parsed.tagId })
        ),
    },
    {
      name: "tag_assign_to_product",
      description: "Assigns a tag to the product.",
      method: "PUT",
      path: `${PRODUCT}/tags/{tagId}`,
      operationId: "Tag_AssignToProduct",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed) =>
          client.assignTagToProduct({ ...scopeOf(parsed), tagId: parsed.tagId })
        ),
    },
    {
      name: "tag_detach_from_product",
      description: "Detaches the tag from the product.",
      method: "DELETE",
      path: `${PRODUCT}/tags/{tagId}`,
      operationId: "Tag_DetachFromProduct",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed) =>
          client.detachTagFromProduct({ ...scopeOf(parsed), tagId: parsed.tagId })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());

export type { ClientOptions };
