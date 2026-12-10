import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type SchemaContract } from "./client";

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

/** Semantic MCP server exposing every operation of the Schema API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-41";
const SERVER_VERSION = "0.0.1";

const serviceScope = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const schemaScope = {
  ...serviceScope,
  schemaId: z.string().min(1).describe("Schema identifier"),
};

const apiVersion = z.string().min(1).optional().describe("API version, defaults to 2021-04-01-preview");

const schemaContract = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        displayName: z.string().optional(),
        description: z.string().optional(),
        value: z.string().optional(),
        schemaType: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceScope,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. name eq 'schema1'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    apiVersion,
  })
  .strict();

const getSchemaSchema = z.object({ ...schemaScope, apiVersion }).strict();

const getEntityTagSchema = z.object({ ...schemaScope, apiVersion }).strict();

const createOrUpdateSchema = z
  .object({
    ...schemaScope,
    body: schemaContract.describe("Schema contract to create or update"),
    ifMatch: z.string().min(1).optional().describe("ETag of the entity being updated"),
    apiVersion,
  })
  .strict();

const deleteSchemaSchema = z
  .object({
    ...schemaScope,
    ifMatch: z.string().min(1).describe("ETag of the entity being deleted"),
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
      name: "schema_list_by_service",
      description:
        "Lists a collection of schemas registered with an API Management service instance (GET /schemas).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas",
      operationId: "Schema_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listSchemasByService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "schema_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of a schema specified by its identifier (HEAD /schemas/{schemaId}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}",
      operationId: "Schema_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed) => {
          const etag = await client.getSchemaEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            schemaId: parsed.schemaId,
            apiVersion: parsed.apiVersion,
          });
          return { etag: etag ?? null };
        }),
    },
    {
      name: "schema_get",
      description: "Gets the details of a schema specified by its identifier (GET /schemas/{schemaId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}",
      operationId: "Schema_Get",
      inputSchema: getSchemaSchema,
      handler: (input) =>
        run(getSchemaSchema, input, async (parsed): Promise<SchemaContract> =>
          client.getSchema({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            schemaId: parsed.schemaId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "schema_create_or_update",
      description:
        "Creates a new or updates an existing schema of the API Management service instance (PUT /schemas/{schemaId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}",
      operationId: "Schema_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<SchemaContract> =>
          client.createOrUpdateSchema({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            schemaId: parsed.schemaId,
            body: parsed.body,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "schema_delete",
      description: "Deletes a specific schema (DELETE /schemas/{schemaId}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}",
      operationId: "Schema_Delete",
      inputSchema: deleteSchemaSchema,
      handler: (input) =>
        run(deleteSchemaSchema, input, async (parsed) => {
          await client.deleteSchema({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            schemaId: parsed.schemaId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          });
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
