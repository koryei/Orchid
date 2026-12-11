/**
 * Semantic MCP server for the Azure API Management developer portal content
 * types / content items API (2023-03-01-preview).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { ApiManagementContentClient } from "./client";
import { ApiManagementContentClient as ApiManagementContentClientImpl } from "./client";

/** Azure subscription identifier. */
const subscriptionId = z.string().min(1).describe("Azure subscription identifier (GUID).");

/** Resource group that owns the API Management service. */
const resourceGroupName = z.string().min(1).describe("Name of the Azure resource group.");

/** API Management service instance name. */
const serviceName = z.string().min(1).describe("Name of the API Management service instance.");

/** Developer portal content type identifier. */
const contentTypeId = z
  .string()
  .min(1)
  .describe("Content type identifier; custom content types start with the `c-` prefix.");

/** Developer portal content item identifier. */
const contentItemId = z.string().min(1).describe("Content item identifier within the content type.");

/** `If-Match` entity tag used for optimistic concurrency. */
const ifMatch = z
  .string()
  .min(1)
  .describe("Entity tag for optimistic concurrency; use `*` to force the operation.");

/** Schema of the path parameters shared by the service-scoped collection endpoints. */
export const serviceScopeSchema = z.object({ subscriptionId, resourceGroupName, serviceName }).strict();

/** Schema of the endpoints addressing one content type. */
export const contentTypeScopeSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, contentTypeId })
  .strict();

/** Schema of the endpoints addressing one content item. */
export const contentItemScopeSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, contentTypeId, contentItemId })
  .strict();

/** Content type property definition. */
export const contentTypePropertySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    description: z.string().optional(),
    type: z.string().optional(),
    validation: z.record(z.unknown()).optional(),
    required: z.boolean().optional(),
    secret: z.boolean().optional(),
    readOnly: z.boolean().optional(),
  })
  .strict();

/** Developer portal content type contract. */
export const contentTypeContractSchema = z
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

/** Developer portal content item contract. */
export const contentItemContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

/** Create-or-update input for a content type. */
export const createOrUpdateContentTypeSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    contentTypeId,
    ifMatch: ifMatch.optional(),
    body: contentTypeContractSchema,
  })
  .strict();

/** Delete input for a content type. */
export const deleteContentTypeSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, contentTypeId, ifMatch })
  .strict();

/** Create-or-update input for a content item. */
export const createOrUpdateContentItemSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    contentTypeId,
    contentItemId,
    ifMatch: ifMatch.optional(),
    body: contentItemContractSchema,
  })
  .strict();

/** Delete input for a content item. */
export const deleteContentItemSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, contentTypeId, contentItemId, ifMatch })
  .strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: ApiManagementContentClient, args: unknown) => Promise<unknown>;
}

const BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "content_type_list_by_service",
    description:
      "Lists the developer portal's content types. Content types describe content items' properties, validation rules, and constraints.",
    method: "GET",
    path: `${BASE}/contentTypes`,
    operationId: "ContentType_ListByService",
    inputSchema: serviceScopeSchema,
    handler: async (client, args) => {
      const parsed = serviceScopeSchema.parse(args);
      return client.listContentTypes({
        subscriptionId: parsed.subscriptionId,
        resourceGroupName: parsed.resourceGroupName,
        serviceName: parsed.serviceName,
      });
    },
  },
  {
    name: "content_type_get",
    description:
      "Gets the details of the developer portal's content type. Content types describe content items' properties, validation rules, and constraints.",
    method: "GET",
    path: `${BASE}/contentTypes/{contentTypeId}`,
    operationId: "ContentType_Get",
    inputSchema: contentTypeScopeSchema,
    handler: async (client, args) => {
      const parsed = contentTypeScopeSchema.parse(args);
      return client.getContentType({
        subscriptionId: parsed.subscriptionId,
        resourceGroupName: parsed.resourceGroupName,
        serviceName: parsed.serviceName,
        contentTypeId: parsed.contentTypeId,
      });
    },
  },
  {
    name: "content_type_create_or_update",
    description:
      "Creates or updates the developer portal's content type. Custom content types' identifiers need to start with the `c-` prefix; built-in content types can't be modified.",
    method: "PUT",
    path: `${BASE}/contentTypes/{contentTypeId}`,
    operationId: "ContentType_CreateOrUpdate",
    inputSchema: createOrUpdateContentTypeSchema,
    handler: async (client, args) => {
      const parsed = createOrUpdateContentTypeSchema.parse(args);
      return client.createOrUpdateContentType(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          contentTypeId: parsed.contentTypeId,
        },
        parsed.body,
        parsed.ifMatch === undefined ? {} : { ifMatch: parsed.ifMatch },
      );
    },
  },
  {
    name: "content_type_delete",
    description:
      "Removes the specified developer portal's content type. Built-in content types (identifiers starting with `c-`) can't be removed.",
    method: "DELETE",
    path: `${BASE}/contentTypes/{contentTypeId}`,
    operationId: "ContentType_Delete",
    inputSchema: deleteContentTypeSchema,
    handler: async (client, args) => {
      const parsed = deleteContentTypeSchema.parse(args);
      await client.deleteContentType(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          contentTypeId: parsed.contentTypeId,
        },
        { ifMatch: parsed.ifMatch },
      );
      return { deleted: true, contentTypeId: parsed.contentTypeId };
    },
  },
  {
    name: "content_item_list_by_service",
    description: "Lists developer portal's content items specified by the provided content type.",
    method: "GET",
    path: `${BASE}/contentTypes/{contentTypeId}/contentItems`,
    operationId: "ContentItem_ListByService",
    inputSchema: contentTypeScopeSchema,
    handler: async (client, args) => {
      const parsed = contentTypeScopeSchema.parse(args);
      return client.listContentItems({
        subscriptionId: parsed.subscriptionId,
        resourceGroupName: parsed.resourceGroupName,
        serviceName: parsed.serviceName,
        contentTypeId: parsed.contentTypeId,
      });
    },
  },
  {
    name: "content_item_get_entity_tag",
    description:
      "Returns the entity state (ETag) version of the developer portal's content item specified by its identifier.",
    method: "HEAD",
    path: `${BASE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
    operationId: "ContentItem_GetEntityTag",
    inputSchema: contentItemScopeSchema,
    handler: async (client, args) => {
      const parsed = contentItemScopeSchema.parse(args);
      return client.getContentItemEntityTag({
        subscriptionId: parsed.subscriptionId,
        resourceGroupName: parsed.resourceGroupName,
        serviceName: parsed.serviceName,
        contentTypeId: parsed.contentTypeId,
        contentItemId: parsed.contentItemId,
      });
    },
  },
  {
    name: "content_item_get",
    description: "Returns the developer portal's content item specified by its identifier.",
    method: "GET",
    path: `${BASE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
    operationId: "ContentItem_Get",
    inputSchema: contentItemScopeSchema,
    handler: async (client, args) => {
      const parsed = contentItemScopeSchema.parse(args);
      return client.getContentItem({
        subscriptionId: parsed.subscriptionId,
        resourceGroupName: parsed.resourceGroupName,
        serviceName: parsed.serviceName,
        contentTypeId: parsed.contentTypeId,
        contentItemId: parsed.contentItemId,
      });
    },
  },
  {
    name: "content_item_create_or_update",
    description: "Creates a new developer portal's content item specified by the provided content type.",
    method: "PUT",
    path: `${BASE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
    operationId: "ContentItem_CreateOrUpdate",
    inputSchema: createOrUpdateContentItemSchema,
    handler: async (client, args) => {
      const parsed = createOrUpdateContentItemSchema.parse(args);
      return client.createOrUpdateContentItem(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          contentTypeId: parsed.contentTypeId,
          contentItemId: parsed.contentItemId,
        },
        parsed.body,
        parsed.ifMatch === undefined ? {} : { ifMatch: parsed.ifMatch },
      );
    },
  },
  {
    name: "content_item_delete",
    description: "Removes the specified developer portal's content item.",
    method: "DELETE",
    path: `${BASE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
    operationId: "ContentItem_Delete",
    inputSchema: deleteContentItemSchema,
    handler: async (client, args) => {
      const parsed = deleteContentItemSchema.parse(args);
      await client.deleteContentItem(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          contentTypeId: parsed.contentTypeId,
          contentItemId: parsed.contentItemId,
        },
        { ifMatch: parsed.ifMatch },
      );
      return { deleted: true, contentItemId: parsed.contentItemId };
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(
  client: ApiManagementContentClient,
  name: string,
  args: unknown,
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(
  client: ApiManagementContentClient = new ApiManagementContentClientImpl(),
): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
