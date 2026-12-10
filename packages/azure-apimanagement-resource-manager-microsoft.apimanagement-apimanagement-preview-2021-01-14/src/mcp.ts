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

/** Semantic MCP server exposing every operation of the Azure API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-14";
const SERVER_VERSION = "2021-01-01-preview";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONTENT_TYPE_PATH = `${SERVICE_ROOT}/contentTypes/{contentTypeId}`;
const CONTENT_ITEM_PATH = `${CONTENT_TYPE_PATH}/contentItems/{contentItemId}`;

const subscriptionIdSchema = z.string().min(1).describe("Azure subscription identifier (GUID)");
const resourceGroupNameSchema = z.string().min(1).describe("Azure resource group name");
const serviceNameSchema = z.string().min(1).describe("API Management service name");
const contentTypeIdSchema = z.string().min(1).describe("Developer portal content type identifier");
const contentItemIdSchema = z.string().min(1).describe("Developer portal content item identifier");
const etagSchema = z.string().min(1).describe("Entity tag used for optimistic concurrency (If-Match)");

const scopeSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const contractSchema = z
  .object({
    id: z.string().optional().describe("Resource identifier"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: z.record(z.unknown()).optional().describe("Resource-specific properties"),
  })
  .strict();

const listContentTypesSchema = z.object({ ...scopeSchema }).strict();
const getContentTypeSchema = z
  .object({ ...scopeSchema, contentTypeId: contentTypeIdSchema })
  .strict();
const putContentTypeSchema = z
  .object({
    ...scopeSchema,
    contentTypeId: contentTypeIdSchema,
    body: contractSchema.describe("Content type contract to create or update"),
    etag: etagSchema.optional(),
  })
  .strict();
const deleteContentTypeSchema = z
  .object({ ...scopeSchema, contentTypeId: contentTypeIdSchema, etag: etagSchema })
  .strict();
const listContentItemsSchema = z
  .object({ ...scopeSchema, contentTypeId: contentTypeIdSchema })
  .strict();
const contentItemSchema = z
  .object({ ...scopeSchema, contentTypeId: contentTypeIdSchema, contentItemId: contentItemIdSchema })
  .strict();
const putContentItemSchema = z
  .object({
    ...scopeSchema,
    contentTypeId: contentTypeIdSchema,
    contentItemId: contentItemIdSchema,
    body: contractSchema.describe("Content item contract to create or update"),
    etag: etagSchema.optional(),
  })
  .strict();
const deleteContentItemSchema = z
  .object({
    ...scopeSchema,
    contentTypeId: contentTypeIdSchema,
    contentItemId: contentItemIdSchema,
    etag: etagSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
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
      description:
        "Lists the developer portal's content types for an API Management service. Content types describe content items' properties, validation rules and constraints.",
      method: "GET",
      path: `${SERVICE_ROOT}/contentTypes`,
      operationId: "ContentType_ListByService",
      inputSchema: listContentTypesSchema,
      handler: (input) =>
        run(listContentTypesSchema, input, async (parsed) => client.contentTypeListByService(parsed)),
    },
    {
      name: "content_type_get",
      description: "Gets the details of a single developer portal content type.",
      method: "GET",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_Get",
      inputSchema: getContentTypeSchema,
      handler: (input) =>
        run(getContentTypeSchema, input, async (parsed) => client.contentTypeGet(parsed)),
    },
    {
      name: "content_type_create_or_update",
      description:
        "Creates or updates a developer portal content type. Custom content type identifiers must start with the `c-` prefix; built-in content types cannot be modified.",
      method: "PUT",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_CreateOrUpdate",
      inputSchema: putContentTypeSchema,
      handler: (input) =>
        run(putContentTypeSchema, input, async (parsed) =>
          client.contentTypeCreateOrUpdate(
            { ...parsed, contentTypeId: parsed.contentTypeId },
            parsed.body,
            parsed.etag
          )
        ),
    },
    {
      name: "content_type_delete",
      description:
        "Removes a developer portal content type. Built-in content types (identifiers starting with `c-`) cannot be removed. Requires an If-Match entity tag.",
      method: "DELETE",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_Delete",
      inputSchema: deleteContentTypeSchema,
      handler: (input) =>
        run(deleteContentTypeSchema, input, async (parsed) => {
          await client.contentTypeDelete(parsed, parsed.etag);
          return { deleted: true, contentTypeId: parsed.contentTypeId };
        }),
    },
    {
      name: "content_item_list_by_service",
      description: "Lists developer portal content items belonging to the provided content type.",
      method: "GET",
      path: `${CONTENT_TYPE_PATH}/contentItems`,
      operationId: "ContentItem_ListByService",
      inputSchema: listContentItemsSchema,
      handler: (input) =>
        run(listContentItemsSchema, input, async (parsed) => client.contentItemListByService(parsed)),
    },
    {
      name: "content_item_get_entity_tag",
      description:
        "Returns the entity state (ETag) version of a developer portal content item via a HEAD request.",
      method: "HEAD",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_GetEntityTag",
      inputSchema: contentItemSchema,
      handler: (input) =>
        run(contentItemSchema, input, async (parsed) => ({
          etag: await client.contentItemGetEntityTag(parsed),
        })),
    },
    {
      name: "content_item_get",
      description: "Returns a developer portal content item specified by its identifier.",
      method: "GET",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_Get",
      inputSchema: contentItemSchema,
      handler: (input) =>
        run(contentItemSchema, input, async (parsed) => client.contentItemGet(parsed)),
    },
    {
      name: "content_item_create_or_update",
      description: "Creates or updates a developer portal content item of the provided content type.",
      method: "PUT",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_CreateOrUpdate",
      inputSchema: putContentItemSchema,
      handler: (input) =>
        run(putContentItemSchema, input, async (parsed) =>
          client.contentItemCreateOrUpdate(parsed, parsed.body, parsed.etag)
        ),
    },
    {
      name: "content_item_delete",
      description:
        "Removes a developer portal content item. Requires an If-Match entity tag for optimistic concurrency.",
      method: "DELETE",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_Delete",
      inputSchema: deleteContentItemSchema,
      handler: (input) =>
        run(deleteContentItemSchema, input, async (parsed) => {
          await client.contentItemDelete(parsed, parsed.etag);
          return { deleted: true, contentItemId: parsed.contentItemId };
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
