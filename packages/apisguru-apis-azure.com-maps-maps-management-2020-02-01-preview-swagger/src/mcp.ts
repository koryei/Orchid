import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountParams,
  type ClientOptions,
  type MapsAccount,
  type MapsAccountCreateParameters,
  type MapsAccountKeys,
  type MapsAccountUpdateParameters,
  type MapsAccounts,
  type MapsKeySpecification,
  type MapsOperations,
  type PrivateAtlas,
  type PrivateAtlasCreateParameters,
  type PrivateAtlasList,
  type PrivateAtlasParams,
  type PrivateAtlasUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Azure Maps Resource Provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-maps-maps-management-2020-02-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_PATH = "/providers/Microsoft.Maps";
const SUBSCRIPTION_PATH = `/subscriptions/{subscriptionId}${PROVIDER_PATH}`;
const RESOURCE_GROUP_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER_PATH}`;
const ACCOUNT_PATH = `${RESOURCE_GROUP_PATH}/accounts/{accountName}`;
const PRIVATE_ATLAS_PATH = `${ACCOUNT_PATH}/privateAtlases/{privateAtlasName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2020-02-01-preview)");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group. The name is case insensitive");

const accountNameSchema = z
  .string()
  .min(1)
  .max(98)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Maps Account");

const privateAtlasNameSchema = z
  .string()
  .min(1)
  .max(98)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Private Atlas instance");

const tagsSchema = z
  .record(z.string())
  .describe("Gets or sets a list of key value pairs that describe the resource");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the SKU, in standard format (such as S0)"),
    tier: z.string().min(1).optional().describe("Gets the sku tier. This is based on the SKU name"),
  })
  .strict();

const accountPropertiesSchema = z
  .object({
    "x-ms-client-id": z.string().min(1).optional().describe("A unique identifier for the maps account"),
  })
  .strict();

const accountSchema = z
  .object({
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    sku: skuSchema,
    tags: tagsSchema.optional(),
    properties: accountPropertiesSchema.optional(),
  })
  .strict();

const accountUpdateSchema = z
  .object({
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const keySpecificationSchema = z
  .object({
    keyType: z.enum(["primary", "secondary"]).describe("Whether the operation refers to the primary or secondary key"),
  })
  .strict();

const privateAtlasCreateSchema = z
  .object({
    location: z.string().min(1).describe("The location of the resource"),
    tags: tagsSchema.optional(),
  })
  .strict();

const privateAtlasUpdateSchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const operationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    account: accountSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateAccountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    parameters: accountUpdateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    keySpecification: keySpecificationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const privateAtlasSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    privateAtlasName: privateAtlasNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createPrivateAtlasSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    privateAtlasName: privateAtlasNameSchema,
    privateAtlas: privateAtlasCreateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updatePrivateAtlasSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    privateAtlasName: privateAtlasNameSchema,
    parameters: privateAtlasUpdateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

interface AccountScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
}

interface PrivateAtlasScope extends AccountScope {
  readonly privateAtlasName: string;
}

function toAccountParams(scope: AccountScope): AccountParams {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    accountName: scope.accountName,
  };
}

