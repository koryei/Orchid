import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ChildScope,
  type EntityTagResult,
  type JsonObject,
  type ListParams,
  type PagedCollection,
  type ProductScope,
  type ServiceScope,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-45";
const SERVER_VERSION = "0.0.1";
const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PRODUCT_PATH = `${SERVICE_PREFIX}/products/{productId}`;
const MAX_INPUT_STRING = 512;
const MAX_INPUT_NODES = 2_000;
const MAX_INPUT_DEPTH = 16;
const UNSAFE_KEYS = ["__proto__", "prototype", "constructor"];

/** Path-safe identifier: bounded, no separators, no traversal, no controls. */
const pathId = (label: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(MAX_INPUT_STRING)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), {
      message: `${label} must not contain control characters`,
    })
    .refine((value) => !/[/\\]/.test(value), { message: `${label} must not contain path separators` })
    .refine((value) => !/(^|[/\\.])\.\.($|[/\\.])/.test(value), { message: `${label} must not contain path traversal` });

/** Bounded free text (filters, tags, ETags) with no CR/LF header injection. */
const safeText = (label: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(MAX_INPUT_STRING)
    .refine((value) => !/[\r\n]/.test(value), { message: `${label} must not contain CRLF sequences` })
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), {
      message: `${label} must not contain control characters`,
    });

const serviceScopeShape = {
  subscriptionId: pathId("subscriptionId").describe("Azure subscription identifier"),
  resourceGroupName: pathId("resourceGroupName").describe("Azure resource group name"),
  serviceName: pathId("serviceName").describe("API Management service instance name"),
};

const productScopeShape = {
  ...serviceScopeShape,
  productId: pathId("productId").describe("Product identifier"),
};

const listParamsShape = {
  filter: safeText("filter").optional().describe("OData $filter expression"),
  top: z.number().int().nonnegative().max(1_000).optional().describe("Maximum number of records to return ($top)"),
  skip: z.number().int().nonnegative().max(1_000_000).optional().describe("Number of records to skip ($skip)"),
  tags: safeText("tags").optional().describe("Restrict results to entities carrying this tag"),
  expandGroups: z.boolean().optional().describe("When true, response groups are expanded"),
};

/** Recursively bounded JSON value that refuses prototype-pollution keys. */
const boundedJson: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string().max(MAX_INPUT_STRING),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(boundedJson).max(256),
    z
      .record(
        z
          .string()
          .max(MAX_INPUT_STRING)
          .refine((key) => !UNSAFE_KEYS.includes(key), { message: "Unsafe object key" }),
        boundedJson
      )
      .refine((value) => Object.keys(value).length <= 128, { message: "Object has too many keys" }),
  ])
);

const bodyShape = z
  .record(z.string().max(MAX_INPUT_STRING), boundedJson)
  .describe("Resource payload sent as the JSON request body");

const ifMatchShape = safeText("ifMatch").describe("ETag of the entity (If-Match header)");
const optionalIfMatchShape = safeText("ifMatch").optional().describe("Optional ETag of the entity (If-Match header)");

const serviceListSchema = z.object({ ...serviceScopeShape, ...listParamsShape }).strict();
const productListSchema = z.object({ ...productScopeShape, ...listParamsShape }).strict();
const productSchema = z.object(productScopeShape).strict();
const productBodySchema = z
  .object({ ...productScopeShape, body: bodyShape, ifMatch: optionalIfMatchShape })
  .strict();
const productPatchSchema = z.object({ ...productScopeShape, body: bodyShape, ifMatch: ifMatchShape }).strict();
const productDeleteSchema = z
  .object({
    ...productScopeShape,
    ifMatch: ifMatchShape,
    deleteSubscriptions: z.boolean().optional().describe("Also delete subscriptions of the product"),
  })
  .strict();

const apiIdSchema = z.object({ ...productScopeShape, apiId: pathId("apiId") }).strict();
const groupIdSchema = z.object({ ...productScopeShape, groupId: pathId("groupId") }).strict();
const tagIdSchema = z.object({ ...productScopeShape, tagId: pathId("tagId") }).strict();
const apiLinkIdSchema = z
  .object({ ...productScopeShape, apiLinkId: pathId("apiLinkId"), body: bodyShape.optional() })
  .strict();
