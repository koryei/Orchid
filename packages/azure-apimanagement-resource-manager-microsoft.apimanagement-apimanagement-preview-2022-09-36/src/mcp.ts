import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-36";
const SERVER_VERSION = "0.0.1";

const TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAG_PATH = `${TAGS_PATH}/{tagId}`;
const API_LINKS_PATH = `${TAG_PATH}/apiLinks`;
const API_LINK_PATH = `${API_LINKS_PATH}/{apiLinkId}`;
const OPERATION_LINKS_PATH = `${TAG_PATH}/operationLinks`;
const OPERATION_LINK_PATH = `${OPERATION_LINKS_PATH}/{operationLinkId}`;
const PRODUCT_LINKS_PATH = `${TAG_PATH}/productLinks`;
const PRODUCT_LINK_PATH = `${PRODUCT_LINKS_PATH}/{productLinkId}`;

const id = z.string().min(1);
const paging = {
  filter: z.string().min(1).optional().describe("OData $filter expression"),
  top: z.number().int().positive().optional().describe("OData $top page size"),
  skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
};
const scopeShape = { subscriptionId: id, resourceGroupName: id, serviceName: id };
const tagShape = { ...scopeShape, tagId: id };
const ifMatch = z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)");
const requiredIfMatch = z.string().min(1).describe("ETag for optimistic concurrency (If-Match)");
const tagBody = z
  .object({ properties: z.object({ displayName: z.string().min(1).optional() }).strict().optional() })
  .strict();

const listTagsSchema = z
  .object({ ...scopeShape, ...paging, scope: z.string().min(1).optional() })
  .strict();
const tagRefSchema = z.object({ ...tagShape }).strict();
const tagWriteSchema = z.object({ ...tagShape, body: tagBody, ifMatch }).strict();
const tagUpdateSchema = z.object({ ...tagShape, body: tagBody, ifMatch: requiredIfMatch }).strict();
const tagDeleteSchema = z.object({ ...tagShape, ifMatch: requiredIfMatch }).strict();
const linkListSchema = z.object({ ...tagShape, ...paging }).strict();
const apiLinkRefSchema = z.object({ ...tagShape, apiLinkId: id }).strict();
const operationLinkRefSchema = z.object({ ...tagShape, operationLinkId: id }).strict();
const productLinkRefSchema = z.object({ ...tagShape, productLinkId: id }).strict();
const apiLinkWriteSchema = z
  .object({ ...tagShape, apiLinkId: id, body: z.object({ properties: z.object({ apiId: id }).strict() }).strict() })
  .strict();
const operationLinkWriteSchema = z
  .object({
    ...tagShape,
    operationLinkId: id,
    body: z.object({ properties: z.object({ operationId: id }).strict() }).strict(),
  })
  .strict();
