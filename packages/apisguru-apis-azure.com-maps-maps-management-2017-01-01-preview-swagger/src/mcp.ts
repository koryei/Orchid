import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountParams,
  type MapsAccount,
  type MapsAccountKeys,
  type MapsAccounts,
  type MapsOperations,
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

/** Semantic MCP server exposing every operation of the Azure Maps RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-maps-maps-management-2017-01-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Maps/operations";
const SUBSCRIPTION_ACCOUNTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Maps/accounts";
const MOVE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources";
const GROUP_ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts";
const ACCOUNT_PATH = `${GROUP_ACCOUNTS_PATH}/{accountName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-01-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the Azure Resource Group");

const accountNameSchema = z.string().min(1).describe("The name of the Maps Account");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the SKU, in standard format (such as S0)"),
    tier: z.string().optional().describe("Gets the sku tier. This is based on the SKU name"),
  })
  .strict();

const tagsSchema = z
  .record(z.string())
  .describe("A list of key value pairs that describe the resource (maximum 15 tags)");

const createBodySchema = z
  .object({
    location: z.string().min(1).describe("The location of the resource"),
    sku: skuSchema,
    tags: tagsSchema.optional(),
  })
  .strict();

const updateBodySchema = z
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

const moveBodySchema = z
  .object({
    targetResourceGroup: z.string().min(1).describe("The name of the destination resource group"),
    resourceIds: z.array(z.string()).describe("A list of resource names to move from the source resource group"),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const listBySubscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const moveSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    body: moveBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    body: createBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    body: updateBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    body: keySpecificationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

function accountParams(parsed: z.infer<typeof accountSchema>): AccountParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    accountName: parsed.accountName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "accounts_list_operations",
      description:
        "List operations available for the Maps Resource Provider from GET /providers/Microsoft.Maps/operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Accounts_ListOperations",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<MapsOperations> =>
          client.accountsListOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_list_by_subscription",
      description:
        "Get all Maps Accounts in a Subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Maps/accounts.",
      method: "GET",
      path: SUBSCRIPTION_ACCOUNTS_PATH,
      operationId: "Accounts_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed): Promise<MapsAccounts> =>
          client.accountsListBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_move",
      description:
        "Moves Maps Accounts from one ResourceGroup (or Subscription) to another via POST " +
        `${MOVE_PATH}.`,
      method: "POST",
      path: MOVE_PATH,
      operationId: "Accounts_Move",
      inputSchema: moveSchema,
      handler: (input) =>
        run(moveSchema, input, async (parsed): Promise<undefined> =>
          client.accountsMove({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_list_by_resource_group",
      description:
        "Get all Maps Accounts in a Resource Group from GET " +
        `${GROUP_ACCOUNTS_PATH}.`,
      method: "GET",
      path: GROUP_ACCOUNTS_PATH,
      operationId: "Accounts_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<MapsAccounts> =>
          client.accountsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_get",
      description: `Get a Maps Account from GET ${ACCOUNT_PATH}.`,
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Get",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<MapsAccount> =>
          client.accountsGet(accountParams(parsed))
        ),
    },
    {
      name: "accounts_create_or_update",
      description:
        "Create or update a Maps Account. A Maps Account holds the keys which allow access to the Maps REST APIs, " +
        `from PUT ${ACCOUNT_PATH}.`,
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<MapsAccount> =>
          client.accountsCreateOrUpdate({ ...accountParams(parsed), body: parsed.body })
        ),
    },
    {
      name: "accounts_update",
      description:
        "Updates a Maps Account. Only a subset of the parameters may be updated after creation, such as Sku and " +
        `Tags, from PATCH ${ACCOUNT_PATH}.`,
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<MapsAccount> =>
          client.accountsUpdate({ ...accountParams(parsed), body: parsed.body })
        ),
    },
    {
      name: "accounts_delete",
      description: `Delete a Maps Account via DELETE ${ACCOUNT_PATH}.`,
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<undefined> => client.accountsDelete(accountParams(parsed))),
    },
    {
      name: "accounts_list_keys",
      description:
        "Get the keys to use with the Maps APIs. A key is used to authenticate and authorize access to the Maps REST " +
        `APIs, from POST ${ACCOUNT_PATH}/listKeys.`,
      method: "POST",
      path: `${ACCOUNT_PATH}/listKeys`,
      operationId: "Accounts_ListKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<MapsAccountKeys> =>
          client.accountsListKeys(accountParams(parsed))
        ),
    },
    {
      name: "accounts_regenerate_keys",
      description:
        "Regenerate either the primary or secondary key for use with the Maps APIs. The old key stops working " +
        `immediately, from POST ${ACCOUNT_PATH}/regenerateKey.`,
      method: "POST",
      path: `${ACCOUNT_PATH}/regenerateKey`,
      operationId: "Accounts_RegenerateKeys",
      inputSchema: regenerateKeysSchema,
      handler: (input) =>
        run(regenerateKeysSchema, input, async (parsed): Promise<MapsAccountKeys> =>
          client.accountsRegenerateKeys({ ...accountParams(parsed), body: parsed.body })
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
