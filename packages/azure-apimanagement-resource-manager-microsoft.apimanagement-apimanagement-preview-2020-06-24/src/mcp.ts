import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityState,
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

/** Semantic MCP server exposing every operation of the Tag provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-24";
const SERVER_VERSION = "0.0.1";

const TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAG_PATH = `${TAGS_PATH}/{tagId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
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
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Tag identifier, unique in the current API Management service instance");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2020-06-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity, or * for unconditional update");

const scopeParamsSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const tagPropertiesSchema = z
  .object({
    displayName: z.string().min(1).max(160).describe("Tag name"),
  })
  .strict();

const tagBodySchema = z
  .object({ properties: tagPropertiesSchema.optional() })
  .strict()
  .describe("Parameters supplied to Create/Update Tag operations");

const listByServiceSchema = z
  .object({
    ...scopeParamsSchema,
    filter: z
      .string()
      .optional()
      .describe(
        "OData filter over name and displayName (ge, le, eq, ne, gt, lt; substringof, contains, startswith, endswith)"
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    scope: z.string().optional().describe("Scope like 'apis', 'products' or 'apis/{apiId}'"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const tagIdSchemaObject = z
  .object({
    ...scopeParamsSchema,
    tagId: tagIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const tagWithIfMatchSchema = z
  .object({
    ...scopeParamsSchema,
    tagId: tagIdSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const tagWithBodySchema = z
  .object({
    ...scopeParamsSchema,
    tagId: tagIdSchema,
    ifMatch: ifMatchSchema,
    body: tagBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

interface ScopeInput {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

function scopeParams(parsed: ScopeInput): ScopeInput {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function tagParams(parsed: ScopeInput & { tagId: string }): ScopeInput & { tagId: string } {
  return { ...scopeParams(parsed), tagId: parsed.tagId };
}

function toBody(parsed: { body: z.infer<typeof tagBodySchema> }): TagCreateUpdateParameters {
  return parsed.body.properties === undefined
    ? {}
    : { properties: { displayName: parsed.body.properties.displayName } };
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
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed): Promise<TagCollection> =>
          client.tagListByService(
            {
              ...scopeParams(parsed),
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
      name: "tag_get_entity_state",
      description: "Gets the entity state version (ETag) of the tag specified by its identifier (HEAD .../tags/{tagId}).",
      method: "HEAD",
      path: TAG_PATH,
      operationId: "Tag_GetEntityState",
      inputSchema: tagIdSchemaObject,
      handler: (input) =>
        run(tagIdSchemaObject, input, async (parsed): Promise<EntityState> =>
          client.tagGetEntityState(tagParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tag_get",
      description: "Gets the details of the tag specified by its identifier (GET .../tags/{tagId}).",
      method: "GET",
      path: TAG_PATH,
      operationId: "Tag_Get",
      inputSchema: tagIdSchemaObject,
      handler: (input) =>
        run(tagIdSchemaObject, input, async (parsed): Promise<TagContract> =>
          client.tagGet(tagParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tag_create_or_update",
      description: "Creates a tag, or updates it when If-Match is supplied (PUT .../tags/{tagId}).",
      method: "PUT",
      path: TAG_PATH,
      operationId: "Tag_CreateOrUpdate",
      inputSchema: tagWithBodySchema,
      handler: (input) =>
        run(tagWithBodySchema, input, async (parsed): Promise<TagContract | undefined> =>
          client.tagCreateOrUpdate(
            { ...tagParams(parsed), ifMatch: parsed.ifMatch, body: toBody(parsed) },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_update",
      description: "Updates the details of the tag specified by its identifier (PATCH .../tags/{tagId}).",
      method: "PATCH",
      path: TAG_PATH,
      operationId: "Tag_Update",
      inputSchema: tagWithBodySchema,
      handler: (input) =>
        run(tagWithBodySchema, input, async (parsed): Promise<void> =>
          client.tagUpdate(
            { ...tagParams(parsed), ifMatch: parsed.ifMatch, body: toBody(parsed) },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tag_delete",
      description: "Deletes a specific tag of the API Management service instance (DELETE .../tags/{tagId}).",
      method: "DELETE",
      path: TAG_PATH,
      operationId: "Tag_Delete",
      inputSchema: tagWithIfMatchSchema,
      handler: (input) =>
        run(tagWithIfMatchSchema, input, async (parsed): Promise<void> =>
          client.tagDelete({ ...tagParams(parsed), ifMatch: parsed.ifMatch }, { apiVersion: parsed.apiVersion })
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
