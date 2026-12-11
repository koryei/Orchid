import { z } from "zod";
import {
  ApiError,
  ProductClient,
  type ApiCollection,
  type ApiContract,
  type ClientOptions,
  type GroupCollection,
  type GroupContract,
  type OperationResult,
  type PolicyCollection,
  type PolicyContract,
  type ProductCollection,
  type ProductContract,
  type SubscriptionCollection,
  type TagCollection,
  type TagContract,
} from "./client";
import { redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Products API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimproducts-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum nesting depth accepted for tool input payloads. */
const MAX_INPUT_DEPTH = 12;
/** Maximum number of nodes accepted for tool input payloads. */
const MAX_INPUT_NODES = 5_000;

const PRODUCTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products";
const PRODUCT_PATH = `${PRODUCTS_PATH}/{productId}`;
const PRODUCT_APIS_PATH = `${PRODUCT_PATH}/apis`;
const PRODUCT_API_PATH = `${PRODUCT_APIS_PATH}/{apiId}`;
const PRODUCT_GROUPS_PATH = `${PRODUCT_PATH}/groups`;
const PRODUCT_GROUP_PATH = `${PRODUCT_GROUPS_PATH}/{groupId}`;
const PRODUCT_POLICIES_PATH = `${PRODUCT_PATH}/policies`;
const PRODUCT_POLICY_PATH = `${PRODUCT_POLICIES_PATH}/{policyId}`;
const PRODUCT_SUBSCRIPTIONS_PATH = `${PRODUCT_PATH}/subscriptions`;
const PRODUCT_TAGS_PATH = `${PRODUCT_PATH}/tags`;
const PRODUCT_TAG_PATH = `${PRODUCT_TAGS_PATH}/{tagId}`;

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group, e.g. rg1");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("The name of the API Management service, e.g. apimService1");
const productId = z
  .string()
  .min(1)
  .max(256)
  .describe("Product identifier, unique in the API Management service instance");
const apiId = z
  .string()
  .min(1)
  .max(256)
  .describe("API revision identifier, unique in the API Management service instance");
const groupId = z
  .string()
  .min(1)
  .max(256)
  .describe("Group identifier, unique in the API Management service instance");
const policyId = z.enum(["policy"]).describe("The identifier of the policy");
const tagId = z
  .string()
  .min(1)
  .max(80)
  .describe("Tag identifier, unique in the API Management service instance");
const apiVersion = z
  .string()
  .min(1)
  .max(32)
  .optional()
  .describe("Version of the API to be used with the client request");
const ifMatch = z
  .string()
  .min(1)
  .max(128)
  .describe("ETag of the entity, or * for an unconditional operation");

const filter = z.string().min(1).max(1_024).optional().describe("OData filter expression");
const top = z.number().int().min(1).max(1_000_000).optional().describe("Number of records to return");
const skip = z.number().int().min(0).max(1_000_000).optional().describe("Number of records to skip");

const productState = z.enum(["notPublished", "published"]).describe("Product publication state");

const productProperties = z
  .object({
    approvalRequired: z.boolean().optional().describe("Whether subscription approval is required"),
    description: z.string().min(1).max(1_000).optional().describe("Product description"),
    displayName: z.string().min(1).max(300).optional().describe("Product name"),
    state: productState.optional(),
    subscriptionRequired: z.boolean().optional().describe("Whether a subscription is required"),
    subscriptionsLimit: z
      .number()
      .int()
      .min(0)
      .max(1_000_000)
      .optional()
      .describe("Subscriptions per user limit"),
    terms: z.string().max(4_000).optional().describe("Product terms of use"),
  })
  .strict()
  .describe("Product properties");

const productBody = z.object({ properties: productProperties.optional() }).strict();

const policyBody = z
  .object({
    properties: z
      .object({
        contentFormat: z
          .enum(["xml", "xml-link", "rawxml", "rawxml-link"])
          .optional()
          .describe("Format of the policy content"),
        policyContent: z
          .string()
          .min(1)
          .max(131_072)
          .describe("Json escaped Xml encoded contents of the policy"),
      })
      .strict()
      .describe("Policy properties"),
  })
  .strict();

const serviceSchema = z.object({ resourceGroupName, serviceName, apiVersion }).strict();

const listProductsSchema = z
  .object({
    resourceGroupName,
    serviceName,
    filter,
    top,
    skip,
    expandGroups: z
      .boolean()
      .optional()
      .describe("Include the groups that have visibility to the product"),
    tags: z.string().max(256).optional().describe("Products which are part of a specific tag"),
    apiVersion,
  })
  .strict();

const productSchema = z.object({ resourceGroupName, serviceName, productId, apiVersion }).strict();

const productListSchema = z
  .object({ resourceGroupName, serviceName, productId, filter, top, skip, apiVersion })
  .strict();

const productApiSchema = z
  .object({ resourceGroupName, serviceName, productId, apiId, apiVersion })
  .strict();

const productGroupSchema = z
  .object({ resourceGroupName, serviceName, productId, groupId, apiVersion })
  .strict();

const productPolicySchema = z
  .object({ resourceGroupName, serviceName, productId, policyId, apiVersion })
  .strict();

const productTagSchema = z
  .object({ resourceGroupName, serviceName, productId, tagId, apiVersion })
  .strict();

const deleteProductSchema = productSchema
  .extend({
    ifMatch,
    deleteSubscriptions: z
      .boolean()
      .optional()
      .describe("Delete existing subscriptions associated with the product"),
  })
  .strict();

const updateProductSchema = productSchema
  .extend({
    ifMatch,
    body: productBody.describe("Update parameters"),
  })
  .strict();

const createProductSchema = productSchema
  .extend({
    ifMatch: ifMatch
      .optional()
      .describe("ETag of the entity; omit when creating a new entity"),
    body: productBody.describe("Create or update parameters"),
  })
  .strict();

const deletePolicySchema = productPolicySchema.extend({ ifMatch }).strict();

const createPolicySchema = productPolicySchema
  .extend({
    ifMatch: ifMatch
      .optional()
      .describe("ETag of the entity; omit when creating a new entity"),
    body: policyBody.describe("The policy contents to apply"),
  })
  .strict();

/** Bound untrusted MCP input by depth and node count before schema parsing. */
function assertBoundedInput(input: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error(`Input exceeds the maximum of ${MAX_INPUT_NODES} values`);
    }
    if (current.depth > MAX_INPUT_DEPTH) {
      throw new Error(`Input nesting exceeds the maximum depth of ${MAX_INPUT_DEPTH}`);
    }
    const { node } = current;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: current.depth + 1 });
      }
    } else {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        stack.push({ node: record[key], depth: current.depth + 1 });
      }
    }
  }
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
    assertBoundedInput(input);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ProductClient): readonly McpTool[] {
  return [
    {
      name: "product_list_by_service",
      description:
        "Lists a collection of products in the specified Azure API Management service instance (GET .../products).",
      method: "GET",
      path: PRODUCTS_PATH,
      operationId: "Product_ListByService",
      inputSchema: listProductsSchema,
      handler: (input) =>
        run(
          listProductsSchema,
          input,
          async (parsed): Promise<ProductCollection> =>
            client.productListByService({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              expandGroups: parsed.expandGroups,
              tags: parsed.tags,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_delete",
      description: "Deletes a product (DELETE .../products/{productId}).",
      method: "DELETE",
      path: PRODUCT_PATH,
      operationId: "Product_Delete",
      inputSchema: deleteProductSchema,
      handler: (input) =>
        run(
          deleteProductSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.productDelete({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              ifMatch: parsed.ifMatch,
              deleteSubscriptions: parsed.deleteSubscriptions,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_get",
      description:
        "Gets the details of the product specified by its identifier (GET .../products/{productId}).",
      method: "GET",
      path: PRODUCT_PATH,
      operationId: "Product_Get",
      inputSchema: productSchema,
      handler: (input) =>
        run(
          productSchema,
          input,
          async (parsed): Promise<ProductContract> =>
            client.productGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the product (HEAD .../products/{productId}).",
      method: "HEAD",
      path: PRODUCT_PATH,
      operationId: "Product_GetEntityTag",
      inputSchema: productSchema,
      handler: (input) =>
        run(
          productSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.productGetEntityTag({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_update",
      description: "Updates existing product details (PATCH .../products/{productId}).",
      method: "PATCH",
      path: PRODUCT_PATH,
      operationId: "Product_Update",
      inputSchema: updateProductSchema,
      handler: (input) =>
        run(
          updateProductSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.productUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_create_or_update",
      description: "Creates or updates a product (PUT .../products/{productId}).",
      method: "PUT",
      path: PRODUCT_PATH,
      operationId: "Product_CreateOrUpdate",
      inputSchema: createProductSchema,
      handler: (input) =>
        run(
          createProductSchema,
          input,
          async (parsed): Promise<ProductContract> =>
            client.productCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_api_list_by_product",
      description:
        "Lists a collection of the APIs associated with a product (GET .../products/{productId}/apis).",
      method: "GET",
      path: PRODUCT_APIS_PATH,
      operationId: "ProductApi_ListByProduct",
      inputSchema: productListSchema,
      handler: (input) =>
        run(
          productListSchema,
          input,
          async (parsed): Promise<ApiCollection> =>
            client.productApiListByProduct({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_api_delete",
      description:
        "Deletes the specified API from the specified product (DELETE .../products/{productId}/apis/{apiId}).",
      method: "DELETE",
      path: PRODUCT_API_PATH,
      operationId: "ProductApi_Delete",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(
          productApiSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.productApiDelete({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              apiId: parsed.apiId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_api_check_entity_exists",
      description:
        "Checks that the API entity is associated with the product (HEAD .../products/{productId}/apis/{apiId}).",
      method: "HEAD",
      path: PRODUCT_API_PATH,
      operationId: "ProductApi_CheckEntityExists",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(
          productApiSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.productApiCheckEntityExists({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              apiId: parsed.apiId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_api_create_or_update",
      description:
        "Adds an API to the specified product (PUT .../products/{productId}/apis/{apiId}).",
      method: "PUT",
      path: PRODUCT_API_PATH,
      operationId: "ProductApi_CreateOrUpdate",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(
          productApiSchema,
          input,
          async (parsed): Promise<ApiContract> =>
            client.productApiCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              apiId: parsed.apiId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_group_list_by_product",
      description:
        "Lists the developer groups associated with the product (GET .../products/{productId}/groups).",
      method: "GET",
      path: PRODUCT_GROUPS_PATH,
      operationId: "ProductGroup_ListByProduct",
      inputSchema: productListSchema,
      handler: (input) =>
        run(
          productListSchema,
          input,
          async (parsed): Promise<GroupCollection> =>
            client.productGroupListByProduct({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_group_delete",
      description:
        "Deletes the association between the group and product (DELETE .../products/{productId}/groups/{groupId}).",
      method: "DELETE",
      path: PRODUCT_GROUP_PATH,
      operationId: "ProductGroup_Delete",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(
          productGroupSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.productGroupDelete({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              groupId: parsed.groupId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_group_check_entity_exists",
      description:
        "Checks that the group entity is associated with the product (HEAD .../products/{productId}/groups/{groupId}).",
      method: "HEAD",
      path: PRODUCT_GROUP_PATH,
      operationId: "ProductGroup_CheckEntityExists",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(
          productGroupSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.productGroupCheckEntityExists({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              groupId: parsed.groupId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_group_create_or_update",
      description:
        "Adds the association between the developer group and product (PUT .../products/{productId}/groups/{groupId}).",
      method: "PUT",
      path: PRODUCT_GROUP_PATH,
      operationId: "ProductGroup_CreateOrUpdate",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(
          productGroupSchema,
          input,
          async (parsed): Promise<GroupContract> =>
            client.productGroupCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              groupId: parsed.groupId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_policy_list_by_product",
      description:
        "Gets the policy configuration at the product level (GET .../products/{productId}/policies).",
      method: "GET",
      path: PRODUCT_POLICIES_PATH,
      operationId: "ProductPolicy_ListByProduct",
      inputSchema: productSchema,
      handler: (input) =>
        run(
          productSchema,
          input,
          async (parsed): Promise<PolicyCollection> =>
            client.productPolicyListByProduct({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_policy_delete",
      description:
        "Deletes the policy configuration at the product (DELETE .../products/{productId}/policies/{policyId}).",
      method: "DELETE",
      path: PRODUCT_POLICY_PATH,
      operationId: "ProductPolicy_Delete",
      inputSchema: deletePolicySchema,
      handler: (input) =>
        run(
          deletePolicySchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.productPolicyDelete({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              policyId: parsed.policyId,
              ifMatch: parsed.ifMatch,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_policy_get",
      description:
        "Gets the policy configuration at the product level (GET .../products/{productId}/policies/{policyId}).",
      method: "GET",
      path: PRODUCT_POLICY_PATH,
      operationId: "ProductPolicy_Get",
      inputSchema: productPolicySchema,
      handler: (input) =>
        run(
          productPolicySchema,
          input,
          async (parsed): Promise<PolicyContract> =>
            client.productPolicyGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              policyId: parsed.policyId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_policy_get_entity_tag",
      description:
        "Gets the ETag of the policy configuration at the product level (HEAD .../products/{productId}/policies/{policyId}).",
      method: "HEAD",
      path: PRODUCT_POLICY_PATH,
      operationId: "ProductPolicy_GetEntityTag",
      inputSchema: productPolicySchema,
      handler: (input) =>
        run(
          productPolicySchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.productPolicyGetEntityTag({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              policyId: parsed.policyId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_policy_create_or_update",
      description:
        "Creates or updates the policy configuration for the product (PUT .../products/{productId}/policies/{policyId}).",
      method: "PUT",
      path: PRODUCT_POLICY_PATH,
      operationId: "ProductPolicy_CreateOrUpdate",
      inputSchema: createPolicySchema,
      handler: (input) =>
        run(
          createPolicySchema,
          input,
          async (parsed): Promise<PolicyContract> =>
            client.productPolicyCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              policyId: parsed.policyId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "product_subscriptions_list",
      description:
        "Lists the collection of subscriptions to the product (GET .../products/{productId}/subscriptions).",
      method: "GET",
      path: PRODUCT_SUBSCRIPTIONS_PATH,
      operationId: "ProductSubscriptions_List",
      inputSchema: productListSchema,
      handler: (input) =>
        run(
          productListSchema,
          input,
          async (parsed): Promise<SubscriptionCollection> =>
            client.productSubscriptionsList({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "tag_list_by_product",
      description:
        "Lists all tags associated with the product (GET .../products/{productId}/tags).",
      method: "GET",
      path: PRODUCT_TAGS_PATH,
      operationId: "Tag_ListByProduct",
      inputSchema: productListSchema,
      handler: (input) =>
        run(
          productListSchema,
          input,
          async (parsed): Promise<TagCollection> =>
            client.tagListByProduct({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "tag_detach_from_product",
      description:
        "Detaches the tag from the product (DELETE .../products/{productId}/tags/{tagId}).",
      method: "DELETE",
      path: PRODUCT_TAG_PATH,
      operationId: "Tag_DetachFromProduct",
      inputSchema: productTagSchema,
      handler: (input) =>
        run(
          productTagSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.tagDetachFromProduct({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              tagId: parsed.tagId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "tag_get_by_product",
      description: "Gets the tag associated with the product (GET .../products/{productId}/tags/{tagId}).",
      method: "GET",
      path: PRODUCT_TAG_PATH,
      operationId: "Tag_GetByProduct",
      inputSchema: productTagSchema,
      handler: (input) =>
        run(
          productTagSchema,
          input,
          async (parsed): Promise<TagContract> =>
            client.tagGetByProduct({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              tagId: parsed.tagId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "tag_get_entity_state_by_product",
      description:
        "Gets the entity state version of the tag (HEAD .../products/{productId}/tags/{tagId}).",
      method: "HEAD",
      path: PRODUCT_TAG_PATH,
      operationId: "Tag_GetEntityStateByProduct",
      inputSchema: productTagSchema,
      handler: (input) =>
        run(
          productTagSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.tagGetEntityStateByProduct({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              tagId: parsed.tagId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "tag_assign_to_product",
      description: "Assigns the tag to the product (PUT .../products/{productId}/tags/{tagId}).",
      method: "PUT",
      path: PRODUCT_TAG_PATH,
      operationId: "Tag_AssignToProduct",
      inputSchema: productTagSchema,
      handler: (input) =>
        run(
          productTagSchema,
          input,
          async (parsed): Promise<TagContract> =>
            client.tagAssignToProduct({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              tagId: parsed.tagId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ProductClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ProductClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ProductClient());

export type { ClientOptions };
