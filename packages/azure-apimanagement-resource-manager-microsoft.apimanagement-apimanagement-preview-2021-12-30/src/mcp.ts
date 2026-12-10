import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  TAG_PATH,
  TAGS_PATH,
  type ClientOptions,
  type DeleteResult,
  type EntityState,
  type TagCollection,
  type TagContract,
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

/** Semantic MCP server exposing every operation of the Tag service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-30";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const tagIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Tag identifier, unique within the API Management service");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-12-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("Entity state ETag of the tag");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const serviceSchema = z.object(serviceFields).strict();

const tagSchema = z.object({ ...serviceFields, tagId: tagIdSchema }).strict();

const tagListSchema = z
  .object({
    ...serviceFields,
    $filter: z
      .string()
      .optional()
      .describe("OData filter on name or displayName, e.g. startswith(name,'api')"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    scope: z
      .string()
      .optional()
      .describe("Scope like 'apis', 'products' or 'apis/{apiId}'"),
  })
  .strict();

const tagCreateSchema = z
  .object({
    ...serviceFields,
    tagId: tagIdSchema,
    displayName: z.string().min(1).max(160).describe("Tag display name"),
    ifMatch: ifMatchSchema.optional(),
  })
  .strict();

const tagUpdateSchema = z
  .object({
    ...serviceFields,
    tagId: tagIdSchema,
    displayName: z.string().min(1).max(160).describe("Tag display name"),
    ifMatch: ifMatchSchema,
  })
  .strict();

const tagDeleteSchema = z
  .object({
    ...serviceFields,
    tagId: tagIdSchema,
    ifMatch: ifMatchSchema,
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
      name: "tag_list_by_service",
      description:
        "Lists a collection of tags defined within an API Management service instance from GET .../service/{serviceName}/tags, with OData filtering, paging and scope selection.",
      method: "GET",
      path: TAGS_PATH,
      operationId: "Tag_ListByService",
      inputSchema: tagListSchema,
      handler: (input) =>
        run(tagListSchema, input, async (parsed): Promise<TagCollection> =>
          client.tagListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              $filter: parsed.$filter,
              top: parsed.top,
              skip: parsed.skip,
              scope: parsed.scope,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_get_entity_state",
      description:
        "Gets the entity state version (ETag header) of the tag specified by its identifier from HEAD .../service/{serviceName}/tags/{tagId}.",
      method: "HEAD",
      path: TAG_PATH,
      operationId: "Tag_GetEntityState",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed): Promise<EntityState> =>
          client.tagGetEntityState(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_get",
      description:
        "Gets the details of the tag specified by its identifier from GET .../service/{serviceName}/tags/{tagId}.",
      method: "GET",
      path: TAG_PATH,
      operationId: "Tag_Get",
      inputSchema: tagSchema,
      handler: (input) =>
        run(tagSchema, input, async (parsed): Promise<TagContract> =>
          client.tagGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_create_or_update",
      description:
        "Creates or updates a tag with PUT .../service/{serviceName}/tags/{tagId}, optionally guarded by an If-Match entity state.",
      method: "PUT",
      path: TAG_PATH,
      operationId: "Tag_CreateOrUpdate",
      inputSchema: tagCreateSchema,
      handler: (input) =>
        run(tagCreateSchema, input, async (parsed): Promise<TagContract> =>
          client.tagCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            { properties: { displayName: parsed.displayName } },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "tag_update",
      description:
        "Updates the details of the tag specified by its identifier with PATCH .../service/{serviceName}/tags/{tagId}; an If-Match entity state is required.",
      method: "PATCH",
      path: TAG_PATH,
      operationId: "Tag_Update",
      inputSchema: tagUpdateSchema,
      handler: (input) =>
        run(tagUpdateSchema, input, async (parsed): Promise<TagContract> =>
          client.tagUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            { properties: { displayName: parsed.displayName } },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "tag_delete",
      description:
        "Deletes a specific tag of the API Management service instance with DELETE .../service/{serviceName}/tags/{tagId}; an If-Match entity state is required.",
      method: "DELETE",
      path: TAG_PATH,
      operationId: "Tag_Delete",
      inputSchema: tagDeleteSchema,
      handler: (input) =>
        run(tagDeleteSchema, input, async (parsed): Promise<DeleteResult> =>
          client.tagDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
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