const groupLinkIdSchema = z
  .object({ ...productScopeShape, groupLinkId: pathId("groupLinkId"), body: bodyShape.optional() })
  .strict();
const policyIdSchema = z
  .object({ ...productScopeShape, policyId: pathId("policyId"), format: safeText("format").optional() })
  .strict();
const policyBodySchema = z
  .object({ ...productScopeShape, policyId: pathId("policyId"), body: bodyShape, ifMatch: optionalIfMatchShape })
  .strict();
const policyDeleteSchema = z
  .object({ ...productScopeShape, policyId: pathId("policyId"), ifMatch: ifMatchShape })
  .strict();
const wikiSchema = z.object({ ...productScopeShape, body: bodyShape, ifMatch: optionalIfMatchShape }).strict();
const wikiPatchSchema = z.object({ ...productScopeShape, body: bodyShape, ifMatch: ifMatchShape }).strict();
const wikiDeleteSchema = z.object({ ...productScopeShape, ifMatch: ifMatchShape }).strict();

interface Scoped {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

interface ProductScoped extends Scoped {
  productId: string;
}

function toScope(parsed: Scoped): ServiceScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function toProductScope(parsed: ProductScoped): ProductScope {
  return { ...toScope(parsed), productId: parsed.productId };
}

function toChildScope(parsed: ProductScoped, childId: string): ChildScope {
  return { ...toProductScope(parsed), childId };
}

function toListParams(parsed: {
  filter?: string;
  top?: number;
  skip?: number;
  tags?: string;
  expandGroups?: boolean;
}): ListParams {
  return {
    filter: parsed.filter,
    top: parsed.top,
    skip: parsed.skip,
    tags: parsed.tags,
    expandGroups: parsed.expandGroups,
  };
}

/**
 * Iterative (non-recursive, so it cannot overflow or blow up) check that an
 * untrusted input stays within the node/depth budget before Zod sees it.
 */
function assertInputBudget(input: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input exceeds the maximum node count");
    }
    if (entry.depth > MAX_INPUT_DEPTH) {
      throw new Error("Input exceeds the maximum nesting depth");
    }
    const current = entry.value;
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    } else {
      for (const key of Object.keys(current)) {
        if (UNSAFE_KEYS.includes(key)) {
          throw new Error(`Prototype pollution attempt detected: ${key}`);
        }
        stack.push({ value: (current as Record<string, unknown>)[key], depth: entry.depth + 1 });
      }
    }
  }
}

/** Summarise a Zod failure without echoing untrusted values. */
function describeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 8)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    return { content: [{ type: "text", text: `Invalid input: ${describeIssues(error)}` }], isError: true };
  }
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
    assertInputBudget(input);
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

interface ToolSeed<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (input: unknown) => Promise<McpToolResult>;
}

