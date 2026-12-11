import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContentItemContract,
  type ContentItemParams,
  type ContentTypeContract,
  type ContentTypeParams,
  type ResourceParams,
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

/** Semantic MCP server exposing every operation of the Azure API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-20";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}";
const CONTENT_TYPE_PATH = `${SERVICE_PATH}/contentTypes/{contentTypeId}`;
const CONTENT_ITEM_PATH = `${CONTENT_TYPE_PATH}/contentItems/{contentItemId}`;

const resourceSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Azure resource group name"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const contentTypeSchema = resourceSchema
  .extend({
    contentTypeId: z.string().min(1).describe("Content type identifier, e.g. page"),
  })
  .strict();

const contentItemSchema = contentTypeSchema
  .extend({
    contentItemId: z.string().min(1).describe("Content item identifier"),
  })
  .strict();

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Optional If-Match entity tag for conditional requests");

const contentTypeBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        id: z.string().optional(),
        name: z.string().optional(),
        description: z.string().optional(),
        schema: z.record(z.unknown()).optional(),
        version: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const contentItemBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        id: z.string().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
        contentTypeName: z.string().optional(),
        content: z.string().optional(),
      })
      .strict()
      .optional(),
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

function resourceParams(parsed: z.infer<typeof resourceSchema>): ResourceParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function contentTypeParams(parsed: z.infer<typeof contentTypeSchema>): ContentTypeParams {
  return { ...resourceParams(parsed), contentTypeId: parsed.contentTypeId };
}

function contentItemParams(parsed: z.infer<typeof contentItemSchema>): ContentItemParams {
  return { ...contentTypeParams(parsed), contentItemId: parsed.contentItemId };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "content_type_list_by_service",
      description: "Lists the developer portal's content types from GET .../contentTypes.",
      method: "GET",
      path: `${SERVICE_PATH}/contentTypes`,
      operationId: "ContentType_ListByService",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, async (parsed) => client.contentTypeListByService(resourceParams(parsed))),
    },
    {
      name: "content_type_get",
      description: "Gets the details of one developer portal content type from GET .../contentTypes/{contentTypeId}.",
      method: "GET",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_Get",
      inputSchema: contentTypeSchema,
      handler: (input) =>
        run(contentTypeSchema, input, async (parsed) => client.contentTypeGet(contentTypeParams(parsed))),
    },
    {
      name: "content_type_create_or_update",
      description: "Creates or updates a developer portal content type via PUT .../contentTypes/{contentTypeId}.",
      method: "PUT",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_CreateOrUpdate",
      inputSchema: contentTypeSchema.extend({ body: contentTypeBodySchema, ifMatch: ifMatchSchema }).strict(),
      handler: (input) =>
        run(
          contentTypeSchema.extend({ body: contentTypeBodySchema, ifMatch: ifMatchSchema }).strict(),
          input,
          async (parsed) =>
            client.contentTypeCreateOrUpdate(
              contentTypeParams(parsed),
              parsed.body as ContentTypeContract,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "content_type_delete",
      description: "Removes a developer portal content type via DELETE .../contentTypes/{contentTypeId}.",
      method: "DELETE",
      path: CONTENT_TYPE_PATH,
      operationId: "ContentType_Delete",
      inputSchema: contentTypeSchema.extend({ ifMatch: ifMatchSchema }).strict(),
      handler: (input) =>
        run(
          contentTypeSchema.extend({ ifMatch: ifMatchSchema }).strict(),
          input,
          async (parsed) => {
            await client.contentTypeDelete(contentTypeParams(parsed), { ifMatch: parsed.ifMatch });
            return { deleted: true };
          }
        ),
    },
    {
      name: "content_item_list_by_service",
      description: "Lists content items of a content type from GET .../contentTypes/{contentTypeId}/contentItems.",
      method: "GET",
      path: `${CONTENT_TYPE_PATH}/contentItems`,
      operationId: "ContentItem_ListByService",
      inputSchema: contentTypeSchema,
      handler: (input) =>
        run(contentTypeSchema, input, async (parsed) => client.contentItemListByService(contentTypeParams(parsed))),
    },
    {
      name: "content_item_get_entity_tag",
      description: "Returns the ETag of a content item via HEAD .../contentItems/{contentItemId}.",
      method: "HEAD",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_GetEntityTag",
      inputSchema: contentItemSchema,
      handler: (input) =>
        run(contentItemSchema, input, async (parsed) => client.contentItemGetEntityTag(contentItemParams(parsed))),
    },
    {
      name: "content_item_get",
      description: "Returns one content item via GET .../contentItems/{contentItemId}.",
      method: "GET",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_Get",
      inputSchema: contentItemSchema,
      handler: (input) =>
        run(contentItemSchema, input, async (parsed) => client.contentItemGet(contentItemParams(parsed))),
    },
    {
      name: "content_item_create_or_update",
      description: "Creates or updates a content item via PUT .../contentItems/{contentItemId}.",
      method: "PUT",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_CreateOrUpdate",
      inputSchema: contentItemSchema.extend({ body: contentItemBodySchema, ifMatch: ifMatchSchema }).strict(),
      handler: (input) =>
        run(
          contentItemSchema.extend({ body: contentItemBodySchema, ifMatch: ifMatchSchema }).strict(),
          input,
          async (parsed) =>
            client.contentItemCreateOrUpdate(
              contentItemParams(parsed),
              parsed.body as ContentItemContract,
              { ifMatch: parsed.ifMatch }
            )
        ),
    },
    {
      name: "content_item_delete",
      description: "Removes a content item via DELETE .../contentItems/{contentItemId}.",
      method: "DELETE",
      path: CONTENT_ITEM_PATH,
      operationId: "ContentItem_Delete",
      inputSchema: contentItemSchema.extend({ ifMatch: ifMatchSchema }).strict(),
      handler: (input) =>
        run(
          contentItemSchema.extend({ ifMatch: ifMatchSchema }).strict(),
          input,
          async (parsed) => {
            await client.contentItemDelete(contentItemParams(parsed), { ifMatch: parsed.ifMatch });
            return { deleted: true };
          }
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
