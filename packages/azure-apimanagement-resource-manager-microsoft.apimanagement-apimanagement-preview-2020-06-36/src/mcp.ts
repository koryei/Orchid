import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NamedValueCollection,
  type NamedValueContract,
  type NamedValueSecretContract,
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

/** Semantic MCP server exposing every operation of the NamedValue API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-36";
const SERVER_VERSION = "2020-06-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const NAMED_VALUE_PATH = `${SERVICE_PATH}/namedValues/{namedValueId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).optional().describe("Resource group containing the service"),
  serviceName: z.string().min(1).optional().describe("API Management service instance name"),
};

const namedValueScopeShape = {
  ...scopeShape,
  namedValueId: z.string().min(1).describe("Identifier of the named value entity"),
};

const propertiesSchema = z
  .object({
    displayName: z.string().min(1).optional(),
    value: z.string().optional(),
    secret: z.boolean().optional(),
    tags: z.array(z.string()).optional(),
    keyVault: z
      .object({
        secretIdentifier: z.string().min(1).optional(),
        identityClientId: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData filter, e.g. displayName eq 'x'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    isKeyVaultRefreshFailed: z
      .boolean()
      .optional()
      .describe("When true, only named values whose Key Vault refresh failed"),
  })
  .strict();

const entityTagSchema = z.object({ ...namedValueScopeShape }).strict();
const getSchema = z.object({ ...namedValueScopeShape }).strict();

const createSchema = z
  .object({
    ...namedValueScopeShape,
    properties: propertiesSchema.describe("Named value properties to create or update"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

const updateSchema = z
  .object({
    ...namedValueScopeShape,
    properties: propertiesSchema.describe("Named value properties to update"),
    ifMatch: z.string().min(1).describe("Required ETag of the current entity state"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...namedValueScopeShape,
    ifMatch: z.string().min(1).describe("Required ETag of the current entity state"),
  })
  .strict();

const listValueSchema = z.object({ ...namedValueScopeShape }).strict();
const refreshSecretSchema = z.object({ ...namedValueScopeShape }).strict();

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
      name: "named_value_list_by_service",
      description:
        "Lists the named values defined within an API Management service instance (GET /namedValues), optionally filtered and paged.",
      method: "GET",
      path: `${SERVICE_PATH}/namedValues`,
      operationId: "NamedValue_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<NamedValueCollection> =>
          client.listNamedValues({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            isKeyVaultRefreshFailed: parsed.isKeyVaultRefreshFailed,
          })
        ),
    },
    {
      name: "named_value_get_entity_tag",
      description:
        "Gets the entity state (ETag) of a named value without its body (HEAD /namedValues/{namedValueId}).",
      method: "HEAD",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed): Promise<string> => {
          const etag = await client.getNamedValueEntityTag(parsed.namedValueId, parsed);
          return etag ?? "";
        }),
    },
    {
      name: "named_value_get",
      description: "Gets the details of a named value, without secrets (GET /namedValues/{namedValueId}).",
      method: "GET",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NamedValueContract> =>
          client.getNamedValue(parsed.namedValueId, parsed)
        ),
    },
    {
      name: "named_value_create_or_update",
      description: "Creates or updates a named value (PUT /namedValues/{namedValueId}).",
      method: "PUT",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<NamedValueContract> =>
          client.createOrUpdateNamedValue(
            parsed.namedValueId,
            { properties: parsed.properties },
            { ...parsed, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "named_value_update",
      description:
        "Updates a named value, requiring the current ETag (PATCH /namedValues/{namedValueId}).",
      method: "PATCH",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<NamedValueContract> =>
          client.updateNamedValue(
            parsed.namedValueId,
            { properties: parsed.properties },
            parsed.ifMatch,
            parsed
          )
        ),
    },
    {
      name: "named_value_delete",
      description:
        "Deletes a named value, requiring the current ETag (DELETE /namedValues/{namedValueId}).",
      method: "DELETE",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.deleteNamedValue(parsed.namedValueId, parsed.ifMatch, parsed);
          return "deleted";
        }),
    },
    {
      name: "named_value_list_value",
      description:
        "Reads the secret value of a named value (POST /namedValues/{namedValueId}/listValue).",
      method: "POST",
      path: `${NAMED_VALUE_PATH}/listValue`,
      operationId: "NamedValue_ListValue",
      inputSchema: listValueSchema,
      handler: (input) =>
        run(listValueSchema, input, async (parsed): Promise<NamedValueSecretContract> =>
          client.listNamedValueSecret(parsed.namedValueId, parsed)
        ),
    },
    {
      name: "named_value_refresh_secret",
      description:
        "Refreshes the secret of a named value from its source (POST /namedValues/{namedValueId}/refreshSecret).",
      method: "POST",
      path: `${NAMED_VALUE_PATH}/refreshSecret`,
      operationId: "NamedValue_RefreshSecret",
      inputSchema: refreshSecretSchema,
      handler: (input) =>
        run(refreshSecretSchema, input, async (parsed): Promise<NamedValueContract> =>
          client.refreshNamedValueSecret(parsed.namedValueId, parsed)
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
