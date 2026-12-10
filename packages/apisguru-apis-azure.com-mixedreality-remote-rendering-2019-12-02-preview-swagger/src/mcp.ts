import { z } from "zod";
import {
  ApiError,
  RemoteRenderingClient,
  type AccountKeys,
  type AccountRef,
  type RemoteRenderingAccount,
  type RemoteRenderingAccountPage,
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

/** Semantic MCP server exposing every operation of the Remote Rendering API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mixedreality-remote-rendering-2019-12-02-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_LIST_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/remoteRenderingAccounts";
const RESOURCE_GROUP_LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts";
const ACCOUNT_PATH = `${RESOURCE_GROUP_LIST_PATH}/{accountName}`;
const ACCOUNT_KEYS_PATH = `${ACCOUNT_PATH}/keys`;

const nameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "must match ^[-\\w\\._\\(\\)]+$");

const subscriptionRefSchema = z.object({ subscriptionId: z.string().min(1) }).strict();

const resourceGroupRefSchema = z
  .object({ subscriptionId: z.string().min(1), resourceGroupName: nameSchema })
  .strict();

const accountRefSchema = z
  .object({
    subscriptionId: z.string().min(1),
    resourceGroupName: nameSchema,
    accountName: nameSchema,
  })
  .strict();

const accountBodySchema = z
  .object({
    location: z.string().min(1),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({ accountDomain: z.string().optional(), accountId: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const accountWithBodySchema = accountRefSchema.extend({ body: accountBodySchema }).strict();

const regenerateKeysSchema = accountRefSchema
  .extend({ serial: z.union([z.literal(1), z.literal(2)]).default(1) })
  .strict();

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

function toAccountRef(parsed: z.infer<typeof accountRefSchema>): AccountRef {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    accountName: parsed.accountName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RemoteRenderingClient): readonly McpTool[] {
  return [
    {
      name: "remote_rendering_accounts_list_by_subscription",
      description:
        "Lists the Remote Rendering accounts in an Azure subscription. The response is pageable via nextLink.",
      method: "GET",
      path: SUBSCRIPTION_LIST_PATH,
      operationId: "RemoteRenderingAccounts_ListBySubscription",
      inputSchema: subscriptionRefSchema,
      handler: (input) =>
        run(
          subscriptionRefSchema,
          input,
          async (parsed): Promise<RemoteRenderingAccountPage> =>
            client.listBySubscription({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "remote_rendering_accounts_list_by_resource_group",
      description:
        "Lists the Remote Rendering accounts inside one Azure resource group. The response is pageable via nextLink.",
      method: "GET",
      path: RESOURCE_GROUP_LIST_PATH,
      operationId: "RemoteRenderingAccounts_ListByResourceGroup",
      inputSchema: resourceGroupRefSchema,
      handler: (input) =>
        run(
          resourceGroupRefSchema,
          input,
          async (parsed): Promise<RemoteRenderingAccountPage> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
            })
        ),
    },
    {
      name: "remote_rendering_accounts_get",
      description: "Retrieves a single Remote Rendering account by name.",
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "RemoteRenderingAccounts_Get",
      inputSchema: accountRefSchema,
      handler: (input) =>
        run(
          accountRefSchema,
          input,
          async (parsed): Promise<RemoteRenderingAccount> => client.get(toAccountRef(parsed))
        ),
    },
    {
      name: "remote_rendering_accounts_create",
      description: "Creates or replaces a Remote Rendering account with the supplied resource body.",
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "RemoteRenderingAccounts_Create",
      inputSchema: accountWithBodySchema,
      handler: (input) =>
        run(
          accountWithBodySchema,
          input,
          async (parsed): Promise<RemoteRenderingAccount> =>
            client.create(toAccountRef(parsed), parsed.body)
        ),
    },
    {
      name: "remote_rendering_accounts_update",
      description: "Updates the tags and properties of an existing Remote Rendering account.",
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "RemoteRenderingAccounts_Update",
      inputSchema: accountWithBodySchema,
      handler: (input) =>
        run(
          accountWithBodySchema,
          input,
          async (parsed): Promise<RemoteRenderingAccount> =>
            client.update(toAccountRef(parsed), parsed.body)
        ),
    },
    {
      name: "remote_rendering_accounts_delete",
      description: "Deletes a Remote Rendering account. Returns null when the account is gone.",
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "RemoteRenderingAccounts_Delete",
      inputSchema: accountRefSchema,
      handler: (input) =>
        run(accountRefSchema, input, async (parsed): Promise<null> => {
          await client.delete(toAccountRef(parsed));
          return null;
        }),
    },
    {
      name: "remote_rendering_accounts_get_keys",
      description: "Returns both developer keys (primary and secondary) of a Remote Rendering account.",
      method: "GET",
      path: ACCOUNT_KEYS_PATH,
      operationId: "RemoteRenderingAccounts_GetKeys",
      inputSchema: accountRefSchema,
      handler: (input) =>
        run(
          accountRefSchema,
          input,
          async (parsed): Promise<AccountKeys> => client.getKeys(toAccountRef(parsed))
        ),
    },
    {
      name: "remote_rendering_accounts_regenerate_keys",
      description:
        "Regenerates the primary (serial 1) or secondary (serial 2) developer key of a Remote Rendering account.",
      method: "POST",
      path: ACCOUNT_KEYS_PATH,
      operationId: "RemoteRenderingAccounts_RegenerateKeys",
      inputSchema: regenerateKeysSchema,
      handler: (input) =>
        run(
          regenerateKeysSchema,
          input,
          async (parsed): Promise<AccountKeys> =>
            client.regenerateKeys(toAccountRef(parsed), { serial: parsed.serial })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RemoteRenderingClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RemoteRenderingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RemoteRenderingClient());
