import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type TagContract } from "./client";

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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-22";
const SERVER_VERSION = "0.0.1";

const TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAG_PATH = `${TAGS_PATH}/{tagId}`;

const resourceGroupName = z.string().min(1).describe("The name of the resource group, e.g. rg1");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service, e.g. apimService1");
const tagId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Tag identifier, unique in the service instance");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request");

const tagProperties = z
  .object({
    displayName: z.string().min(1).max(160).describe("Tag name"),
  })
  .strict();

const tagBody = z
  .object({
    properties: tagProperties.optional(),
  })
  .strict();

const listSchema = z
  .object({
    resourceGroupName,
    serviceName,
    filter: z.string().min(1).optional().describe("OData filter expression over name and displayName"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    scope: z.string().min(1).optional().describe("Scope like 'apis', 'products' or 'apis/{apiId}'"),
    apiVersion,
  })
  .strict();

const entitySchema = z.object({ resourceGroupName, serviceName, tagId, apiVersion }).strict();

const conditionalSchema = z
  .object({
    resourceGroupName,
    serviceName,
    tagId,
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for an unconditional request"),
    apiVersion,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceGroupName,
    serviceName,
    tagId,
    ifMatch: z.string().min(1).optional().describe("ETag of the entity; not required when creating"),
    body: tagBody.describe("Create parameters"),
    apiVersion,
  })
  .strict();

const updateSchema = z
  .object({
    resourceGroupName,
    serviceName,
    tagId,
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for an unconditional request"),
    body: tagBody.describe("Update parameters"),
    apiVersion,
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
      description: "Lists a collection of tags defined within a service instance (GET .../tags).",
      method: "GET",
      path: TAGS_PATH,
      operationId: "Tag_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
          client.tagListByService({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            scope: parsed.scope,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "tag_get_entity_state",
      description:
        "Gets the entity state version (ETag) of the tag specified by its identifier (HEAD .../tags/{tagId}).",
      method: "HEAD",
      path: TAG_PATH,
      operationId: "Tag_GetEntityState",
      inputSchema: entitySchema,
      handler: (input) => run(entitySchema, input, (parsed) => client.tagGetEntityState(parsed)),
    },
    {
      name: "tag_get",
      description: "Gets the details of the tag specified by its identifier (GET .../tags/{tagId}).",
      method: "GET",
      path: TAG_PATH,
      operationId: "Tag_Get",
      inputSchema: entitySchema,
      handler: (input) => run(entitySchema, input, (parsed): Promise<TagContract> => client.tagGet(parsed)),
    },
    {
      name: "tag_create_or_update",
      description: "Creates a tag, or updates it when If-Match is supplied (PUT .../tags/{tagId}).",
      method: "PUT",
      path: TAG_PATH,
      operationId: "Tag_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          (parsed): Promise<TagContract> => client.tagCreateOrUpdate(parsed)
        ),
    },
    {
      name: "tag_update",
      description: "Updates the details of the tag specified by its identifier (PATCH .../tags/{tagId}).",
      method: "PATCH",
      path: TAG_PATH,
      operationId: "Tag_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) => {
          await client.tagUpdate(parsed);
          return { updated: true };
        }),
    },
    {
      name: "tag_delete",
      description:
        "Deletes a specific tag of the API Management service instance (DELETE .../tags/{tagId}).",
      method: "DELETE",
      path: TAG_PATH,
      operationId: "Tag_Delete",
      inputSchema: conditionalSchema,
      handler: (input) =>
        run(conditionalSchema, input, async (parsed) => {
          await client.tagDelete(parsed);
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
