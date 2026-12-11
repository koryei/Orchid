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

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-49";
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
  .regex(/^[^*#&+:<>?]+$/)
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
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Tag identifier. Must be unique in the current API Management service instance");

const policyId = z
  .literal("policy")
  .optional()
  .describe('The identifier of the Policy (only "policy" is supported; defaults to "policy")');

const apiLinkId = z.string().min(1).max(80).describe("Product API link identifier");

const groupLinkId = z.string().min(1).max(80).describe("Product group link identifier");

const ifMatch = z.string().min(1).describe("ETag of the entity, or * for an unconditional request");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-05-01-preview)");

const filter = z
  .string()
  .optional()
  .describe("OData filter expression (name, displayName, description, terms, state, ...)");

const top = z.number().int().min(1).optional().describe("Number of records to return");
const skip = z.number().int().min(0).optional().describe("Number of records to skip");
const pagingFields = { filter, top, skip };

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

const wikiDocument = z
  .object({
    documentationId: z.string().optional().describe("Identifier of the documentation resource"),
    title: z.string().optional().describe("Title of the wiki document"),
    slug: z.string().optional().describe("Unique slug of the wiki document"),
    mdContent: z.string().optional().describe("Markdown content of the document"),
  })
  .strict();

const wikiBody = z
  .object({ documents: z.array(wikiDocument).optional().describe("Collection of wiki documents") })
  .strict()
  .describe("Wiki documents to persist");

const apiLinkBody = z
  .object({ apiId: z.string().min(1).describe("Identifier of the API to link") })
  .strict()
  .describe("API link payload");

const groupLinkBody = z
  .object({ groupId: z.string().min(1).describe("Identifier of the group to link") })
  .strict()
  .describe("Group link payload");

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

const scopeSchema = { subscriptionId, resourceGroupName, serviceName };
const productScopeSchema = { ...scopeSchema, productId };

type Scope = z.infer<z.ZodObject<typeof scopeSchema>>;
type ProductScopeInput = z.infer<z.ZodObject<typeof productScopeSchema>>;
type Paging = { filter?: string; top?: number; skip?: number };

function scope(parsed: Scope) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function productScope(parsed: ProductScopeInput) {
  return { ...scope(parsed), productId: parsed.productId };
}

function paging(parsed: Paging) {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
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
          apiVersion,
        })
        .strict(),
      execute: (parsed) =>
        client.listProducts(
          { ...scope(parsed), ...paging(parsed), expandGroups: parsed.expandGroups, tags: parsed.tags },
          { apiVersion: parsed.apiVersion }
        ),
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
          apiVersion,
        })
        .strict(),
      execute: (parsed) =>
        client.deleteProduct(
          { ...productScope(parsed), ifMatch: parsed.ifMatch, deleteSubscriptions: parsed.deleteSubscriptions },
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "product_get",
      description: "Gets the details of the product specified by its identifier (GET .../products/{productId}).",
      method: "GET",
      path: PRODUCT,
      operationId: "Product_Get",
      schema: z.object({ ...productScopeSchema, apiVersion }).strict(),
      execute: (parsed): Promise<ProductContract> =>
        client.getProduct(productScope(parsed), { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_get_entity_tag",
      description: "Gets the entity state (ETag) version of a product (HEAD .../products/{productId}).",
      method: "HEAD",
      path: PRODUCT,
      operationId: "Product_GetEntityTag",
      schema: z.object({ ...productScopeSchema, apiVersion }).strict(),
      execute: (parsed) => client.getProductEntityTag(productScope(parsed), { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_update",
      description: "Updates existing product details (PATCH .../products/{productId}).",
      method: "PATCH",
      path: PRODUCT,
      operationId: "Product_Update",
      schema: z.object({ ...productScopeSchema, ifMatch, body: productUpdateBody, apiVersion }).strict(),
      execute: (parsed): Promise<ProductContract> =>
        client.updateProduct({ ...productScope(parsed), ifMatch: parsed.ifMatch }, parsed.body, {
          apiVersion: parsed.apiVersion,
        }),
    }),
    makeTool({
      name: "product_create_or_update",
      description: "Creates or updates a product (PUT .../products/{productId}).",
      method: "PUT",
      path: PRODUCT,
      operationId: "Product_CreateOrUpdate",
      schema: z
        .object({ ...productScopeSchema, ifMatch: ifMatch.optional(), body: productCreateBody, apiVersion })
        .strict(),
      execute: (parsed): Promise<ProductContract> =>
        client.createOrUpdateProduct({ ...productScope(parsed), ifMatch: parsed.ifMatch }, parsed.body, {
          apiVersion: parsed.apiVersion,
        }),
    }),
    makeTool({
      name: "product_api_list_by_product",
      description: "Lists the APIs associated with a product (GET .../products/{productId}/apis).",
      method: "GET",
      path: PRODUCT_APIS,
      operationId: "ProductApi_ListByProduct",
      schema: z.object({ ...productScopeSchema, ...pagingFields, apiVersion }).strict(),
      execute: (parsed) =>
        client.listProductApis({ ...productScope(parsed), ...paging(parsed) }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_api_delete",
      description: "Deletes the specified API from the specified product (DELETE .../products/{productId}/apis/{apiId}).",
      method: "DELETE",
      path: PRODUCT_APIS_ID,
      operationId: "ProductApi_Delete",
      schema: z.object({ ...productScopeSchema, apiId, apiVersion }).strict(),
      execute: (parsed) =>
        client.deleteProductApi({ ...productScope(parsed), apiId: parsed.apiId }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_api_check_entity_exists",
      description: "Checks that an API is associated with a product (HEAD .../products/{productId}/apis/{apiId}).",
      method: "HEAD",
      path: PRODUCT_APIS_ID,
      operationId: "ProductApi_CheckEntityExists",
      schema: z.object({ ...productScopeSchema, apiId, apiVersion }).strict(),
      execute: (parsed) =>
        client.checkProductApiExists({ ...productScope(parsed), apiId: parsed.apiId }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_api_create_or_update",
      description: "Adds an API to the specified product (PUT .../products/{productId}/apis/{apiId}).",
      method: "PUT",
      path: PRODUCT_APIS_ID,
      operationId: "ProductApi_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, apiId, apiVersion }).strict(),
      execute: (parsed): Promise<ApiContract> =>
        client.addApiToProduct({ ...productScope(parsed), apiId: parsed.apiId }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_group_list_by_product",
      description: "Lists developer groups associated with a product (GET .../products/{productId}/groups).",
      method: "GET",
      path: PRODUCT_GROUPS,
      operationId: "ProductGroup_ListByProduct",
      schema: z.object({ ...productScopeSchema, ...pagingFields, apiVersion }).strict(),
      execute: (parsed) =>
        client.listProductGroups({ ...productScope(parsed), ...paging(parsed) }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_group_delete",
      description: "Deletes the association between a group and product (DELETE .../products/{productId}/groups/{groupId}).",
      method: "DELETE",
      path: PRODUCT_GROUPS_ID,
      operationId: "ProductGroup_Delete",
      schema: z.object({ ...productScopeSchema, groupId, apiVersion }).strict(),
      execute: (parsed) =>
        client.deleteProductGroup({ ...productScope(parsed), groupId: parsed.groupId }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_group_check_entity_exists",
      description: "Checks that a group is associated with a product (HEAD .../products/{productId}/groups/{groupId}).",
      method: "HEAD",
      path: PRODUCT_GROUPS_ID,
      operationId: "ProductGroup_CheckEntityExists",
      schema: z.object({ ...productScopeSchema, groupId, apiVersion }).strict(),
      execute: (parsed) =>
        client.checkProductGroupExists(
          { ...productScope(parsed), groupId: parsed.groupId },
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "product_group_create_or_update",
      description: "Associates a developer group with a product (PUT .../products/{productId}/groups/{groupId}).",
      method: "PUT",
      path: PRODUCT_GROUPS_ID,
      operationId: "ProductGroup_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, groupId, apiVersion }).strict(),
      execute: (parsed): Promise<GroupContract> =>
        client.addGroupToProduct({ ...productScope(parsed), groupId: parsed.groupId }, { apiVersion: parsed.apiVersion }),
    }),
  ];
}

/** Product sub-resource tools: policies, subscriptions, tags, wikis and links. */
function createSubresourceTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "product_subscriptions_list",
      description: "Lists the subscriptions to the specified product (GET .../products/{productId}/subscriptions).",
      method: "GET",
      path: PRODUCT_SUBSCRIPTIONS,
      operationId: "ProductSubscriptions_List",
      schema: z.object({ ...productScopeSchema, ...pagingFields, apiVersion }).strict(),
      execute: (parsed) =>
        client.listProductSubscriptions(
          { ...productScope(parsed), ...paging(parsed) },
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "product_policy_list_by_product",
      description: "Gets the policy configuration at the Product level (GET .../products/{productId}/policies).",
      method: "GET",
      path: PRODUCT_POLICIES,
      operationId: "ProductPolicy_ListByProduct",
      schema: z.object({ ...productScopeSchema, apiVersion }).strict(),
      execute: (parsed) => client.listProductPolicies(productScope(parsed), { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_policy_delete",
      description: "Deletes the policy configuration at the Product level (DELETE .../products/{productId}/policies/{policyId}).",
      method: "DELETE",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_Delete",
      schema: z.object({ ...productScopeSchema, policyId, ifMatch, apiVersion }).strict(),
      execute: (parsed) =>
        client.deleteProductPolicy(
          { ...productScope(parsed), policyId: parsed.policyId, ifMatch: parsed.ifMatch },
          { apiVersion: parsed.apiVersion }
        ),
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
          format: z.enum(["xml", "rawxml"]).optional().describe("Policy export format"),
          apiVersion,
        })
        .strict(),
      execute: (parsed): Promise<PolicyContract> =>
        client.getProductPolicy(
          { ...productScope(parsed), policyId: parsed.policyId, format: parsed.format },
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "product_policy_get_entity_tag",
      description: "Gets the ETag of the policy configuration at the Product level (HEAD .../products/{productId}/policies/{policyId}).",
      method: "HEAD",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_GetEntityTag",
      schema: z.object({ ...productScopeSchema, policyId, apiVersion }).strict(),
      execute: (parsed) =>
        client.getProductPolicyEntityTag(
          { ...productScope(parsed), policyId: parsed.policyId },
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "product_policy_create_or_update",
      description: "Creates or updates policy configuration for the Product (PUT .../products/{productId}/policies/{policyId}).",
      method: "PUT",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_CreateOrUpdate",
      schema: z
        .object({ ...productScopeSchema, policyId, ifMatch: ifMatch.optional(), body: policyBody, apiVersion })
        .strict(),
      execute: (parsed): Promise<PolicyContract> =>
        client.createOrUpdateProductPolicy(
          { ...productScope(parsed), policyId: parsed.policyId, ifMatch: parsed.ifMatch },
          parsed.body,
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "tag_list_by_product",
      description: "Lists all tags associated with the product (GET .../products/{productId}/tags).",
      method: "GET",
      path: PRODUCT_TAGS,
      operationId: "Tag_ListByProduct",
      schema: z.object({ ...productScopeSchema, ...pagingFields, apiVersion }).strict(),
      execute: (parsed) =>
        client.listProductTags({ ...productScope(parsed), ...paging(parsed) }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "tag_detach_from_product",
      description: "Detaches a tag from the product (DELETE .../products/{productId}/tags/{tagId}).",
      method: "DELETE",
      path: PRODUCT_TAG,
      operationId: "Tag_DetachFromProduct",
      schema: z.object({ ...productScopeSchema, tagId, apiVersion }).strict(),
      execute: (parsed) =>
        client.detachTagFromProduct(
          { ...productScope(parsed), tagId: parsed.tagId },
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "tag_get_by_product",
      description: "Gets the tag associated with the product (GET .../products/{productId}/tags/{tagId}).",
      method: "GET",
      path: PRODUCT_TAG,
      operationId: "Tag_GetByProduct",
      schema: z.object({ ...productScopeSchema, tagId, apiVersion }).strict(),
      execute: (parsed): Promise<TagContract> =>
        client.getProductTag({ ...productScope(parsed), tagId: parsed.tagId }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "tag_get_entity_state_by_product",
      description: "Gets the entity state version of the tag (HEAD .../products/{productId}/tags/{tagId}).",
      method: "HEAD",
      path: PRODUCT_TAG,
      operationId: "Tag_GetEntityStateByProduct",
      schema: z.object({ ...productScopeSchema, tagId, apiVersion }).strict(),
      execute: (parsed) =>
        client.getProductTagEntityState(
          { ...productScope(parsed), tagId: parsed.tagId },
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "tag_assign_to_product",
      description: "Assigns a tag to the product (PUT .../products/{productId}/tags/{tagId}).",
      method: "PUT",
      path: PRODUCT_TAG,
      operationId: "Tag_AssignToProduct",
      schema: z.object({ ...productScopeSchema, tagId, apiVersion }).strict(),
      execute: (parsed): Promise<TagContract> =>
        client.assignTagToProduct({ ...productScope(parsed), tagId: parsed.tagId }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_wiki_get_entity_tag",
      description: "Gets the ETag of the wiki for a product (HEAD .../products/{productId}/wikis/default).",
      method: "HEAD",
      path: PRODUCT_WIKI,
      operationId: "ProductWiki_GetEntityTag",
      schema: z.object({ ...productScopeSchema, apiVersion }).strict(),
      execute: (parsed) => client.getProductWikiEntityTag(productScope(parsed), { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_wiki_get",
      description: "Gets the wiki for a product (GET .../products/{productId}/wikis/default).",
      method: "GET",
      path: PRODUCT_WIKI,
      operationId: "ProductWiki_Get",
      schema: z.object({ ...productScopeSchema, apiVersion }).strict(),
      execute: (parsed): Promise<WikiContract> =>
        client.getProductWiki(productScope(parsed), { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_wiki_create_or_update",
      description: "Creates or updates the wiki for a product (PUT .../products/{productId}/wikis/default).",
      method: "PUT",
      path: PRODUCT_WIKI,
      operationId: "ProductWiki_CreateOrUpdate",
      schema: z
        .object({ ...productScopeSchema, ifMatch: ifMatch.optional(), body: wikiBody, apiVersion })
        .strict(),
      execute: (parsed): Promise<WikiContract> =>
        client.createOrUpdateProductWiki(
          { ...productScope(parsed), ifMatch: parsed.ifMatch },
          parsed.body,
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "product_wiki_update",
      description: "Updates the wiki for a product (PATCH .../products/{productId}/wikis/default).",
      method: "PATCH",
      path: PRODUCT_WIKI,
      operationId: "ProductWiki_Update",
      schema: z.object({ ...productScopeSchema, ifMatch, body: wikiBody, apiVersion }).strict(),
      execute: (parsed): Promise<WikiContract> =>
        client.updateProductWiki({ ...productScope(parsed), ifMatch: parsed.ifMatch }, parsed.body, {
          apiVersion: parsed.apiVersion,
        }),
    }),
    makeTool({
      name: "product_wiki_delete",
      description: "Deletes the wiki for a product (DELETE .../products/{productId}/wikis/default).",
      method: "DELETE",
      path: PRODUCT_WIKI,
      operationId: "ProductWiki_Delete",
      schema: z.object({ ...productScopeSchema, ifMatch, apiVersion }).strict(),
      execute: (parsed) =>
        client.deleteProductWiki({ ...productScope(parsed), ifMatch: parsed.ifMatch }, {
          apiVersion: parsed.apiVersion,
        }),
    }),
    makeTool({
      name: "product_wikis_list",
      description: "Lists the wikis of a product (GET .../products/{productId}/wikis).",
      method: "GET",
      path: PRODUCT_WIKIS,
      operationId: "ProductWikis_list",
      schema: z.object({ ...productScopeSchema, ...pagingFields, apiVersion }).strict(),
      execute: (parsed) =>
        client.listProductWikis({ ...productScope(parsed), ...paging(parsed) }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_api_link_list_by_product",
      description: "Lists the API links associated with a product (GET .../products/{productId}/apiLinks).",
      method: "GET",
      path: PRODUCT_API_LINKS,
      operationId: "ProductApiLink_ListByProduct",
      schema: z.object({ ...productScopeSchema, ...pagingFields, apiVersion }).strict(),
      execute: (parsed) =>
        client.listProductApiLinks({ ...productScope(parsed), ...paging(parsed) }, { apiVersion: parsed.apiVersion }),
    }),
    makeTool({
      name: "product_api_link_get",
      description: "Gets the API link for the product (GET .../products/{productId}/apiLinks/{apiLinkId}).",
      method: "GET",
      path: PRODUCT_API_LINK,
      operationId: "ProductApiLink_Get",
      schema: z.object({ ...productScopeSchema, apiLinkId, apiVersion }).strict(),
      execute: (parsed): Promise<ProductApiLinkContract> =>
        client.getProductApiLink({ ...productScope(parsed), apiLinkId: parsed.apiLinkId }, {
          apiVersion: parsed.apiVersion,
        }),
    }),
    makeTool({
      name: "product_api_link_create_or_update",
      description: "Adds an API to the product via link (PUT .../products/{productId}/apiLinks/{apiLinkId}).",
      method: "PUT",
      path: PRODUCT_API_LINK,
      operationId: "ProductApiLink_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, apiLinkId, body: apiLinkBody, apiVersion }).strict(),
      execute: (parsed): Promise<ProductApiLinkContract> =>
        client.createOrUpdateProductApiLink(
          { ...productScope(parsed), apiLinkId: parsed.apiLinkId },
          parsed.body,
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "product_api_link_delete",
      description: "Deletes the API link from the product (DELETE .../products/{productId}/apiLinks/{apiLinkId}).",
      method: "DELETE",
      path: PRODUCT_API_LINK,
      operationId: "ProductApiLink_Delete",
      schema: z.object({ ...productScopeSchema, apiLinkId, apiVersion }).strict(),
      execute: (parsed) =>
        client.deleteProductApiLink({ ...productScope(parsed), apiLinkId: parsed.apiLinkId }, {
          apiVersion: parsed.apiVersion,
        }),
    }),
    makeTool({
      name: "product_group_link_list_by_product",
      description: "Lists the group links associated with a product (GET .../products/{productId}/groupLinks).",
      method: "GET",
      path: PRODUCT_GROUP_LINKS,
      operationId: "ProductGroupLink_ListByProduct",
      schema: z.object({ ...productScopeSchema, ...pagingFields, apiVersion }).strict(),
      execute: (parsed) =>
        client.listProductGroupLinks({ ...productScope(parsed), ...paging(parsed) }, {
          apiVersion: parsed.apiVersion,
        }),
    }),
    makeTool({
      name: "product_group_link_get",
      description: "Gets the group link for the product (GET .../products/{productId}/groupLinks/{groupLinkId}).",
      method: "GET",
      path: PRODUCT_GROUP_LINK,
      operationId: "ProductGroupLink_Get",
      schema: z.object({ ...productScopeSchema, groupLinkId, apiVersion }).strict(),
      execute: (parsed): Promise<ProductGroupLinkContract> =>
        client.getProductGroupLink({ ...productScope(parsed), groupLinkId: parsed.groupLinkId }, {
          apiVersion: parsed.apiVersion,
        }),
    }),
    makeTool({
      name: "product_group_link_create_or_update",
      description: "Adds a group to the product via link (PUT .../products/{productId}/groupLinks/{groupLinkId}).",
      method: "PUT",
      path: PRODUCT_GROUP_LINK,
      operationId: "ProductGroupLink_CreateOrUpdate",
      schema: z.object({ ...productScopeSchema, groupLinkId, body: groupLinkBody, apiVersion }).strict(),
      execute: (parsed): Promise<ProductGroupLinkContract> =>
        client.createOrUpdateProductGroupLink(
          { ...productScope(parsed), groupLinkId: parsed.groupLinkId },
          parsed.body,
          { apiVersion: parsed.apiVersion }
        ),
    }),
    makeTool({
      name: "product_group_link_delete",
      description: "Deletes the group link from the product (DELETE .../products/{productId}/groupLinks/{groupLinkId}).",
      method: "DELETE",
      path: PRODUCT_GROUP_LINK,
      operationId: "ProductGroupLink_Delete",
      schema: z.object({ ...productScopeSchema, groupLinkId, apiVersion }).strict(),
      execute: (parsed) =>
        client.deleteProductGroupLink({ ...productScope(parsed), groupLinkId: parsed.groupLinkId }, {
          apiVersion: parsed.apiVersion,
        }),
    }),
  ];
}

/** Every MCP tool for a client: 100% of the OpenAPI operations. */
function allTools(client: OrchidClient): readonly McpTool[] {
  return [...createMcpTools(client), ...createSubresourceTools(client)];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = allTools(client);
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

const defaultClient = new OrchidClient();

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = allTools(defaultClient);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(defaultClient);

export type { ClientOptions };

/**
 * Complete MCP tool catalogue factory: one tool per OpenAPI operation.
 * (`createMcpTools` above exposes only the product-scoped tools.)
 */
export function createCompleteMcpTools(client: OrchidClient): readonly McpTool[] {
  return allTools(client);
}
