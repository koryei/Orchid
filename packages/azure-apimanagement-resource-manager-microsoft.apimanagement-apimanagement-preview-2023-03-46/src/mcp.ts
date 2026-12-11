import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NamedValueCollection,
  type NamedValueContract,
  type NamedValueSecretContract,
  type NamedValueWriteResult,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-46";
const SERVER_VERSION = "2023-03-01-preview";

const NAMED_VALUES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";
const NAMED_VALUE_PATH = `${NAMED_VALUES_PATH}/{namedValueId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id (falls back to client default)"),
  resourceGroupName: z.string().min(1).optional().describe("Resource group (falls back to client default)"),
  serviceName: z.string().min(1).optional().describe("API Management service name (falls back to client default)"),
};

const namedValueScopeShape = {
  ...scopeShape,
  namedValueId: z.string().min(1).describe("Identifier of the named value entity"),
};

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().min(1).optional().describe("OData $filter expression over tags or displayName"),
    top: z.number().int().positive().optional().describe("Maximum number of entries to return ($top)"),
    skip: z.number().int().nonnegative().optional().describe("Number of entries to skip ($skip)"),
    isKeyVaultRefreshFailed: z
      .boolean()
      .optional()
      .describe("When true only named values whose Key Vault refresh failed are returned"),
  })
  .strict();

const getSchema = z.object({ ...namedValueScopeShape }).strict();
const createSchema = z
  .object({
    ...namedValueScopeShape,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
    displayName: z.string().min(1).describe("Display name of the named value"),
    value: z.string().optional().describe("Plain value stored by the named value"),
    tags: z.array(z.string().min(1)).optional().describe("Tags used to filter named values"),
    secret: z.boolean().optional().describe("Marks the named value as a secret"),
    keyVault: z
      .object({
        secretIdentifier: z.string().min(1).optional().describe("Key Vault secret identifier"),
        identityClientId: z.string().min(1).optional().describe("Managed identity client id"),
      })
      .strict()
      .optional()
      .describe("Key Vault backing of the secret"),
  })
  .strict();
const updateSchema = z
  .object({
    ...namedValueScopeShape,
    ifMatch: z.string().min(1).describe("ETag of the entity being updated (required If-Match)"),
    displayName: z.string().min(1).optional().describe("New display name"),
    value: z.string().optional().describe("New plain value"),
    tags: z.array(z.string().min(1)).optional().describe("Replacement tag set"),
    secret: z.boolean().optional().describe("Marks the named value as a secret"),
  })
  .strict();
const deleteSchema = z
  .object({
    ...namedValueScopeShape,
    ifMatch: z.string().min(1).describe("ETag of the entity being deleted (required If-Match)"),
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
      name: "named_value_list_by_service",
      description: `Lists a collection of named values defined within a service instance (GET ${NAMED_VALUES_PATH}).`,
      method: "GET",
      path: NAMED_VALUES_PATH,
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
      description: `Gets the entity state (ETag) version of a named value (HEAD ${NAMED_VALUE_PATH}).`,
      method: "HEAD",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<{ etag: string | null }> => ({
          etag: await client.getNamedValueEntityTag(parsed),
        })),
    },
    {
      name: "named_value_get",
      description: `Gets the details of a named value without secrets (GET ${NAMED_VALUE_PATH}).`,
      method: "GET",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NamedValueContract> => client.getNamedValue(parsed)),
    },
    {
      name: "named_value_create_or_update",
      description: `Creates or updates a named value (PUT ${NAMED_VALUE_PATH}).`,
      method: "PUT",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<NamedValueWriteResult> =>
          client.createOrUpdateNamedValue(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              namedValueId: parsed.namedValueId,
              ifMatch: parsed.ifMatch,
            },
            {
              properties: {
                displayName: parsed.displayName,
                value: parsed.value,
                tags: parsed.tags,
                secret: parsed.secret,
                keyVault: parsed.keyVault,
              },
            }
          )
        ),
    },
    {
      name: "named_value_update",
      description: `Updates an existing named value (PATCH ${NAMED_VALUE_PATH}).`,
      method: "PATCH",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<NamedValueWriteResult> =>
          client.updateNamedValue(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              namedValueId: parsed.namedValueId,
              ifMatch: parsed.ifMatch,
            },
            {
              properties: {
                displayName: parsed.displayName,
                value: parsed.value,
                tags: parsed.tags,
                secret: parsed.secret,
              },
            }
          )
        ),
    },
    {
      name: "named_value_delete",
      description: `Deletes a named value from the service instance (DELETE ${NAMED_VALUE_PATH}).`,
      method: "DELETE",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteNamedValue({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            namedValueId: parsed.namedValueId,
            ifMatch: parsed.ifMatch,
          });
          return { deleted: true };
        }),
    },
    {
      name: "named_value_list_value",
      description: `Gets the secret of a named value (POST ${NAMED_VALUE_PATH}/listValue).`,
      method: "POST",
      path: `${NAMED_VALUE_PATH}/listValue`,
      operationId: "NamedValue_ListValue",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NamedValueSecretContract> =>
          client.listNamedValueSecret(parsed)
        ),
    },
    {
      name: "named_value_refresh_secret",
      description: `Refreshes the secret of a named value from Key Vault (POST ${NAMED_VALUE_PATH}/refreshSecret).`,
      method: "POST",
      path: `${NAMED_VALUE_PATH}/refreshSecret`,
      operationId: "NamedValue_RefreshSecret",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NamedValueWriteResult> =>
          client.refreshNamedValueSecret(parsed)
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
