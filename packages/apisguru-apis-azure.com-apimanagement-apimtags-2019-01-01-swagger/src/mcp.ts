import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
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

/** Semantic MCP server exposing every operation of the Tags API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimtags-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const tagId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Tag identifier. Must be unique in the current API Management service instance.");
const ifMatchRequired = z
  .string()
  .min(1)
  .describe(
    "ETag of the Entity. ETag should match the current entity state from the header response of the GET request or it should be * for unconditional update."
  );
const ifMatchOptional = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the Entity. Not required when creating an entity, but required when updating an entity.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");
const tagParameters = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).max(160).describe("Tag name."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to Create/Update Tag operations.");

const serviceShape = { subscriptionId, resourceGroupName, serviceName };
const tagShape = { ...serviceShape, tagId };

const listTagsSchema = z
  .object({
    ...serviceShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter supported on name and displayName with ge, le, eq, ne, gt, lt operators."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
    scope: z.string().min(1).optional().describe("Scope like 'apis', 'products' or 'apis/{apiId}'."),
    apiVersion,
  })
  .strict();

const getTagSchema = z.object({ ...tagShape, apiVersion }).strict();

const getEntityStateSchema = z.object({ ...tagShape, apiVersion }).strict();

const createTagSchema = z
  .object({ ...tagShape, ifMatch: ifMatchOptional, parameters: tagParameters, apiVersion })
  .strict();

const updateTagSchema = z
  .object({ ...tagShape, ifMatch: ifMatchRequired, parameters: tagParameters, apiVersion })
  .strict();

const deleteTagSchema = z
  .object({ ...tagShape, ifMatch: ifMatchRequired, apiVersion })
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tag_list_by_service",
      description:
        "Lists a collection of tags defined within an Azure API Management service instance, with OData filtering and paging.",
      ...endpoint("Tag_ListByService"),
      operationId: "Tag_ListByService",
      inputSchema: listTagsSchema,
      handler: (input) =>
        run(listTagsSchema, input, async (parsed): Promise<TagCollection> =>
          client.listTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              scope: parsed.scope,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_get",
      description: "Gets the details of the tag specified by its identifier, including the current ETag.",
      ...endpoint("Tag_Get"),
      operationId: "Tag_Get",
      inputSchema: getTagSchema,
      handler: (input) =>
        run(getTagSchema, input, async (parsed) =>
          client.getTag(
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
      name: "tag_get_entity_state",
      description: "Gets the entity state version (ETag) of the tag specified by its identifier.",
      ...endpoint("Tag_GetEntityState"),
      operationId: "Tag_GetEntityState",
      inputSchema: getEntityStateSchema,
      handler: (input) =>
        run(getEntityStateSchema, input, async (parsed) =>
          client.getTagEntityState(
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
      description: "Creates a tag, or updates it when the tag already exists.",
      ...endpoint("Tag_CreateOrUpdate"),
      operationId: "Tag_CreateOrUpdate",
      inputSchema: createTagSchema,
      handler: (input) =>
        run(createTagSchema, input, async (parsed): Promise<TagContract | { etag: string | null }> => {
          const response = await client.createOrUpdateTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
              ifMatch: parsed.ifMatch,
              parameters: parsed.parameters,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { ...response.value, etag: response.etag };
        }),
    },
    {
      name: "tag_update",
      description: "Updates the details of the tag specified by its identifier.",
      ...endpoint("Tag_Update"),
      operationId: "Tag_Update",
      inputSchema: updateTagSchema,
      handler: (input) =>
        run(updateTagSchema, input, async (parsed) => {
          await client.updateTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
              ifMatch: parsed.ifMatch,
              parameters: parsed.parameters,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true, tagId: parsed.tagId };
        }),
    },
    {
      name: "tag_delete",
      description: "Deletes the specific tag of the API Management service instance.",
      ...endpoint("Tag_Delete"),
      operationId: "Tag_Delete",
      inputSchema: deleteTagSchema,
      handler: (input) =>
        run(deleteTagSchema, input, async (parsed) => {
          await client.deleteTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              tagId: parsed.tagId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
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

export type { ClientOptions, TagCollection, TagContract };
