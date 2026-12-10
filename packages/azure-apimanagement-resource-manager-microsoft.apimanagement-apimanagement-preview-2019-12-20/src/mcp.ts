import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure API Management Tag API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-20";
const SERVER_VERSION = "0.0.1";

const TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAG_PATH = `${TAGS_PATH}/{tagId}`;

const id = (label: string) => z.string().min(1).describe(label);

const scopeFields = {
  subscriptionId: id("Azure subscription identifier"),
  resourceGroupName: id("Resource group containing the API Management service"),
  serviceName: id("API Management service name"),
};

const tagFields = { ...scopeFields, tagId: id("Tag identifier") };

const listTagsSchema = z
  .object({
    ...scopeFields,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. name eq 'my-tag' or startswith(displayName,'a')"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    scope: z.string().min(1).optional().describe("Scope like 'apis', 'products' or 'apis/{apiId}'"),
  })
  .strict();

const tagIdentitySchema = z.object({ ...tagFields }).strict();

const tagWriteSchema = z
  .object({
    ...tagFields,
    displayName: z.string().min(1).describe("Display name of the tag"),
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("If-Match header value; '*' for create-or-update, or the ETag for update/delete"),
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
        "List the tags defined within an API Management service instance, with OData filtering and paging (GET .../tags).",
      method: "GET",
      path: TAGS_PATH,
      operationId: "Tag_ListByService",
      inputSchema: listTagsSchema,
      handler: (input) =>
        run(listTagsSchema, input, async (parsed): Promise<TagCollection> =>
          client.listTags({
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
        "Get the entity state version (ETag) of a tag without transferring the body (HEAD .../tags/{tagId}).",
      method: "HEAD",
      path: TAG_PATH,
      operationId: "Tag_GetEntityState",
      inputSchema: tagIdentitySchema,
      handler: (input) =>
        run(tagIdentitySchema, input, async (parsed): Promise<string> => {
          const etag = await client.getTagEntityState(parsed);
          return etag ?? "";
        }),
    },
    {
      name: "tag_get",
      description: "Get the details of a tag specified by its identifier (GET .../tags/{tagId}).",
      method: "GET",
      path: TAG_PATH,
      operationId: "Tag_Get",
      inputSchema: tagIdentitySchema,
      handler: (input) =>
        run(tagIdentitySchema, input, async (parsed): Promise<TagContract> => client.getTag(parsed)),
    },
    {
      name: "tag_create_or_update",
      description: "Create or update a tag in the service instance (PUT .../tags/{tagId}).",
      method: "PUT",
      path: TAG_PATH,
      operationId: "Tag_CreateOrUpdate",
      inputSchema: tagWriteSchema,
      handler: (input) =>
        run(tagWriteSchema, input, async (parsed): Promise<TagContract> =>
          client.createOrUpdateTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            { properties: { displayName: parsed.displayName } },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "tag_update",
      description: "Update the details of an existing tag; If-Match is required (PATCH .../tags/{tagId}).",
      method: "PATCH",
      path: TAG_PATH,
      operationId: "Tag_Update",
      inputSchema: tagWriteSchema,
      handler: (input) =>
        run(tagWriteSchema, input, async (parsed): Promise<{ updated: boolean }> => {
          await client.updateTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            { properties: { displayName: parsed.displayName } },
            { ifMatch: parsed.ifMatch }
          );
          return { updated: true };
        }),
    },
    {
      name: "tag_delete",
      description: "Delete a tag from the service instance; If-Match is required (DELETE .../tags/{tagId}).",
      method: "DELETE",
      path: TAG_PATH,
      operationId: "Tag_Delete",
      inputSchema: tagWriteSchema,
      handler: (input) =>
        run(tagWriteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
            },
            { ifMatch: parsed.ifMatch }
          );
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