function toPrivateAtlasParams(scope: PrivateAtlasScope): PrivateAtlasParams {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    accountName: scope.accountName,
    privateAtlasName: scope.privateAtlasName,
  };
}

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "maps_list_operations",
      description: "List operations available for the Maps Resource Provider.",
      method: "GET",
      path: `${PROVIDER_PATH}/operations`,
      operationId: "Maps_ListOperations",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<MapsOperations> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_list_by_subscription",
      description: "Get all Maps Accounts in a Subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/accounts`,
      operationId: "Accounts_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<MapsAccounts> =>
          client.listAccountsBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_list_by_resource_group",
      description: "Get all Maps Accounts in a Resource Group.",
      method: "GET",
      path: `${RESOURCE_GROUP_PATH}/accounts`,
      operationId: "Accounts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<MapsAccounts> =>
          client.listAccountsByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_get",
      description: "Get a Maps Account.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Get",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<MapsAccount> =>
          client.getAccount(toAccountParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_create_or_update",
      description: "Create or update a Maps Account holding the keys used by the Maps REST APIs.",
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(createAccountSchema, input, async (parsed): Promise<MapsAccount> => {
          const body: MapsAccountCreateParameters = parsed.account;
          return client.createOrUpdateAccount(toAccountParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "accounts_update",
      description: "Update a Maps Account SKU or tags.",
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Update",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(updateAccountSchema, input, async (parsed): Promise<MapsAccount> => {
          const body: MapsAccountUpdateParameters = parsed.parameters;
          return client.updateAccount(toAccountParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "accounts_delete",
      description: "Delete a Maps Account.",
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Delete",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteAccount(toAccountParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "accounts_list_keys",
      description: "Get the keys used to authenticate against the Maps REST APIs.",
      method: "POST",
      path: `${ACCOUNT_PATH}/listKeys`,
      operationId: "Accounts_ListKeys",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<MapsAccountKeys> =>
          client.listAccountKeys(toAccountParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_regenerate_keys",
      description: "Regenerate either the primary or secondary key used by the Maps REST APIs.",
      method: "POST",
      path: `${ACCOUNT_PATH}/regenerateKey`,
      operationId: "Accounts_RegenerateKeys",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<MapsAccountKeys> => {
          const body: MapsKeySpecification = parsed.keySpecification;
          return client.regenerateAccountKeys(toAccountParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "private_atlases_list_by_account",
      description: "Get all Private Atlas instances for an Azure Maps Account.",
      method: "GET",
      path: `${ACCOUNT_PATH}/privateAtlases`,
      operationId: "PrivateAtlases_ListByAccount",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<PrivateAtlasList> =>
          client.listPrivateAtlases(toAccountParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "private_atlases_get",
      description: "Get a Private Atlas resource.",
      method: "GET",
      path: PRIVATE_ATLAS_PATH,
      operationId: "PrivateAtlases_Get",
      inputSchema: privateAtlasSchemaInput,
      handler: (input) =>
        run(privateAtlasSchemaInput, input, async (parsed): Promise<PrivateAtlas> =>
          client.getPrivateAtlas(toPrivateAtlasParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "private_atlases_create_or_update",
      description: "Create or update a Private Atlas resource for an existing Maps Account.",
      method: "PUT",
      path: PRIVATE_ATLAS_PATH,
      operationId: "PrivateAtlases_CreateOrUpdate",
      inputSchema: createPrivateAtlasSchema,
      handler: (input) =>
        run(createPrivateAtlasSchema, input, async (parsed): Promise<PrivateAtlas> => {
          const body: PrivateAtlasCreateParameters = parsed.privateAtlas;
          return client.createOrUpdatePrivateAtlas(toPrivateAtlasParams(parsed), body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "private_atlases_update",
      description: "Update a Private Atlas resource tags.",
      method: "PATCH",
      path: PRIVATE_ATLAS_PATH,
      operationId: "PrivateAtlases_Update",
      inputSchema: updatePrivateAtlasSchema,
      handler: (input) =>
        run(updatePrivateAtlasSchema, input, async (parsed): Promise<PrivateAtlas> => {
          const body: PrivateAtlasUpdateParameters = parsed.parameters;
          return client.updatePrivateAtlas(toPrivateAtlasParams(parsed), body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "private_atlases_delete",
      description: "Delete a Private Atlas resource.",
      method: "DELETE",
      path: PRIVATE_ATLAS_PATH,
      operationId: "PrivateAtlases_Delete",
      inputSchema: privateAtlasSchemaInput,
      handler: (input) =>
        run(privateAtlasSchemaInput, input, async (parsed): Promise<null> => {
          await client.deletePrivateAtlas(toPrivateAtlasParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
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
