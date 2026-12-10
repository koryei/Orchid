import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContentItemContract,
  type ContentItemCollection,
  type ContentTypeCollection,
  type ContentTypeContract,
  type EntityTagResult,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-15";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONTENT_TYPES_PATH = `${SERVICE_PATH}/contentTypes`;
const CONTENT_TYPE_PATH = `${CONTENT_TYPES_PATH}/{contentTypeId}`;
const CONTENT_ITEMS_PATH = `${CONTENT_TYPE_PATH}/contentItems`;
const CONTENT_ITEM_PATH = `${CONTENT_ITEMS_PATH}/{contentItemId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group.");
const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The name of the API Management service.");
const contentTypeIdSchema = z
  .string()
  .min(1)
  .describe("Content type identifier.");
const contentItemIdSchema = z
  .string()
  .min(1)
  .describe("Content item identifier.");
const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity. Not required when creating an entity.");
const ifMatchRequiredSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity. Required when deleting an entity.");
const nextLinkSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Next page link returned by a previous list call.");

const serviceScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const contentTypeScopeShape = {
  ...serviceScopeShape,
  contentTypeId: contentTypeIdSchema,
};

const contentItemScopeShape = {
  ...contentTypeScopeShape,
  contentItemId: contentItemIdSchema,
};

const contentTypeContractSchema = z
  .object({
    id: z.string().optional().describe("Resource identifier."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        id: z.string().optional().describe("Content type identifier."),
        name: z.string().optional().describe("Content type name."),
        description: z.string().optional().describe("Content type description."),
        schema: z.record(z.unknown()).optional().describe("Content type schema."),
        version: z.string().optional().describe("Content type version."),
      })
      .strict()
      .optional()
      .describe("Content type contract properties."),
  })
  .strict()
  .describe("Content type contract.");

const contentItemContractSchema = z
  .object({
    id: z.string().optional().describe("Resource identifier."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        content: z.unknown().optional().describe("Content item payload."),
      })
      .strict()
      .optional()
      .describe("Content item contract properties."),
  })
  .strict()
  .describe("Content item contract.");

const contentTypeListSchema = z
  .object({ ...serviceScopeShape, nextLink: nextLinkSchema })
  .strict();

const contentTypeGetSchema = z.object({ ...contentTypeScopeShape }).strict();

const contentTypeCreateOrUpdateSchema = z
  .object({
    ...contentTypeScopeShape,
    ifMatch: ifMatchSchema,
    body: contentTypeContractSchema,
  })
  .strict();

const contentTypeDeleteSchema = z
  .object({ ...contentTypeScopeShape, ifMatch: ifMatchRequiredSchema })
  .strict();

const contentItemListSchema = z
  .object({ ...contentTypeScopeShape, nextLink: nextLinkSchema })
  .strict();

const contentItemGetEntityTagSchema = z.object({ ...contentItemScopeShape }).strict();

const contentItemGetSchema = z.object({ ...contentItemScopeShape }).strict();

const contentItemCreateOrUpdateSchema = z
  .object({
    ...contentItemScopeShape,
    ifMatch: ifMatchSchema,
    body: contentItemContractSchema,
  })
  .strict();

const contentItemDeleteSchema = z
  .object({ ...contentItemScopeShape, ifMatch: ifMatchRequiredSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : typeof data === "string" ? data : JSON.stringify(data);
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
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
    );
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
      name: "content_type_list_by_service",
      description:
        "Returns the list of content types of an API Management service (GET contentTypes).",
      method: "GET",
      path: CONTENT_TYPES_PATH,
      operationId: "ContentType_ListByService",
      inputSchema: contentTypeListSchema,
      handler: (input) =>
        run(contentTypeListSchema, input, (parsed): Promise<ContentTypeCollection> =>
          client.contentTypeListByService(parsed, { nextLink: parsed.nextLink })
        ),
    },
    {
      name: "content_type_get",
      description: "Gets API Management content type details (GET contentTypes/{contentTypeId}).",
      method: "GET",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_Get",
      inputSchema: contentTypeGetSchema,
      handler: (input) =>
        run(contentTypeGetSchema, input, (parsed): Promise<ContentTypeContract> =>
          client.contentTypeGet(parsed)
        ),
    },
    {
      name: "content_type_create_or_update",
      description:
        "Creates or updates a content type (PUT contentTypes/{contentTypeId}).",
      method: "PUT",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_CreateOrUpdate",
      inputSchema: contentTypeCreateOrUpdateSchema,
      handler: (input) =>
        run(contentTypeCreateOrUpdateSchema, input, (parsed): Promise<ContentTypeContract> =>
          client.contentTypeCreateOrUpdate(parsed, parsed.body, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "content_type_delete",
      description: "Removes a content type (DELETE contentTypes/{contentTypeId}).",
      method: "DELETE",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_Delete",
      inputSchema: contentTypeDeleteSchema,
      handler: (input) =>
        run(contentTypeDeleteSchema, input, (parsed): Promise<void> =>
          client.contentTypeDelete(parsed, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "content_item_list_by_service",
      description:
        "Returns the list of content items of a content type (GET contentTypes/{contentTypeId}/contentItems).",
      method: "GET",
      path: CONTENT_ITEMS_PATH,
      operationId: "ContentItem_ListByService",
      inputSchema: contentItemListSchema,
      handler: (input) =>
        run(contentItemListSchema, input, (parsed): Promise<ContentItemCollection> =>
          client.contentItemListByService(parsed, { nextLink: parsed.nextLink })
        ),
    },
    {
      name: "content_item_get_entity_tag",
      description:
        "Returns the entity tag of a content item (HEAD contentTypes/{contentTypeId}/contentItems/{contentItemId}).",
      method: "HEAD",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_GetEntityTag",
      inputSchema: contentItemGetEntityTagSchema,
      handler: (input) =>
        run(contentItemGetEntityTagSchema, input, (parsed): Promise<EntityTagResult> =>
          client.contentItemGetEntityTag(parsed)
        ),
    },
    {
      name: "content_item_get",
      description:
        "Returns content item details (GET contentTypes/{contentTypeId}/contentItems/{contentItemId}).",
      method: "GET",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_Get",
      inputSchema: contentItemGetSchema,
      handler: (input) =>
        run(contentItemGetSchema, input, (parsed): Promise<ContentItemContract> =>
          client.contentItemGet(parsed)
        ),
    },
    {
      name: "content_item_create_or_update",
      description:
        "Creates a new content item (PUT contentTypes/{contentTypeId}/contentItems/{contentItemId}).",
      method: "PUT",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_CreateOrUpdate",
      inputSchema: contentItemCreateOrUpdateSchema,
      handler: (input) =>
        run(contentItemCreateOrUpdateSchema, input, (parsed): Promise<ContentItemContract> =>
          client.contentItemCreateOrUpdate(parsed, parsed.body, { ifMatch: parsed.ifMatch })
        ),
    },
    {
      name: "content_item_delete",
      description:
        "Removes a content item (DELETE contentTypes/{contentTypeId}/contentItems/{contentItemId}).",
      method: "DELETE",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_Delete",
      inputSchema: contentItemDeleteSchema,
      handler: (input) =>
        run(contentItemDeleteSchema, input, (parsed): Promise<void> =>
          client.contentItemDelete(parsed, { ifMatch: parsed.ifMatch })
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
