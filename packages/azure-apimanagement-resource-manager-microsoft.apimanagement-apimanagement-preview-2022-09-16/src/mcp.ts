import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContentItemContract,
  type ContentTypeContract,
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

/** Semantic MCP server exposing every operation of the API Management ARM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-16";
const SERVER_VERSION = "2022-09-01-preview";

const serviceSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
    apiVersion: z.string().min(1).optional().describe("ARM api-version override (default 2022-09-01-preview)"),
  })
  .strict();

const contentTypeSchema = serviceSchema
  .extend({
    contentTypeId: z.string().min(1).describe("Content type identifier, built-ins start with 'c-'"),
  })
  .strict();

const contentTypeWriteSchema = contentTypeSchema
  .extend({
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
    body: z
      .object({
        properties: z.record(z.unknown()).optional().describe("Content type properties payload"),
      })
      .strict()
      .describe("Content type contract sent as the request body"),
  })
  .strict();

const contentTypeDeleteSchema = contentTypeSchema
  .extend({
    ifMatch: z.string().min(1).describe("ETag of the entity to delete (If-Match, required)"),
  })
  .strict();

const contentItemSchema = contentTypeSchema
  .extend({
    contentItemId: z.string().min(1).describe("Content item identifier"),
  })
  .strict();

const contentItemWriteSchema = contentItemSchema
  .extend({
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
    body: z
      .object({
        properties: z.record(z.unknown()).optional().describe("Content item properties payload"),
      })
      .strict()
      .describe("Content item contract sent as the request body"),
  })
  .strict();

const contentItemDeleteSchema = contentItemSchema
  .extend({
    ifMatch: z.string().min(1).describe("ETag of the entity to delete (If-Match, required)"),
  })
  .strict();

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
      description:
        "Lists the developer portal's content types for an API Management service (GET contentTypes).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes",
      operationId: "ContentType_ListByService",
      inputSchema: serviceSchema,
      handler: (input) => run(serviceSchema, input, async (parsed) => client.listContentTypes(parsed)),
    },
    {
      name: "content_type_get",
      description: "Gets the details of one developer portal content type (GET contentTypes/{contentTypeId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
      operationId: "ContentType_Get",
      inputSchema: contentTypeSchema,
      handler: (input) => run(contentTypeSchema, input, async (parsed) => client.getContentType(parsed)),
    },
    {
      name: "content_type_create_or_update",
      description:
        "Creates or updates a developer portal content type; custom identifiers must start with 'c-' (PUT contentTypes/{contentTypeId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
      operationId: "ContentType_CreateOrUpdate",
      inputSchema: contentTypeWriteSchema,
      handler: (input) =>
        run(contentTypeWriteSchema, input, async (parsed) =>
          client.createOrUpdateContentType(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              contentTypeId: parsed.contentTypeId,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
            },
            parsed.body as ContentTypeContract
          )
        ),
    },
    {
      name: "content_type_delete",
      description: "Removes a developer portal content type (DELETE contentTypes/{contentTypeId}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}",
      operationId: "ContentType_Delete",
      inputSchema: contentTypeDeleteSchema,
      handler: (input) =>
        run(contentTypeDeleteSchema, input, async (parsed) => {
          await client.deleteContentType(parsed);
          return { deleted: true, contentTypeId: parsed.contentTypeId };
        }),
    },
    {
      name: "content_item_list_by_service",
      description: "Lists content items of a content type (GET contentTypes/{contentTypeId}/contentItems).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems",
      operationId: "ContentItem_ListByService",
      inputSchema: contentTypeSchema,
      handler: (input) => run(contentTypeSchema, input, async (parsed) => client.listContentItems(parsed)),
    },
    {
      name: "content_item_get_entity_tag",
      description:
        "Returns the ETag of a content item without its body (HEAD contentTypes/{contentTypeId}/contentItems/{contentItemId}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      operationId: "ContentItem_GetEntityTag",
      inputSchema: contentItemSchema,
      handler: (input) => run(contentItemSchema, input, async (parsed) => client.getContentItemEntityTag(parsed)),
    },
    {
      name: "content_item_get",
      description: "Gets one content item (GET contentTypes/{contentTypeId}/contentItems/{contentItemId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      operationId: "ContentItem_Get",
      inputSchema: contentItemSchema,
      handler: (input) => run(contentItemSchema, input, async (parsed) => client.getContentItem(parsed)),
    },
    {
      name: "content_item_create_or_update",
      description:
        "Creates or updates a content item of a content type (PUT contentTypes/{contentTypeId}/contentItems/{contentItemId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      operationId: "ContentItem_CreateOrUpdate",
      inputSchema: contentItemWriteSchema,
      handler: (input) =>
        run(contentItemWriteSchema, input, async (parsed) =>
          client.createOrUpdateContentItem(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              contentTypeId: parsed.contentTypeId,
              contentItemId: parsed.contentItemId,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
            },
            parsed.body as ContentItemContract
          )
        ),
    },
    {
      name: "content_item_delete",
      description:
        "Removes a content item (DELETE contentTypes/{contentTypeId}/contentItems/{contentItemId}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/contentTypes/{contentTypeId}/contentItems/{contentItemId}",
      operationId: "ContentItem_Delete",
      inputSchema: contentItemDeleteSchema,
      handler: (input) =>
        run(contentItemDeleteSchema, input, async (parsed) => {
          await client.deleteContentItem(parsed);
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
