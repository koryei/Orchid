import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LocationBasedServicesAccount,
  type LocationBasedServicesAccountKeys,
  type LocationBasedServicesAccounts,
  type LocationBasedServicesOperations,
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

/** Semantic MCP server exposing every operation of the LBS Resource Provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-locationbasedservices-2017-01-01-preview-swagger";
const SERVER_VERSION = "0.1.0";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");

const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the Azure Resource Group");

const accountName = z.string().min(1).describe("The name of the Location Based Services Account");

const sku = z
  .object({
    name: z.string().min(1).describe("The name of the SKU, in standard format (such as S0)"),
    tier: z.string().min(1).optional().describe("The SKU tier, derived from the SKU name"),
  })
  .strict();

const operationsSchema = z.object({}).strict();

const subscriptionSchema = z.object({ subscriptionId }).strict();

const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const accountSchema = z.object({ subscriptionId, resourceGroupName, accountName }).strict();

const moveSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    body: z
      .object({
        targetResourceGroup: z.string().min(1).describe("The name of the destination resource group"),
        resourceIds: z
          .array(z.string().min(1))
          .min(1)
          .describe("A list of resource names to move from the source resource group"),
      })
      .strict(),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    accountName,
    body: z
      .object({
        sku: sku.optional(),
        tags: z.record(z.string()).optional().describe("Key value pairs describing the resource"),
      })
      .strict(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    accountName,
    body: z
      .object({
        location: z.string().min(1).describe("The location of the resource"),
        sku,
        tags: z.record(z.string()).optional().describe("Key value pairs describing the resource"),
      })
      .strict(),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    accountName,
    body: z
      .object({
        keyType: z
          .enum(["primary", "secondary"])
          .describe("Whether to regenerate the primary or the secondary key"),
      })
      .strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "accounts_list_operations",
      description:
        "List operations available for the Location Based Services Resource Provider (GET /providers/Microsoft.LocationBasedServices/operations).",
      method: "GET",
      path: "/providers/Microsoft.LocationBasedServices/operations",
      operationId: "Accounts_ListOperations",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (): Promise<LocationBasedServicesOperations> =>
          client.accountsListOperations()
        ),
    },
    {
      name: "accounts_list_by_subscription",
      description:
        "Get all Location Based Services Accounts in a Subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.LocationBasedServices/accounts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.LocationBasedServices/accounts",
      operationId: "Accounts_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<LocationBasedServicesAccounts> =>
          client.accountsListBySubscription({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "accounts_move",
      description:
        "Move Location Based Services Accounts from one ResourceGroup (or Subscription) to another (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
      operationId: "Accounts_Move",
      inputSchema: moveSchema,
      handler: (input) =>
        run(moveSchema, input, async (parsed): Promise<void> => {
          await client.accountsMove({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            body: parsed.body,
          });
        }),
    },
    {
      name: "accounts_list_by_resource_group",
      description:
        "Get all Location Based Services Accounts in a Resource Group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts",
      operationId: "Accounts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<LocationBasedServicesAccounts> =>
          client.accountsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "accounts_delete",
      description:
        "Delete a Location Based Services Account (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}",
      operationId: "Accounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<void> => {
          await client.accountsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          });
        }),
    },
    {
      name: "accounts_get",
      description:
        "Get a Location Based Services Account (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}",
      operationId: "Accounts_Get",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<LocationBasedServicesAccount> =>
          client.accountsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          })
        ),
    },
    {
      name: "accounts_update",
      description:
        "Update the SKU or tags of a Location Based Services Account (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}",
      operationId: "Accounts_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<LocationBasedServicesAccount> =>
          client.accountsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "accounts_create_or_update",
      description:
        "Create or update a Location Based Services Account, which holds the keys for the LBS REST APIs (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}",
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<LocationBasedServicesAccount> =>
          client.accountsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "accounts_list_keys",
      description:
        "Get the primary and secondary keys used to authenticate against the Location Based Services REST APIs (POST .../accounts/{accountName}/listKeys).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}/listKeys",
      operationId: "Accounts_ListKeys",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<LocationBasedServicesAccountKeys> =>
          client.accountsListKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          })
        ),
    },
    {
      name: "accounts_regenerate_keys",
      description:
        "Regenerate either the primary or secondary key; the old key stops working immediately (POST .../accounts/{accountName}/regenerateKey).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LocationBasedServices/accounts/{accountName}/regenerateKey",
      operationId: "Accounts_RegenerateKeys",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<LocationBasedServicesAccountKeys> =>
          client.accountsRegenerateKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            body: parsed.body,
          })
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
