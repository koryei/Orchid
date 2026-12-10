import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiContract,
  type ApiCollection,
  type ClientOptions,
  type EntityState,
  type GroupCollection,
  type GroupContract,
  type PolicyCollection,
  type PolicyContract,
  type PolicyExportFormat,
  type ProductCollection,
  type ProductContract,
  type ProductUpdateParameters,
  type SubscriptionCollection,
  type TagCollection,
  type TagContract,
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

/** Semantic MCP server exposing every operation of the Azure API Management Product provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-43";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const PRODUCTS = `${SERVICE_BASE}/products`;
const PRODUCT = `${PRODUCTS}/{productId}`;
const PRODUCT_APIS = `${PRODUCT}/apis`;
const PRODUCT_API = `${PRODUCT_APIS}/{apiId}`;
const PRODUCT_GROUPS = `${PRODUCT}/groups`;
const PRODUCT_GROUP = `${PRODUCT_GROUPS}/{groupId}`;
const PRODUCT_SUBSCRIPTIONS = `${PRODUCT}/subscriptions`;
const PRODUCT_POLICIES = `${PRODUCT}/policies`;
const PRODUCT_POLICY = `${PRODUCT_POLICIES}/{policyId}`;
const PRODUCT_TAGS = `${PRODUCT}/tags`;
const PRODUCT_TAG = `${PRODUCT_TAGS}/{tagId}`;

const NAME_PATTERN = /^[0-9a-zA-Z._()-]+$/;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(NAME_PATTERN)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(NAME_PATTERN)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const productIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(NAME_PATTERN)
  .describe("Product identifier. Must be unique in the current API Management service instance");

const apiIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(NAME_PATTERN)
  .describe("API revision identifier");

const groupIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(NAME_PATTERN)
  .describe("Group identifier. Must be unique in the API Management service instance");

const policyIdSchema = z
  .enum(["policy", "global"])
  .describe("The identifier of the Policy configuration");

const tagIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(NAME_PATTERN)
  .describe("Tag identifier. Must be unique in the API Management service instance");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-12-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity for optimistic concurrency control");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const productFields = { ...serviceFields, productId: productIdSchema };

const listFields = {
  filter: z.string().min(1).optional().describe("OData filter expression"),
  top: z.number().int().positive().optional().describe("Number of records to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
};

const productPropertiesSchema = z
  .object({
    displayName: z.string().min(1).max(300).describe("Product name"),
    description: z.string().max(1000).optional().describe("Product description"),
    terms: z.string().optional().describe("Product terms of use"),
    subscriptionRequired: z.boolean().optional().describe("Whether a subscription is required"),
    approvalRequired: z.boolean().optional().describe("Whether a subscription requires approval"),
    subscriptionsLimit: z.number().int().nonnegative().optional().describe("Subscription limit"),
    state: z.enum(["notPublished", "published"]).optional().describe("Product state"),
  })
  .strict();

const productContractSchema = z
  .object({ properties: productPropertiesSchema })
  .strict()
  .describe("Product entity");

const productUpdateSchema = z
  .object({ properties: productPropertiesSchema.partial() })
  .strict()
  .describe("Product update parameters");

const policyContractSchema = z
  .object({
    properties: z
      .object({
        value: z.string().min(1).describe("Policy document contents"),
        format: z.enum(["xml", "xml-link", "rawxml", "rawxml-link"]).optional().describe("Policy format"),
      })
      .strict(),
  })
  .strict()
  .describe("Policy entity");

const serviceSchema = z.object(serviceFields).strict();
const productSchema = z.object(productFields).strict();
const productListSchema = z
  .object({
    ...serviceFields,
    ...listFields,
    expandGroups: z.boolean().optional().describe("Include the groups with visibility to the product"),
    tags: z.string().min(1).optional().describe("Products which are part of a specific tag"),
  })
  .strict();
const productApiSchema = z.object({ ...productFields, apiId: apiIdSchema }).strict();
const productGroupSchema = z.object({ ...productFields, groupId: groupIdSchema }).strict();
const productPolicySchema = z.object({ ...productFields, policyId: policyIdSchema }).strict();
const productTagSchema = z.object({ ...productFields, tagId: tagIdSchema }).strict();
const productListChildSchema = z.object({ ...productFields, ...listFields }).strict();
const productDeleteSchema = z
  .object({
    ...productFields,
    deleteSubscriptions: z
      .boolean()
      .optional()
      .describe("Delete existing subscriptions associated with the product or not"),
    ifMatch: ifMatchSchema,
  })
  .strict();
const productMutateSchema = z.object({ ...productFields, ifMatch: ifMatchSchema }).strict();
const productCreateSchema = z
  .object({ ...productFields, ifMatch: ifMatchSchema, body: productContractSchema })
  .strict();
const productPatchSchema = z
  .object({ ...productFields, ifMatch: ifMatchSchema, body: productUpdateSchema })
  .strict();
const productPolicyGetSchema = z
  .object({
    ...productFields,
    policyId: policyIdSchema,
    format: z.enum(["xml", "xml-link", "rawxml", "rawxml-link"]).optional().describe("Policy export format"),
  })
  .strict();
const productPolicyMutateSchema = z
  .object({ ...productFields, policyId: policyIdSchema, ifMatch: ifMatchSchema })
  .strict();
const productPolicyCreateSchema = z
  .object({
    ...productFields,
    policyId: policyIdSchema,
    ifMatch: ifMatchSchema,
    body: policyContractSchema,
  })
  .strict();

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

function productKey(parsed: { productId: string }): { productId: string } {
  return { productId: parsed.productId };
}

function listQuery(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  const query: { filter?: string; top?: number; skip?: number } = {};
  if (parsed.filter !== undefined) {
    query.filter = parsed.filter;
  }
  if (parsed.top !== undefined) {
    query.top = parsed.top;
  }
  if (parsed.skip !== undefined) {
    query.skip = parsed.skip;
  }
  return query;
}

function serviceKey(parsed: { subscriptionId: string; resourceGroupName: string; serviceName: string }): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "product_list_by_service",
      description: `Lists a collection of products in the specified service instance from GET ${PRODUCTS}, with OData filtering, paging, group expansion and tag scoping.`,
      method: "GET",
      path: PRODUCTS,
      operationId: "Product_ListByService",
      inputSchema: productListSchema,
      handler: (input) =>
        run(productListSchema, input, async (parsed): Promise<ProductCollection> =>
          client.productListByService(
            {
              ...serviceKey(parsed),
              ...listQuery(parsed),
              expandGroups: parsed.expandGroups,
              tags: parsed.tags,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_get_entity_tag",
      description: `Gets the entity state (Etag) version of the product from HEAD ${PRODUCT}; the ETag is returned in the response headers.`,
      method: "HEAD",
      path: PRODUCT,
      operationId: "Product_GetEntityTag",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (parsed): Promise<EntityState> =>
          client.productGetEntityTag({ ...serviceKey(parsed), ...productKey(parsed) }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "product_get",
      description: `Gets the details of the product specified by its identifier from GET ${PRODUCT}.`,
      method: "GET",
      path: PRODUCT,
      operationId: "Product_Get",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (parsed): Promise<ProductContract> =>
          client.productGet({ ...serviceKey(parsed), ...productKey(parsed) }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "product_create_or_update",
      description: `Creates or updates a product with PUT ${PRODUCT}, optionally conditioned on an If-Match ETag.`,
      method: "PUT",
      path: PRODUCT,
      operationId: "Product_CreateOrUpdate",
      inputSchema: productCreateSchema,
      handler: (input) =>
        run(productCreateSchema, input, async (parsed): Promise<ProductContract> =>
          client.productCreateOrUpdate(
            { ...serviceKey(parsed), ...productKey(parsed) },
            parsed.body,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "product_update",
      description: `Updates existing product details with PATCH ${PRODUCT}.`,
      method: "PATCH",
      path: PRODUCT,
      operationId: "Product_Update",
      inputSchema: productPatchSchema,
      handler: (input) =>
        run(productPatchSchema, input, async (parsed): Promise<ProductContract> =>
          client.productUpdate(
            { ...serviceKey(parsed), ...productKey(parsed) },
            parsed.body as ProductUpdateParameters,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "product_delete",
      description: `Deletes a product with DELETE ${PRODUCT}, optionally deleting its subscriptions.`,
      method: "DELETE",
      path: PRODUCT,
      operationId: "Product_Delete",
      inputSchema: productDeleteSchema,
      handler: (input) =>
        run(productDeleteSchema, input, async (parsed): Promise<string> => {
          await client.productDelete(
            {
              ...serviceKey(parsed),
              ...productKey(parsed),
              deleteSubscriptions: parsed.deleteSubscriptions,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          );
          return "deleted";
        }),
    },
    {
      name: "product_api_list_by_product",
      description: `Lists a collection of the APIs associated with a product from GET ${PRODUCT_APIS}.`,
      method: "GET",
      path: PRODUCT_APIS,
      operationId: "ProductApi_ListByProduct",
      inputSchema: productListChildSchema,
      handler: (input) =>
        run(productListChildSchema, input, async (parsed): Promise<ApiCollection> =>
          client.productApiListByProduct(
            { ...serviceKey(parsed), ...productKey(parsed), ...listQuery(parsed) },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_api_check_entity_exists",
      description: `Checks that the API entity is associated with the product via HEAD ${PRODUCT_API}.`,
      method: "HEAD",
      path: PRODUCT_API,
      operationId: "ProductApi_CheckEntityExists",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(productApiSchema, input, async (parsed): Promise<EntityState> =>
          client.productApiCheckEntityExists(
            { ...serviceKey(parsed), ...productKey(parsed), apiId: parsed.apiId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_api_create_or_update",
      description: `Adds an API to the specified product with PUT ${PRODUCT_API}.`,
      method: "PUT",
      path: PRODUCT_API,
      operationId: "ProductApi_CreateOrUpdate",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(productApiSchema, input, async (parsed): Promise<ApiContract> =>
          client.productApiCreateOrUpdate(
            { ...serviceKey(parsed), ...productKey(parsed), apiId: parsed.apiId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_api_delete",
      description: `Deletes the specified API from the specified product with DELETE ${PRODUCT_API}.`,
      method: "DELETE",
      path: PRODUCT_API,
      operationId: "ProductApi_Delete",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(productApiSchema, input, async (parsed): Promise<string> => {
          await client.productApiDelete(
            { ...serviceKey(parsed), ...productKey(parsed), apiId: parsed.apiId },
            { apiVersion: parsed.apiVersion }
          );
          return "deleted";
        }),
    },
    {
      name: "product_group_list_by_product",
      description: `Lists the developer groups associated with the product from GET ${PRODUCT_GROUPS}.`,
      method: "GET",
      path: PRODUCT_GROUPS,
      operationId: "ProductGroup_ListByProduct",
      inputSchema: productListChildSchema,
      handler: (input) =>
        run(productListChildSchema, input, async (parsed): Promise<GroupCollection> =>
          client.productGroupListByProduct(
            { ...serviceKey(parsed), ...productKey(parsed), ...listQuery(parsed) },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_group_check_entity_exists",
      description: `Checks that the group entity is associated with the product via HEAD ${PRODUCT_GROUP}.`,
      method: "HEAD",
      path: PRODUCT_GROUP,
      operationId: "ProductGroup_CheckEntityExists",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(productGroupSchema, input, async (parsed): Promise<EntityState> =>
          client.productGroupCheckEntityExists(
            { ...serviceKey(parsed), ...productKey(parsed), groupId: parsed.groupId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_group_create_or_update",
      description: `Associates a developer group with the product using PUT ${PRODUCT_GROUP}.`,
      method: "PUT",
      path: PRODUCT_GROUP,
      operationId: "ProductGroup_CreateOrUpdate",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(productGroupSchema, input, async (parsed): Promise<GroupContract> =>
          client.productGroupCreateOrUpdate(
            { ...serviceKey(parsed), ...productKey(parsed), groupId: parsed.groupId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_group_delete",
      description: `Deletes the association between the group and the product with DELETE ${PRODUCT_GROUP}.`,
      method: "DELETE",
      path: PRODUCT_GROUP,
      operationId: "ProductGroup_Delete",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(productGroupSchema, input, async (parsed): Promise<string> => {
          await client.productGroupDelete(
            { ...serviceKey(parsed), ...productKey(parsed), groupId: parsed.groupId },
            { apiVersion: parsed.apiVersion }
          );
          return "deleted";
        }),
    },
    {
      name: "product_subscriptions_list",
      description: `Lists the subscriptions to the specified product from GET ${PRODUCT_SUBSCRIPTIONS}.`,
      method: "GET",
      path: PRODUCT_SUBSCRIPTIONS,
      operationId: "ProductSubscriptions_List",
      inputSchema: productListChildSchema,
      handler: (input) =>
        run(productListChildSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.productSubscriptionsList(
            { ...serviceKey(parsed), ...productKey(parsed), ...listQuery(parsed) },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_list_by_product",
      description: `Gets the policy configuration at the product level from GET ${PRODUCT_POLICIES}.`,
      method: "GET",
      path: PRODUCT_POLICIES,
      operationId: "ProductPolicy_ListByProduct",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.productPolicyListByProduct(
            { ...serviceKey(parsed), ...productKey(parsed) },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_get_entity_tag",
      description: `Gets the ETag of the policy configuration at the product level via HEAD ${PRODUCT_POLICY}.`,
      method: "HEAD",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_GetEntityTag",
      inputSchema: productPolicySchema,
      handler: (input) =>
        run(productPolicySchema, input, async (parsed): Promise<EntityState> =>
          client.productPolicyGetEntityTag(
            { ...serviceKey(parsed), ...productKey(parsed), policyId: parsed.policyId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_get",
      description: `Gets the policy configuration at the product level from GET ${PRODUCT_POLICY}.`,
      method: "GET",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_Get",
      inputSchema: productPolicyGetSchema,
      handler: (input) =>
        run(productPolicyGetSchema, input, async (parsed): Promise<PolicyContract> =>
          client.productPolicyGet(
            {
              ...serviceKey(parsed),
              ...productKey(parsed),
              policyId: parsed.policyId,
              format: parsed.format as PolicyExportFormat | undefined,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_create_or_update",
      description: `Creates or updates the policy configuration for the product with PUT ${PRODUCT_POLICY}.`,
      method: "PUT",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_CreateOrUpdate",
      inputSchema: productPolicyCreateSchema,
      handler: (input) =>
        run(productPolicyCreateSchema, input, async (parsed): Promise<PolicyContract> =>
          client.productPolicyCreateOrUpdate(
            { ...serviceKey(parsed), ...productKey(parsed), policyId: parsed.policyId },
            parsed.body,
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "product_policy_delete",
      description: `Deletes the policy configuration at the product level with DELETE ${PRODUCT_POLICY}.`,
      method: "DELETE",
      path: PRODUCT_POLICY,
      operationId: "ProductPolicy_Delete",
      inputSchema: productPolicyMutateSchema,
      handler: (input) =>
        run(productPolicyMutateSchema, input, async (parsed): Promise<string> => {
          await client.productPolicyDelete(
            { ...serviceKey(parsed), ...productKey(parsed), policyId: parsed.policyId },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          );
          return "deleted";
        }),
    },
    {
      name: "tag_list_by_product",
      description: `Lists all tags associated with the product from GET ${PRODUCT_TAGS}.`,
      method: "GET",
      path: PRODUCT_TAGS,
      operationId: "Tag_ListByProduct",
      inputSchema: productListChildSchema,
      handler: (input) =>
        run(productListChildSchema, input, async (parsed): Promise<TagCollection> =>
          client.tagListByProduct(
            { ...serviceKey(parsed), ...productKey(parsed), ...listQuery(parsed) },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_get_entity_state_by_product",
      description: `Gets the entity state version of the tag for the product via HEAD ${PRODUCT_TAG}.`,
      method: "HEAD",
      path: PRODUCT_TAG,
      operationId: "Tag_GetEntityStateByProduct",
      inputSchema: productTagSchema,
      handler: (input) =>
        run(productTagSchema, input, async (parsed): Promise<EntityState> =>
          client.tagGetEntityStateByProduct(
            { ...serviceKey(parsed), ...productKey(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_get_by_product",
      description: `Gets the tag associated with the product from GET ${PRODUCT_TAG}.`,
      method: "GET",
      path: PRODUCT_TAG,
      operationId: "Tag_GetByProduct",
      inputSchema: productTagSchema,
      handler: (input) =>
        run(productTagSchema, input, async (parsed): Promise<TagContract> =>
          client.tagGetByProduct(
            { ...serviceKey(parsed), ...productKey(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_assign_to_product",
      description: `Assigns a tag to the product with PUT ${PRODUCT_TAG}.`,
      method: "PUT",
      path: PRODUCT_TAG,
      operationId: "Tag_AssignToProduct",
      inputSchema: productTagSchema,
      handler: (input) =>
        run(productTagSchema, input, async (parsed): Promise<TagContract> =>
          client.tagAssignToProduct(
            { ...serviceKey(parsed), ...productKey(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_detach_from_product",
      description: `Detaches a tag from the product with DELETE ${PRODUCT_TAG}.`,
      method: "DELETE",
      path: PRODUCT_TAG,
      operationId: "Tag_DetachFromProduct",
      inputSchema: productTagSchema,
      handler: (input) =>
        run(productTagSchema, input, async (parsed): Promise<string> => {
          await client.tagDetachFromProduct(
            { ...serviceKey(parsed), ...productKey(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          );
          return "deleted";
        }),
    },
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
