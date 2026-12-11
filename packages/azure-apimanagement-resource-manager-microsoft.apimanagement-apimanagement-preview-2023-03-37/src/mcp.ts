import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ListOptions, type Scope } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure API Management Tag API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-37";
const SERVER_VERSION = "2023-03-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TAGS_PATH = `${SERVICE_PATH}/tags`;
const TAG_PATH = `${TAGS_PATH}/{tagId}`;
const API_LINKS_PATH = `${TAG_PATH}/apiLinks`;
const API_LINK_PATH = `${API_LINKS_PATH}/{apiLinkId}`;
const OPERATION_LINKS_PATH = `${TAG_PATH}/operationLinks`;
const OPERATION_LINK_PATH = `${OPERATION_LINKS_PATH}/{operationLinkId}`;
const PRODUCT_LINKS_PATH = `${TAG_PATH}/productLinks`;
const PRODUCT_LINK_PATH = `${PRODUCT_LINKS_PATH}/{productLinkId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const tagIdShape = { ...scopeShape, tagId: z.string().min(1).describe("Tag identifier") };

const listShape = {
  ...tagIdShape,
  filter: z.string().min(1).optional().describe("OData $filter expression"),
  top: z.number().int().positive().optional().describe("OData $top page size"),
  skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
};

const tagListSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
    queryScope: z
      .string()
      .min(1)
      .optional()
      .describe("Scope like 'apis', 'products' or 'apis/{apiId}'"),
  })
  .strict();

const tagIdSchema = z.object(tagIdShape).strict();

const tagPutSchema = z
  .object({
    ...tagIdShape,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
    displayName: z.string().min(1).describe("Display name of the tag"),
  })
  .strict();

const tagPatchSchema = z
  .object({
    ...tagIdShape,
    ifMatch: z.string().min(1).describe("ETag of the entity to update (required)"),
    displayName: z.string().min(1).describe("Display name of the tag"),
  })
  .strict();

const tagDeleteSchema = z
  .object({
    ...tagIdShape,
    ifMatch: z.string().min(1).describe("ETag of the entity to delete (required)"),
  })
  .strict();

const linkListSchema = z.object(listShape).strict();

const apiLinkGetSchema = z
  .object({
    ...tagIdShape,
    apiLinkId: z.string().min(1).describe("API link identifier"),
  })
  .strict();

const apiLinkPutSchema = z
  .object({
    ...tagIdShape,
    apiLinkId: z.string().min(1).describe("API link identifier"),
    apiId: z.string().min(1).describe("API resource identifier"),
  })
  .strict();

const operationLinkGetSchema = z
  .object({
    ...tagIdShape,
    operationLinkId: z.string().min(1).describe("Operation link identifier"),
  })
  .strict();

const operationLinkPutSchema = z
  .object({
    ...tagIdShape,
    operationLinkId: z.string().min(1).describe("Operation link identifier"),
    operationId: z.string().min(1).describe("Operation resource identifier"),
  })
  .strict();

const productLinkGetSchema = z
  .object({
    ...tagIdShape,
    productLinkId: z.string().min(1).describe("Product link identifier"),
  })
  .strict();

const productLinkPutSchema = z
  .object({
    ...tagIdShape,
    productLinkId: z.string().min(1).describe("Product link identifier"),
    productId: z.string().min(1).describe("Product resource identifier"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

interface Paging {
  filter?: string;
  top?: number;
  skip?: number;
}

function scopeOf(parsed: { subscriptionId: string; resourceGroupName: string; serviceName: string }): Scope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function listOptions(parsed: Paging): ListOptions {
  const paging: Paging = {};
  if (parsed.filter !== undefined) {
    paging.filter = parsed.filter;
  }
  if (parsed.top !== undefined) {
    paging.top = parsed.top;
  }
  if (parsed.skip !== undefined) {
    paging.skip = parsed.skip;
  }
  return paging;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tag_list_by_service",
      description: "Lists a collection of tags defined within a service instance from GET /tags.",
      method: "GET",
      path: TAGS_PATH,
      operationId: "Tag_ListByService",
      inputSchema: tagListSchema,
      handler: (input) =>
        run(tagListSchema, input, (parsed) =>
          client.tagListByService(scopeOf(parsed), { ...listOptions(parsed), scope: parsed.queryScope })
        ),
    },
    {
      name: "tag_get_entity_state",
      description: "Gets the entity state version (ETag) of a tag from HEAD /tags/{tagId}.",
      method: "HEAD",
      path: TAG_PATH,
      operationId: "Tag_GetEntityState",
      inputSchema: tagIdSchema,
      handler: (input) =>
        run(tagIdSchema, input, async (parsed) => {
          const etag = await client.tagGetEntityState(scopeOf(parsed), parsed.tagId);
          return { etag: etag ?? null };
        }),
    },
    {
      name: "tag_get",
      description: "Gets the details of a tag from GET /tags/{tagId}.",
      method: "GET",
      path: TAG_PATH,
      operationId: "Tag_Get",
      inputSchema: tagIdSchema,
      handler: (input) =>
        run(tagIdSchema, input, (parsed) => client.tagGet(scopeOf(parsed), parsed.tagId)),
    },
    {
      name: "tag_create_or_update",
      description: "Creates or updates a tag from PUT /tags/{tagId}.",
      method: "PUT",
      path: TAG_PATH,
      operationId: "Tag_CreateOrUpdate",
      inputSchema: tagPutSchema,
      handler: (input) =>
        run(tagPutSchema, input, (parsed) =>
          client.tagCreateOrUpdate(
            scopeOf(parsed),
            parsed.tagId,
            { properties: { displayName: parsed.displayName } },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "tag_update",
      description: "Updates the details of a tag from PATCH /tags/{tagId}.",
      method: "PATCH",
      path: TAG_PATH,
      operationId: "Tag_Update",
      inputSchema: tagPatchSchema,
      handler: (input) =>
        run(tagPatchSchema, input, (parsed) =>
          client.tagUpdate(
            scopeOf(parsed),
            parsed.tagId,
            { properties: { displayName: parsed.displayName } },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "tag_delete",
      description: "Deletes a specific tag from DELETE /tags/{tagId}.",
      method: "DELETE",
      path: TAG_PATH,
      operationId: "Tag_Delete",
      inputSchema: tagDeleteSchema,
      handler: (input) =>
        run(tagDeleteSchema, input, async (parsed) => {
          await client.tagDelete(scopeOf(parsed), parsed.tagId, { ifMatch: parsed.ifMatch });
          return { deleted: true };
        }),
    },
    {
      name: "tag_api_link_list_by_product",
      description: "Lists API links associated with a tag from GET /tags/{tagId}/apiLinks.",
      method: "GET",
      path: API_LINKS_PATH,
      operationId: "TagApiLink_ListByProduct",
      inputSchema: linkListSchema,
      handler: (input) =>
        run(linkListSchema, input, (parsed) =>
          client.tagApiLinkListByProduct(scopeOf(parsed), parsed.tagId, listOptions(parsed))
        ),
    },
    {
      name: "tag_api_link_get",
      description: "Gets the API link for a tag from GET /tags/{tagId}/apiLinks/{apiLinkId}.",
      method: "GET",
      path: API_LINK_PATH,
      operationId: "TagApiLink_Get",
      inputSchema: apiLinkGetSchema,
      handler: (input) =>
        run(apiLinkGetSchema, input, (parsed) =>
          client.tagApiLinkGet(scopeOf(parsed), parsed.tagId, parsed.apiLinkId)
        ),
    },
    {
      name: "tag_api_link_create_or_update",
      description: "Adds an API to a tag via link from PUT /tags/{tagId}/apiLinks/{apiLinkId}.",
      method: "PUT",
      path: API_LINK_PATH,
      operationId: "TagApiLink_CreateOrUpdate",
      inputSchema: apiLinkPutSchema,
      handler: (input) =>
        run(apiLinkPutSchema, input, (parsed) =>
          client.tagApiLinkCreateOrUpdate(scopeOf(parsed), parsed.tagId, parsed.apiLinkId, {
            properties: { apiId: parsed.apiId },
          })
        ),
    },
    {
      name: "tag_api_link_delete",
      description: "Deletes an API from a tag from DELETE /tags/{tagId}/apiLinks/{apiLinkId}.",
      method: "DELETE",
      path: API_LINK_PATH,
      operationId: "TagApiLink_Delete",
      inputSchema: apiLinkGetSchema,
      handler: (input) =>
        run(apiLinkGetSchema, input, async (parsed) => {
          await client.tagApiLinkDelete(scopeOf(parsed), parsed.tagId, parsed.apiLinkId);
          return { deleted: true };
        }),
    },
    {
      name: "tag_operation_link_list_by_product",
      description: "Lists operation links of a tag from GET /tags/{tagId}/operationLinks.",
      method: "GET",
      path: OPERATION_LINKS_PATH,
      operationId: "TagOperationLink_ListByProduct",
      inputSchema: linkListSchema,
      handler: (input) =>
        run(linkListSchema, input, (parsed) =>
          client.tagOperationLinkListByProduct(scopeOf(parsed), parsed.tagId, listOptions(parsed))
        ),
    },
    {
      name: "tag_operation_link_get",
      description: "Gets an operation link from GET /tags/{tagId}/operationLinks/{operationLinkId}.",
      method: "GET",
      path: OPERATION_LINK_PATH,
      operationId: "TagOperationLink_Get",
      inputSchema: operationLinkGetSchema,
      handler: (input) =>
        run(operationLinkGetSchema, input, (parsed) =>
          client.tagOperationLinkGet(scopeOf(parsed), parsed.tagId, parsed.operationLinkId)
        ),
    },
    {
      name: "tag_operation_link_create_or_update",
      description:
        "Adds an operation to a tag via link from PUT /tags/{tagId}/operationLinks/{operationLinkId}.",
      method: "PUT",
      path: OPERATION_LINK_PATH,
      operationId: "TagOperationLink_CreateOrUpdate",
      inputSchema: operationLinkPutSchema,
      handler: (input) =>
        run(operationLinkPutSchema, input, (parsed) =>
          client.tagOperationLinkCreateOrUpdate(scopeOf(parsed), parsed.tagId, parsed.operationLinkId, {
            properties: { operationId: parsed.operationId },
          })
        ),
    },
    {
      name: "tag_operation_link_delete",
      description:
        "Deletes an operation from a tag from DELETE /tags/{tagId}/operationLinks/{operationLinkId}.",
      method: "DELETE",
      path: OPERATION_LINK_PATH,
      operationId: "TagOperationLink_Delete",
      inputSchema: operationLinkGetSchema,
      handler: (input) =>
        run(operationLinkGetSchema, input, async (parsed) => {
          await client.tagOperationLinkDelete(scopeOf(parsed), parsed.tagId, parsed.operationLinkId);
          return { deleted: true };
        }),
    },
    {
      name: "tag_product_link_list_by_product",
      description: "Lists product links of a tag from GET /tags/{tagId}/productLinks.",
      method: "GET",
      path: PRODUCT_LINKS_PATH,
      operationId: "TagProductLink_ListByProduct",
      inputSchema: linkListSchema,
      handler: (input) =>
        run(linkListSchema, input, (parsed) =>
          client.tagProductLinkListByProduct(scopeOf(parsed), parsed.tagId, listOptions(parsed))
        ),
    },
    {
      name: "tag_product_link_get",
      description: "Gets a product link from GET /tags/{tagId}/productLinks/{productLinkId}.",
      method: "GET",
      path: PRODUCT_LINK_PATH,
      operationId: "TagProductLink_Get",
      inputSchema: productLinkGetSchema,
      handler: (input) =>
        run(productLinkGetSchema, input, (parsed) =>
          client.tagProductLinkGet(scopeOf(parsed), parsed.tagId, parsed.productLinkId)
        ),
    },
    {
      name: "tag_product_link_create_or_update",
      description: "Adds a product to a tag via link from PUT /tags/{tagId}/productLinks/{productLinkId}.",
      method: "PUT",
      path: PRODUCT_LINK_PATH,
      operationId: "TagProductLink_CreateOrUpdate",
      inputSchema: productLinkPutSchema,
      handler: (input) =>
        run(productLinkPutSchema, input, (parsed) =>
          client.tagProductLinkCreateOrUpdate(scopeOf(parsed), parsed.tagId, parsed.productLinkId, {
            properties: { productId: parsed.productId },
          })
        ),
    },
    {
      name: "tag_product_link_delete",
      description: "Deletes a product from a tag from DELETE /tags/{tagId}/productLinks/{productLinkId}.",
      method: "DELETE",
      path: PRODUCT_LINK_PATH,
      operationId: "TagProductLink_Delete",
      inputSchema: productLinkGetSchema,
      handler: (input) =>
        run(productLinkGetSchema, input, async (parsed) => {
          await client.tagProductLinkDelete(scopeOf(parsed), parsed.tagId, parsed.productLinkId);
          return { deleted: true };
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
