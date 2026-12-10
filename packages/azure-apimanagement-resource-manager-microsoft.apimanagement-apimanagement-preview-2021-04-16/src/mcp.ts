import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Collection,
  type ContentItemScope,
  type ContentTypeScope,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-16";
const SERVER_VERSION = "2021-04-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONTENT_TYPES_PATH = `${SERVICE_PATH}/contentTypes`;
const CONTENT_TYPE_PATH = `${CONTENT_TYPES_PATH}/{contentTypeId}`;
const CONTENT_ITEMS_PATH = `${CONTENT_TYPE_PATH}/contentItems`;
const CONTENT_ITEM_PATH = `${CONTENT_ITEMS_PATH}/{contentItemId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group holding the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
  apiVersion: z.string().min(1).optional().describe("Management API version override"),
};

const serviceScopeSchema = z.object(scopeShape).strict();
const contentTypeScopeSchema = z
  .object({ ...scopeShape, contentTypeId: z.string().min(1).describe("Content type identifier") })
  .strict();
const contentItemScopeSchema = z
  .object({
    ...scopeShape,
    contentTypeId: z.string().min(1).describe("Content type identifier"),
    contentItemId: z.string().min(1).describe("Content item identifier"),
  })
  .strict();
const contentTypeMutationSchema = contentTypeScopeSchema.extend({
  body: z.record(z.unknown()).optional().describe("Content type contract payload"),
  ifMatch: z.string().min(1).optional().describe("ETag precondition for updates"),
});
const contentTypeDeleteSchema = contentTypeScopeSchema.extend({
  ifMatch: z.string().min(1).describe("ETag precondition required for deletion"),
});
const contentItemMutationSchema = contentItemScopeSchema.extend({
  body: z.record(z.unknown()).optional().describe("Content item contract payload"),
  ifMatch: z.string().min(1).optional().describe("ETag precondition for updates"),
});
const contentItemDeleteSchema = contentItemScopeSchema.extend({
  ifMatch: z.string().min(1).describe("ETag precondition required for deletion"),
});

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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
      name: "content_type_list_by_service",
      description: "Lists the developer portal's content types for an API Management service.",
      method: "GET",
      path: CONTENT_TYPES_PATH,
      operationId: "ContentType_ListByService",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed): Promise<Collection> =>
          client.contentTypeListByService(parsed as ServiceScope)
        ),
    },
    {
      name: "content_type_get",
      description: "Gets the details of one developer portal content type.",
      method: "GET",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_Get",
      inputSchema: contentTypeScopeSchema,
      handler: (input) =>
        run(contentTypeScopeSchema, input, async (parsed): Promise<JsonObject> =>
          client.contentTypeGet(parsed as ContentTypeScope)
        ),
    },
    {
      name: "content_type_create_or_update",
      description: "Creates or updates a developer portal content type.",
      method: "PUT",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_CreateOrUpdate",
      inputSchema: contentTypeMutationSchema,
      handler: (input) =>
        run(contentTypeMutationSchema, input, async (parsed): Promise<JsonObject> =>
          client.contentTypeCreateOrUpdate(
            parsed as ContentTypeScope,
            parsed.body,
            parsed.ifMatch === undefined ? {} : { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "content_type_delete",
      description: "Removes a developer portal content type.",
      method: "DELETE",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_Delete",
      inputSchema: contentTypeDeleteSchema,
      handler: (input) =>
        run(contentTypeDeleteSchema, input, async (parsed): Promise<void> =>
          client.contentTypeDelete(parsed as ContentTypeScope, parsed.ifMatch)
        ),
    },
    {
      name: "content_item_list_by_service",
      description: "Lists developer portal content items of the provided content type.",
      method: "GET",
      path: CONTENT_ITEMS_PATH,
      operationId: "ContentItem_ListByService",
      inputSchema: contentTypeScopeSchema,
      handler: (input) =>
        run(contentTypeScopeSchema, input, async (parsed): Promise<Collection> =>
          client.contentItemListByService(parsed as ContentTypeScope)
        ),
    },
    {
      name: "content_item_get_entity_tag",
      description: "Reads the entity state (ETag) version of a content item.",
      method: "HEAD",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_GetEntityTag",
      inputSchema: contentItemScopeSchema,
      handler: (input) =>
        run(contentItemScopeSchema, input, async (parsed): Promise<void> =>
          client.contentItemGetEntityTag(parsed as ContentItemScope)
        ),
    },
    {
      name: "content_item_get",
      description: "Returns the developer portal content item specified by its identifier.",
      method: "GET",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_Get",
      inputSchema: contentItemScopeSchema,
      handler: (input) =>
        run(contentItemScopeSchema, input, async (parsed): Promise<JsonObject> =>
          client.contentItemGet(parsed as ContentItemScope)
        ),
    },
    {
      name: "content_item_create_or_update",
      description: "Creates or updates a developer portal content item.",
      method: "PUT",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_CreateOrUpdate",
      inputSchema: contentItemMutationSchema,
      handler: (input) =>
        run(contentItemMutationSchema, input, async (parsed): Promise<JsonObject> =>
          client.contentItemCreateOrUpdate(
            parsed as ContentItemScope,
            parsed.body,
            parsed.ifMatch === undefined ? {} : { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "content_item_delete",
      description: "Removes the specified developer portal content item.",
      method: "DELETE",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_Delete",
      inputSchema: contentItemDeleteSchema,
      handler: (input) =>
        run(contentItemDeleteSchema, input, async (parsed): Promise<void> =>
          client.contentItemDelete(parsed as ContentItemScope, parsed.ifMatch)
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
