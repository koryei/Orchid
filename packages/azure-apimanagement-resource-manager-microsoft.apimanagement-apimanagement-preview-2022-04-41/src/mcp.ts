import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_PATHS,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-41";
const SERVER_VERSION = "2022-04-01-preview";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the value configured on the client");

const resourceGroupName = z.string().min(1).describe("Resource group containing the service");
const serviceName = z.string().min(1).describe("API Management service instance name");
const namedValueId = z.string().min(1).describe("Identifier of the named value entity");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * to force the operation regardless of the current state");

const servicePath = { subscriptionId, resourceGroupName, serviceName };
const namedValuePath = { ...servicePath, namedValueId };

const keyVaultSchema = z
  .object({
    secretIdentifier: z.string().min(1).optional().describe("Key Vault secret identifier"),
    identityClientId: z.string().min(1).optional().describe("Managed identity client id"),
  })
  .strict();

const namedValueCreateBody = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).describe("Unique display name of the named value"),
        value: z.string().optional().describe("Value or Key Vault reference of the named value"),
        secret: z.boolean().optional().describe("Whether the value is a secret"),
        tags: z.array(z.string()).optional().describe("Optional tags"),
        keyVault: keyVaultSchema.optional().describe("Key Vault reference"),
      })
      .strict(),
  })
  .strict();

const namedValueUpdateBody = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).optional(),
        value: z.string().optional(),
        secret: z.boolean().optional(),
        tags: z.array(z.string()).optional(),
        keyVault: keyVaultSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...servicePath,
    $filter: z.string().min(1).optional().describe("OData filter expression"),
    $top: z.number().int().nonnegative().optional().describe("Number of records to return"),
    $skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    isKeyVaultRefreshFailed: z
      .boolean()
      .optional()
      .describe("When true, only named values whose Key Vault refresh failed are returned"),
    apiVersion: z.string().min(1).optional().describe("Override the api-version query value"),
  })
  .strict();

const getSchema = z.object({ ...namedValuePath }).strict();

const createOrUpdateSchema = z
  .object({ ...namedValuePath, ifMatch: ifMatch.optional(), body: namedValueCreateBody })
  .strict();

const updateSchema = z
  .object({ ...namedValuePath, ifMatch, body: namedValueUpdateBody })
  .strict();

const deleteSchema = z.object({ ...namedValuePath, ifMatch }).strict();

const refreshSchema = z.object({ ...namedValuePath }).strict();

function textResult(data: unknown): McpToolResult {
  if (data instanceof Headers) {
    const entries: Record<string, string> = {};
    data.forEach((value, key) => {
      entries[key] = value;
    });
    return { content: [{ type: "text", text: JSON.stringify(entries) }] };
  }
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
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
      name: "named_value_list_by_service",
      description:
        "Lists a collection of named values defined within an API Management service instance.",
      method: "GET",
      path: SDK_PATHS.list,
      operationId: "NamedValue_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<NamedValueCollection> =>
          client.namedValueListByService(parsed)
        ),
    },
    {
      name: "named_value_get_entity_tag",
      description: "Gets the entity state (ETag) version of the named value by its identifier.",
      method: "HEAD",
      path: SDK_PATHS.item,
      operationId: "NamedValue_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Headers> => client.namedValueGetEntityTag(parsed)),
    },
    {
      name: "named_value_get",
      description: "Gets the details of the named value specified by its identifier.",
      method: "GET",
      path: SDK_PATHS.item,
      operationId: "NamedValue_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NamedValueContract> => client.namedValueGet(parsed)),
    },
    {
      name: "named_value_create_or_update",
      description: "Creates or updates a named value entity.",
      method: "PUT",
      path: SDK_PATHS.item,
      operationId: "NamedValue_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<NamedValueContract> => client.namedValueCreateOrUpdate(parsed)
        ),
    },
    {
      name: "named_value_update",
      description: "Updates the specific named value.",
      method: "PATCH",
      path: SDK_PATHS.item,
      operationId: "NamedValue_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<NamedValueContract> => client.namedValueUpdate(parsed)
        ),
    },
    {
      name: "named_value_delete",
      description: "Deletes the specific named value from the API Management service instance.",
      method: "DELETE",
      path: SDK_PATHS.item,
      operationId: "NamedValue_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.namedValueDelete(parsed);
          return "deleted";
        }),
    },
    {
      name: "named_value_list_value",
      description: "Gets the secret of the named value specified by its identifier.",
      method: "POST",
      path: SDK_PATHS.listValue,
      operationId: "NamedValue_ListValue",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<NamedValueSecretContract> => client.namedValueListValue(parsed)
        ),
    },
    {
      name: "named_value_refresh_secret",
      description: "Refreshes the secret of the named value specified by its identifier.",
      method: "POST",
      path: SDK_PATHS.refreshSecret,
      operationId: "NamedValue_RefreshSecret",
      inputSchema: refreshSchema,
      handler: (input) =>
        run(
          refreshSchema,
          input,
          async (parsed): Promise<NamedValueContract> => client.namedValueRefreshSecret(parsed)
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
