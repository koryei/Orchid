import { z } from "zod";
import {
  ApiError,
  ApiManagementClient,
  type ClientOptions,
  type ContentItemContract,
  type ContentTypeContract,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-15";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONTENT_TYPE_PATH = `${SERVICE_PATH}/contentTypes`;
const CONTENT_ITEM_PATH = `${CONTENT_TYPE_PATH}/{contentTypeId}/contentItems`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const contentTypeShape = {
  ...scopeShape,
  contentTypeId: z.string().min(1).describe("Content type identifier, built-in ones start with `page`"),
};

const contentItemShape = {
  ...contentTypeShape,
  contentItemId: z.string().min(1).describe("Content item identifier within the content type"),
};

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.string(), z.unknown());

const contentTypeContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: jsonObjectSchema.optional(),
  })
  .passthrough();

const contentItemContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: jsonObjectSchema.optional(),
  })
  .passthrough();

const listContentTypesSchema = z.object(scopeShape).strict();
const getContentTypeSchema = z.object(contentTypeShape).strict();
const createContentTypeSchema = z
  .object({
    ...contentTypeShape,
    ifMatch: z.string().min(1).optional().describe("Optional entity tag for a conditional update"),
    body: contentTypeContractSchema.describe("Content type contract payload"),
  })
  .strict();
const deleteContentTypeSchema = z
  .object({
    ...contentTypeShape,
    ifMatch: z.string().min(1).describe("Required entity tag of the content type to delete"),
  })
  .strict();
const listContentItemsSchema = z.object(contentTypeShape).strict();
const contentItemSchema = z.object(contentItemShape).strict();
const createContentItemSchema = z
  .object({
    ...contentItemShape,
    ifMatch: z.string().min(1).optional().describe("Optional entity tag for a conditional update"),
    body: contentItemContractSchema.describe("Content item contract payload"),
  })
  .strict();
const deleteContentItemSchema = z
  .object({
    ...contentItemShape,
    ifMatch: z.string().min(1).describe("Required entity tag of the content item to delete"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return [
    {
      name: "content_type_list_by_service",
      description: "Lists the developer portal's content types of an API Management service (GET contentTypes).",
      method: "GET",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_ListByService",
      inputSchema: listContentTypesSchema,
      handler: (input) =>
        run(listContentTypesSchema, input, async (parsed) => client.listContentTypes(parsed)),
    },
    {
      name: "content_type_get",
      description: "Gets the details of one developer portal content type (GET contentTypes/{contentTypeId}).",
      method: "GET",
      path: `${CONTENT_TYPE_PATH}/{contentTypeId}`,
      operationId: "ContentType_Get",
      inputSchema: getContentTypeSchema,
      handler: (input) => run(getContentTypeSchema, input, async (parsed) => client.getContentType(parsed)),
    },
    {
      name: "content_type_create_or_update",
      description:
        "Creates or updates a developer portal content type; custom identifiers need the `c-` prefix (PUT contentTypes/{contentTypeId}).",
      method: "PUT",
      path: `${CONTENT_TYPE_PATH}/{contentTypeId}`,
      operationId: "ContentType_CreateOrUpdate",
      inputSchema: createContentTypeSchema,
      handler: (input) =>
        run(createContentTypeSchema, input, async (parsed): Promise<ContentTypeContract> => {
          const result = await client.createOrUpdateContentType(parsed, parsed.body, { ifMatch: parsed.ifMatch });
          return result.data;
        }),
    },
    {
      name: "content_type_delete",
      description: "Removes a developer portal content type (DELETE contentTypes/{contentTypeId}).",
      method: "DELETE",
      path: `${CONTENT_TYPE_PATH}/{contentTypeId}`,
      operationId: "ContentType_Delete",
      inputSchema: deleteContentTypeSchema,
      handler: (input) =>
        run(deleteContentTypeSchema, input, async (parsed): Promise<string> => {
          await client.deleteContentType(parsed, parsed.ifMatch);
          return `deleted content type ${parsed.contentTypeId}`;
        }),
    },
    {
      name: "content_item_list_by_service",
      description: "Lists the content items of a content type (GET contentTypes/{contentTypeId}/contentItems).",
      method: "GET",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_ListByService",
      inputSchema: listContentItemsSchema,
      handler: (input) => run(listContentItemsSchema, input, async (parsed) => client.listContentItems(parsed)),
    },
    {
      name: "content_item_get_entity_tag",
      description: "Returns the ETag of a content item (HEAD contentItems/{contentItemId}).",
      method: "HEAD",
      path: `${CONTENT_ITEM_PATH}/{contentItemId}`,
      operationId: "ContentItem_GetEntityTag",
      inputSchema: contentItemSchema,
      handler: (input) =>
        run(contentItemSchema, input, async (parsed) => ({ etag: await client.getContentItemEntityTag(parsed) })),
    },
    {
      name: "content_item_get",
      description: "Returns one developer portal content item (GET contentItems/{contentItemId}).",
      method: "GET",
      path: `${CONTENT_ITEM_PATH}/{contentItemId}`,
      operationId: "ContentItem_Get",
      inputSchema: contentItemSchema,
      handler: (input) => run(contentItemSchema, input, async (parsed) => client.getContentItem(parsed)),
    },
    {
      name: "content_item_create_or_update",
      description: "Creates or updates a developer portal content item (PUT contentItems/{contentItemId}).",
      method: "PUT",
      path: `${CONTENT_ITEM_PATH}/{contentItemId}`,
      operationId: "ContentItem_CreateOrUpdate",
      inputSchema: createContentItemSchema,
      handler: (input) =>
        run(createContentItemSchema, input, async (parsed): Promise<ContentItemContract> => {
          const result = await client.createOrUpdateContentItem(parsed, parsed.body, { ifMatch: parsed.ifMatch });
          return result.data;
        }),
    },
    {
      name: "content_item_delete",
      description: "Removes a developer portal content item (DELETE contentItems/{contentItemId}).",
      method: "DELETE",
      path: `${CONTENT_ITEM_PATH}/{contentItemId}`,
      operationId: "ContentItem_Delete",
      inputSchema: deleteContentItemSchema,
      handler: (input) =>
        run(deleteContentItemSchema, input, async (parsed): Promise<string> => {
          await client.deleteContentItem(parsed, parsed.ifMatch);
          return `deleted content item ${parsed.contentItemId}`;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());

export type { ClientOptions };
