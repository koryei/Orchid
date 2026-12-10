import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiCollection,
  type ClientOptions,
  type GroupCollection,
  type ProductCollection,
  type ProductContract,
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

/** Semantic MCP server exposing every operation of the Products API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimproducts-2016-10-10-swagger";
const SERVER_VERSION = "2016-10-10";

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PRODUCTS_PATH = `${SERVICE_PREFIX}/products`;
const PRODUCT_ITEM_PATH = `${SERVICE_PREFIX}/products/{productId}`;
const PRODUCT_APIS_PATH = `${SERVICE_PREFIX}/products/{productId}/apis`;
const PRODUCT_API_ITEM_PATH = `${SERVICE_PREFIX}/products/{productId}/apis/{apiId}`;
const PRODUCT_GROUPS_PATH = `${SERVICE_PREFIX}/products/{productId}/groups`;
const PRODUCT_GROUP_ITEM_PATH = `${SERVICE_PREFIX}/products/{productId}/groups/{groupId}`;
const PRODUCT_POLICY_PATH = `${SERVICE_PREFIX}/products/{productId}/policy`;
const PRODUCT_SUBSCRIPTIONS_PATH = `${SERVICE_PREFIX}/products/{productId}/subscriptions`;

const RESOURCE_ID_PATTERN = /^[^*#&+:<>?]+$/;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/, "Invalid Api Management service name")
  .describe("The name of the API Management service");
const productId = z
  .string()
  .min(1)
  .max(256)
  .regex(RESOURCE_ID_PATTERN, "Invalid product identifier")
  .describe("Product identifier, unique in the current API Management service instance");
const apiId = z
  .string()
  .min(1)
  .max(256)
  .regex(RESOURCE_ID_PATTERN, "Invalid API identifier")
  .describe("API identifier, unique in the current API Management service instance");
const groupId = z
  .string()
  .min(1)
  .max(256)
  .regex(RESOURCE_ID_PATTERN, "Invalid group identifier")
  .describe("Group identifier, unique in the current API Management service instance");
const ifMatch = z
  .string()
  .min(1)
  .describe('The entity state (Etag) version, "*" applies the operation unconditionally');

const serviceFields = { subscriptionId, resourceGroupName, serviceName };
const productFields = { ...serviceFields, productId };

const productState = z
  .enum(["NotPublished", "Published"])
  .describe("Whether the product is published (discoverable in the developer portal) or not");

const listFields = {
  filter: z
    .string()
    .optional()
    .describe(
      "OData filter expression; `id`, `name`, `description` and `terms` support ge, le, eq, ne, gt, lt, `state` supports eq"
    ),
  top: z.number().int().min(1).optional().describe("Number of records to return"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip"),
};

const productBody = z
  .object({
    name: z.string().min(1).max(300).describe("Product name"),
    description: z.string().min(1).max(1000).optional().describe("Product description"),
    terms: z.string().optional().describe("Product terms of use"),
    subscriptionRequired: z.boolean().optional(),
    approvalRequired: z.boolean().optional(),
    subscriptionsLimit: z.number().int().optional(),
    state: productState.optional(),
  })
  .strict()
  .describe("Product profile");

const productListSchema = z
  .object({
    ...serviceFields,
    ...listFields,
    expandGroups: z
      .boolean()
      .optional()
      .describe("When true the response contains the groups that have visibility to the product"),
  })
  .strict();

const productIdSchema = z.object({ ...productFields }).strict();

const productDeleteSchema = z
  .object({
    ...productFields,
    ifMatch,
    deleteSubscriptions: z
      .boolean()
      .optional()
      .describe("Delete the existing subscriptions to the product or not"),
  })
  .strict();

const productUpdateSchema = z
  .object({
    ...productFields,
    ifMatch,
    body: z
      .object({
        name: z.string().min(1).max(300).optional(),
        description: z.string().min(1).max(500).optional(),
        terms: z.string().optional(),
        subscriptionRequired: z.boolean().optional(),
        approvalRequired: z.boolean().optional(),
        subscriptionsLimit: z.number().int().optional(),
        state: productState.optional(),
      })
      .strict()
      .describe("Update parameters"),
  })
  .strict();

const productUpsertSchema = z
  .object({ ...productFields, body: productBody })
  .strict();

const productApiSchema = z.object({ ...productFields, apiId }).strict();

const productGroupSchema = z.object({ ...productFields, groupId }).strict();

const productPolicyDeleteSchema = z.object({ ...productFields, ifMatch }).strict();

const productPolicyWriteSchema = z
  .object({
    ...productFields,
    ifMatch,
    policy: z
      .string()
      .min(1)
      .describe("Policy document in the application/vnd.ms-azure-apim.policy+xml format"),
  })
  .strict();

const associationListSchema = z.object({ ...productFields, ...listFields }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "products_list_by_service",
      description:
        "Lists a collection of products in the specified Api Management service instance, with optional OData filtering and paging.",
      method: "GET",
      path: PRODUCTS_PATH,
      operationId: "Products_ListByService",
      inputSchema: productListSchema,
      handler: (input) =>
        run(
          productListSchema,
          input,
          (parsed): Promise<ProductCollection> =>
            client.productsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              expandGroups: parsed.expandGroups,
            })
        ),
    },
    {
      name: "products_delete",
      description:
        "Deletes the specified product, optionally deleting the subscriptions attached to it. Requires an If-Match entity state version header.",
      method: "DELETE",
      path: PRODUCT_ITEM_PATH,
      operationId: "Products_Delete",
      inputSchema: productDeleteSchema,
      handler: (input) =>
        run(productDeleteSchema, input, async (parsed): Promise<string> => {
          await client.productDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            productId: parsed.productId,
            ifMatch: parsed.ifMatch,
            deleteSubscriptions: parsed.deleteSubscriptions,
          });
          return "deleted";
        }),
    },
    {
      name: "products_get",
      description: "Gets the details of the product specified by its identifier.",
      method: "GET",
      path: PRODUCT_ITEM_PATH,
      operationId: "Products_Get",
      inputSchema: productIdSchema,
      handler: (input) =>
        run(
          productIdSchema,
          input,
          (parsed): Promise<ProductContract> =>
            client.productGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
            })
        ),
    },
    {
      name: "products_update",
      description:
        "Updates the details of the product specified by its identifier. Requires an If-Match entity state version header.",
      method: "PATCH",
      path: PRODUCT_ITEM_PATH,
      operationId: "Products_Update",
      inputSchema: productUpdateSchema,
      handler: (input) =>
        run(productUpdateSchema, input, async (parsed): Promise<string> => {
          await client.productUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            productId: parsed.productId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          });
          return "updated";
        }),
    },
    {
      name: "products_create_or_update",
      description: "Creates or updates a product in the Api Management service instance.",
      method: "PUT",
      path: PRODUCT_ITEM_PATH,
      operationId: "Products_CreateOrUpdate",
      inputSchema: productUpsertSchema,
      handler: (input) =>
        run(productUpsertSchema, input, async (parsed): Promise<string> => {
          await client.productCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            productId: parsed.productId,
            body: parsed.body,
          });
          return "created-or-updated";
        }),
    },
    {
      name: "product_apis_list_by_products",
      description:
        "Lists a collection of the APIs associated with the specified product, with optional OData filtering and paging.",
      method: "GET",
      path: PRODUCT_APIS_PATH,
      operationId: "ProductApis_ListByProducts",
      inputSchema: associationListSchema,
      handler: (input) =>
        run(
          associationListSchema,
          input,
          (parsed): Promise<ApiCollection> =>
            client.productApisList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            })
        ),
    },
    {
      name: "product_apis_delete",
      description: "Deletes the specified API from the specified product.",
      method: "DELETE",
      path: PRODUCT_API_ITEM_PATH,
      operationId: "ProductApis_Delete",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(productApiSchema, input, async (parsed): Promise<string> => {
          await client.productApiDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            productId: parsed.productId,
            apiId: parsed.apiId,
          });
          return "removed";
        }),
    },
    {
      name: "product_apis_create",
      description: "Adds an API to the specified product.",
      method: "PUT",
      path: PRODUCT_API_ITEM_PATH,
      operationId: "ProductApis_Create",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(productApiSchema, input, async (parsed): Promise<string> => {
          await client.productApiCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            productId: parsed.productId,
            apiId: parsed.apiId,
          });
          return "added";
        }),
    },
    {
      name: "product_groups_list_by_products",
      description:
        "Lists the collection of developer groups associated with the specified product, with optional OData filtering and paging.",
      method: "GET",
      path: PRODUCT_GROUPS_PATH,
      operationId: "ProductGroups_ListByProducts",
      inputSchema: associationListSchema,
      handler: (input) =>
        run(
          associationListSchema,
          input,
          (parsed): Promise<GroupCollection> =>
            client.productGroupsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            })
        ),
    },
    {
      name: "product_groups_delete",
      description: "Deletes the association between the specified group and product.",
      method: "DELETE",
      path: PRODUCT_GROUP_ITEM_PATH,
      operationId: "ProductGroups_Delete",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(productGroupSchema, input, async (parsed): Promise<string> => {
          await client.productGroupDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            productId: parsed.productId,
            groupId: parsed.groupId,
          });
          return "disassociated";
        }),
    },
    {
      name: "product_groups_create",
      description: "Adds the association between the specified developer group and product.",
      method: "PUT",
      path: PRODUCT_GROUP_ITEM_PATH,
      operationId: "ProductGroups_Create",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(productGroupSchema, input, async (parsed): Promise<string> => {
          await client.productGroupCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            productId: parsed.productId,
            groupId: parsed.groupId,
          });
          return "associated";
        }),
    },
    {
      name: "product_policy_delete",
      description:
        "Deletes the policy configuration at the product level. Requires an If-Match entity state version header.",
      method: "DELETE",
      path: PRODUCT_POLICY_PATH,
      operationId: "ProductPolicy_Delete",
      inputSchema: productPolicyDeleteSchema,
      handler: (input) =>
        run(productPolicyDeleteSchema, input, async (parsed): Promise<string> => {
          await client.productPolicyDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            productId: parsed.productId,
            ifMatch: parsed.ifMatch,
          });
          return "deleted";
        }),
    },
    {
      name: "product_policy_get",
      description: "Gets the policy configuration at the product level as an XML document.",
      method: "GET",
      path: PRODUCT_POLICY_PATH,
      operationId: "ProductPolicy_Get",
      inputSchema: productIdSchema,
      handler: (input) =>
        run(
          productIdSchema,
          input,
          (parsed): Promise<string> =>
            client.productPolicyGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
            })
        ),
    },
    {
      name: "product_policy_create_or_update",
      description:
        "Creates or updates the policy configuration for the product. Requires an If-Match entity state version header.",
      method: "PUT",
      path: PRODUCT_POLICY_PATH,
      operationId: "ProductPolicy_CreateOrUpdate",
      inputSchema: productPolicyWriteSchema,
      handler: (input) =>
        run(productPolicyWriteSchema, input, async (parsed): Promise<string> => {
          await client.productPolicyCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            productId: parsed.productId,
            ifMatch: parsed.ifMatch,
            policy: parsed.policy,
          });
          return "policy-applied";
        }),
    },
    {
      name: "product_subscriptions_list_by_products",
      description:
        "Lists the collection of subscriptions to the specified product, with optional OData filtering and paging.",
      method: "GET",
      path: PRODUCT_SUBSCRIPTIONS_PATH,
      operationId: "ProductSubscriptions_ListByProducts",
      inputSchema: associationListSchema,
      handler: (input) =>
        run(
          associationListSchema,
          input,
          (parsed): Promise<SubscriptionCollection> =>
            client.productSubscriptionsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              productId: parsed.productId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            })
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
