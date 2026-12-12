/**
 * Semantic MCP server over the Azure API Management "Products" SDK: one tool
 * per OpenAPI operation, each with a strict Zod schema and a real handler.
 */
import { z } from "zod";
import { OrchidClient, SDK_ENDPOINTS } from "./client";
import {
  ApiError,
  type PolicyContract,
  type ProductContract,
  type ProductUpdateParameters,
} from "./models";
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

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimproducts-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum accepted nesting depth of any tool input. */
export const MAX_INPUT_DEPTH = 16;
/** Maximum accepted serialized size of any tool input, in bytes. */
export const MAX_INPUT_BYTES = 1_048_576;
/** Maximum accepted length of a single string field. */
export const MAX_FIELD_LENGTH = 65_536;

const HOSTILE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function guardInput(input: unknown, depth = 1): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error(`Input nesting exceeds the maximum depth of ${MAX_INPUT_DEPTH}`);
  }
  if (Array.isArray(input)) {
    for (const item of input) {
      guardInput(item, depth + 1);
    }
    return;
  }
  if (input !== null && typeof input === "object") {
    for (const key of Object.keys(input)) {
      if (HOSTILE_KEYS.has(key)) {
        throw new Error(`Prototype pollution attempt rejected: key "${key}" is not allowed`);
      }
      guardInput((input as Record<string, unknown>)[key], depth + 1);
    }
  }
}

function boundedText(max: number): z.ZodString {
  return z
    .string()
    .min(1)
    .max(max)
    .regex(/^[^\u0000-\u001f\u007f]*$/, "Control characters are not allowed");
}

