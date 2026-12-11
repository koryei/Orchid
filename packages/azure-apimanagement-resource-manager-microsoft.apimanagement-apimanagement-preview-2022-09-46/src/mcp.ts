import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiContract,
  type ClientOptions,
  type GroupContract,
  type PolicyContract,
  type ProductApiLinkContract,
  type ProductContract,
  type ProductGroupLinkContract,
  type SubscriptionCollection,
  type SubscriptionContract,
  type TagContract,
  type WikiContract,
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

/** Semantic MCP server exposing every operation of the Product provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-46";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${SUBSCRIPTIONS}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const PRODUCTS = `${SERVICE}/products`;
const PRODUCT = `${PRODUCTS}/{productId}`;
const PRODUCT_APIS = `${PRODUCT}/apis`;
const PRODUCT_APIS_ID = `${PRODUCT_APIS}/{apiId}`;
const PRODUCT_GROUPS = `${PRODUCT}/groups`;
const PRODUCT_GROUPS_ID = `${PRODUCT_GROUPS}/{groupId}`;
const PRODUCT_SUBSCRIPTIONS = `${PRODUCT}/subscriptions`;
const PRODUCT_POLICIES = `${PRODUCT}/policies`;
const PRODUCT_POLICY = `${PRODUCT_POLICIES}/{policyId}`;
const PRODUCT_TAGS = `${PRODUCT}/tags`;
const PRODUCT_TAG = `${PRODUCT_TAGS}/{tagId}`;
const PRODUCT_WIKIS = `${PRODUCT}/wikis`;
const PRODUCT_WIKI = `${PRODUCT_WIKIS}/default`;
const PRODUCT_API_LINKS = `${PRODUCT}/apiLinks`;
const PRODUCT_API_LINK = `${PRODUCT_API_LINKS}/{apiLinkId}`;
const PRODUCT_GROUP_LINKS = `${PRODUCT}/groupLinks`;
const PRODUCT_GROUP_LINK = `${PRODUCT_GROUP_LINKS}/{groupLinkId}`;

const subscriptionId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const productId = z
  .string()
  .min(1)
  .max(256)
  .describe("Product identifier. Must be unique in the current API Management service instance");

const apiId = z
  .string()
  .min(1)
  .max(256)
  .describe("API revision identifier, unique in the API Management service instance");

const groupId = z
  .string()
  .min(1)
  .max(256)
  .describe("Group identifier. Must be unique in the current API Management service instance");

const tagId = z
  .string()
  .min(1)
  .max(80)
  .describe("Tag identifier. Must be unique in the current API Management service instance");

const apiLinkId = z
  .string()
  .min(1)
  .max(80)
  .describe("Product API link identifier. Must be unique in the current API Management service instance");

const groupLinkId = z
  .string()
  .min(1)
  .max(80)
  .describe("Product group link identifier. Must be unique in the current API Management service instance");

const policyId = z
  .literal("policy")
  .optional()
  .describe('The identifier of the Policy (only "policy" is supported; defaults to "policy")');

const ifMatch = z.string().min(1).describe("ETag of the entity, or * for an unconditional request");
const ifMatchOptional = z.string().min(1).optional().describe("ETag of the entity, when a conditional request is wanted");

const filter = z.string().optional().describe("OData filter expression supported by the operation");
const top = z.number().int().min(1).optional().describe("Number of records to return");
const skip = z.number().int().min(0).optional().describe("Number of records to skip");

const pagingFields = { filter, top, skip };
const scopeSchema = { subscriptionId, resourceGroupName, serviceName };
const productScopeSchema = { ...scopeSchema, productId };

const productWriteFields = {
  displayName: z.string().min(1).max(300).optional().describe("Product name"),
  description: z.string().min(1).max(1000).optional().describe("Product description, may include HTML"),
  state: z.enum(["notPublished", "published"]).optional().describe("Whether the product is published"),
  subscriptionRequired: z.boolean().optional().describe("Whether a subscription is required"),
  approvalRequired: z.boolean().optional().describe("Whether subscription approval is required"),
  subscriptionsLimit: z.number().int().optional().describe("Maximum subscriptions per user"),
  terms: z.string().optional().describe("Product terms of use"),
};

const productCreateBody = z
  .object({ ...productWriteFields, displayName: z.string().min(1).max(300).describe("Product name") })
  .strict()
  .describe("Product details to create or update");

const productUpdateBody = z.object(productWriteFields).strict().describe("Product fields to update");

const policyBody = z
  .object({
    format: z.enum(["xml", "xml-link", "rawxml", "rawxml-link"]).optional().describe("Format of the policy content"),
    value: z.string().min(1).describe("Contents of the policy as defined by the format"),
  })
  .strict()
  .describe("The policy contents to apply");

const wikiBody = z
  .object({
    documents: z
      .array(z.object({ documentationId: z.string().optional(), title: z.string().optional() }).strict())
      .optional()
      .describe("Wiki documents collection"),
  })
  .strict()
  .describe("Wiki documents payload");

const apiLinkBody = z
  .object({ properties: z.object({ apiId: z.string().min(1) }).strict().optional() })
  .strict()
  .describe("Product api link payload");

const groupLinkBody = z
  .object({ properties: z.object({ groupId: z.string().min(1) }).strict().optional() })
  .strict()
  .describe("Product group link payload");

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input) => run(spec.schema, input, spec.execute),
  };
}

interface ScopeInput {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

interface ProductScopeInput extends ScopeInput {
  readonly productId: string;
}

function scopeOf(parsed: ScopeInput): ScopeInput {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function productOf(parsed: ProductScopeInput): ProductScopeInput {
  return { ...scopeOf(parsed), productId: parsed.productId };
}

function pagingOf(parsed: { readonly filter?: string; readonly top?: number; readonly skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

/** MCP tools for product, product-api, product-group, subscription, policy and tag operations. */
export function createProductMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "product_list_by_service",
      description: "Lists a collection of products in the specified service instance (GET .../products).",
      method: "GET",
      path: PRODUCTS,
      operationId: "Product_ListByService",
      schema: z
        .object({
          ...scopeSchema,
          ...pagingFields,
          expandGroups: z.boolean().optional().describe("Include groups visible to the product"),
          tags: z.string().optional().describe("Products which are part of a specific tag"),
        })
        .strict(),
      execute: (parsed) =>
        client.listProducts({
          ...scopeOf(parsed),
          ...pagingOf(parsed),
          expandGroups: parsed.expandGroups,
          tags: parsed.tags,
        }),
    }),
    makeTool({
      name: "product_get_entity_tag",
      description: "Gets the entity state (ETag) version of a product (HEAD .../products/{productId}).",
      method: "HEAD",
      path: PRODUCT,
      operationId: "Product_GetEntityTag",
      schema: z.object(productScopeSchema).strict(),
      execute: (parsed) => client.getProductEntityTag(productOf(parsed)),
    }),
    makeTool({
      name: "product_get",
      description: "Gets the details of the product specified by its identifier (GET .../products/{productId}).",
      method: "GET",
      path: PRODUCT,
      operationId: "Product_Get",
      schema: z.object(productScopeSchema).strict(),
      execute: (parsed): Promise<ProductContract> => client.getProduct(productOf(parsed)),
    }),
    makeTool({
      name: "product_create_or_update",
      description: "Creates or updates a product (PUT .../products/{productId}).",
      method: "PUT",
      path: PRODUCT,
      operationId: "Product_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, ifMatch: ifMatchOptional, body: productCreateBody }).strict(),
      execute: (parsed): Promise<ProductContract> =>
        client.createOrUpdateProduct({ ...productOf(parsed), ifMatch: parsed.ifMatch }, parsed.body),
    }),
    makeTool({
      name: "product_update",
      description: "Updates existing product details (PATCH .../products/{productId}).",
      method: "PATCH",
      path: PRODUCT,
      operationId: "Product_Update",
      schema: z.object({ ...productScopeSchema, ifMatch, body: productUpdateBody }).strict(),
      execute: (parsed): Promise<ProductContract> =>
        client.updateProduct({ ...productOf(parsed), ifMatch: parsed.ifMatch }, parsed.body),
    }),
    makeTool({
      name: "product_delete",
      description: "Deletes the specified product (DELETE .../products/{productId}).",
      method: "DELETE",
      path: PRODUCT,
      operationId: "Product_Delete",
      schema: z
        .object({
          ...productScopeSchema,
          ifMatch,
          deleteSubscriptions: z.boolean().optional().describe("Also delete subscriptions of the product"),
        })
        .strict(),
      execute: (parsed) =>
        client.deleteProduct({
          ...productOf(parsed),
          ifMatch: parsed.ifMatch,
          deleteSubscriptions: parsed.deleteSubscriptions,
        }),
    }),
    makeTool({
      name: "product_api_list_by_product",
      description: "Lists the APIs associated with a product (GET .../products/{productId}/apis).",
      method: "GET",
      path: PRODUCT_APIS,
      operationId: "ProductApi_ListByProduct",
      schema: z.object({ ...productScopeSchema, ...pagingFields }).strict(),
      execute: (parsed) => client.listProductApis({ ...productOf(parsed), ...pagingOf(parsed) }),
    }),
    makeTool({
      name: "product_api_check_entity_exists",
      description: "Checks that an API is associated with a product (HEAD .../products/{productId}/apis/{apiId}).",
      method: "HEAD",
      path: PRODUCT_APIS_ID,
      operationId: "ProductApi_CheckEntityExists",
      schema: z.object({ ...productScopeSchema, apiId }).strict(),
      execute: (parsed) => client.checkProductApiExists({ ...productOf(parsed), apiId: parsed.apiId }),
    }),
    makeTool({
      name: "product_api_create_or_update",
      description: "Adds an API to the specified product (PUT .../products/{productId}/apis/{apiId}).",
      method: "PUT",
      path: PRODUCT_APIS_ID,
      operationId: "ProductApi_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, apiId }).strict(),
      execute: (parsed): Promise<ApiContract> => client.addApiToProduct({ ...productOf(parsed), apiId: parsed.apiId }),
    }),
    makeTool({
      name: "product_api_delete",
      description: "Deletes the specified API from the specified product (DELETE .../products/{productId}/apis/{apiId}).",
      method: "DELETE",
      path: PRODUCT_APIS_ID,
      operationId: "ProductApi_Delete",
      schema: z.object({ ...productScopeSchema, apiId }).strict(),
      execute: (parsed) => client.deleteProductApi({ ...productOf(parsed), apiId: parsed.apiId }),
    }),
    makeTool({
      name: "product_group_list_by_product",
      description: "Lists developer groups associated with a product (GET .../products/{productId}/groups).",
      method: "GET",
      path: PRODUCT_GROUPS,
      operationId: "ProductGroup_ListByProduct",
      schema: z.object({ ...productScopeSchema, ...pagingFields }).strict(),
      execute: (parsed) => client.listProductGroups({ ...productOf(parsed), ...pagingOf(parsed) }),
    }),
    makeTool({
      name: "product_group_check_entity_exists",
      description: "Checks that a group is associated with a product (HEAD .../products/{productId}/groups/{groupId}).",
      method: "HEAD",
      path: PRODUCT_GROUPS_ID,
      operationId: "ProductGroup_CheckEntityExists",
      schema: z.object({ ...productScopeSchema, groupId }).strict(),
      execute: (parsed) => client.checkProductGroupExists({ ...productOf(parsed), groupId: parsed.groupId }),
    }),
    makeTool({
      name: "product_group_create_or_update",
      description: "Associates a developer group with a product (PUT .../products/{productId}/groups/{groupId}).",
      method: "PUT",
      path: PRODUCT_GROUPS_ID,
      operationId: "ProductGroup_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, groupId }).strict(),
      execute: (parsed): Promise<GroupContract> =>
        client.addGroupToProduct({ ...productOf(parsed), groupId: parsed.groupId }),
    }),
    makeTool({
      name: "product_group_delete",
      description: "Deletes the association between a group and product (DELETE .../products/{productId}/groups/{groupId}).",
      method: "DELETE",
      path: PRODUCT_GROUPS_ID,
      operationId: "ProductGroup_Delete",
      schema: z.object({ ...productScopeSchema, groupId }).strict(),
      execute: (parsed) => client.deleteProductGroup({ ...productOf(parsed), groupId: parsed.groupId }),
    }),
    makeTool({
      name: "product_subscriptions_list",
      description: "Lists the subscriptions to the specified product (GET .../products/{productId}/subscriptions).",
      method: "GET",
      path: PRODUCT_SUBSCRIPTIONS,
      operationId: "ProductSubscriptions_List",
      schema: z.object({ ...productScopeSchema, ...pagingFields }).strict(),
      execute: (parsed): Promise<SubscriptionCollection> =>
        client.listProductSubscriptions({ ...productOf(parsed), ...pagingOf(parsed) }),
    }),
    makeTool({
      name: "product_policy_list_by_product",
      description: "Gets the policy configuration at the Product level (GET .../products/{productId}/policies).",
      method: "GET",
      path: PRODUCT_POLICIES,
      operationId: "ProductPolicy_ListByProduct",
      schema: z.object(productScopeSchema).strict(),
      execute: (parsed) => client.listProductPolicies(productOf(parsed)),
    }),
    makeTool({
      name: "product_policy_get_entity_tag",
      description: "Gets the ETag of the policy configuration (HEAD .../products/{productId}/policies/{policyId}).",
      method: "HEAD",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_GetEntityTag",
      schema: z.object({ ...productScopeSchema, policyId }).strict(),
      execute: (parsed) => client.getProductPolicyEntityTag({ ...productOf(parsed), policyId: parsed.policyId }),
    }),
    makeTool({
      name: "product_policy_get",
      description: "Gets the policy configuration at the Product level (GET .../products/{productId}/policies/{policyId}).",
      method: "GET",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_Get",
      schema: z
        .object({
          ...productScopeSchema,
          policyId,
          format: z.enum(["xml", "rawxml", "rawxml-link"]).optional().describe("Policy export format"),
        })
        .strict(),
      execute: (parsed): Promise<PolicyContract> =>
        client.getProductPolicy({ ...productOf(parsed), policyId: parsed.policyId, format: parsed.format }),
    }),
    makeTool({
      name: "product_policy_create_or_update",
      description: "Creates or updates policy configuration (PUT .../products/{productId}/policies/{policyId}).",
      method: "PUT",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, policyId, ifMatch: ifMatchOptional, body: policyBody }).strict(),
      execute: (parsed): Promise<PolicyContract> =>
        client.createOrUpdateProductPolicy(
          { ...productOf(parsed), policyId: parsed.policyId, ifMatch: parsed.ifMatch },
          parsed.body
        ),
    }),
    makeTool({
      name: "product_policy_delete",
      description: "Deletes the policy configuration (DELETE .../products/{productId}/policies/{policyId}).",
      method: "DELETE",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_Delete",
      schema: z.object({ ...productScopeSchema, policyId, ifMatch }).strict(),
      execute: (parsed) =>
        client.deleteProductPolicy({ ...productOf(parsed), policyId: parsed.policyId, ifMatch: parsed.ifMatch }),
    }),
    makeTool({
      name: "tag_list_by_product",
      description: "Lists all tags associated with the product (GET .../products/{productId}/tags).",
      method: "GET",
      path: PRODUCT_TAGS,
      operationId: "Tag_ListByProduct",
      schema: z.object({ ...productScopeSchema, ...pagingFields }).strict(),
      execute: (parsed) => client.listProductTags({ ...productOf(parsed), ...pagingOf(parsed) }),
    }),
    makeTool({
      name: "tag_get_entity_state_by_product",
      description: "Gets the entity state version of the tag (HEAD .../products/{productId}/tags/{tagId}).",
      method: "HEAD",
      path: PRODUCT_TAG,
      operationId: "Tag_GetEntityStateByProduct",
      schema: z.object({ ...productScopeSchema, tagId }).strict(),
      execute: (parsed) => client.getProductTagEntityState({ ...productOf(parsed), tagId: parsed.tagId }),
    }),
    makeTool({
      name: "tag_get_by_product",
      description: "Gets the tag associated with the product (GET .../products/{productId}/tags/{tagId}).",
      method: "GET",
      path: PRODUCT_TAG,
      operationId: "Tag_GetByProduct",
      schema: z.object({ ...productScopeSchema, tagId }).strict(),
      execute: (parsed): Promise<TagContract> => client.getProductTag({ ...productOf(parsed), tagId: parsed.tagId }),
    }),
    makeTool({
      name: "tag_assign_to_product",
      description: "Assigns a tag to the product (PUT .../products/{productId}/tags/{tagId}).",
      method: "PUT",
      path: PRODUCT_TAG,
      operationId: "Tag_AssignToProduct",
      schema: z.object({ ...productScopeSchema, tagId }).strict(),
      execute: (parsed): Promise<TagContract> =>
        client.assignTagToProduct({ ...productOf(parsed), tagId: parsed.tagId }),
    }),
    makeTool({
      name: "tag_detach_from_product",
      description: "Detaches a tag from the product (DELETE .../products/{productId}/tags/{tagId}).",
      method: "DELETE",
      path: PRODUCT_TAG,
      operationId: "Tag_DetachFromProduct",
      schema: z.object({ ...productScopeSchema, tagId }).strict(),
      execute: (parsed) => client.detachTagFromProduct({ ...productOf(parsed), tagId: parsed.tagId }),
    }),
  ];
}

