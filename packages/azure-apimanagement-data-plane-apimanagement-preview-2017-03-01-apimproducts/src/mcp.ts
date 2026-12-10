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
  type ProductUpdateParameters,
  type SubscriptionCollection,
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

/** Semantic MCP server exposing every operation of the Product entity service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproducts";
const SERVER_VERSION = "0.0.1";

const PRODUCTS_PATH = "/products";
const PRODUCT_PATH = `${PRODUCTS_PATH}/{productId}`;
const PRODUCT_APIS_PATH = `${PRODUCT_PATH}/apis`;
const PRODUCT_API_PATH = `${PRODUCT_APIS_PATH}/{apiId}`;
const PRODUCT_GROUPS_PATH = `${PRODUCT_PATH}/groups`;
const PRODUCT_GROUP_PATH = `${PRODUCT_GROUPS_PATH}/{groupId}`;
const PRODUCT_POLICIES_PATH = `${PRODUCT_PATH}/policies`;
const PRODUCT_POLICY_PATH = `${PRODUCT_POLICIES_PATH}/{policyId}`;
const PRODUCT_SUBSCRIPTIONS_PATH = `${PRODUCT_PATH}/subscriptions`;

const productIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Product identifier, unique in the current API Management service instance");

const apiIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("API identifier, unique in the current API Management service instance");

const groupIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Group identifier, unique in the current API Management service instance");

const policyIdSchema = z.literal("policy").describe("The identifier of the Policy, always 'policy'");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-03-01)");

const filterSchema = z.string().optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");
const expandGroupsSchema = z
  .boolean()
  .optional()
  .describe("When true the response contains the groups with visibility to the product");
const deleteSubscriptionsSchema = z
  .boolean()
  .optional()
  .describe("Delete the existing subscriptions to the product as well");
const listFields = { filter: filterSchema, top: topSchema, skip: skipSchema };

const productBaseFields = {
  approvalRequired: z.boolean().optional().describe("Whether subscription approval is required"),
  description: z.string().min(1).max(1000).optional().describe("Product description"),
  state: z.enum(["notPublished", "published"]).optional().describe("Product publication state"),
  subscriptionRequired: z.boolean().optional().describe("Whether a subscription is required"),
  subscriptionsLimit: z.number().int().optional().describe("Maximum subscriptions per user"),
  terms: z.string().optional().describe("Product terms of use"),
};

const productContractSchema = z
  .object({
    name: z.string().min(1).max(300).describe("Product name"),
    id: z.string().optional().describe("Identifier of the Product entity"),
    ...productBaseFields,
  })
  .strict();

const productUpdateSchema = z
  .object({
    name: z.string().min(1).max(300).optional().describe("Product name"),
    ...productBaseFields,
  })
  .strict();

const policyContractSchema = z
  .object({
    id: z.string().optional().describe("Identifier of the Policy entity"),
    policyContent: z.string().min(1).describe("Json escaped XML encoded contents of the policy"),
  })
  .strict();

const productIdFields = { productId: productIdSchema, apiVersion: apiVersionSchema };
const productApiFields = { ...productIdFields, apiId: apiIdSchema };
const productGroupFields = { ...productIdFields, groupId: groupIdSchema };
const productPolicyFields = { ...productIdFields, policyId: policyIdSchema };

const productListSchema = z
  .object({ ...listFields, expandGroups: expandGroupsSchema, apiVersion: apiVersionSchema })
  .strict();
const productIdSchemaObject = z.object(productIdFields).strict();
const productListByProductSchema = z.object({ ...productIdFields, ...listFields }).strict();
const productDeleteSchema = z
  .object({ ...productIdFields, ifMatch: ifMatchSchema, deleteSubscriptions: deleteSubscriptionsSchema })
  .strict();
const productUpdateInputSchema = z
  .object({ ...productIdFields, ifMatch: ifMatchSchema, body: productUpdateSchema })
  .strict();
const productCreateSchema = z.object({ ...productIdFields, body: productContractSchema }).strict();
const productApiSchema = z.object(productApiFields).strict();
const productGroupSchema = z.object(productGroupFields).strict();
const productPolicySchema = z.object(productPolicyFields).strict();
const productPolicyDeleteSchema = z.object({ ...productPolicyFields, ifMatch: ifMatchSchema }).strict();
const productPolicyPutSchema = z.object({ ...productPolicyFields, body: policyContractSchema }).strict();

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

function callOptions(parsed: { apiVersion?: string }): { apiVersion?: string } {
  return { apiVersion: parsed.apiVersion };
}

function listArgs(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "product_list",
      description:
        "Lists a collection of products in the API Management service instance: GET /products, with OData filter, top, skip and expandGroups.",
      method: "GET",
      path: PRODUCTS_PATH,
      operationId: "Product_List",
      inputSchema: productListSchema,
      handler: (input) =>
        run(productListSchema, input, async (parsed): Promise<ProductCollection> =>
          client.productList({ ...listArgs(parsed), expandGroups: parsed.expandGroups }, callOptions(parsed))
        ),
    },
    {
      name: "product_delete",
      description:
        "Deletes the specified product: DELETE /products/{productId}. Requires If-Match and optionally deleteSubscriptions.",
      method: "DELETE",
      path: PRODUCT_PATH,
      operationId: "Product_Delete",
      inputSchema: productDeleteSchema,
      handler: (input) =>
        run(productDeleteSchema, input, async (parsed): Promise<string> => {
          await client.productDelete(
            { productId: parsed.productId, deleteSubscriptions: parsed.deleteSubscriptions },
            parsed.ifMatch,
            callOptions(parsed)
          );
          return "204 No Content: product deleted";
        }),
    },
    {
      name: "product_get",
      description: "Gets the details of the product specified by its identifier: GET /products/{productId}.",
      method: "GET",
      path: PRODUCT_PATH,
      operationId: "Product_Get",
      inputSchema: productIdSchemaObject,
      handler: (input) =>
        run(productIdSchemaObject, input, async (parsed): Promise<ProductContract> =>
          client.productGet({ productId: parsed.productId }, callOptions(parsed))
        ),
    },
    {
      name: "product_update",
      description: "Updates the specified product: PATCH /products/{productId}. Requires If-Match.",
      method: "PATCH",
      path: PRODUCT_PATH,
      operationId: "Product_Update",
      inputSchema: productUpdateInputSchema,
      handler: (input) =>
        run(productUpdateInputSchema, input, async (parsed): Promise<string> => {
          const body: ProductUpdateParameters = parsed.body;
          await client.productUpdate(
            { productId: parsed.productId },
            body,
            parsed.ifMatch,
            callOptions(parsed)
          );
          return "204 No Content: product updated";
        }),
    },
    {
      name: "product_create_or_update",
      description: "Creates or updates a product: PUT /products/{productId}.",
      method: "PUT",
      path: PRODUCT_PATH,
      operationId: "Product_CreateOrUpdate",
      inputSchema: productCreateSchema,
      handler: (input) =>
        run(productCreateSchema, input, async (parsed): Promise<ProductContract> => {
          const body: ProductContract = parsed.body;
          return client.productCreateOrUpdate({ productId: parsed.productId }, body, callOptions(parsed));
        }),
    },
    {
      name: "product_api_list_by_product",
      description: "Lists the APIs associated with a product: GET /products/{productId}/apis.",
      method: "GET",
      path: PRODUCT_APIS_PATH,
      operationId: "ProductApi_ListByProduct",
      inputSchema: productListByProductSchema,
      handler: (input) =>
        run(productListByProductSchema, input, async (parsed): Promise<ApiCollection> =>
          client.productApiListByProduct({ productId: parsed.productId }, listArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "product_api_delete",
      description:
        "Deletes the specified API from the specified product: DELETE /products/{productId}/apis/{apiId}.",
      method: "DELETE",
      path: PRODUCT_API_PATH,
      operationId: "ProductApi_Delete",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(productApiSchema, input, async (parsed): Promise<string> => {
          await client.productApiDelete(
            { productId: parsed.productId, apiId: parsed.apiId },
            callOptions(parsed)
          );
          return "204 No Content: API removed from product";
        }),
    },
    {
      name: "product_api_create_or_update",
      description: "Adds an API to the specified product: PUT /products/{productId}/apis/{apiId}.",
      method: "PUT",
      path: PRODUCT_API_PATH,
      operationId: "ProductApi_CreateOrUpdate",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(productApiSchema, input, async (parsed): Promise<ApiContract> =>
          client.productApiCreateOrUpdate(
            { productId: parsed.productId, apiId: parsed.apiId },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "product_group_list_by_product",
      description: "Lists the developer groups associated with a product: GET /products/{productId}/groups.",
      method: "GET",
      path: PRODUCT_GROUPS_PATH,
      operationId: "ProductGroup_ListByProduct",
      inputSchema: productListByProductSchema,
      handler: (input) =>
        run(productListByProductSchema, input, async (parsed): Promise<GroupCollection> =>
          client.productGroupListByProduct({ productId: parsed.productId }, listArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "product_group_delete",
      description:
        "Deletes the association between the specified group and product: DELETE /products/{productId}/groups/{groupId}.",
      method: "DELETE",
      path: PRODUCT_GROUP_PATH,
      operationId: "ProductGroup_Delete",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(productGroupSchema, input, async (parsed): Promise<string> => {
          await client.productGroupDelete(
            { productId: parsed.productId, groupId: parsed.groupId },
            callOptions(parsed)
          );
          return "204 No Content: group disassociated from product";
        }),
    },
    {
      name: "product_group_create_or_update",
      description:
        "Adds the association between the specified group and product: PUT /products/{productId}/groups/{groupId}.",
      method: "PUT",
      path: PRODUCT_GROUP_PATH,
      operationId: "ProductGroup_CreateOrUpdate",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(productGroupSchema, input, async (parsed): Promise<GroupContract> =>
          client.productGroupCreateOrUpdate(
            { productId: parsed.productId, groupId: parsed.groupId },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "product_policy_list_by_product",
      description: "Gets the policy configuration at the product level: GET /products/{productId}/policies.",
      method: "GET",
      path: PRODUCT_POLICIES_PATH,
      operationId: "ProductPolicy_ListByProduct",
      inputSchema: productIdSchemaObject,
      handler: (input) =>
        run(productIdSchemaObject, input, async (parsed): Promise<PolicyCollection> =>
          client.productPolicyListByProduct({ productId: parsed.productId }, callOptions(parsed))
        ),
    },
    {
      name: "product_policy_delete",
      description:
        "Deletes the policy configuration at the product level: DELETE /products/{productId}/policies/{policyId}. Requires If-Match.",
      method: "DELETE",
      path: PRODUCT_POLICY_PATH,
      operationId: "ProductPolicy_Delete",
      inputSchema: productPolicyDeleteSchema,
      handler: (input) =>
        run(productPolicyDeleteSchema, input, async (parsed): Promise<string> => {
          await client.productPolicyDelete(
            { productId: parsed.productId, policyId: parsed.policyId },
            parsed.ifMatch,
            callOptions(parsed)
          );
          return "204 No Content: product policy deleted";
        }),
    },
    {
      name: "product_policy_get",
      description: "Gets the policy configuration at the product level: GET /products/{productId}/policies/{policyId}.",
      method: "GET",
      path: PRODUCT_POLICY_PATH,
      operationId: "ProductPolicy_Get",
      inputSchema: productPolicySchema,
      handler: (input) =>
        run(productPolicySchema, input, async (parsed): Promise<PolicyContract> =>
          client.productPolicyGet(
            { productId: parsed.productId, policyId: parsed.policyId },
            callOptions(parsed)
          )
        ),
    },
    {
      name: "product_policy_create_or_update",
      description:
        "Creates or updates the policy configuration for the product: PUT /products/{productId}/policies/{policyId}.",
      method: "PUT",
      path: PRODUCT_POLICY_PATH,
      operationId: "ProductPolicy_CreateOrUpdate",
      inputSchema: productPolicyPutSchema,
      handler: (input) =>
        run(productPolicyPutSchema, input, async (parsed): Promise<PolicyContract> => {
          const body: PolicyContract = parsed.body;
          return client.productPolicyCreateOrUpdate(
            { productId: parsed.productId, policyId: parsed.policyId },
            body,
            callOptions(parsed)
          );
        }),
    },
    {
      name: "product_subscriptions_list",
      description: "Lists the subscriptions to the specified product: GET /products/{productId}/subscriptions.",
      method: "GET",
      path: PRODUCT_SUBSCRIPTIONS_PATH,
      operationId: "ProductSubscriptions_List",
      inputSchema: productListByProductSchema,
      handler: (input) =>
        run(productListByProductSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.productSubscriptionsList({ productId: parsed.productId }, listArgs(parsed), callOptions(parsed))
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
