import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiCollection,
  type ApiContract,
  type GroupCollection,
  type GroupContract,
  type PolicyCollection,
  type PolicyContract,
  type ProductCollection,
  type ProductContract,
  type ProductParameters,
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

/** Semantic MCP server exposing every operation of the product service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimproducts-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PRODUCTS = `${SERVICE}/products`;
const PRODUCT = `${PRODUCTS}/{productId}`;
const APIS = `${PRODUCT}/apis`;
const API = `${APIS}/{apiId}`;
const GROUPS = `${PRODUCT}/groups`;
const GROUP = `${GROUPS}/{groupId}`;
const POLICIES = `${PRODUCT}/policies`;
const POLICY = `${POLICIES}/{policyId}`;
const SUBSCRIPTIONS = `${PRODUCT}/subscriptions`;
const TAGS = `${PRODUCT}/tags`;
const TAG = `${TAGS}/{tagId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");
const resourceGroupNameSchema = z.string().min(1).max(256).describe("The name of the resource group");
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
  .describe("Product identifier, unique in the current API Management service instance");
const linkedIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Entity identifier, unique in the current API Management service instance");
const tagIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Tag identifier, unique in the current API Management service instance");
const policyIdSchema = z.literal("policy").describe("The identifier of the policy");
const ifMatchSchema = z.string().min(1).describe("ETag of the entity; use * for an unconditional operation");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-01-01)");
const filterSchema = z.string().optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};
const productFields = { ...serviceFields, productId: productIdSchema };
const apiFields = { ...productFields, apiId: linkedIdSchema };
const groupFields = { ...productFields, groupId: linkedIdSchema };
const policyFields = { ...productFields, policyId: policyIdSchema };
const tagFields = { ...productFields, tagId: tagIdSchema };
const listFields = { filter: filterSchema, top: topSchema, skip: skipSchema };
const productListFields = {
  ...listFields,
  expandGroups: z.boolean().optional().describe("Include the groups that have visibility to the product"),
  tags: z.string().optional().describe("Products which are part of a specific tag"),
};

const serviceSchema = z.object(serviceFields).strict();
const serviceListSchema = z.object({ ...serviceFields, ...productListFields }).strict();
const productSchema = z.object(productFields).strict();
const productListSchema = z.object({ ...productFields, ...listFields }).strict();
const productDeleteSchema = z
  .object({
    ...productFields,
    ifMatch: ifMatchSchema,
    deleteSubscriptions: z.boolean().optional().describe("Delete existing subscriptions associated with the product"),
  })
  .strict();
const apiSchema = z.object(apiFields).strict();
const apiListSchema = z.object({ ...apiFields, ...listFields }).strict();
const groupSchema = z.object(groupFields).strict();
const groupListSchema = z.object({ ...groupFields, ...listFields }).strict();
const policySchema = z.object(policyFields).strict();
const policyPutSchema = z
  .object({ ...policyFields, ifMatch: ifMatchSchema.optional(), value: z.string().min(1).describe("Policy document contents") })
  .strict();
const subscriptionListSchema = z.object({ ...productFields, ...listFields }).strict();
const tagSchema = z.object(tagFields).strict();
const tagListSchema = z.object({ ...productFields, ...listFields }).strict();

const productPropertiesSchema = z
  .object({
    approvalRequired: z.boolean().optional(),
    description: z.string().min(1).max(1000).optional(),
    displayName: z.string().min(1).max(300).optional(),
    state: z.enum(["notPublished", "published"]).optional(),
    subscriptionRequired: z.boolean().optional(),
    subscriptionsLimit: z.number().int().optional(),
    terms: z.string().optional(),
  })
  .strict();
const productBodySchema = z.object({ properties: productPropertiesSchema.optional() }).strict();
const productUpdateSchema = z
  .object({ ...productFields, ifMatch: ifMatchSchema, body: productBodySchema })
  .strict();
const productCreateSchema = z
  .object({ ...productFields, ifMatch: ifMatchSchema.optional(), body: productBodySchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "OK" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ServiceArgs {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly apiVersion?: string;
}

function serviceArgs(parsed: ServiceArgs): {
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

function productArgs(parsed: ServiceArgs & { productId: string }): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  productId: string;
} {
  return { ...serviceArgs(parsed), productId: parsed.productId };
}

function listArgs(parsed: {
  filter?: string;
  top?: number;
  skip?: number;
  expandGroups?: boolean;
  tags?: string;
}): { filter?: string; top?: number; skip?: number; expandGroups?: boolean; tags?: string } {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip, expandGroups: parsed.expandGroups, tags: parsed.tags };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "product_list_by_service",
      description:
        "Lists a collection of products in the specified service instance: GET .../service/{serviceName}/products with OData paging.",
      method: "GET",
      path: PRODUCTS,
      operationId: "Product_ListByService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<ProductCollection> =>
          client.productListByService(serviceArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "product_delete",
      description: "Deletes the specified product: DELETE .../products/{productId}. Requires If-Match.",
      method: "DELETE",
      path: PRODUCT,
      operationId: "Product_Delete",
      inputSchema: productDeleteSchema,
      handler: (input) =>
        run(productDeleteSchema, input, async (parsed): Promise<string> => {
          await client.productDelete(
            productArgs(parsed),
            parsed.ifMatch,
            parsed.deleteSubscriptions ?? false,
            { apiVersion: parsed.apiVersion }
          );
          return "Product deleted";
        }),
    },
    {
      name: "product_get",
      description: "Gets the details of the product specified by its identifier: GET .../products/{productId}.",
      method: "GET",
      path: PRODUCT,
      operationId: "Product_Get",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (parsed): Promise<ProductContract> =>
          client.productGet(productArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "product_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the product: HEAD .../products/{productId}. Returns the ETag header.",
      method: "HEAD",
      path: PRODUCT,
      operationId: "Product_GetEntityTag",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (parsed): Promise<string> => {
          await client.productGetEntityTag(productArgs(parsed), { apiVersion: parsed.apiVersion });
          return "Product exists";
        }),
    },
    {
      name: "product_update",
      description: "Updates existing product details: PATCH .../products/{productId}. Requires If-Match.",
      method: "PATCH",
      path: PRODUCT,
      operationId: "Product_Update",
      inputSchema: productUpdateSchema,
      handler: (input) =>
        run(productUpdateSchema, input, async (parsed): Promise<string> => {
          await client.productUpdate(
            productArgs(parsed),
            parsed.body as ProductParameters,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return "Product updated";
        }),
    },
    {
      name: "product_create_or_update",
      description: "Creates or updates a product: PUT .../products/{productId}.",
      method: "PUT",
      path: PRODUCT,
      operationId: "Product_CreateOrUpdate",
      inputSchema: productCreateSchema,
      handler: (input) =>
        run(productCreateSchema, input, async (parsed): Promise<ProductContract> =>
          client.productCreateOrUpdate(
            productArgs(parsed),
            parsed.body as ProductParameters,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_api_list_by_product",
      description: "Lists the APIs associated with a product: GET .../products/{productId}/apis.",
      method: "GET",
      path: APIS,
      operationId: "ProductApi_ListByProduct",
      inputSchema: productListSchema,
      handler: (input) =>
        run(productListSchema, input, async (parsed): Promise<ApiCollection> =>
          client.productApiListByProduct(productArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "product_api_delete",
      description: "Deletes the specified API from the product: DELETE .../products/{productId}/apis/{apiId}.",
      method: "DELETE",
      path: API,
      operationId: "ProductApi_Delete",
      inputSchema: apiSchema,
      handler: (input) =>
        run(apiSchema, input, async (parsed): Promise<string> => {
          await client.productApiDelete(
            { ...productArgs(parsed), apiId: parsed.apiId },
            { apiVersion: parsed.apiVersion }
          );
          return "API removed from product";
        }),
    },
    {
      name: "product_api_check_entity_exists",
      description:
        "Checks that the API is associated with the product: HEAD .../products/{productId}/apis/{apiId}.",
      method: "HEAD",
      path: API,
      operationId: "ProductApi_CheckEntityExists",
      inputSchema: apiSchema,
      handler: (input) =>
        run(apiSchema, input, async (parsed): Promise<string> => {
          await client.productApiCheckEntityExists(
            { ...productArgs(parsed), apiId: parsed.apiId },
            { apiVersion: parsed.apiVersion }
          );
          return "API is associated with the product";
        }),
    },
    {
      name: "product_api_create_or_update",
      description: "Adds an API to the specified product: PUT .../products/{productId}/apis/{apiId}.",
      method: "PUT",
      path: API,
      operationId: "ProductApi_CreateOrUpdate",
      inputSchema: apiSchema,
      handler: (input) =>
        run(apiSchema, input, async (parsed): Promise<ApiContract> =>
          client.productApiCreateOrUpdate(
            { ...productArgs(parsed), apiId: parsed.apiId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_group_list_by_product",
      description: "Lists the developer groups associated with a product: GET .../products/{productId}/groups.",
      method: "GET",
      path: GROUPS,
      operationId: "ProductGroup_ListByProduct",
      inputSchema: productListSchema,
      handler: (input) =>
        run(productListSchema, input, async (parsed): Promise<GroupCollection> =>
          client.productGroupListByProduct(productArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "product_group_delete",
      description:
        "Deletes the association between the group and the product: DELETE .../products/{productId}/groups/{groupId}.",
      method: "DELETE",
      path: GROUP,
      operationId: "ProductGroup_Delete",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<string> => {
          await client.productGroupDelete(
            { ...productArgs(parsed), groupId: parsed.groupId },
            { apiVersion: parsed.apiVersion }
          );
          return "Group disassociated from product";
        }),
    },
    {
      name: "product_group_check_entity_exists",
      description:
        "Checks that the group is associated with the product: HEAD .../products/{productId}/groups/{groupId}.",
      method: "HEAD",
      path: GROUP,
      operationId: "ProductGroup_CheckEntityExists",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<string> => {
          await client.productGroupCheckEntityExists(
            { ...productArgs(parsed), groupId: parsed.groupId },
            { apiVersion: parsed.apiVersion }
          );
          return "Group is associated with the product";
        }),
    },
    {
      name: "product_group_create_or_update",
      description:
        "Associates a developer group with the product: PUT .../products/{productId}/groups/{groupId}.",
      method: "PUT",
      path: GROUP,
      operationId: "ProductGroup_CreateOrUpdate",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<GroupContract> =>
          client.productGroupCreateOrUpdate(
            { ...productArgs(parsed), groupId: parsed.groupId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_list_by_product",
      description: "Gets the policy configuration at the product level: GET .../products/{productId}/policies.",
      method: "GET",
      path: POLICIES,
      operationId: "ProductPolicy_ListByProduct",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (parsed): Promise<PolicyCollection> =>
          client.productPolicyListByProduct(productArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "product_policy_delete",
      description:
        "Deletes the policy configuration at the product level: DELETE .../products/{productId}/policies/{policyId}.",
      method: "DELETE",
      path: POLICY,
      operationId: "ProductPolicy_Delete",
      inputSchema: z.object({ ...policyFields, ifMatch: ifMatchSchema }).strict(),
      handler: (input) =>
        run(z.object({ ...policyFields, ifMatch: ifMatchSchema }).strict(), input, async (parsed): Promise<string> => {
          await client.productPolicyDelete(
            { ...productArgs(parsed), policyId: parsed.policyId },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return "Product policy deleted";
        }),
    },
    {
      name: "product_policy_get",
      description:
        "Gets the policy configuration at the product level: GET .../products/{productId}/policies/{policyId}.",
      method: "GET",
      path: POLICY,
      operationId: "ProductPolicy_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<PolicyContract> =>
          client.productPolicyGet(
            { ...productArgs(parsed), policyId: parsed.policyId },
            "xml",
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_get_entity_tag",
      description:
        "Gets the ETag of the policy configuration at the product level: HEAD .../products/{productId}/policies/{policyId}.",
      method: "HEAD",
      path: POLICY,
      operationId: "ProductPolicy_GetEntityTag",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<string> => {
          await client.productPolicyGetEntityTag(
            { ...productArgs(parsed), policyId: parsed.policyId },
            { apiVersion: parsed.apiVersion }
          );
          return "Product policy exists";
        }),
    },
    {
      name: "product_policy_create_or_update",
      description:
        "Creates or updates the policy configuration for the product: PUT .../products/{productId}/policies/{policyId}.",
      method: "PUT",
      path: POLICY,
      operationId: "ProductPolicy_CreateOrUpdate",
      inputSchema: policyPutSchema,
      handler: (input) =>
        run(policyPutSchema, input, async (parsed): Promise<PolicyContract> =>
          client.productPolicyCreateOrUpdate(
            { ...productArgs(parsed), policyId: parsed.policyId },
            { properties: { value: parsed.value, format: "xml" } },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "product_subscriptions_list",
      description: "Lists the subscriptions to the specified product: GET .../products/{productId}/subscriptions.",
      method: "GET",
      path: SUBSCRIPTIONS,
      operationId: "ProductSubscriptions_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.productSubscriptionsList(productArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tag_list_by_product",
      description: "Lists all tags associated with the product: GET .../products/{productId}/tags.",
      method: "GET",
      path: TAGS,
      operationId: "Tag_ListByProduct",
      inputSchema: tagListSchema,
      handler: (input) =>
        run(tagListSchema, input, async (parsed): Promise<TagCollection> =>
          client.tagListByProduct(productArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tag_detach_from_product",
      description: "Detaches the tag from the product: DELETE .../products/{productId}/tags/{tagId}.",
      method: "DELETE",
      path: TAG,
      operationId: "Tag_DetachFromProduct",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed): Promise<string> => {
          await client.tagDetachFromProduct(
            { ...productArgs(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          );
          return "Tag detached from product";
        }),
    },
    {
      name: "tag_get_by_product",
      description: "Gets the tag associated with the product: GET .../products/{productId}/tags/{tagId}.",
      method: "GET",
      path: TAG,
      operationId: "Tag_GetByProduct",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed): Promise<TagContract> =>
          client.tagGetByProduct({ ...productArgs(parsed), tagId: parsed.tagId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tag_get_entity_state_by_product",
      description:
        "Gets the entity state version of the tag: HEAD .../products/{productId}/tags/{tagId}. Returns the ETag header.",
      method: "HEAD",
      path: TAG,
      operationId: "Tag_GetEntityStateByProduct",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed): Promise<string> => {
          await client.tagGetEntityStateByProduct(
            { ...productArgs(parsed), tagId: parsed.tagId },
            { apiVersion: parsed.apiVersion }
          );
          return "Tag exists";
        }),
    },
    {
      name: "tag_assign_to_product",
      description: "Assigns the tag to the product: PUT .../products/{productId}/tags/{tagId}.",
      method: "PUT",
      path: TAG,
      operationId: "Tag_AssignToProduct",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed): Promise<TagContract> =>
          client.tagAssignToProduct({ ...productArgs(parsed), tagId: parsed.tagId }, { apiVersion: parsed.apiVersion })
        ),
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