function defineTool<Schema extends z.ZodTypeAny>(seed: ToolSeed<Schema>): McpTool {
  return {
    name: seed.name,
    description: seed.description,
    method: seed.method,
    path: seed.path,
    operationId: seed.operationId,
    inputSchema: seed.inputSchema,
    handler: seed.execute,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "product_list_by_service",
      description: "Lists a collection of products in the specified API Management service instance.",
      method: "GET",
      path: `${SERVICE_PREFIX}/products`,
      operationId: "Product_ListByService",
      inputSchema: serviceListSchema,
      execute: (input) => run(serviceListSchema, input, (p) => client.listProducts(toScope(p), toListParams(p))),
    }),
    defineTool({
      name: "product_get_entity_tag",
      description: "Gets the entity state (Etag) version of the product specified by its identifier.",
      method: "HEAD",
      path: PRODUCT_PATH,
      operationId: "Product_GetEntityTag",
      inputSchema: productSchema,
      execute: (input) =>
        run(productSchema, input, (p): Promise<EntityTagResult> => client.getProductEntityTag(toProductScope(p))),
    }),
    defineTool({
      name: "product_get",
      description: "Gets the details of the product specified by its identifier.",
      method: "GET",
      path: PRODUCT_PATH,
      operationId: "Product_Get",
      inputSchema: productSchema,
      execute: (input) => run(productSchema, input, (p) => client.getProduct(toProductScope(p))),
    }),
    defineTool({
      name: "product_create_or_update",
      description: "Creates or updates a product.",
      method: "PUT",
      path: PRODUCT_PATH,
      operationId: "Product_CreateOrUpdate",
      inputSchema: productBodySchema,
      execute: (input) =>
        run(productBodySchema, input, (p) =>
          client.createOrUpdateProduct(toProductScope(p), p.body, { ifMatch: p.ifMatch })
        ),
    }),
    defineTool({
      name: "product_update",
      description: "Updates existing product details.",
      method: "PATCH",
      path: PRODUCT_PATH,
      operationId: "Product_Update",
      inputSchema: productPatchSchema,
      execute: (input) =>
        run(productPatchSchema, input, (p) => client.updateProduct(toProductScope(p), p.body, { ifMatch: p.ifMatch })),
    }),
    defineTool({
      name: "product_delete",
      description: "Deletes a product, optionally deleting its subscriptions.",
      method: "DELETE",
      path: PRODUCT_PATH,
      operationId: "Product_Delete",
      inputSchema: productDeleteSchema,
      execute: (input) =>
        run(productDeleteSchema, input, async (p): Promise<string> => {
          await client.deleteProduct(toProductScope(p), {
            ifMatch: p.ifMatch,
            deleteSubscriptions: p.deleteSubscriptions,
          });
          return "deleted";
        }),
    }),
    defineTool({
      name: "product_api_list_by_product",
      description: "Lists a collection of the APIs associated with a product.",
      method: "GET",
      path: `${PRODUCT_PATH}/apis`,
      operationId: "ProductApi_ListByProduct",
      inputSchema: productListSchema,
      execute: (input) =>
        run(productListSchema, input, (p): Promise<PagedCollection> =>
          client.listProductApis(toProductScope(p), toListParams(p))
        ),
    }),
    defineTool({
      name: "product_api_check_entity_exists",
      description: "Checks that the API entity specified by identifier is associated with the product.",
      method: "HEAD",
      path: `${PRODUCT_PATH}/apis/{apiId}`,
      operationId: "ProductApi_CheckEntityExists",
      inputSchema: apiIdSchema,
      execute: (input) =>
        run(apiIdSchema, input, (p): Promise<EntityTagResult> => client.checkProductApiExists(toChildScope(p, p.apiId))),
    }),
    defineTool({
      name: "product_api_create_or_update",
      description: "Adds an API to the specified product.",
      method: "PUT",
      path: `${PRODUCT_PATH}/apis/{apiId}`,
      operationId: "ProductApi_CreateOrUpdate",
      inputSchema: apiIdSchema,
      execute: (input) =>
        run(apiIdSchema, input, (p): Promise<JsonObject> => client.addApiToProduct(toChildScope(p, p.apiId))),
    }),
    defineTool({
      name: "product_api_delete",
      description: "Deletes the specified API from the specified product.",
      method: "DELETE",
      path: `${PRODUCT_PATH}/apis/{apiId}`,
      operationId: "ProductApi_Delete",
      inputSchema: apiIdSchema,
      execute: (input) =>
        run(apiIdSchema, input, async (p): Promise<string> => {
          await client.removeApiFromProduct(toChildScope(p, p.apiId));
          return "removed";
        }),
    }),
    defineTool({
      name: "product_group_list_by_product",
      description: "Lists the collection of developer groups associated with the specified product.",
      method: "GET",
      path: `${PRODUCT_PATH}/groups`,
      operationId: "ProductGroup_ListByProduct",
      inputSchema: productListSchema,
      execute: (input) =>
        run(productListSchema, input, (p): Promise<PagedCollection> =>
          client.listProductGroups(toProductScope(p), toListParams(p))
        ),
    }),
    defineTool({
      name: "product_group_check_entity_exists",
      description: "Checks that the group entity specified by identifier is associated with the product.",
      method: "HEAD",
      path: `${PRODUCT_PATH}/groups/{groupId}`,
      operationId: "ProductGroup_CheckEntityExists",
      inputSchema: groupIdSchema,
      execute: (input) =>
        run(groupIdSchema, input, (p): Promise<EntityTagResult> =>
          client.checkProductGroupExists(toChildScope(p, p.groupId))
        ),
    }),
    defineTool({
      name: "product_group_create_or_update",
      description: "Adds the association between the specified developer group and the product.",
      method: "PUT",
      path: `${PRODUCT_PATH}/groups/{groupId}`,
      operationId: "ProductGroup_CreateOrUpdate",
      inputSchema: groupIdSchema,
      execute: (input) =>
        run(groupIdSchema, input, (p): Promise<JsonObject> => client.addGroupToProduct(toChildScope(p, p.groupId))),
    }),
    defineTool({
      name: "product_group_delete",
      description: "Deletes the association between the specified group and product.",
      method: "DELETE",
      path: `${PRODUCT_PATH}/groups/{groupId}`,
      operationId: "ProductGroup_Delete",
      inputSchema: groupIdSchema,
      execute: (input) =>
        run(groupIdSchema, input, async (p): Promise<string> => {
          await client.removeGroupFromProduct(toChildScope(p, p.groupId));
          return "removed";
        }),
    }),
    defineTool({
      name: "product_subscriptions_list",
      description: "Lists the collection of subscriptions to the specified product.",
      method: "GET",
      path: `${PRODUCT_PATH}/subscriptions`,
      operationId: "ProductSubscriptions_List",
      inputSchema: productListSchema,
      execute: (input) =>
        run(productListSchema, input, (p): Promise<PagedCollection> =>
          client.listProductSubscriptions(toProductScope(p), toListParams(p))
        ),
    }),
    defineTool({
      name: "product_policy_list_by_product",
      description: "Get the policy configuration at the product level.",
      method: "GET",
      path: `${PRODUCT_PATH}/policies`,
      operationId: "ProductPolicy_ListByProduct",
      inputSchema: productSchema,
      execute: (input) =>
        run(productSchema, input, (p): Promise<PagedCollection> => client.listProductPolicies(toProductScope(p))),
    }),
    defineTool({
      name: "product_policy_get_entity_tag",
      description: "Get the ETag of the policy configuration at the product level.",
      method: "HEAD",
      path: `${PRODUCT_PATH}/policies/{policyId}`,
      operationId: "ProductPolicy_GetEntityTag",
      inputSchema: policyIdSchema,
      execute: (input) =>
        run(policyIdSchema, input, (p): Promise<EntityTagResult> =>
          client.getProductPolicyEntityTag(toChildScope(p, p.policyId))
        ),
    }),
    defineTool({
      name: "product_policy_get",
      description: "Get the policy configuration at the product level.",
      method: "GET",
      path: `${PRODUCT_PATH}/policies/{policyId}`,
      operationId: "ProductPolicy_Get",
      inputSchema: policyIdSchema,
      execute: (input) =>
        run(policyIdSchema, input, (p): Promise<JsonObject> =>
          client.getProductPolicy(toChildScope(p, p.policyId), { format: p.format })
        ),
    }),
    defineTool({
      name: "product_policy_create_or_update",
      description: "Creates or updates policy configuration for the product.",
      method: "PUT",
      path: `${PRODUCT_PATH}/policies/{policyId}`,
      operationId: "ProductPolicy_CreateOrUpdate",
      inputSchema: policyBodySchema,
      execute: (input) =>
        run(policyBodySchema, input, (p): Promise<JsonObject> =>
          client.createOrUpdateProductPolicy(toChildScope(p, p.policyId), p.body, { ifMatch: p.ifMatch })
        ),
    }),
    defineTool({
      name: "product_policy_delete",
      description: "Deletes the policy configuration at the product level.",
      method: "DELETE",
      path: `${PRODUCT_PATH}/policies/{policyId}`,
      operationId: "ProductPolicy_Delete",
      inputSchema: policyDeleteSchema,
      execute: (input) =>
        run(policyDeleteSchema, input, async (p): Promise<string> => {
          await client.deleteProductPolicy(toChildScope(p, p.policyId), { ifMatch: p.ifMatch });
          return "deleted";
        }),
    }),
    defineTool({
      name: "tag_list_by_product",
      description: "Lists all tags associated with the product.",
      method: "GET",
      path: `${PRODUCT_PATH}/tags`,
      operationId: "Tag_ListByProduct",
      inputSchema: productListSchema,
      execute: (input) =>
        run(productListSchema, input, (p): Promise<PagedCollection> =>
          client.listProductTags(toProductScope(p), toListParams(p))
        ),
    }),
    defineTool({
      name: "tag_get_entity_state_by_product",
      description: "Gets the entity state version of the tag specified by its identifier.",
      method: "HEAD",
      path: `${PRODUCT_PATH}/tags/{tagId}`,
      operationId: "Tag_GetEntityStateByProduct",
      inputSchema: tagIdSchema,
      execute: (input) =>
        run(tagIdSchema, input, (p): Promise<EntityTagResult> =>
          client.getProductTagEntityState(toChildScope(p, p.tagId))
        ),
    }),
    defineTool({
      name: "tag_get_by_product",
      description: "Get the tag associated with the product.",
      method: "GET",
      path: `${PRODUCT_PATH}/tags/{tagId}`,
      operationId: "Tag_GetByProduct",
      inputSchema: tagIdSchema,
      execute: (input) =>
        run(tagIdSchema, input, (p): Promise<JsonObject> => client.getProductTag(toChildScope(p, p.tagId))),
    }),
    defineTool({
      name: "tag_assign_to_product",
      description: "Assign a tag to the product.",
      method: "PUT",
      path: `${PRODUCT_PATH}/tags/{tagId}`,
      operationId: "Tag_AssignToProduct",
      inputSchema: tagIdSchema,
      execute: (input) =>
        run(tagIdSchema, input, (p): Promise<JsonObject> => client.assignTagToProduct(toChildScope(p, p.tagId))),
    }),
    defineTool({
      name: "tag_detach_from_product",
      description: "Detach the tag from the product.",
      method: "DELETE",
      path: `${PRODUCT_PATH}/tags/{tagId}`,
      operationId: "Tag_DetachFromProduct",
      inputSchema: tagIdSchema,
      execute: (input) =>
        run(tagIdSchema, input, async (p): Promise<string> => {
          await client.detachTagFromProduct(toChildScope(p, p.tagId));
          return "detached";
        }),
    }),
    defineTool({
      name: "product_wiki_get_entity_tag",
      description: "Gets the entity state (Etag) version of the wiki for a product.",
      method: "HEAD",
      path: `${PRODUCT_PATH}/wikis/default`,
      operationId: "ProductWiki_GetEntityTag",
      inputSchema: productSchema,
      execute: (input) =>
        run(productSchema, input, (p): Promise<EntityTagResult> => client.getProductWikiEntityTag(toProductScope(p))),
    }),
    defineTool({
      name: "product_wiki_get",
      description: "Gets the details of the wiki for a product.",
      method: "GET",
      path: `${PRODUCT_PATH}/wikis/default`,
      operationId: "ProductWiki_Get",
      inputSchema: productSchema,
      execute: (input) => run(productSchema, input, (p) => client.getProductWiki(toProductScope(p))),
    }),
    defineTool({
      name: "product_wiki_create_or_update",
      description: "Creates a new wiki for a product or updates an existing one.",
      method: "PUT",
      path: `${PRODUCT_PATH}/wikis/default`,
      operationId: "ProductWiki_CreateOrUpdate",
      inputSchema: wikiSchema,
      execute: (input) =>
        run(wikiSchema, input, (p) =>
          client.createOrUpdateProductWiki(toProductScope(p), p.body, { ifMatch: p.ifMatch })
        ),
    }),
    defineTool({
      name: "product_wiki_update",
      description: "Updates the details of the wiki for a product.",
      method: "PATCH",
      path: `${PRODUCT_PATH}/wikis/default`,
      operationId: "ProductWiki_Update",
      inputSchema: wikiPatchSchema,
      execute: (input) =>
        run(wikiPatchSchema, input, (p) =>
          client.updateProductWiki(toProductScope(p), p.body, { ifMatch: p.ifMatch })
        ),
    }),
    defineTool({
      name: "product_wiki_delete",
      description: "Deletes the specified wiki from a product.",
      method: "DELETE",
      path: `${PRODUCT_PATH}/wikis/default`,
      operationId: "ProductWiki_Delete",
      inputSchema: wikiDeleteSchema,
      execute: (input) =>
        run(wikiDeleteSchema, input, async (p): Promise<string> => {
          await client.deleteProductWiki(toProductScope(p), { ifMatch: p.ifMatch });
          return "deleted";
        }),
    }),
    defineTool({
      name: "product_wikis_list",
      description: "Gets the collection of wikis for a product.",
      method: "GET",
      path: `${PRODUCT_PATH}/wikis`,
      operationId: "ProductWikis_list",
      inputSchema: productListSchema,
      execute: (input) =>
        run(productListSchema, input, (p): Promise<PagedCollection> =>
          client.listProductWikis(toProductScope(p), toListParams(p))
        ),
    }),
    defineTool({
      name: "product_api_link_list_by_product",
      description: "Lists a collection of the API links associated with a product.",
      method: "GET",
      path: `${PRODUCT_PATH}/apiLinks`,
      operationId: "ProductApiLink_ListByProduct",
      inputSchema: productListSchema,
      execute: (input) =>
        run(productListSchema, input, (p): Promise<PagedCollection> =>
          client.listProductApiLinks(toProductScope(p), toListParams(p))
        ),
    }),
    defineTool({
      name: "product_api_link_get",
      description: "Gets the API link for the product.",
      method: "GET",
      path: `${PRODUCT_PATH}/apiLinks/{apiLinkId}`,
      operationId: "ProductApiLink_Get",
      inputSchema: apiLinkIdSchema,
      execute: (input) =>
        run(apiLinkIdSchema, input, (p): Promise<JsonObject> =>
          client.getProductApiLink(toChildScope(p, p.apiLinkId))
        ),
    }),
    defineTool({
      name: "product_api_link_create_or_update",
      description: "Adds an API to the specified product via link.",
      method: "PUT",
      path: `${PRODUCT_PATH}/apiLinks/{apiLinkId}`,
      operationId: "ProductApiLink_CreateOrUpdate",
      inputSchema: apiLinkIdSchema,
      execute: (input) =>
        run(apiLinkIdSchema, input, (p): Promise<JsonObject> =>
          client.createOrUpdateProductApiLink(toChildScope(p, p.apiLinkId), p.body ?? {})
        ),
    }),
    defineTool({
      name: "product_api_link_delete",
      description: "Deletes the specified API link from the product.",
      method: "DELETE",
      path: `${PRODUCT_PATH}/apiLinks/{apiLinkId}`,
      operationId: "ProductApiLink_Delete",
      inputSchema: apiLinkIdSchema,
      execute: (input) =>
        run(apiLinkIdSchema, input, async (p): Promise<string> => {
          await client.deleteProductApiLink(toChildScope(p, p.apiLinkId));
          return "deleted";
        }),
    }),
    defineTool({
      name: "product_group_link_list_by_product",
      description: "Lists a collection of the group links associated with a product.",
      method: "GET",
      path: `${PRODUCT_PATH}/groupLinks`,
      operationId: "ProductGroupLink_ListByProduct",
      inputSchema: productListSchema,
      execute: (input) =>
        run(productListSchema, input, (p): Promise<PagedCollection> =>
          client.listProductGroupLinks(toProductScope(p), toListParams(p))
        ),
    }),
    defineTool({
      name: "product_group_link_get",
      description: "Gets the group link for the product.",
      method: "GET",
      path: `${PRODUCT_PATH}/groupLinks/{groupLinkId}`,
      operationId: "ProductGroupLink_Get",
      inputSchema: groupLinkIdSchema,
      execute: (input) =>
        run(groupLinkIdSchema, input, (p): Promise<JsonObject> =>
          client.getProductGroupLink(toChildScope(p, p.groupLinkId))
        ),
    }),
    defineTool({
      name: "product_group_link_create_or_update",
      description: "Adds a group to the specified product via link.",
      method: "PUT",
      path: `${PRODUCT_PATH}/groupLinks/{groupLinkId}`,
      operationId: "ProductGroupLink_CreateOrUpdate",
      inputSchema: groupLinkIdSchema,
      execute: (input) =>
        run(groupLinkIdSchema, input, (p): Promise<JsonObject> =>
          client.createOrUpdateProductGroupLink(toChildScope(p, p.groupLinkId), p.body ?? {})
        ),
    }),
    defineTool({
      name: "product_group_link_delete",
      description: "Deletes the specified group link from the product.",
      method: "DELETE",
      path: `${PRODUCT_PATH}/groupLinks/{groupLinkId}`,
      operationId: "ProductGroupLink_Delete",
      inputSchema: groupLinkIdSchema,
      execute: (input) =>
        run(groupLinkIdSchema, input, async (p): Promise<string> => {
          await client.deleteProductGroupLink(toChildScope(p, p.groupLinkId));
          return "deleted";
        }),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
