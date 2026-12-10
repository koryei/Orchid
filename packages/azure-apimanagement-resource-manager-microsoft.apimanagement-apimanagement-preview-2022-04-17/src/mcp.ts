import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContentItemContract,
  type ContentItemParams,
  type ContentTypeContract,
  type ContentTypeParams,
  type RequestOptions,
  type ServiceParams,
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

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-17";
const SERVER_VERSION = "2022-04-01-preview";

const serviceFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const contentTypeFields = {
  ...serviceFields,
  contentTypeId: z.string().min(1).describe("Developer portal content type identifier"),
};

const contentItemFields = {
  ...contentTypeFields,
  contentItemId: z.string().min(1).describe("Developer portal content item identifier"),
};

const contentTypePropertiesSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    description: z.string().optional(),
    schema: z.record(z.unknown()).optional(),
    version: z.string().optional(),
  })
  .strict();

const contentTypeContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: contentTypePropertiesSchema.optional(),
  })
  .strict();

const contentItemPropertiesSchema = z
  .object({
    id: z.string().optional(),
    contentTypeId: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    content: z.string().optional(),
    resource: z.record(z.unknown()).optional(),
  })
  .strict();

const contentItemContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: contentItemPropertiesSchema.optional(),
  })
  .strict();

const ifMatchSchema = {
  ifMatch: z.string().min(1).optional().describe("Optional If-Match entity tag header value"),
};

const listContentTypesSchema = z.object({ ...serviceFields }).strict();

const getContentTypeSchema = z.object({ ...contentTypeFields }).strict();

const putContentTypeSchema = z
  .object({
    ...contentTypeFields,
    ...ifMatchSchema,
    body: contentTypeContractSchema.describe("Content type contract to create or update"),
  })
  .strict();

const deleteContentTypeSchema = z
  .object({
    ...contentTypeFields,
    ifMatch: z.string().min(1).describe("Required If-Match entity tag header value"),
  })
  .strict();

const listContentItemsSchema = z.object({ ...contentTypeFields }).strict();

const getContentItemTagSchema = z.object({ ...contentItemFields }).strict();

const getContentItemSchema = z.object({ ...contentItemFields }).strict();

const putContentItemSchema = z
  .object({
    ...contentItemFields,
    ...ifMatchSchema,
    body: contentItemContractSchema.describe("Content item contract to create or update"),
  })
  .strict();

const deleteContentItemSchema = z
  .object({
    ...contentItemFields,
    ifMatch: z.string().min(1).describe("Required If-Match entity tag header value"),
  })
  .strict();

interface ServiceInput {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

interface ContentTypeInput extends ServiceInput {
  readonly contentTypeId: string;
}

interface ContentItemInput extends ContentTypeInput {
  readonly contentItemId: string;
}

function serviceParams(input: ServiceInput): ServiceParams {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

function contentTypeParams(input: ContentTypeInput): ContentTypeParams {
  return { ...serviceParams(input), contentTypeId: input.contentTypeId };
}

function contentItemParams(input: ContentItemInput): ContentItemParams {
  return { ...contentTypeParams(input), contentItemId: input.contentItemId };
}

function requestOptions(ifMatch: string | undefined): RequestOptions {
  return ifMatch === undefined ? {} : { ifMatch };
}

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "content_type_list_by_service",
      description: "List the developer portal content types of an API Management service.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes",
      operationId: "ContentType_ListByService",
      inputSchema: listContentTypesSchema,
      handler: (input) =>
        run(listContentTypesSchema, input, (parsed) => client.listContentTypes(serviceParams(parsed))),
    },
    {
      name: "content_type_get",
      description: "Get one developer portal content type by identifier.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
      operationId: "ContentType_Get",
      inputSchema: getContentTypeSchema,
      handler: (input) =>
        run(getContentTypeSchema, input, (parsed) => client.getContentType(contentTypeParams(parsed))),
    },
    {
      name: "content_type_create_or_update",
      description: "Create or update a developer portal content type.",
      method: "PUT",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
      operationId: "ContentType_CreateOrUpdate",
      inputSchema: putContentTypeSchema,
      handler: (input) =>
        run(putContentTypeSchema, input, (parsed) =>
          client.createOrUpdateContentType(
            contentTypeParams(parsed),
            parsed.body as ContentTypeContract,
            requestOptions(parsed.ifMatch)
          )
        ),
    },
    {
      name: "content_type_delete",
      description: "Remove a developer portal content type.",
      method: "DELETE",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
      operationId: "ContentType_Delete",
      inputSchema: deleteContentTypeSchema,
      handler: (input) =>
        run(deleteContentTypeSchema, input, async (parsed) => {
          await client.deleteContentType(contentTypeParams(parsed), requestOptions(parsed.ifMatch));
          return { deleted: true };
        }),
    },
    {
      name: "content_item_list_by_service",
      description: "List the developer portal content items of a content type.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems",
      operationId: "ContentItem_ListByService",
      inputSchema: listContentItemsSchema,
      handler: (input) =>
        run(listContentItemsSchema, input, (parsed) =>
          client.listContentItems(contentTypeParams(parsed))
        ),
    },
    {
      name: "content_item_get_entity_tag",
      description: "Return the entity tag (ETag) state of a developer portal content item.",
      method: "HEAD",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      operationId: "ContentItem_GetEntityTag",
      inputSchema: getContentItemTagSchema,
      handler: (input) =>
        run(getContentItemTagSchema, input, (parsed) =>
          client.getContentItemEntityTag(contentItemParams(parsed))
        ),
    },
    {
      name: "content_item_get",
      description: "Get one developer portal content item by identifier.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      operationId: "ContentItem_Get",
      inputSchema: getContentItemSchema,
      handler: (input) =>
        run(getContentItemSchema, input, (parsed) => client.getContentItem(contentItemParams(parsed))),
    },
    {
      name: "content_item_create_or_update",
      description: "Create or update a developer portal content item.",
      method: "PUT",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      operationId: "ContentItem_CreateOrUpdate",
      inputSchema: putContentItemSchema,
      handler: (input) =>
        run(putContentItemSchema, input, (parsed) =>
          client.createOrUpdateContentItem(
            contentItemParams(parsed),
            parsed.body as ContentItemContract,
            requestOptions(parsed.ifMatch)
          )
        ),
    },
    {
      name: "content_item_delete",
      description: "Remove a developer portal content item.",
      method: "DELETE",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      operationId: "ContentItem_Delete",
      inputSchema: deleteContentItemSchema,
      handler: (input) =>
        run(deleteContentItemSchema, input, async (parsed) => {
          await client.deleteContentItem(contentItemParams(parsed), requestOptions(parsed.ifMatch));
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
