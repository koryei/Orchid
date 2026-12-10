import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TagCollection,
  type TagContract,
  type TagCreateUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Tag API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-35";
const SERVER_VERSION = "0.0.1";

const TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAG_PATH = `${TAGS_PATH}/{tagId}`;

const scopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Resource group holding the API Management service"),
    serviceName: z.string().min(1).describe("API Management service instance name"),
  })
  .strict();

const targetSchema = scopeSchema.extend({
  tagId: z.string().min(1).describe("Tag identifier, e.g. my-tag"),
});

const listSchema = scopeSchema
  .extend({
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter over name or displayName, e.g. name eq 'contoso'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    scope: z
      .string()
      .min(1)
      .optional()
      .describe("Scope like 'apis', 'products' or 'apis/{apiId}'"),
  })
  .strict();

const getStateSchema = targetSchema;

const getSchema = targetSchema;

const bodySchema = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).describe("Human readable tag name"),
      })
      .strict(),
  })
  .strict();

const createSchema = targetSchema
  .extend({
    body: bodySchema,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

const updateSchema = targetSchema
  .extend({
    body: bodySchema,
    ifMatch: z.string().min(1).describe("ETag of the entity to update (required for PATCH)"),
  })
  .strict();

const deleteSchema = targetSchema
  .extend({
    ifMatch: z.string().min(1).describe("ETag of the entity to delete (required for DELETE)"),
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tag_list_by_service",
      description:
        "Lists a collection of tags defined within an API Management service instance (GET /tags), with OData $filter, $top, $skip and scope support.",
      method: "GET",
      path: TAGS_PATH,
      operationId: "Tag_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<TagCollection> =>
          client.tagListByService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            scope: parsed.scope,
          })
        ),
    },
    {
      name: "tag_get_entity_state",
      description:
        "Gets the entity state version (ETag) of a tag without returning a body (HEAD /tags/{tagId}).",
      method: "HEAD",
      path: TAG_PATH,
      operationId: "Tag_GetEntityState",
      inputSchema: getStateSchema,
      handler: (input) =>
        run(getStateSchema, input, async (parsed) => client.tagGetEntityState(parsed)),
    },
    {
      name: "tag_get",
      description: "Gets the details of the tag specified by its identifier (GET /tags/{tagId}).",
      method: "GET",
      path: TAG_PATH,
      operationId: "Tag_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<TagContract> => client.tagGet(parsed)),
    },
    {
      name: "tag_create_or_update",
      description: "Creates or replaces a tag entity (PUT /tags/{tagId}).",
      method: "PUT",
      path: TAG_PATH,
      operationId: "Tag_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<TagContract> =>
          client.tagCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            parsed.body as TagCreateUpdateParameters,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "tag_update",
      description: "Updates the details of an existing tag, honouring an If-Match ETag (PATCH /tags/{tagId}).",
      method: "PATCH",
      path: TAG_PATH,
      operationId: "Tag_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<TagContract> =>
          client.tagUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            parsed.body as TagCreateUpdateParameters,
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "tag_delete",
      description: "Deletes a specific tag of an API Management service instance (DELETE /tags/{tagId}).",
      method: "DELETE",
      path: TAG_PATH,
      operationId: "Tag_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.tagDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            { ifMatch: parsed.ifMatch }
          );
          return { deleted: true, tagId: parsed.tagId };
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
