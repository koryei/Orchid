import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the YNAB API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-youneedabudget.com-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";
const BASE_URL = "https://api.ynab.com/v1";

const budgetId = z.string().min(1).describe("The id of the budget ('last-used' or 'default' are accepted)");
const lastKnowledge = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("Starting server knowledge for delta requests");
const accountId = z.string().min(1).describe("The id of the account");
const categoryId = z.string().min(1).describe("The id of the category");
const payeeId = z.string().min(1).describe("The id of the payee");
const payeeLocationId = z.string().min(1).describe("The id of the payee location");
const scheduledTransactionId = z.string().min(1).describe("The id of the scheduled transaction");
const transactionId = z.string().min(1).describe("The id of the transaction");
const month = z.string().min(1).describe("Budget month in ISO format (e.g. 2016-12-01) or 'current'");
const sinceDate = z.string().optional().describe("Only include transactions on or after this ISO date");
const transactionType = z
  .enum(["uncategorized", "unapproved"])
  .optional()
  .describe("Only include transactions of this type");
const milliunits = z.number().int().describe("Amount in milliunits (thousandths of a currency unit)");
const payeeName = z.string().max(50).optional().describe("Payee name resolved server-side");
const memo = z.string().max(200).optional().describe("Transaction memo");

const subTransactionSchema = z
  .object({
    amount: milliunits,
    payee_id: z.string().uuid().nullish(),
    payee_name: payeeName,
    category_id: z.string().uuid().nullish(),
    memo,
  })
  .strict();

const saveTransactionFields = {
  account_id: z.string().uuid().optional(),
  date: z.string().optional(),
  amount: milliunits.optional(),
  payee_id: z.string().uuid().nullish(),
  payee_name: payeeName,
  category_id: z.string().uuid().nullish(),
  memo,
  cleared: z.enum(["cleared", "uncleared", "reconciled"]).optional(),
  approved: z.boolean().optional(),
  flag_color: z.enum(["red", "orange", "yellow", "green", "blue", "purple"]).nullish(),
  import_id: z.string().max(36).nullish(),
  subtransactions: z.array(subTransactionSchema).optional(),
};

const saveTransactionSchema = z
  .object({
    ...saveTransactionFields,
    account_id: z.string().uuid(),
    date: z.string(),
    amount: milliunits,
  })
  .strict();

const saveTransactionWithIdSchema = z
  .object({ ...saveTransactionFields, id: z.string().nullish() })
  .strict();

