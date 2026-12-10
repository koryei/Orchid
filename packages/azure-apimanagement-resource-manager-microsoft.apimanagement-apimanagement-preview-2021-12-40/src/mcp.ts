import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the API Management Schema API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-40";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier (GUID)");
const resourceGroupName = z.string().min(1).describe("Azure resource group name");
const serviceName = z.string().min(1).describe("API Management service instance name");
const schemaId = z.string().min(1).describe("Global schema identifier");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Override the api-version query parameter (default 2021-12-01-preview)");

const serviceScopeShape = { subscriptionId, resourceGroupName, serviceName };
const schemaScopeShape = { ...serviceScopeShape, schemaId, apiVersion };

const schemaProperties = z
  .object({
    schemaType: z.enum(["xml", "json"]).optional().describe("Schema format"),
    description: z.string().optional().describe("Free-form description"),
    value: z.unknown().optional().describe("The schema document itself"),
  })
  .strict()
  .describe("Global schema document properties");

const schemaContract = z
  .object({
    properties: schemaProperties.optional(),
  })
  .strict()
  .describe("Global schema contract payload");

const listSchemasSchema = z
  .object({
    ...serviceScopeShape,
    $filter: z.string().optional().describe("OData filter, e.g. name eq 'demo'"),
    $top: z.number().int().nonnegative().optional().describe("Maximum records to return"),
    $skip: z.number().int().nonnegative().optional().describe("Records to skip"),
    apiVersion,
  })
  .strict();

const schemaSchema = z.object({ ...schemaScopeShape }).strict();

const createOrUpdateSchemaSchema = z
  .object({
    ...schemaScopeShape,
    ifMatch: z.string().optional().describe("ETag for optimistic concurrency"),
    body: schemaContract,
  })
  .strict();

const deleteSchemaSchema = z
  .object({
    ...schemaScopeShape,
    ifMatch: z.string().min(1).describe("ETag of the entity to delete (required)"),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "global_schema_list_by_service",
      description:
        "Lists a collection of schemas registered with the API Management service instance (GET .../schemas).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas",
      operationId: "GlobalSchema_ListByService",
      inputSchema: listSchemasSchema,
      handler: (input) =>
        run(listSchemasSchema, input, async (parsed) => {
          const { subscriptionId: sub, resourceGroupName: rg, serviceName: svc, ...rest } = parsed;
          return client.listSchemas({
            subscriptionId: sub,
            resourceGroupName: rg,
            serviceName: svc,
            ...rest,
          });
        }),
    },
    {
      name: "global_schema_get_entity_tag",
      description:
        "Gets the entity state (ETag) of a schema specified by its identifier (HEAD .../schemas/{schemaId}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}",
      operationId: "GlobalSchema_GetEntityTag",
      inputSchema: schemaSchema,
      handler: (input) => run(schemaSchema, input, async (parsed) => client.getSchemaEntityTag(parsed)),
    },
    {
      name: "global_schema_get",
      description:
        "Gets the details of a schema specified by its identifier (GET .../schemas/{schemaId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}",
      operationId: "GlobalSchema_Get",
      inputSchema: schemaSchema,
      handler: (input) => run(schemaSchema, input, async (parsed) => client.getSchema(parsed)),
    },
    {
      name: "global_schema_create_or_update",
      description:
        "Creates a new or updates an existing schema of the API Management service instance (PUT .../schemas/{schemaId}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}",
      operationId: "GlobalSchema_CreateOrUpdate",
      inputSchema: createOrUpdateSchemaSchema,
      handler: (input) =>
        run(createOrUpdateSchemaSchema, input, async (parsed) => {
          const { body, ...scope } = parsed;
          return client.createOrUpdateSchema(scope, body);
        }),
    },
    {
      name: "global_schema_delete",
      description: "Deletes a specific schema (DELETE .../schemas/{schemaId}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas/{schemaId}",
      operationId: "GlobalSchema_Delete",
      inputSchema: deleteSchemaSchema,
      handler: (input) =>
        run(deleteSchemaSchema, input, async (parsed) => {
          await client.deleteSchema(parsed);
          return { deleted: true, schemaId: parsed.schemaId };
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