/** MCP tools for product wiki, product api link and product group link operations. */
export function createLinkMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "product_wiki_get_entity_tag",
      description: "Gets the entity state (ETag) of the product wiki (HEAD .../products/{productId}/wikis/default).",
      method: "HEAD",
      path: PRODUCT_WIKI,
      operationId: "ProductWiki_GetEntityTag",
      schema: z.object(productScopeSchema).strict(),
      execute: (parsed) => client.getProductWikiEntityTag(productOf(parsed)),
    }),
    makeTool({
      name: "product_wiki_get",
      description: "Gets the details of the product wiki (GET .../products/{productId}/wikis/default).",
      method: "GET",
      path: PRODUCT_WIKI,
      operationId: "ProductWiki_Get",
      schema: z.object(productScopeSchema).strict(),
      execute: (parsed): Promise<WikiContract> => client.getProductWiki(productOf(parsed)),
    }),
    makeTool({
      name: "product_wiki_create_or_update",
      description: "Creates or updates the product wiki (PUT .../products/{productId}/wikis/default).",
      method: "PUT",
      path: PRODUCT_WIKI,
      operationId: "ProductWiki_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, ifMatch: ifMatchOptional, body: wikiBody }).strict(),
      execute: (parsed): Promise<WikiContract> =>
        client.createOrUpdateProductWiki({ ...productOf(parsed), ifMatch: parsed.ifMatch }, parsed.body),
    }),
    makeTool({
      name: "product_wiki_update",
      description: "Updates the details of the product wiki (PATCH .../products/{productId}/wikis/default).",
      method: "PATCH",
      path: PRODUCT_WIKI,
      operationId: "ProductWiki_Update",
      schema: z.object({ ...productScopeSchema, ifMatch, body: wikiBody }).strict(),
      execute: (parsed): Promise<WikiContract> =>
        client.updateProductWiki({ ...productOf(parsed), ifMatch: parsed.ifMatch }, parsed.body),
    }),
    makeTool({
      name: "product_wiki_delete",
      description: "Deletes the product wiki (DELETE .../products/{productId}/wikis/default).",
      method: "DELETE",
      path: PRODUCT_WIKI,
      operationId: "ProductWiki_Delete",
      schema: z.object({ ...productScopeSchema, ifMatch }).strict(),
      execute: (parsed) => client.deleteProductWiki({ ...productOf(parsed), ifMatch: parsed.ifMatch }),
    }),
    makeTool({
      name: "product_wikis_list",
      description: "Lists the wikis of a product (GET .../products/{productId}/wikis).",
      method: "GET",
      path: PRODUCT_WIKIS,
      operationId: "ProductWikis_list",
      schema: z.object({ ...productScopeSchema, ...pagingFields }).strict(),
      execute: (parsed) => client.listProductWikis({ ...productOf(parsed), ...pagingOf(parsed) }),
    }),
    makeTool({
      name: "product_api_link_list_by_product",
      description: "Lists the API links associated with a product (GET .../products/{productId}/apiLinks).",
      method: "GET",
      path: PRODUCT_API_LINKS,
      operationId: "ProductApiLink_ListByProduct",
      schema: z.object({ ...productScopeSchema, ...pagingFields }).strict(),
      execute: (parsed) => client.listProductApiLinks({ ...productOf(parsed), ...pagingOf(parsed) }),
    }),
    makeTool({
      name: "product_api_link_get",
      description: "Gets the API link for the product (GET .../products/{productId}/apiLinks/{apiLinkId}).",
      method: "GET",
      path: PRODUCT_API_LINK,
      operationId: "ProductApiLink_Get",
      schema: z.object({ ...productScopeSchema, apiLinkId }).strict(),
      execute: (parsed): Promise<ProductApiLinkContract> =>
        client.getProductApiLink({ ...productOf(parsed), apiLinkId: parsed.apiLinkId }),
    }),
    makeTool({
      name: "product_api_link_create_or_update",
      description: "Adds an API to the product via link (PUT .../products/{productId}/apiLinks/{apiLinkId}).",
      method: "PUT",
      path: PRODUCT_API_LINK,
      operationId: "ProductApiLink_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, apiLinkId, body: apiLinkBody }).strict(),
      execute: (parsed): Promise<ProductApiLinkContract> =>
        client.createOrUpdateProductApiLink({ ...productOf(parsed), apiLinkId: parsed.apiLinkId }, parsed.body),
    }),
    makeTool({
      name: "product_api_link_delete",
      description: "Deletes the API from the product (DELETE .../products/{productId}/apiLinks/{apiLinkId}).",
      method: "DELETE",
      path: PRODUCT_API_LINK,
      operationId: "ProductApiLink_Delete",
      schema: z.object({ ...productScopeSchema, apiLinkId }).strict(),
      execute: (parsed) => client.deleteProductApiLink({ ...productOf(parsed), apiLinkId: parsed.apiLinkId }),
    }),
    makeTool({
      name: "product_group_link_list_by_product",
      description: "Lists the group links associated with a product (GET .../products/{productId}/groupLinks).",
      method: "GET",
      path: PRODUCT_GROUP_LINKS,
      operationId: "ProductGroupLink_ListByProduct",
      schema: z.object({ ...productScopeSchema, ...pagingFields }).strict(),
      execute: (parsed) => client.listProductGroupLinks({ ...productOf(parsed), ...pagingOf(parsed) }),
    }),
    makeTool({
      name: "product_group_link_get",
      description: "Gets the group link for the product (GET .../products/{productId}/groupLinks/{groupLinkId}).",
      method: "GET",
      path: PRODUCT_GROUP_LINK,
      operationId: "ProductGroupLink_Get",
      schema: z.object({ ...productScopeSchema, groupLinkId }).strict(),
      execute: (parsed): Promise<ProductGroupLinkContract> =>
        client.getProductGroupLink({ ...productOf(parsed), groupLinkId: parsed.groupLinkId }),
    }),
    makeTool({
      name: "product_group_link_create_or_update",
      description: "Adds a group to the product via link (PUT .../products/{productId}/groupLinks/{groupLinkId}).",
      method: "PUT",
      path: PRODUCT_GROUP_LINK,
      operationId: "ProductGroupLink_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, groupLinkId, body: groupLinkBody }).strict(),
      execute: (parsed): Promise<ProductGroupLinkContract> =>
        client.createOrUpdateProductGroupLink({ ...productOf(parsed), groupLinkId: parsed.groupLinkId }, parsed.body),
    }),
    makeTool({
      name: "product_group_link_delete",
      description: "Deletes the group from the product (DELETE .../products/{productId}/groupLinks/{groupLinkId}).",
      method: "DELETE",
      path: PRODUCT_GROUP_LINK,
      operationId: "ProductGroupLink_Delete",
      schema: z.object({ ...productScopeSchema, groupLinkId }).strict(),
      execute: (parsed) => client.deleteProductGroupLink({ ...productOf(parsed), groupLinkId: parsed.groupLinkId }),
    }),
  ];
}

/** Every MCP tool of this package, covering 100% of the OpenAPI operations. */
export function createAllMcpTools(client: OrchidClient): readonly McpTool[] {
  return [...createProductMcpTools(client), ...createLinkMcpTools(client)];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createAllMcpTools(client);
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
export const MCP_TOOLS: readonly McpTool[] = createAllMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions, SubscriptionContract };