const saveAccountSchema = z
  .object({
    name: z.string().min(1).describe("The name of the account"),
    type: z
      .enum([
        "checking",
        "savings",
        "cash",
        "creditCard",
        "lineOfCredit",
        "otherAsset",
        "otherLiability",
        "mortgage",
        "autoLoan",
        "studentLoan",
        "personalLoan",
        "medicalDebt",
        "otherDebt",
      ])
      .describe("The type of account"),
    balance: milliunits,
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly exec: (client: OrchidClient, input: Record<string, unknown>) => Promise<unknown>;
}

const emptySchema = z.object({}).strict();
const budgetOnly = z.object({ budget_id: budgetId }).strict();
const budgetDelta = z.object({ budget_id: budgetId, last_knowledge_of_server: lastKnowledge }).strict();
const transactionFilters = {
  since_date: sinceDate,
  type: transactionType,
  last_knowledge_of_server: lastKnowledge,
};

const DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "list_budgets",
    description: "List every budget with summary information (GET /budgets).",
    method: "GET",
    path: "/budgets",
    operationId: "getBudgets",
    schema: z.object({ include_accounts: z.boolean().optional() }).strict(),
    exec: (client, input) =>
      client.getBudgets({ include_accounts: input.include_accounts as boolean | undefined }),
  },
  {
    name: "get_budget",
    description: "Fetch a single budget with all related entities: full budget export (GET /budgets/{budget_id}).",
    method: "GET",
    path: "/budgets/{budget_id}",
    operationId: "getBudgetById",
    schema: budgetDelta,
    exec: (client, input) =>
      client.getBudgetById({
        budget_id: String(input.budget_id),
        last_knowledge_of_server: input.last_knowledge_of_server as number | undefined,
      }),
  },
  {
    name: "list_accounts",
    description: "List all accounts of a budget (GET /budgets/{budget_id}/accounts).",
    method: "GET",
    path: "/budgets/{budget_id}/accounts",
    operationId: "getAccounts",
    schema: budgetDelta,
    exec: (client, input) =>
      client.getAccounts({
        budget_id: String(input.budget_id),
        last_knowledge_of_server: input.last_knowledge_of_server as number | undefined,
      }),
  },
  {
    name: "create_account",
    description: "Create a new account inside a budget (POST /budgets/{budget_id}/accounts).",
    method: "POST",
    path: "/budgets/{budget_id}/accounts",
    operationId: "createAccount",
    schema: z.object({ budget_id: budgetId, account: saveAccountSchema }).strict(),
    exec: (client, input) =>
      client.createAccount({
        budget_id: String(input.budget_id),
        account: saveAccountSchema.parse(input.account),
      }),
  },
  {
    name: "get_account",
    description: "Fetch a single account (GET /budgets/{budget_id}/accounts/{account_id}).",
    method: "GET",
    path: "/budgets/{budget_id}/accounts/{account_id}",
    operationId: "getAccountById",
    schema: z.object({ budget_id: budgetId, account_id: accountId }).strict(),
    exec: (client, input) =>
      client.getAccountById({ budget_id: String(input.budget_id), account_id: String(input.account_id) }),
  },
  {
    name: "list_account_transactions",
    description: "List all transactions for a given account (GET /budgets/{budget_id}/accounts/{account_id}/transactions).",
    method: "GET",
    path: "/budgets/{budget_id}/accounts/{account_id}/transactions",
    operationId: "getTransactionsByAccount",
    schema: z.object({ budget_id: budgetId, account_id: accountId, ...transactionFilters }).strict(),
    exec: (client, input) =>
      client.getTransactionsByAccount({
        budget_id: String(input.budget_id),
        account_id: String(input.account_id),
        since_date: input.since_date as string | undefined,
        type: input.type as "uncategorized" | "unapproved" | undefined,
        last_knowledge_of_server: input.last_knowledge_of_server as number | undefined,
      }),
  },
  {
    name: "list_categories",
    description: "List all categories grouped by category group (GET /budgets/{budget_id}/categories).",
    method: "GET",
    path: "/budgets/{budget_id}/categories",
    operationId: "getCategories",
    schema: budgetDelta,
    exec: (client, input) =>
      client.getCategories({
        budget_id: String(input.budget_id),
        last_knowledge_of_server: input.last_knowledge_of_server as number | undefined,
      }),
  },
  {
    name: "get_category",
    description: "Fetch a single category (GET /budgets/{budget_id}/categories/{category_id}).",
    method: "GET",
    path: "/budgets/{budget_id}/categories/{category_id}",
    operationId: "getCategoryById",
    schema: z.object({ budget_id: budgetId, category_id: categoryId }).strict(),
    exec: (client, input) =>
      client.getCategoryById({ budget_id: String(input.budget_id), category_id: String(input.category_id) }),
  },
  {
    name: "list_category_transactions",
    description: "List all transactions for a given category (GET /budgets/{budget_id}/categories/{category_id}/transactions).",
    method: "GET",
    path: "/budgets/{budget_id}/categories/{category_id}/transactions",
    operationId: "getTransactionsByCategory",
    schema: z.object({ budget_id: budgetId, category_id: categoryId, ...transactionFilters }).strict(),
    exec: (client, input) =>
      client.getTransactionsByCategory({
        budget_id: String(input.budget_id),
        category_id: String(input.category_id),
        since_date: input.since_date as string | undefined,
        type: input.type as "uncategorized" | "unapproved" | undefined,
        last_knowledge_of_server: input.last_knowledge_of_server as number | undefined,
      }),
  },
  {
    name: "list_budget_months",
    description: "List all budget months (GET /budgets/{budget_id}/months).",
    method: "GET",
    path: "/budgets/{budget_id}/months",
    operationId: "getBudgetMonths",
    schema: budgetDelta,
    exec: (client, input) =>
      client.getBudgetMonths({
        budget_id: String(input.budget_id),
        last_knowledge_of_server: input.last_knowledge_of_server as number | undefined,
      }),
  },
  {
    name: "get_budget_month",
    description: "Fetch a single budget month (GET /budgets/{budget_id}/months/{month}).",
    method: "GET",
    path: "/budgets/{budget_id}/months/{month}",
    operationId: "getBudgetMonth",
    schema: z.object({ budget_id: budgetId, month }).strict(),
    exec: (client, input) =>
      client.getBudgetMonth({ budget_id: String(input.budget_id), month: String(input.month) }),
  },
  {
    name: "get_month_category",
    description: "Fetch a single category for a specific budget month (GET /budgets/{budget_id}/months/{month}/categories/{category_id}).",
    method: "GET",
    path: "/budgets/{budget_id}/months/{month}/categories/{category_id}",
    operationId: "getMonthCategoryById",
    schema: z.object({ budget_id: budgetId, month, category_id: categoryId }).strict(),
    exec: (client, input) =>
      client.getMonthCategoryById({
        budget_id: String(input.budget_id),
        month: String(input.month),
        category_id: String(input.category_id),
      }),
  },
  {
    name: "update_month_category",
    description: "Update the budgeted amount of a category for a specific month (PATCH /budgets/{budget_id}/months/{month}/categories/{category_id}).",
    method: "PATCH",
    path: "/budgets/{budget_id}/months/{month}/categories/{category_id}",
    operationId: "updateMonthCategory",
    schema: z
      .object({ budget_id: budgetId, month, category_id: categoryId, budgeted: milliunits })
      .strict(),
    exec: (client, input) =>
      client.updateMonthCategory({
        budget_id: String(input.budget_id),
        month: String(input.month),
        category_id: String(input.category_id),
        category: { budgeted: Number(input.budgeted) },
      }),
  },
  {
    name: "list_payee_locations",
    description: "List all payee locations of a budget (GET /budgets/{budget_id}/payee_locations).",
    method: "GET",
    path: "/budgets/{budget_id}/payee_locations",
    operationId: "getPayeeLocations",
    schema: budgetOnly,
    exec: (client, input) => client.getPayeeLocations({ budget_id: String(input.budget_id) }),
  },
  {
    name: "get_payee_location",
    description: "Fetch a single payee location (GET /budgets/{budget_id}/payee_locations/{payee_location_id}).",
    method: "GET",
    path: "/budgets/{budget_id}/payee_locations/{payee_location_id}",
    operationId: "getPayeeLocationById",
    schema: z.object({ budget_id: budgetId, payee_location_id: payeeLocationId }).strict(),
    exec: (client, input) =>
      client.getPayeeLocationById({
        budget_id: String(input.budget_id),
        payee_location_id: String(input.payee_location_id),
      }),
  },
  {
    name: "list_payees",
    description: "List all payees of a budget (GET /budgets/{budget_id}/payees).",
    method: "GET",
    path: "/budgets/{budget_id}/payees",
    operationId: "getPayees",
    schema: budgetDelta,
    exec: (client, input) =>
      client.getPayees({
        budget_id: String(input.budget_id),
        last_knowledge_of_server: input.last_knowledge_of_server as number | undefined,
      }),
  },
  {
    name: "get_payee",
    description: "Fetch a single payee (GET /budgets/{budget_id}/payees/{payee_id}).",
    method: "GET",
    path: "/budgets/{budget_id}/payees/{payee_id}",
    operationId: "getPayeeById",
    schema: z.object({ budget_id: budgetId, payee_id: payeeId }).strict(),
    exec: (client, input) =>
      client.getPayeeById({ budget_id: String(input.budget_id), payee_id: String(input.payee_id) }),
  },
  {
    name: "list_payee_locations_by_payee",
    description: "List all locations recorded for a payee (GET /budgets/{budget_id}/payees/{payee_id}/payee_locations).",
    method: "GET",
    path: "/budgets/{budget_id}/payees/{payee_id}/payee_locations",
    operationId: "getPayeeLocationsByPayee",
    schema: z.object({ budget_id: budgetId, payee_id: payeeId }).strict(),
    exec: (client, input) =>
      client.getPayeeLocationsByPayee({
        budget_id: String(input.budget_id),
        payee_id: String(input.payee_id),
      }),
  },
  {
    name: "list_payee_transactions",
    description: "List all transactions for a given payee (GET /budgets/{budget_id}/payees/{payee_id}/transactions).",
    method: "GET",
    path: "/budgets/{budget_id}/payees/{payee_id}/transactions",
    operationId: "getTransactionsByPayee",
    schema: z.object({ budget_id: budgetId, payee_id: payeeId, ...transactionFilters }).strict(),
    exec: (client, input) =>
      client.getTransactionsByPayee({
        budget_id: String(input.budget_id),
        payee_id: String(input.payee_id),
        since_date: input.since_date as string | undefined,
        type: input.type as "uncategorized" | "unapproved" | undefined,
        last_knowledge_of_server: input.last_knowledge_of_server as number | undefined,
      }),
  },
  {
    name: "list_scheduled_transactions",
    description: "List all scheduled transactions (GET /budgets/{budget_id}/scheduled_transactions).",
    method: "GET",
    path: "/budgets/{budget_id}/scheduled_transactions",
    operationId: "getScheduledTransactions",
    schema: budgetDelta,
    exec: (client, input) =>
      client.getScheduledTransactions({
        budget_id: String(input.budget_id),
        last_knowledge_of_server: input.last_knowledge_of_server as number | undefined,
      }),
  },
  {
    name: "get_scheduled_transaction",
    description: "Fetch a single scheduled transaction (GET /budgets/{budget_id}/scheduled_transactions/{scheduled_transaction_id}).",
    method: "GET",
    path: "/budgets/{budget_id}/scheduled_transactions/{scheduled_transaction_id}",
    operationId: "getScheduledTransactionById",
    schema: z.object({ budget_id: budgetId, scheduled_transaction_id: scheduledTransactionId }).strict(),
    exec: (client, input) =>
      client.getScheduledTransactionById({
        budget_id: String(input.budget_id),
        scheduled_transaction_id: String(input.scheduled_transaction_id),
      }),
  },
  {
    name: "get_budget_settings",
    description: "Fetch the settings of a budget (GET /budgets/{budget_id}/settings).",
    method: "GET",
    path: "/budgets/{budget_id}/settings",
    operationId: "getBudgetSettingsById",
    schema: budgetOnly,
    exec: (client, input) => client.getBudgetSettingsById({ budget_id: String(input.budget_id) }),
  },
  {
    name: "list_transactions",
    description: "List budget transactions with optional filters (GET /budgets/{budget_id}/transactions).",
    method: "GET",
    path: "/budgets/{budget_id}/transactions",
    operationId: "getTransactions",
    schema: z.object({ budget_id: budgetId, ...transactionFilters }).strict(),
    exec: (client, input) =>
      client.getTransactions({
        budget_id: String(input.budget_id),
        since_date: input.since_date as string | undefined,
        type: input.type as "uncategorized" | "unapproved" | undefined,
        last_knowledge_of_server: input.last_knowledge_of_server as number | undefined,
      }),
  },
  {
    name: "update_transactions",
    description: "Update multiple transactions by id or import_id (PATCH /budgets/{budget_id}/transactions).",
    method: "PATCH",
    path: "/budgets/{budget_id}/transactions",
    operationId: "updateTransactions",
    schema: z
      .object({ budget_id: budgetId, transactions: z.array(saveTransactionWithIdSchema).min(1) })
      .strict(),
    exec: (client, input) =>
      client.updateTransactions({
        budget_id: String(input.budget_id),
        transactions: z.array(saveTransactionWithIdSchema).parse(input.transactions),
      }),
  },
  {
    name: "create_transaction",
    description: "Create one transaction or many transactions (POST /budgets/{budget_id}/transactions).",
    method: "POST",
    path: "/budgets/{budget_id}/transactions",
    operationId: "createTransaction",
    schema: z
      .object({
        budget_id: budgetId,
        transaction: saveTransactionSchema.optional(),
        transactions: z.array(saveTransactionSchema).min(1).optional(),
      })
      .strict(),
    exec: (client, input) => {
      const transaction = input.transaction === undefined ? undefined : saveTransactionSchema.parse(input.transaction);
      const transactions =
        input.transactions === undefined ? undefined : z.array(saveTransactionSchema).parse(input.transactions);
      return client.createTransaction({
        budget_id: String(input.budget_id),
        ...(transaction === undefined ? {} : { transaction }),
        ...(transactions === undefined ? {} : { transactions }),
      });
    },
  },
  {
    name: "bulk_create_transactions",
    description: "Legacy bulk creation of transactions (POST /budgets/{budget_id}/transactions/bulk).",
    method: "POST",
    path: "/budgets/{budget_id}/transactions/bulk",
    operationId: "bulkCreateTransactions",
    schema: z.object({ budget_id: budgetId, transactions: z.array(saveTransactionSchema).min(1) }).strict(),
    exec: (client, input) =>
      client.bulkCreateTransactions({
        budget_id: String(input.budget_id),
        transactions: z.array(saveTransactionSchema).parse(input.transactions),
      }),
  },
  {
    name: "import_transactions",
    description: "Import available transactions from all linked accounts (POST /budgets/{budget_id}/transactions/import).",
    method: "POST",
    path: "/budgets/{budget_id}/transactions/import",
    operationId: "importTransactions",
    schema: budgetOnly,
    exec: (client, input) => client.importTransactions({ budget_id: String(input.budget_id) }),
  },
  {
    name: "delete_transaction",
    description: "Delete an existing transaction (DELETE /budgets/{budget_id}/transactions/{transaction_id}).",
    method: "DELETE",
    path: "/budgets/{budget_id}/transactions/{transaction_id}",
    operationId: "deleteTransaction",
    schema: z.object({ budget_id: budgetId, transaction_id: transactionId }).strict(),
    exec: (client, input) =>
      client.deleteTransaction({
        budget_id: String(input.budget_id),
        transaction_id: String(input.transaction_id),
      }),
  },
  {
    name: "get_transaction",
    description: "Fetch a single transaction (GET /budgets/{budget_id}/transactions/{transaction_id}).",
    method: "GET",
    path: "/budgets/{budget_id}/transactions/{transaction_id}",
    operationId: "getTransactionById",
    schema: z.object({ budget_id: budgetId, transaction_id: transactionId }).strict(),
    exec: (client, input) =>
      client.getTransactionById({
        budget_id: String(input.budget_id),
        transaction_id: String(input.transaction_id),
      }),
  },
  {
    name: "update_transaction",
    description: "Update a single transaction (PUT /budgets/{budget_id}/transactions/{transaction_id}).",
    method: "PUT",
    path: "/budgets/{budget_id}/transactions/{transaction_id}",
    operationId: "updateTransaction",
    schema: z
      .object({ budget_id: budgetId, transaction_id: transactionId, transaction: saveTransactionSchema })
      .strict(),
    exec: (client, input) =>
      client.updateTransaction({
        budget_id: String(input.budget_id),
        transaction_id: String(input.transaction_id),
        transaction: saveTransactionSchema.parse(input.transaction),
      }),
  },
  {
    name: "get_user",
    description: "Return the authenticated user information (GET /user).",
    method: "GET",
    path: "/user",
    operationId: "getUser",
    schema: emptySchema,
    exec: (client) => client.getUser(),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return DEFINITIONS.map((definition) => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.schema,
    handler: (input: unknown) =>
      run(definition.schema, input, (parsed) =>
        definition.exec(client, parsed as Record<string, unknown>)
      ),
  }));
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient({ baseUrl: BASE_URL }));

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient({ baseUrl: BASE_URL }));

export type { ClientOptions };
