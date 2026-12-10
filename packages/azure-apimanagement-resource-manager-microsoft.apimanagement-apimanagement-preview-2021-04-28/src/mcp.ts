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

/** Semantic MCP server exposing every operation of the Tag API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-28";
const SERVER_VERSION = "2021-04-01-preview";

const TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAG_PATH = `${TAGS_PATH}/{tagId}`;

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .optional()
    .describe("Azure subscription id; defaults to the client subscription"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const listSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. startswith(name,'tag')"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    scope: z.string().min(1).optional().describe("Scope like 'apis', 'products' or 'apis/{apiId}'"),
  })
  .strict();

const readSchema = z
  .object({
    ...scopeShape,
    tagId: z.string().min(1).describe("Tag identifier"),
    ifMatch: z.string().min(1).optional().describe("ETag for conditional requests"),
  })
  .strict();

const writeSchema = z
  .object({
    ...scopeShape,
    tagId: z.string().min(1).describe("Tag identifier"),
    ifMatch: z.string().min(1).optional().describe("ETag for conditional requests"),
    displayName: z.string().min(1).describe("Tag display name"),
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
        "Lists a collection of tags defined within an API Management service instance, with optional OData filter, paging and scope from GET .../tags.",
      method: "GET",
      path: TAGS_PATH,
      operationId: "Tag_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<TagCollection> =>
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
        "Gets the entity state version (ETag) of a tag from HEAD .../tags/{tagId}. Returns an empty string when no ETag header is present.",
      method: "HEAD",
      path: TAG_PATH,
      operationId: "Tag_GetEntityState",
      inputSchema: readSchema,
      handler: (input) =>
        run(
          readSchema,
          input,
          async (parsed): Promise<string> =>
            (await client.tagGetEntityState({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
              ifMatch: parsed.ifMatch,
            })) ?? ""
        ),
    },
    {
      name: "tag_get",
      description: "Gets the details of a tag specified by its identifier from GET .../tags/{tagId}.",
      method: "GET",
      path: TAG_PATH,
      operationId: "Tag_Get",
      inputSchema: readSchema,
      handler: (input) =>
        run(
          readSchema,
          input,
          async (parsed): Promise<TagContract> =>
            client.tagGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
              ifMatch: parsed.ifMatch,
            })
        ),
    },
    {
      name: "tag_create_or_update",
      description: "Creates or updates a tag with PUT .../tags/{tagId}.",
      method: "PUT",
      path: TAG_PATH,
      operationId: "Tag_CreateOrUpdate",
      inputSchema: writeSchema,
      handler: (input) =>
        run(
          writeSchema,
          input,
          async (parsed): Promise<TagContract> =>
            client.tagCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
              ifMatch: parsed.ifMatch,
              body: { properties: { displayName: parsed.displayName } },
            })
        ),
    },
    {
      name: "tag_update",
      description: "Updates the details of a tag with PATCH .../tags/{tagId}.",
      method: "PATCH",
      path: TAG_PATH,
      operationId: "Tag_Update",
      inputSchema: writeSchema,
      handler: (input) =>
        run(
          writeSchema,
          input,
          async (parsed): Promise<TagContract> =>
            client.tagUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
              ifMatch: parsed.ifMatch,
              body: { properties: { displayName: parsed.displayName } },
            })
        ),
    },
    {
      name: "tag_delete",
      description: "Deletes a specific tag of the API Management service instance with DELETE .../tags/{tagId}.",
      method: "DELETE",
      path: TAG_PATH,
      operationId: "Tag_Delete",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed): Promise<string> => {
          await client.tagDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            tagId: parsed.tagId,
            ifMatch: parsed.ifMatch,
          });
          return `deleted ${parsed.tagId}`;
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
