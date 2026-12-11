import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GlobalSchemaCollection,
  type GlobalSchemaContract,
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

/** Semantic MCP server exposing every operation of the Azure API Management Schema API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-47";
const SERVER_VERSION = "2023-05-01-preview";

const SCHEMAS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas";
const SCHEMA_PATH = `${SCHEMAS_PATH}/{schemaId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData filter, e.g. name eq 'mySchema'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const entityTagSchema = z.object({ ...scopeShape, schemaId: z.string().min(1) }).strict();

const getSchemaSchema = z.object({ ...scopeShape, schemaId: z.string().min(1) }).strict();

const upsertSchema = z
  .object({
    ...scopeShape,
    schemaId: z.string().min(1),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
    body: z
      .object({
        properties: z
          .object({
            description: z.string().optional(),
            schemaType: z.string().optional(),
            value: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    schemaId: z.string().min(1),
    ifMatch: z.string().min(1).optional().describe("Required ETag of the schema to delete"),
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
        "Lists a collection of schemas registered with the API Management service instance (GET /schemas).",
      method: "GET",
      path: SCHEMAS_PATH,
      operationId: "GlobalSchema_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<GlobalSchemaCollection> =>
          client.listSchemas({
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
      name: "global_schema_get_entity_tag",
      description: "Gets the entity state (ETag) of the schema specified by its identifier (HEAD).",
      method: "HEAD",
      path: SCHEMA_PATH,
      operationId: "GlobalSchema_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed): Promise<string> =>
          client.getSchemaEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            schemaId: parsed.schemaId,
          })
        ),
    },
    {
      name: "global_schema_get",
      description: "Gets the details of the schema specified by its identifier (GET /schemas/{schemaId}).",
      method: "GET",
      path: SCHEMA_PATH,
      operationId: "GlobalSchema_Get",
      inputSchema: getSchemaSchema,
      handler: (input) =>
        run(getSchemaSchema, input, async (parsed): Promise<GlobalSchemaContract> =>
          client.getSchema({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            schemaId: parsed.schemaId,
          })
        ),
    },
    {
      name: "global_schema_create_or_update",
      description: "Creates a new or updates an existing schema of the service instance (PUT).",
      method: "PUT",
      path: SCHEMA_PATH,
      operationId: "GlobalSchema_CreateOrUpdate",
      inputSchema: upsertSchema,
      handler: (input) =>
        run(upsertSchema, input, async (parsed): Promise<GlobalSchemaContract> =>
          client.createOrUpdateSchema(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              schemaId: parsed.schemaId,
              ifMatch: parsed.ifMatch,
            },
            parsed.body
          )
        ),
    },
    {
      name: "global_schema_delete",
      description: "Deletes the specified schema from the service instance (DELETE).",
      method: "DELETE",
      path: SCHEMA_PATH,
      operationId: "GlobalSchema_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteSchema({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            schemaId: parsed.schemaId,
            ifMatch: parsed.ifMatch,
          });
          return "deleted";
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