const subscriptionId = boundedText(64).describe(
  "Subscription credentials which uniquely identify the Microsoft Azure subscription."
);
const resourceGroupName = boundedText(90).describe("The name of the resource group.");
const serviceName = boundedText(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const entityId = boundedText(80).regex(/^(?:[\w]+|[\w][\w-]+[\w])$/);
const productId = entityId.describe(
  "Product identifier. Must be unique in the current API Management service instance."
);
const apiId = boundedText(256)
  .regex(/^(?!.*(?:\.\.|%2e|%2E))[^*#&+:<>?/\\]+$/)
  .describe("API revision identifier, unique in the API Management service instance.");
const groupId = entityId.describe(
  "Group identifier. Must be unique in the current API Management service instance."
);
const policyId = z
  .literal("policy")
  .describe("The identifier of the Policy. The only supported value is `policy`.");
const apiVersion = boundedText(32)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/)
  .optional()
  .describe("Version of the API to be used with the client request (default 2018-01-01).");
const ifMatch = boundedText(256).describe(
  "ETag of the entity. Should match the current entity state from the GET response header or be * for unconditional update."
);
const filter = boundedText(256)
  .refine(
    (value) => (value.match(/'/g) ?? []).length % 2 === 0,
    "OData filter expression has unbalanced quotes"
  )
  .optional()
  .describe("OData filter expression using ge, le, eq, ne, gt, lt and string functions.");
const top = z.number().int().min(1).max(1_000).optional().describe("Number of records to return.");
const skip = z
  .number()
  .int()
  .min(0)
  .max(1_000_000)
  .optional()
  .describe("Number of records to skip.");

const productState = z
  .enum(["notPublished", "published"])
  .describe("Whether the product is published or not.");

const productBase = {
  approvalRequired: z
    .boolean()
    .optional()
    .describe("Whether subscription approval is required."),
  description: boundedText(1_000).optional().describe("Product description."),
  state: productState.optional(),
  subscriptionRequired: z
    .boolean()
    .optional()
    .describe("Whether a product subscription is required for accessing the APIs."),
  subscriptionsLimit: z
    .number()
    .int()
    .min(0)
    .max(1_000_000)
    .optional()
    .describe("Number of subscriptions a user can have to this product at the same time."),
  terms: boundedText(1_000)
    .optional()
    .describe("Product terms of use. Developers must accept them before subscribing."),
};

const productPropertiesSchema = z
  .object({ ...productBase, displayName: boundedText(300).optional() })
  .strict();

const productUpdatePropertiesSchema = z
  .object({ ...productBase, displayName: boundedText(300).optional() })
  .strict();

const productBodySchema = z
  .object({ properties: productPropertiesSchema.optional() })
  .strict()
  .describe("Create or update parameters.");

const productUpdateBodySchema = z
  .object({ properties: productUpdatePropertiesSchema.optional() })
  .strict()
  .describe("Update parameters.");

const policyPropertiesSchema = z
  .object({
    contentFormat: z.enum(["xml", "xml-link", "rawxml", "rawxml-link"]).optional(),
    policyContent: boundedText(MAX_FIELD_LENGTH).describe(
      "Json escaped XML encoded contents of the policy."
    ),
  })
  .strict();

const policyBodySchema = z
  .object({ properties: policyPropertiesSchema.optional() })
  .strict()
  .describe("The policy contents to apply.");

const serviceShape = { subscriptionId, resourceGroupName, serviceName };
const productShape = { ...serviceShape, productId };

const listProductsSchema = z
  .object({
    ...serviceShape,
    filter,
    top,
    skip,
    expandGroups: z
      .boolean()
      .optional()
      .describe("When true, the response contains the groups with visibility to the product."),
    apiVersion,
  })
  .strict();

const productSchema = z.object({ ...productShape, apiVersion }).strict();

const deleteProductSchema = z
  .object({
    ...productShape,
    ifMatch,
    deleteSubscriptions: z
      .boolean()
      .optional()
      .describe("Delete existing subscriptions associated with the product or not."),
    apiVersion,
  })
  .strict();

const updateProductSchema = z
  .object({ ...productShape, ifMatch, body: productUpdateBodySchema, apiVersion })
  .strict();

const createOrUpdateProductSchema = z
  .object({ ...productShape, ifMatch: ifMatch.optional(), body: productBodySchema, apiVersion })
  .strict();

const listProductApisSchema = z.object({ ...productShape, filter, top, skip, apiVersion }).strict();

const productApiSchema = z.object({ ...productShape, apiId, apiVersion }).strict();

const listProductGroupsSchema = z.object({ ...productShape, filter, top, skip, apiVersion }).strict();

const productGroupSchema = z.object({ ...productShape, groupId, apiVersion }).strict();

const productPolicySchema = z.object({ ...productShape, policyId, apiVersion }).strict();

const deleteProductPolicySchema = z
  .object({ ...productShape, policyId, ifMatch, apiVersion })
  .strict();

const createOrUpdateProductPolicySchema = z
  .object({ ...productShape, policyId, ifMatch: ifMatch.optional(), body: policyBodySchema, apiVersion })
  .strict();

const listProductSubscriptionsSchema = z
  .object({ ...productShape, filter, top, skip, apiVersion })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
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
    guardInput(input);
    const serialized = JSON.stringify(input) ?? "";
    if (Buffer.byteLength(serialized, "utf8") > MAX_INPUT_BYTES) {
      return errorResult(new Error(`Input exceeds the maximum size of ${MAX_INPUT_BYTES} bytes`));
    }
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    const output = await execute(parsed);
    return textResult(output === undefined ? { status: "ok" } : output);
  } catch (error) {
    return errorResult(error);
  }
}

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "product_list_by_service",
      description:
        "Lists a collection of products in the specified API Management service instance, with OData filtering and paging.",
      ...endpoint("Product_ListByService"),
      operationId: "Product_ListByService",
      inputSchema: listProductsSchema,
      handler: (input) =>
        run(listProductsSchema, input, async (p) =>
          client.listByService(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              filter: p.filter,
              top: p.top,
              skip: p.skip,
              expandGroups: p.expandGroups,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_get",
      description: "Gets the details of the product specified by its identifier.",
      ...endpoint("Product_Get"),
      operationId: "Product_Get",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (p) =>
          client.get(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_get_entity_tag",
      description: "Gets the entity state (ETag) version of the product specified by its identifier.",
      ...endpoint("Product_GetEntityTag"),
      operationId: "Product_GetEntityTag",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (p) =>
          client.getEntityTag(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_delete",
      description: "Deletes the specified product, optionally deleting its subscriptions.",
      ...endpoint("Product_Delete"),
      operationId: "Product_Delete",
      inputSchema: deleteProductSchema,
      handler: (input) =>
        run(deleteProductSchema, input, async (p) =>
          client.delete(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              ifMatch: p.ifMatch,
              deleteSubscriptions: p.deleteSubscriptions,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_update",
      description: "Updates the details of the product specified by its identifier.",
      ...endpoint("Product_Update"),
      operationId: "Product_Update",
      inputSchema: updateProductSchema,
      handler: (input) =>
        run(updateProductSchema, input, async (p) =>
          client.update(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              ifMatch: p.ifMatch,
              body: p.body as ProductUpdateParameters,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_create_or_update",
      description: "Creates or updates a product.",
      ...endpoint("Product_CreateOrUpdate"),
      operationId: "Product_CreateOrUpdate",
      inputSchema: createOrUpdateProductSchema,
      handler: (input) =>
        run(createOrUpdateProductSchema, input, async (p) =>
          client.createOrUpdate(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              ifMatch: p.ifMatch,
              body: p.body as ProductContract,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_api_list_by_product",
      description: "Lists a collection of the APIs associated with a product.",
      ...endpoint("ProductApi_ListByProduct"),
      operationId: "ProductApi_ListByProduct",
      inputSchema: listProductApisSchema,
      handler: (input) =>
        run(listProductApisSchema, input, async (p) =>
          client.listApis(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              filter: p.filter,
              top: p.top,
              skip: p.skip,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_api_create_or_update",
      description: "Adds an API to the specified product.",
      ...endpoint("ProductApi_CreateOrUpdate"),
      operationId: "ProductApi_CreateOrUpdate",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(productApiSchema, input, async (p) =>
          client.addApi(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              apiId: p.apiId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_api_check_entity_exists",
      description: "Checks that the API entity specified by identifier is associated with the product.",
      ...endpoint("ProductApi_CheckEntityExists"),
      operationId: "ProductApi_CheckEntityExists",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(productApiSchema, input, async (p) =>
          client.checkApi(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              apiId: p.apiId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_api_delete",
      description: "Deletes the specified API from the specified product.",
      ...endpoint("ProductApi_Delete"),
      operationId: "ProductApi_Delete",
      inputSchema: productApiSchema,
      handler: (input) =>
        run(productApiSchema, input, async (p) =>
          client.removeApi(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              apiId: p.apiId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_group_list_by_product",
      description: "Lists the collection of developer groups associated with the specified product.",
      ...endpoint("ProductGroup_ListByProduct"),
      operationId: "ProductGroup_ListByProduct",
      inputSchema: listProductGroupsSchema,
      handler: (input) =>
        run(listProductGroupsSchema, input, async (p) =>
          client.listGroups(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              filter: p.filter,
              top: p.top,
              skip: p.skip,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_group_create_or_update",
      description: "Adds the association between the specified developer group and the specified product.",
      ...endpoint("ProductGroup_CreateOrUpdate"),
      operationId: "ProductGroup_CreateOrUpdate",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(productGroupSchema, input, async (p) =>
          client.addGroup(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              groupId: p.groupId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_group_check_entity_exists",
      description: "Checks that the Group entity specified by identifier is associated with the product.",
      ...endpoint("ProductGroup_CheckEntityExists"),
      operationId: "ProductGroup_CheckEntityExists",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(productGroupSchema, input, async (p) =>
          client.checkGroup(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              groupId: p.groupId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_group_delete",
      description: "Deletes the association between the specified group and product.",
      ...endpoint("ProductGroup_Delete"),
      operationId: "ProductGroup_Delete",
      inputSchema: productGroupSchema,
      handler: (input) =>
        run(productGroupSchema, input, async (p) =>
          client.removeGroup(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              groupId: p.groupId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_list_by_product",
      description: "Gets the policy configuration at the product level.",
      ...endpoint("ProductPolicy_ListByProduct"),
      operationId: "ProductPolicy_ListByProduct",
      inputSchema: productSchema,
      handler: (input) =>
        run(productSchema, input, async (p) =>
          client.listPolicies(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_get",
      description: "Gets the policy configuration at the product level for the given policy identifier.",
      ...endpoint("ProductPolicy_Get"),
      operationId: "ProductPolicy_Get",
      inputSchema: productPolicySchema,
      handler: (input) =>
        run(productPolicySchema, input, async (p) =>
          client.getPolicy(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              policyId: p.policyId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_get_entity_tag",
      description: "Gets the ETag of the policy configuration at the product level.",
      ...endpoint("ProductPolicy_GetEntityTag"),
      operationId: "ProductPolicy_GetEntityTag",
      inputSchema: productPolicySchema,
      handler: (input) =>
        run(productPolicySchema, input, async (p) =>
          client.getPolicyEntityTag(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              policyId: p.policyId,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_delete",
      description: "Deletes the policy configuration at the product level.",
      ...endpoint("ProductPolicy_Delete"),
      operationId: "ProductPolicy_Delete",
      inputSchema: deleteProductPolicySchema,
      handler: (input) =>
        run(deleteProductPolicySchema, input, async (p) =>
          client.deletePolicy(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              policyId: p.policyId,
              ifMatch: p.ifMatch,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_policy_create_or_update",
      description: "Creates or updates the policy configuration for the product.",
      ...endpoint("ProductPolicy_CreateOrUpdate"),
      operationId: "ProductPolicy_CreateOrUpdate",
      inputSchema: createOrUpdateProductPolicySchema,
      handler: (input) =>
        run(createOrUpdateProductPolicySchema, input, async (p) =>
          client.createOrUpdatePolicy(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              policyId: p.policyId,
              ifMatch: p.ifMatch,
              body: p.body as PolicyContract,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "product_subscriptions_list",
      description: "Lists the collection of subscriptions to the specified product.",
      ...endpoint("ProductSubscriptions_List"),
      operationId: "ProductSubscriptions_List",
      inputSchema: listProductSubscriptionsSchema,
      handler: (input) =>
        run(listProductSubscriptionsSchema, input, async (p) =>
          client.listSubscriptions(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              productId: p.productId,
              filter: p.filter,
              top: p.top,
              skip: p.skip,
            },
            { apiVersion: p.apiVersion }
          )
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
        return {
          content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }],
          isError: true,
        };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