const productLinkWriteSchema = z
  .object({
    ...tagShape,
    productLinkId: id,
    body: z.object({ properties: z.object({ productId: id }).strict() }).strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tag_list_by_service",
      description: "Lists a collection of tags defined within a service instance (GET /tags).",
      method: "GET",
      path: TAGS_PATH,
      operationId: "Tag_ListByService",
      inputSchema: listTagsSchema,
      handler: (input) =>
        run(listTagsSchema, input, async (parsed) => {
          const { filter, top, skip, scope, ...service } = parsed;
          return client.listTags({ ...service, filter, top, skip, scope });
        }),
    },
    {
      name: "tag_get_entity_state",
      description: "Gets the entity state version (ETag) of a tag (HEAD /tags/{tagId}).",
      method: "HEAD",
      path: TAG_PATH,
      operationId: "Tag_GetEntityState",
      inputSchema: tagRefSchema,
      handler: (input) => run(tagRefSchema, input, async (parsed) => client.getTagEntityState(parsed)),
    },
    {
      name: "tag_get",
      description: "Gets the details of the tag specified by its identifier (GET /tags/{tagId}).",
      method: "GET",
      path: TAG_PATH,
      operationId: "Tag_Get",
      inputSchema: tagRefSchema,
      handler: (input) => run(tagRefSchema, input, async (parsed) => client.getTag(parsed)),
    },
    {
      name: "tag_create_or_update",
      description: "Creates or updates a tag (PUT /tags/{tagId}).",
      method: "PUT",
      path: TAG_PATH,
      operationId: "Tag_CreateOrUpdate",
      inputSchema: tagWriteSchema,
      handler: (input) => run(tagWriteSchema, input, async (parsed) => client.createOrUpdateTag(parsed)),
    },
    {
      name: "tag_update",
      description: "Updates the details of a tag (PATCH /tags/{tagId}).",
      method: "PATCH",
      path: TAG_PATH,
      operationId: "Tag_Update",
      inputSchema: tagUpdateSchema,
      handler: (input) => run(tagUpdateSchema, input, async (parsed) => client.updateTag(parsed)),
    },
    {
      name: "tag_delete",
      description: "Deletes a specific tag of the service instance (DELETE /tags/{tagId}).",
      method: "DELETE",
      path: TAG_PATH,
      operationId: "Tag_Delete",
      inputSchema: tagDeleteSchema,
      handler: (input) =>
        run(tagDeleteSchema, input, async (parsed) => {
          await client.deleteTag(parsed);
          return "Tag deleted";
        }),
    },
    {
      name: "tag_api_link_list",
      description: "Lists the API links associated with a tag (GET /tags/{tagId}/apiLinks).",
      method: "GET",
      path: API_LINKS_PATH,
      operationId: "TagApiLink_ListByProduct",
      inputSchema: linkListSchema,
      handler: (input) =>
        run(linkListSchema, input, async (parsed) => {
          const { filter, top, skip, ...tag } = parsed;
          return client.listTagApiLinks({ ...tag, filter, top, skip });
        }),
    },
    {
      name: "tag_api_link_get",
      description: "Gets the API link for the tag (GET /tags/{tagId}/apiLinks/{apiLinkId}).",
      method: "GET",
      path: API_LINK_PATH,
      operationId: "TagApiLink_Get",
      inputSchema: apiLinkRefSchema,
      handler: (input) => run(apiLinkRefSchema, input, async (parsed) => client.getTagApiLink(parsed)),
    },
    {
      name: "tag_api_link_create_or_update",
      description: "Adds an API to the specified tag via link (PUT /tags/{tagId}/apiLinks/{apiLinkId}).",
      method: "PUT",
      path: API_LINK_PATH,
      operationId: "TagApiLink_CreateOrUpdate",
      inputSchema: apiLinkWriteSchema,
      handler: (input) => run(apiLinkWriteSchema, input, async (parsed) => client.createOrUpdateTagApiLink(parsed)),
    },
    {
      name: "tag_api_link_delete",
      description: "Deletes the specified API from the tag (DELETE /tags/{tagId}/apiLinks/{apiLinkId}).",
      method: "DELETE",
      path: API_LINK_PATH,
      operationId: "TagApiLink_Delete",
      inputSchema: apiLinkRefSchema,
      handler: (input) =>
        run(apiLinkRefSchema, input, async (parsed) => {
          await client.deleteTagApiLink(parsed);
          return "API link deleted";
        }),
    },
    {
      name: "tag_operation_link_list",
      description: "Lists the operation links associated with a tag (GET /tags/{tagId}/operationLinks).",
      method: "GET",
      path: OPERATION_LINKS_PATH,
      operationId: "TagOperationLink_ListByProduct",
      inputSchema: linkListSchema,
      handler: (input) =>
        run(linkListSchema, input, async (parsed) => {
          const { filter, top, skip, ...tag } = parsed;
          return client.listTagOperationLinks({ ...tag, filter, top, skip });
        }),
    },
    {
      name: "tag_operation_link_get",
      description: "Gets the operation link for the tag (GET /tags/{tagId}/operationLinks/{operationLinkId}).",
      method: "GET",
      path: OPERATION_LINK_PATH,
      operationId: "TagOperationLink_Get",
      inputSchema: operationLinkRefSchema,
      handler: (input) =>
        run(operationLinkRefSchema, input, async (parsed) => client.getTagOperationLink(parsed)),
    },
    {
      name: "tag_operation_link_create_or_update",
      description:
        "Adds an operation to the specified tag via link (PUT /tags/{tagId}/operationLinks/{operationLinkId}).",
      method: "PUT",
      path: OPERATION_LINK_PATH,
      operationId: "TagOperationLink_CreateOrUpdate",
      inputSchema: operationLinkWriteSchema,
      handler: (input) =>
        run(operationLinkWriteSchema, input, async (parsed) => client.createOrUpdateTagOperationLink(parsed)),
    },
    {
      name: "tag_operation_link_delete",
      description:
        "Deletes the specified operation from the tag (DELETE /tags/{tagId}/operationLinks/{operationLinkId}).",
      method: "DELETE",
      path: OPERATION_LINK_PATH,
      operationId: "TagOperationLink_Delete",
      inputSchema: operationLinkRefSchema,
      handler: (input) =>
        run(operationLinkRefSchema, input, async (parsed) => {
          await client.deleteTagOperationLink(parsed);
          return "Operation link deleted";
        }),
    },
    {
      name: "tag_product_link_list",
      description: "Lists the product links associated with a tag (GET /tags/{tagId}/productLinks).",
      method: "GET",
      path: PRODUCT_LINKS_PATH,
      operationId: "TagProductLink_ListByProduct",
      inputSchema: linkListSchema,
      handler: (input) =>
        run(linkListSchema, input, async (parsed) => {
          const { filter, top, skip, ...tag } = parsed;
          return client.listTagProductLinks({ ...tag, filter, top, skip });
        }),
    },
    {
      name: "tag_product_link_get",
      description: "Gets the product link for the tag (GET /tags/{tagId}/productLinks/{productLinkId}).",
      method: "GET",
      path: PRODUCT_LINK_PATH,
      operationId: "TagProductLink_Get",
      inputSchema: productLinkRefSchema,
      handler: (input) => run(productLinkRefSchema, input, async (parsed) => client.getTagProductLink(parsed)),
    },
    {
      name: "tag_product_link_create_or_update",
      description:
        "Adds a product to the specified tag via link (PUT /tags/{tagId}/productLinks/{productLinkId}).",
      method: "PUT",
      path: PRODUCT_LINK_PATH,
      operationId: "TagProductLink_CreateOrUpdate",
      inputSchema: productLinkWriteSchema,
      handler: (input) =>
        run(productLinkWriteSchema, input, async (parsed) => client.createOrUpdateTagProductLink(parsed)),
    },
    {
      name: "tag_product_link_delete",
      description: "Deletes the specified product from the tag (DELETE /tags/{tagId}/productLinks/{productLinkId}).",
      method: "DELETE",
      path: PRODUCT_LINK_PATH,
      operationId: "TagProductLink_Delete",
      inputSchema: productLinkRefSchema,
      handler: (input) =>
        run(productLinkRefSchema, input, async (parsed) => {
          await client.deleteTagProductLink(parsed);
          return "Product link deleted";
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
