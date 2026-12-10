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

/** Semantic MCP server exposing every operation of the NamedValue API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-40";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";
const ENTITY_PATH = `${COLLECTION_PATH}/{namedValueId}`;

const resourceSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service instance name"),
  })
  .strict();

const namedValueSchema = resourceSchema.extend({
  namedValueId: z.string().min(1).describe("Identifier of the named value entity"),
});

const listSchema = resourceSchema
  .extend({
    $filter: z.string().min(1).optional().describe("OData filter, e.g. \"displayName eq 'key'\""),
    $top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    $skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    isKeyVaultRefreshFailed: z
      .boolean()
      .optional()
      .describe("When true only named values that failed a Key Vault refresh are returned"),
    apiVersion: z.string().min(1).optional().describe("Override the api-version query value"),
  })
  .strict();

const jsonBody = z.record(z.string(), z.unknown());

const createSchema = namedValueSchema
  .extend({
    body: jsonBody.describe("NamedValueCreateContract payload"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
    apiVersion: z.string().min(1).optional().describe("Override the api-version query value"),
  })
  .strict();

const updateSchema = namedValueSchema
  .extend({
    body: jsonBody.describe("NamedValueUpdateParameters payload"),
    ifMatch: z.string().min(1).describe("ETag of the entity to update (required)"),
    apiVersion: z.string().min(1).optional().describe("Override the api-version query value"),
  })
  .strict();

const deleteSchema = namedValueSchema
  .extend({
    ifMatch: z.string().min(1).describe("ETag of the entity to delete (required)"),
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

function envelope(status: number, body: unknown): unknown {
  return { status, body };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "named_value_list_by_service",
      description:
        "Lists the named values of an API Management service instance, with OData filter, paging and Key Vault refresh filtering.",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "NamedValue_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => {
          const result = await client.listNamedValues(parsed);
          return envelope(result.status, result.body);
        }),
    },
    {
      name: "named_value_get_entity_tag",
      description: "Reads the entity state (ETag) of a named value without returning its body.",
      method: "HEAD",
      path: ENTITY_PATH,
      operationId: "NamedValue_GetEntityTag",
      inputSchema: namedValueSchema,
      handler: (input) =>
        run(namedValueSchema, input, async (parsed) => {
          const result = await client.getEntityTag(parsed);
          return { status: result.status, etag: result.headers.get("ETag") };
        }),
    },
    {
      name: "named_value_get",
      description: "Gets the details of a named value; secrets are never included.",
      method: "GET",
      path: ENTITY_PATH,
      operationId: "NamedValue_Get",
      inputSchema: namedValueSchema,
      handler: (input) =>
        run(namedValueSchema, input, async (parsed) => {
          const result = await client.get(parsed);
          return envelope(result.status, result.body);
        }),
    },
    {
      name: "named_value_create_or_update",
      description: "Creates or updates a named value, optionally guarded by an If-Match ETag.",
      method: "PUT",
      path: ENTITY_PATH,
      operationId: "NamedValue_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) => {
          const result = await client.createOrUpdate(parsed);
          return envelope(result.status, result.body);
        }),
    },
    {
      name: "named_value_update",
      description: "Updates an existing named value; the If-Match ETag is mandatory.",
      method: "PATCH",
      path: ENTITY_PATH,
      operationId: "NamedValue_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) => {
          const result = await client.update(parsed);
          return envelope(result.status, result.body);
        }),
    },
    {
      name: "named_value_delete",
      description: "Deletes a named value from the service instance; the If-Match ETag is mandatory.",
      method: "DELETE",
      path: ENTITY_PATH,
      operationId: "NamedValue_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          const result = await client.delete(parsed);
          return envelope(result.status, result.body);
        }),
    },
    {
      name: "named_value_list_value",
      description: "Gets the secret value of a named value.",
      method: "POST",
      path: `${ENTITY_PATH}/listValue`,
      operationId: "NamedValue_ListValue",
      inputSchema: namedValueSchema,
      handler: (input) =>
        run(namedValueSchema, input, async (parsed) => {
          const result = await client.listValue(parsed);
          return envelope(result.status, result.body);
        }),
    },
    {
      name: "named_value_refresh_secret",
      description: "Refreshes the secret of a named value, e.g. after a Key Vault rotation.",
      method: "POST",
      path: `${ENTITY_PATH}/refreshSecret`,
      operationId: "NamedValue_RefreshSecret",
      inputSchema: namedValueSchema,
      handler: (input) =>
        run(namedValueSchema, input, async (parsed) => {
          const result = await client.refreshSecret(parsed);
          return envelope(result.status, result.body);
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
