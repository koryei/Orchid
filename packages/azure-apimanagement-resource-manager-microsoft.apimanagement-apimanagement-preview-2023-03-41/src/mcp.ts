import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiVersionSetContract,
  type ApiVersionSetUpdateParameters,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the ApiVersionSet API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-41";
const SERVER_VERSION = "2023-03-01-preview";

const VERSION_SET_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";
const VERSION_SET_ID_PATH = `${VERSION_SET_PATH}/{versionSetId}`;

const idsShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id (GUID)"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const versionSetIdField = {
  versionSetId: z.string().min(1).describe("Identifier of the API version set"),
};

const listSchema = z.object({ ...idsShape, filter: z.string().optional().describe("OData $filter expression"), top: z.number().int().positive().optional().describe("OData $top page size"), skip: z.number().int().nonnegative().optional().describe("OData $skip offset") }).strict();

const getByIdSchema = z.object({ ...idsShape, ...versionSetIdField }).strict();

const versionSetPropertiesSchema = z
  .object({
    displayName: z.string().describe("Display name of the version set"),
    description: z.string().optional().describe("Description of the version set"),
    versioningScheme: z.string().min(1).describe("Versioning scheme: Segment, Query or Header"),
    versionQueryName: z.string().optional().describe("Query parameter name when versioningScheme is Query"),
    versionHeaderName: z.string().optional().describe("Header name when versioningScheme is Header"),
  })
  .strict();

const versionSetContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: versionSetPropertiesSchema.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...idsShape,
    ...versionSetIdField,
    ifMatch: z.string().optional().describe("ETag for optimistic concurrency (* to force)"),
    body: versionSetContractSchema.describe("ApiVersionSetContract payload"),
  })
  .strict();

const updateSchema = z
  .object({
    ...idsShape,
    ...versionSetIdField,
    ifMatch: z.string().min(1).describe("Required ETag of the current version set"),
    body: z
      .object({ properties: versionSetPropertiesSchema.partial().optional() })
      .strict()
      .describe("ApiVersionSetUpdateParameters payload"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...idsShape,
    ...versionSetIdField,
    ifMatch: z.string().min(1).describe("Required ETag of the current version set"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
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
      name: "api_version_set_list_by_service",
      description:
        "List the API version sets of an API Management service instance from GET .../apiVersionSets with OData $filter/$top/$skip support.",
      method: "GET",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
          client.listByService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "api_version_set_get_entity_tag",
      description:
        "Get the entity state (ETag) of one API version set via HEAD .../apiVersionSets/{versionSetId}.",
      method: "HEAD",
      path: VERSION_SET_ID_PATH,
      operationId: "ApiVersionSet_GetEntityTag",
      inputSchema: getByIdSchema,
      handler: (input) =>
        run(getByIdSchema, input, (parsed) =>
          client.getEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            versionSetId: parsed.versionSetId,
          })
        ),
    },
    {
      name: "api_version_set_get",
      description: "Get the details of one API version set via GET .../apiVersionSets/{versionSetId}.",
      method: "GET",
      path: VERSION_SET_ID_PATH,
      operationId: "ApiVersionSet_Get",
      inputSchema: getByIdSchema,
      handler: (input) =>
        run(getByIdSchema, input, (parsed) =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            versionSetId: parsed.versionSetId,
          })
        ),
    },
    {
      name: "api_version_set_create_or_update",
      description:
        "Create or update an API version set via PUT .../apiVersionSets/{versionSetId}, optionally conditioned on If-Match.",
      method: "PUT",
      path: VERSION_SET_ID_PATH,
      operationId: "ApiVersionSet_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed) =>
          client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            versionSetId: parsed.versionSetId,
            ifMatch: parsed.ifMatch,
            body: parsed.body as ApiVersionSetContract,
          })
        ),
    },
    {
      name: "api_version_set_update",
      description:
        "Update an API version set via PATCH .../apiVersionSets/{versionSetId} using the required If-Match ETag.",
      method: "PATCH",
      path: VERSION_SET_ID_PATH,
      operationId: "ApiVersionSet_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed) =>
          client.update({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            versionSetId: parsed.versionSetId,
            ifMatch: parsed.ifMatch,
            body: parsed.body as ApiVersionSetUpdateParameters,
          })
        ),
    },
    {
      name: "api_version_set_delete",
      description:
        "Delete an API version set via DELETE .../apiVersionSets/{versionSetId} using the required If-Match ETag.",
      method: "DELETE",
      path: VERSION_SET_ID_PATH,
      operationId: "ApiVersionSet_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, (parsed) =>
          client.remove({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            versionSetId: parsed.versionSetId,
            ifMatch: parsed.ifMatch,
          })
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
