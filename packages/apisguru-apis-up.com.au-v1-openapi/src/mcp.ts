/**
 * Semantic MCP (Model Context Protocol) server surface for the Up Banking API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link UpClient}.
 */
import { z } from "zod";
import { UpClient } from "./client";

/** A single MCP tool exposing one Up API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: UpClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: UpClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: UpClient): Promise<unknown> => config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceId = z.string().min(1).max(256).describe("Unique identifier of the resource");

const pageSize = z.number().int().positive().max(100).optional().describe("The number of records to return in each page");

const accountType = z.enum(["SAVER", "TRANSACTIONAL"]).describe("The type of account to return");

const ownershipType = z.enum(["INDIVIDUAL", "JOINT"]).describe("The account ownership structure to return");

const transactionStatus = z.enum(["HELD", "SETTLED"]).describe("The transaction status to return");

const dateTime = z.string().min(1).describe("An rfc-3339 formatted date-time");

const tagLabel = z.string().min(1).max(128).describe("The label of a tag, which is also its identifier");

const categoryIdentifier = z.object({ type: z.string().min(1), id: z.string().min(1) }).strict();

const webhookUrl = z.string().url().max(300).describe("HTTP or HTTPS URL that receives webhook events");

const transactionFilters = {
  "page[size]": pageSize,
  "filter[status]": transactionStatus.optional(),
  "filter[since]": dateTime.optional(),
  "filter[until]": dateTime.optional(),
  "filter[category]": z.string().min(1).optional().describe("Category identifier to filter by"),
  "filter[tag]": tagLabel.optional(),
};

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_accounts",
    description: "Retrieves a paginated list of all accounts for the authenticated user.",
    method: "GET",
    path: "/accounts",
    inputSchema: z
      .object({
        "page[size]": pageSize,
        "filter[accountType]": accountType.optional(),
        "filter[ownershipType]": ownershipType.optional(),
      })
      .strict(),
    handler: (input, client) => client.listAccounts(input),
  }),
  defineTool({
    name: "get_account",
    description: "Retrieves a specific account by its unique identifier.",
    method: "GET",
    path: "/accounts/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getAccount(input.id),
  }),
  defineTool({
    name: "list_account_transactions",
    description: "Retrieves a paginated list of transactions for a specific account.",
    method: "GET",
    path: "/accounts/{accountId}/transactions",
    inputSchema: z.object({ accountId: resourceId, ...transactionFilters }).strict(),
    handler: (input, client) => {
      const { accountId, ...query } = input;
      return client.listAccountTransactions(accountId, query);
    },
  }),
  defineTool({
    name: "list_categories",
    description: "Retrieves every category and its ancestry, optionally filtered by parent.",
    method: "GET",
    path: "/categories",
    inputSchema: z.object({ "filter[parent]": z.string().min(1).optional() }).strict(),
    handler: (input, client) => client.listCategories(input["filter[parent]"]),
  }),
  defineTool({
    name: "get_category",
    description: "Retrieves a specific category and its ancestry by identifier.",
    method: "GET",
    path: "/categories/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getCategory(input.id),
  }),
  defineTool({
    name: "list_tags",
    description: "Retrieves a paginated list of all tags currently in use.",
    method: "GET",
    path: "/tags",
    inputSchema: z.object({ "page[size]": pageSize }).strict(),
    handler: (input, client) => client.listTags(input),
  }),
  defineTool({
    name: "list_transactions",
    description: "Retrieves a paginated list of transactions across all accounts.",
    method: "GET",
    path: "/transactions",
    inputSchema: z.object({ ...transactionFilters }).strict(),
    handler: (input, client) => client.listTransactions(input),
  }),
  defineTool({
    name: "get_transaction",
    description: "Retrieves a specific transaction by its unique identifier.",
    method: "GET",
    path: "/transactions/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getTransaction(input.id),
  }),
  defineTool({
    name: "update_transaction_category",
    description: "Sets or clears the category associated with a categorizable transaction.",
    method: "PATCH",
    path: "/transactions/{transactionId}/relationships/category",
    inputSchema: z
      .object({
        transactionId: resourceId,
        data: categoryIdentifier.nullable(),
      })
      .strict(),
    handler: (input, client) => client.updateTransactionCategory(input.transactionId, { data: input.data }),
  }),
  defineTool({
    name: "add_transaction_tags",
    description: "Associates one or more tags with a transaction (maximum of six per transaction).",
    method: "POST",
    path: "/transactions/{transactionId}/relationships/tags",
    inputSchema: z
      .object({
        transactionId: resourceId,
        data: z.array(categoryIdentifier).max(6).describe("The tags to add to the transaction"),
      })
      .strict(),
    handler: (input, client) => client.addTransactionTags(input.transactionId, { data: input.data }),
  }),
  defineTool({
    name: "remove_transaction_tags",
    description: "Disassociates one or more tags from a transaction.",
    method: "DELETE",
    path: "/transactions/{transactionId}/relationships/tags",
    inputSchema: z
      .object({
        transactionId: resourceId,
        data: z.array(categoryIdentifier).describe("The tags to remove from the transaction"),
      })
      .strict(),
    handler: (input, client) => client.removeTransactionTags(input.transactionId, { data: input.data }),
  }),
  defineTool({
    name: "ping",
    description: "Makes a basic ping request to verify that authentication is working.",
    method: "GET",
    path: "/util/ping",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.ping(),
  }),
  defineTool({
    name: "list_webhooks",
    description: "Retrieves a paginated list of configured webhooks.",
    method: "GET",
    path: "/webhooks",
    inputSchema: z.object({ "page[size]": pageSize }).strict(),
    handler: (input, client) => client.listWebhooks(input),
  }),
  defineTool({
    name: "create_webhook",
    description: "Creates a webhook that receives events as JSON POST requests at the given URL.",
    method: "POST",
    path: "/webhooks",
    inputSchema: z
      .object({
        url: webhookUrl,
        description: z.string().max(64).optional().describe("An optional description for this webhook"),
      })
      .strict(),
    handler: (input, client) =>
      client.createWebhook({ data: { attributes: { url: input.url, description: input.description } } }),
  }),
  defineTool({
    name: "get_webhook",
    description: "Retrieves a specific webhook by its unique identifier.",
    method: "GET",
    path: "/webhooks/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.getWebhook(input.id),
  }),
  defineTool({
    name: "delete_webhook",
    description: "Deletes a specific webhook so events are no longer delivered to its URL.",
    method: "DELETE",
    path: "/webhooks/{id}",
    inputSchema: z.object({ id: resourceId }).strict(),
    handler: (input, client) => client.deleteWebhook(input.id),
  }),
  defineTool({
    name: "list_webhook_logs",
    description: "Retrieves a paginated list of delivery logs for a webhook.",
    method: "GET",
    path: "/webhooks/{webhookId}/logs",
    inputSchema: z.object({ webhookId: resourceId, "page[size]": pageSize }).strict(),
    handler: (input, client) => {
      const { webhookId, ...query } = input;
      return client.listWebhookLogs(webhookId, query);
    },
  }),
  defineTool({
    name: "ping_webhook",
    description: "Sends a PING event to a webhook for testing and debugging purposes.",
    method: "POST",
    path: "/webhooks/{webhookId}/ping",
    inputSchema: z.object({ webhookId: resourceId }).strict(),
    handler: (input, client) => client.pingWebhook(input.webhookId),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: UpClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
