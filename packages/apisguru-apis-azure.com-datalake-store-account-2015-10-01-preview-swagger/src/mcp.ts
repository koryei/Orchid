import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccountListParams,
  type ClientOptions,
  type DataLakeStoreAccount,
  type DataLakeStoreAccountListResult,
  type DataLakeStoreFirewallRuleListResult,
  type FirewallRule,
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

/** Semantic MCP server exposing every operation of the Data Lake Store account API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datalake-store-account-2015-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const ACCOUNTS_PATH = "/providers/Microsoft.DataLakeStore/accounts";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const resourceGroupName = z.string().min(1).max(90).describe("Name of an Azure Resource group");
const accountName = z.string().min(1).describe("The name of the Data Lake Store account");
const firewallRuleName = z.string().min(1).describe("The name of the firewall rule");

const odataQuery = {
  filter: z.string().optional().describe("OData filter. Optional."),
  top: z.number().int().optional().describe("The number of items to return. Optional."),
  skip: z.number().int().optional().describe("The number of items to skip over before returning elements. Optional."),
  expand: z.string().optional().describe("OData expansion. Expand related resources in line with the retrieved resources."),
  select: z.string().optional().describe("OData Select statement. Limits the properties on each entry."),
  orderby: z.string().optional().describe("OrderBy clause with an optional asc or desc direction."),
  count: z.boolean().optional().describe("Requests a count of the matching resources in the response."),
  search: z.string().optional().describe("A free-text search expression."),
  format: z.string().optional().describe("The desired return format."),
};

const listAccountsSchema = z.object({ subscriptionId, ...odataQuery }).strict();

const listAccountsByResourceGroupSchema = z.object({ resourceGroupName, subscriptionId, ...odataQuery }).strict();

const accountPathSchema = z.object({ resourceGroupName, accountName, subscriptionId }).strict();

const firewallRulePathSchema = z
  .object({ resourceGroupName, accountName, firewallRuleName, subscriptionId })
  .strict();

const encryptionConfigSchema = z
  .object({
    type: z.enum(["UserManaged", "ServiceManaged"]).optional().describe("The type of encryption configuration."),
    keyVaultMetaInfo: z
      .object({
        encryptionKeyName: z.string().optional().describe("The name of the user managed encryption key."),
        encryptionKeyVersion: z.string().optional().describe("The version of the user managed encryption key."),
        keyVaultResourceId: z.string().optional().describe("The resource identifier for the user managed Key Vault."),
      })
      .strict()
      .optional(),
  })
  .strict();

const accountPropertiesSchema = z
  .object({
    defaultGroup: z.string().optional().describe("The default owner group for all new folders and files."),
    encryptionConfig: encryptionConfigSchema.optional(),
    encryptionState: z.enum(["Enabled", "Disabled"]).optional().describe("The current state of encryption."),
    endpoint: z.string().optional().describe("The gateway host."),
  })
  .strict();

const accountBodySchema = z
  .object({
    location: z.string().optional().describe("The account regional location."),
    name: z.string().optional().describe("The account name."),
    tags: z.record(z.string()).optional().describe("The value of custom properties."),
    properties: accountPropertiesSchema.optional(),
  })
  .strict();

const firewallRuleBodySchema = z
  .object({
    id: z.string().optional().describe("The firewall rule's subscription ID."),
    location: z.string().optional().describe("The firewall rule's regional location."),
    name: z.string().optional().describe("The firewall rule's name."),
    properties: z
      .object({
        endIpAddress: z.string().optional().describe("The end IP address for the firewall rule."),
        startIpAddress: z.string().optional().describe("The start IP address for the firewall rule."),
      })
      .strict()
      .optional(),
  })
  .strict();

const createFirewallRuleSchema = z
  .object({
    resourceGroupName,
    accountName,
    name: z.string().min(1).describe("The name of the firewall rule to create or update."),
    subscriptionId,
    body: firewallRuleBodySchema.describe("Parameters supplied to create the firewall rule."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{\"ok\":true}" }] };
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

function toAccountListParams(parsed: z.infer<typeof listAccountsSchema>): AccountListParams {
  return {
    subscriptionId: parsed.subscriptionId,
    filter: parsed.filter,
    top: parsed.top,
    skip: parsed.skip,
    expand: parsed.expand,
    select: parsed.select,
    orderby: parsed.orderby,
    count: parsed.count,
    search: parsed.search,
    format: parsed.format,
  };
}

function toAccountBody(parsed: z.infer<typeof accountBodySchema>): DataLakeStoreAccount {
  return {
    location: parsed.location,
    name: parsed.name,
    tags: parsed.tags,
    properties: parsed.properties,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "account_list",
      description: "Lists the Data Lake Store accounts within the subscription.",
      method: "GET",
      path: `/subscriptions/{subscriptionId}${ACCOUNTS_PATH}`,
      operationId: "Account_List",
      inputSchema: listAccountsSchema,
      handler: (input) =>
        run(listAccountsSchema, input, async (parsed): Promise<DataLakeStoreAccountListResult> =>
          client.listAccounts(toAccountListParams(parsed))
        ),
    },
    {
      name: "account_list_by_resource_group",
      description: "Lists the Data Lake Store accounts within a specific resource group.",
      method: "GET",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ACCOUNTS_PATH}`,
      operationId: "Account_ListByResourceGroup",
      inputSchema: listAccountsByResourceGroupSchema,
      handler: (input) =>
        run(listAccountsByResourceGroupSchema, input, async (parsed): Promise<DataLakeStoreAccountListResult> =>
          client.listAccountsByResourceGroup(parsed.resourceGroupName, toAccountListParams(parsed))
        ),
    },
    {
      name: "account_delete",
      description: "Deletes the specified Data Lake Store account.",
      method: "DELETE",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ACCOUNTS_PATH}/{accountName}`,
      operationId: "Account_Delete",
      inputSchema: accountPathSchema,
      handler: (input) =>
        run(accountPathSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteAccount(parsed.resourceGroupName, parsed.accountName, parsed.subscriptionId);
          return { deleted: true };
        }),
    },
    {
      name: "account_get",
      description: "Gets the specified Data Lake Store account.",
      method: "GET",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ACCOUNTS_PATH}/{accountName}`,
      operationId: "Account_Get",
      inputSchema: accountPathSchema,
      handler: (input) =>
        run(accountPathSchema, input, async (parsed): Promise<DataLakeStoreAccount> =>
          client.getAccount(parsed.resourceGroupName, parsed.accountName, parsed.subscriptionId)
        ),
    },
    {
      name: "account_enable_key_vault",
      description: "Attempts to enable a user managed key vault for encryption of the specified account.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ACCOUNTS_PATH}/{accountName}/enableKeyVault`,
      operationId: "Account_EnableKeyVault",
      inputSchema: accountPathSchema,
      handler: (input) =>
        run(accountPathSchema, input, async (parsed): Promise<{ enabled: true }> => {
          await client.enableKeyVault(parsed.resourceGroupName, parsed.accountName, parsed.subscriptionId);
          return { enabled: true };
        }),
    },
    {
      name: "account_list_firewall_rules",
      description: "Lists the firewall rules within the specified Data Lake Store account.",
      method: "GET",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ACCOUNTS_PATH}/{accountName}/firewallRules`,
      operationId: "Account_ListFirewallRules",
      inputSchema: accountPathSchema,
      handler: (input) =>
        run(accountPathSchema, input, async (parsed): Promise<DataLakeStoreFirewallRuleListResult> =>
          client.listFirewallRules(parsed.resourceGroupName, parsed.accountName, parsed.subscriptionId)
        ),
    },
    {
      name: "account_delete_firewall_rule",
      description: "Deletes the specified firewall rule from the specified Data Lake Store account.",
      method: "DELETE",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ACCOUNTS_PATH}/{accountName}/firewallRules/{firewallRuleName}`,
      operationId: "Account_DeleteFirewallRule",
      inputSchema: firewallRulePathSchema,
      handler: (input) =>
        run(firewallRulePathSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteFirewallRule(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.firewallRuleName,
            parsed.subscriptionId
          );
          return { deleted: true };
        }),
    },
    {
      name: "account_get_firewall_rule",
      description: "Gets the specified Data Lake Store firewall rule.",
      method: "GET",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ACCOUNTS_PATH}/{accountName}/firewallRules/{firewallRuleName}`,
      operationId: "Account_GetFirewallRule",
      inputSchema: firewallRulePathSchema,
      handler: (input) =>
        run(firewallRulePathSchema, input, async (parsed): Promise<FirewallRule> =>
          client.getFirewallRule(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.firewallRuleName,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "account_create_or_update_firewall_rule",
      description: "Creates or updates the specified firewall rule.",
      method: "PUT",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ACCOUNTS_PATH}/{accountName}/firewallRules/{name}`,
      operationId: "Account_CreateOrUpdateFirewallRule",
      inputSchema: createFirewallRuleSchema,
      handler: (input) =>
        run(createFirewallRuleSchema, input, async (parsed): Promise<FirewallRule> =>
          client.createOrUpdateFirewallRule(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.name,
            parsed.body,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "account_update",
      description: "Updates the specified Data Lake Store account information.",
      method: "PATCH",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ACCOUNTS_PATH}/{name}`,
      operationId: "Account_Update",
      inputSchema: z
        .object({ resourceGroupName, name: z.string().min(1).describe("The account name to update"), subscriptionId, body: accountBodySchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ resourceGroupName, name: z.string().min(1), subscriptionId, body: accountBodySchema })
            .strict(),
          input,
          async (parsed): Promise<DataLakeStoreAccount> =>
            client.updateAccount(
              parsed.resourceGroupName,
              parsed.name,
              toAccountBody(parsed.body),
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "account_create",
      description: "Creates the specified Data Lake Store account.",
      method: "PUT",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${ACCOUNTS_PATH}/{name}`,
      operationId: "Account_Create",
      inputSchema: z
        .object({ resourceGroupName, name: z.string().min(1).describe("The account name to create"), subscriptionId, body: accountBodySchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ resourceGroupName, name: z.string().min(1), subscriptionId, body: accountBodySchema })
            .strict(),
          input,
          async (parsed): Promise<DataLakeStoreAccount> =>
            client.createAccount(
              parsed.resourceGroupName,
              parsed.name,
              toAccountBody(parsed.body),
              parsed.subscriptionId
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
