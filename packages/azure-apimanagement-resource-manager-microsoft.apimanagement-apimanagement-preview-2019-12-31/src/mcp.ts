import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type RequestOptions,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-31";
const SERVER_VERSION = "0.0.1";

const scopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Resource group holding the API Management service"),
    serviceName: z.string().min(1).describe("API Management service instance name"),
  })
  .strict();

const versionSetSchema = scopeSchema
  .extend({
    versionSetId: z.string().min(1).describe("API version set identifier"),
  })
  .strict();

const listSchema = scopeSchema
  .extend({
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().nonnegative().optional().describe("$top page size"),
    skip: z.number().int().nonnegative().optional().describe("$skip offset"),
    apiVersion: z.string().min(1).optional().describe("api-version override"),
  })
  .strict();

const readSchema = versionSetSchema
  .extend({
    apiVersion: z.string().min(1).optional().describe("api-version override"),
  })
  .strict();

const writeSchema = readSchema
  .extend({
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

const putSchema = writeSchema
  .extend({
    body: z
      .record(z.string(), z.unknown())
      .describe("ApiVersionSetContract payload (properties.displayName, properties.apiVersionSetType, ...)"),
  })
  .strict();

const patchSchema = putSchema;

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
export function createMcpTools(
  client: OrchidClient,
  options: RequestOptions = {}
): readonly McpTool[] {
  return [
    {
      name: "list_api_version_sets",
      description:
        "Lists every API version set of an API Management service instance (GET /apiVersionSets).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets",
      operationId: "ApiVersionSet_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => client.listApiVersionSets(parsed, options)),
    },
    {
      name: "get_api_version_set_entity_tag",
      description:
        "Reads the entity state (ETag) of one API version set without a body (HEAD /apiVersionSets/{versionSetId}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      operationId: "ApiVersionSet_GetEntityTag",
      inputSchema: readSchema,
      handler: (input) =>
        run(readSchema, input, async (parsed) => ({ etag: await client.getApiVersionSetEntityTag(parsed, options) })),
    },
    {
      name: "get_api_version_set",
      description: "Gets the details of one API version set (GET /apiVersionSets/{versionSetId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      operationId: "ApiVersionSet_Get",
      inputSchema: readSchema,
      handler: (input) => run(readSchema, input, async (parsed) => client.getApiVersionSet(parsed, options)),
    },
    {
      name: "create_or_update_api_version_set",
      description: "Creates or updates an API version set (PUT /apiVersionSets/{versionSetId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      operationId: "ApiVersionSet_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (parsed) => {
          const { body, ...params } = parsed;
          return client.createOrUpdateApiVersionSet(params, body as JsonObject, options);
        }),
    },
    {
      name: "update_api_version_set",
      description: "Updates an existing API version set (PATCH /apiVersionSets/{versionSetId}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      operationId: "ApiVersionSet_Update",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed) => {
          const { body, ...params } = parsed;
          await client.updateApiVersionSet(params, body as JsonObject, options);
          return { updated: true };
        }),
    },
    {
      name: "delete_api_version_set",
      description: "Deletes an API version set (DELETE /apiVersionSets/{versionSetId}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets/{versionSetId}",
      operationId: "ApiVersionSet_Delete",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed) => {
          await client.deleteApiVersionSet(parsed, options);
          return { deleted: true };
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient, options: RequestOptions = {}): McpServer {
  const tools = createMcpTools(client, options);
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
