import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BankFeedAccount,
  type BankTransactions,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Codat Bank Feeds API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-codat.io-bank-feeds-2.1.0-openapi";
const SERVER_VERSION = "2.1.0";

const dateTime = z.string().describe("ISO 8601 date-time string");

const bankFeedAccountSchema = z
  .object({
    id: z.string().min(1).describe("Unique ID for the bank feed account"),
    accountName: z.string().nullable().optional(),
    accountNumber: z.string().nullable().optional(),
    accountType: z.string().nullable().optional(),
    balance: z.number().nullable().optional(),
    currency: z.string().nullable().optional(),
    feedStartDate: dateTime.nullable().optional(),
    modifiedDate: dateTime.nullable().optional(),
    sortCode: z.string().nullable().optional(),
    status: z.string().nullable().optional(),
  })
  .strict();

const bankTransactionType = z.enum([
  "Unknown",
  "Credit",
  "Debit",
  "Int",
  "Div",
  "Fee",
  "SerChg",
  "Dep",
  "Atm",
  "Pos",
  "Xfer",
  "Check",
  "Payment",
  "Cash",
  "DirectDep",
  "DirectDebit",
  "RepeatPmt",
  "Other",
]);

const bankTransactionLineSchema = z
  .object({
    id: z.string().optional(),
    amount: z.number(),
    balance: z.number(),
    clearedOnDate: dateTime.optional(),
    counterparty: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    reconciled: z.boolean(),
    reference: z.string().nullable().optional(),
    transactionType: bankTransactionType,
    modifiedDate: dateTime.optional(),
    sourceModifiedDate: dateTime.optional(),
  })
  .strict();

const bankTransactionsSchema = z
  .object({
    accountId: z.string().nullable().optional(),
    transactions: z.array(bankTransactionLineSchema).nullable().optional(),
  })
  .strict();

const companyId = z.string().min(1).describe("Unique identifier for your SMB in Codat");
const connectionId = z.string().min(1).describe("Unique identifier for a company's data connection");
const accountId = z.string().min(1).describe("Unique identifier for an account");

const bankFeedAccountsPathParams = z.object({ companyId, connectionId }).strict();
const accountPathParams = z.object({ companyId, connectionId, accountId }).strict();

const listTransactionsSchema = accountPathParams
  .extend({
    page: z.number().int().min(0).describe("Page number"),
    pageSize: z.number().int().min(1).max(5000).optional().describe("Records per page"),
    query: z.string().optional().describe("Codat query string"),
    orderBy: z.string().optional().describe("Field to order results by"),
  })
  .strict();

const createBankFeedSchema = bankFeedAccountsPathParams
  .extend({ body: z.array(bankFeedAccountSchema).describe("Bank feed accounts to create") })
  .strict();

const updateBankFeedSchema = accountPathParams
  .extend({ body: bankFeedAccountSchema.describe("Bank feed account fields to update") })
  .strict();

const createBankTransactionsSchema = accountPathParams
  .extend({
    body: bankTransactionsSchema.describe("Bank transactions to push"),
    allowSyncOnPushComplete: z.boolean().optional().describe("Sync the connection after the push"),
    timeoutInMinutes: z.number().int().optional().describe("Push timeout in minutes"),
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
      name: "list_bank_feed_accounts",
      description:
        "List bank feed bank accounts for a single data source connected to a single company (GET /connectionInfo/bankFeedAccounts).",
      method: "GET",
      path: "/companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts",
      operationId: "get-bank-feeds",
      inputSchema: bankFeedAccountsPathParams,
      handler: (input) =>
        run(bankFeedAccountsPathParams, input, (parsed) => client.listBankFeedAccounts(parsed)),
    },
    {
      name: "create_bank_feed_accounts",
      description:
        "Create bank feed bank accounts for a single data source connected to a single company (PUT /connectionInfo/bankFeedAccounts).",
      method: "PUT",
      path: "/companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts",
      operationId: "create-bank-feed",
      inputSchema: createBankFeedSchema,
      handler: (input) =>
        run(createBankFeedSchema, input, (parsed) =>
          client.createBankFeedAccounts({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            body: parsed.body as BankFeedAccount[],
          })
        ),
    },
    {
      name: "update_bank_feed_account",
      description:
        "Update a single bank feed bank account for a single data source connected to a single company (PATCH /connectionInfo/bankFeedAccounts/{accountId}).",
      method: "PATCH",
      path: "/companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts/{accountId}",
      operationId: "update-bank-feed",
      inputSchema: updateBankFeedSchema,
      handler: (input) =>
        run(updateBankFeedSchema, input, (parsed) =>
          client.updateBankFeedAccount({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            accountId: parsed.accountId,
            body: parsed.body as BankFeedAccount,
          })
        ),
    },
    {
      name: "list_bank_account_transactions",
      description: "Get the bank transactions of a given bank account (GET /data/bankAccounts/{accountId}/bankTransactions).",
      method: "GET",
      path: "/companies/{companyId}/connections/{connectionId}/data/bankAccounts/{accountId}/bankTransactions",
      operationId: "list-bank-account-transactions",
      inputSchema: listTransactionsSchema,
      handler: (input) =>
        run(listTransactionsSchema, input, (parsed) =>
          client.listBankAccountTransactions({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            accountId: parsed.accountId,
            page: parsed.page,
            pageSize: parsed.pageSize,
            query: parsed.query,
            orderBy: parsed.orderBy,
          })
        ),
    },
    {
      name: "get_create_bank_account_model",
      description:
        "Get the push options for bank account transactions (GET /options/bankAccounts/{accountId}/bankTransactions).",
      method: "GET",
      path: "/companies/{companyId}/connections/{connectionId}/options/bankAccounts/{accountId}/bankTransactions",
      operationId: "get-create-bank-account-model",
      inputSchema: accountPathParams,
      handler: (input) =>
        run(accountPathParams, input, (parsed) => client.getCreateBankAccountModel(parsed)),
    },
    {
      name: "create_bank_transactions",
      description:
        "Push bank transactions to the accounting package for a given company (POST /push/bankAccounts/{accountId}/bankTransactions).",
      method: "POST",
      path: "/companies/{companyId}/connections/{connectionId}/push/bankAccounts/{accountId}/bankTransactions",
      operationId: "create-bank-transactions",
      inputSchema: createBankTransactionsSchema,
      handler: (input) =>
        run(createBankTransactionsSchema, input, (parsed) =>
          client.createBankTransactions({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            accountId: parsed.accountId,
            body: parsed.body as BankTransactions,
            allowSyncOnPushComplete: parsed.allowSyncOnPushComplete,
            timeoutInMinutes: parsed.timeoutInMinutes,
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
