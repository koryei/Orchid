import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NamedValueContract,
  type NamedValueList,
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

/** Semantic MCP server exposing every operation of the NamedValue provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-37";
const SERVER_VERSION = "0.0.1";

const NAMED_VALUES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";
const NAMED_VALUE_PATH = `${NAMED_VALUES_PATH}/{namedValueId}`;
const NAMED_VALUE_SECRET_PATH = `${NAMED_VALUE_PATH}/listValue`;
const NAMED_VALUE_REFRESH_SECRET_PATH = `${NAMED_VALUE_PATH}/refreshSecret`;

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

const namedValueIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the NamedValue");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-01-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity; use \"*\" for an unconditional operation");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
} as const;

const idShape = { ...scopeShape, namedValueId: namedValueIdSchema } as const;

const namedValuePropertiesSchema = z
  .object({
    displayName: z
      .string()
      .min(1)
      .max(256)
      .regex(/^[A-Za-z0-9-._]+$/)
      .describe("Unique name of NamedValue"),
    value: z
      .string()
      .min(1)
      .max(4096)
      .optional()
      .describe("Value of the NamedValue; may contain policy expressions"),
    secret: z.boolean().optional().describe("Whether the value is a secret"),
    tags: z.array(z.string()).max(32).optional().describe("Optional tags used for filtering"),
  })
  .strict();

const listByServiceSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .optional()
      .describe(
        "OData filter over tags and displayName (eq, ne, gt, ge, lt, le, substringof, contains, startswith, endswith, any, all)"
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    isKeyVaultRefreshFailed: z
      .boolean()
      .optional()
      .describe("When true, only NamedValues whose Key Vault refresh failed are returned"),
  })
  .strict();

const deleteSchema = z.object({ ...idShape, ifMatch: ifMatchSchema }).strict();

const getSchema = z.object({ ...idShape }).strict();

const updateSchema = z
  .object({
    ...idShape,
    ifMatch: ifMatchSchema,
    properties: namedValuePropertiesSchema.optional().describe("NamedValue update properties"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...idShape,
    ifMatch: ifMatchSchema,
    properties: namedValuePropertiesSchema.describe("NamedValue create properties"),
  })
  .strict();

const listValueSchema = z.object({ ...idShape }).strict();

const refreshSecretSchema = z.object({ ...idShape }).strict();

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

type ListByServiceInput = z.infer<typeof listByServiceSchema>;
type DeleteInput = z.infer<typeof deleteSchema>;
type GetInput = z.infer<typeof getSchema>;
type UpdateInput = z.infer<typeof updateSchema>;
type CreateOrUpdateInput = z.infer<typeof createOrUpdateSchema>;
type ListValueInput = z.infer<typeof listValueSchema>;
type RefreshSecretInput = z.infer<typeof refreshSecretSchema>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "named_value_list_by_service",
      description:
        "Lists a collection of NamedValues defined within an API Management service instance (GET .../namedValues).",
      method: "GET",
      path: NAMED_VALUES_PATH,
      operationId: "NamedValue_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(listByServiceSchema, input, async (parsed: ListByServiceInput): Promise<NamedValueList> =>
          client.namedValueListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              isKeyVaultRefreshFailed: parsed.isKeyVaultRefreshFailed,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "named_value_delete",
      description:
        "Deletes a specific NamedValue from the API Management service instance (DELETE .../namedValues/{namedValueId}). Requires If-Match.",
      method: "DELETE",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed: DeleteInput): Promise<string> => {
          await client.namedValueDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              namedValueId: parsed.namedValueId,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch ?? "*" }
          );
          return "deleted";
        }),
    },
    {
      name: "named_value_get",
      description:
        "Gets the details of the NamedValue specified by its identifier (GET .../namedValues/{namedValueId}).",
      method: "GET",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed: GetInput): Promise<NamedValueContract> =>
          client.namedValueGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              namedValueId: parsed.namedValueId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "named_value_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the NamedValue specified by its identifier (HEAD .../namedValues/{namedValueId}).",
      method: "HEAD",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed: GetInput): Promise<Record<string, string>> => {
          const headers = await client.namedValueGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              namedValueId: parsed.namedValueId,
            },
            { apiVersion: parsed.apiVersion }
          );
          const out: Record<string, string> = {};
          headers.forEach((value, key) => {
            out[key] = value;
          });
          return out;
        }),
    },
    {
      name: "named_value_update",
      description:
        "Updates the specific NamedValue (PATCH .../namedValues/{namedValueId}). Requires If-Match.",
      method: "PATCH",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed: UpdateInput): Promise<NamedValueContract> =>
          client.namedValueUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              namedValueId: parsed.namedValueId,
            },
            { properties: parsed.properties },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch ?? "*" }
          )
        ),
    },
    {
      name: "named_value_create_or_update",
      description: "Creates or updates a NamedValue (PUT .../namedValues/{namedValueId}).",
      method: "PUT",
      path: NAMED_VALUE_PATH,
      operationId: "NamedValue_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed: CreateOrUpdateInput): Promise<NamedValueContract> =>
          client.namedValueCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              namedValueId: parsed.namedValueId,
            },
            { properties: parsed.properties },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "named_value_list_value",
      description: "Gets the secret value of the NamedValue (POST .../namedValues/{namedValueId}/listValue).",
      method: "POST",
      path: NAMED_VALUE_SECRET_PATH,
      operationId: "NamedValue_ListValue",
      inputSchema: listValueSchema,
      handler: (input) =>
        run(listValueSchema, input, async (parsed: ListValueInput): Promise<NamedValueSecretContract> =>
          client.namedValueListValue(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              namedValueId: parsed.namedValueId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "named_value_refresh_secret",
      description:
        "Refreshes the secret of the NamedValue specified by its identifier (POST .../namedValues/{namedValueId}/refreshSecret).",
      method: "POST",
      path: NAMED_VALUE_REFRESH_SECRET_PATH,
      operationId: "NamedValue_RefreshSecret",
      inputSchema: refreshSecretSchema,
      handler: (input) =>
        run(refreshSecretSchema, input, async (parsed: RefreshSecretInput): Promise<NamedValueContract> =>
          client.namedValueRefreshSecret(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              namedValueId: parsed.namedValueId,
            },
            { apiVersion: parsed.apiVersion }
          )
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
