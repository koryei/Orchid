import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BankAccount,
  type BankTransaction,
  type ClientOptions,
  type TransactionCategory,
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

/** Semantic MCP server exposing every operation of the Codat Banking API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-codat.io-banking-2.1.0-openapi";
const SERVER_VERSION = "2.1.0";

const companyId = z.string().min(1).describe("Unique identifier for your SMB in Codat (uuid)");
const connectionId = z.string().min(1).describe("Unique identifier for a company's data connection (uuid)");

const pagingShape = {
  page: z.number().int().min(0).describe("Page number, 1-based"),
  pageSize: z.number().int().min(1).max(5000).optional().describe("Records per page (default 100, max 5000)"),
  query: z.string().optional().describe("Codat query string filter"),
  orderBy: z.string().optional().describe("Field to order results by, e.g. -modifiedDate"),
};

const connectionListSchema = z
  .object({ companyId, connectionId, ...pagingShape })
  .strict();

const companyListSchema = z
  .object({ companyId, ...pagingShape })
  .strict();

const getAccountSchema = z.object({ companyId, connectionId, accountId: z.string().min(1) }).strict();

const getTransactionCategorySchema = z
  .object({ companyId, connectionId, transactionCategoryId: z.string().min(1) })
  .strict();

const getTransactionSchema = z
  .object({ companyId, connectionId, transactionId: z.string().min(1) })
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
      name: "list_account_balances",
      description:
        "List balances for a bank account, including end-of-day batch balance or running balances per transaction.",
      method: "GET",
      path: "/companies/{companyId}/connections/{connectionId}/data/banking-accountBalances",
      operationId: "list-account-balances",
      inputSchema: connectionListSchema,
      handler: (input) =>
        run(connectionListSchema, input, (parsed) =>
          client.listAccountBalances({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            page: parsed.page,
            pageSize: parsed.pageSize,
            query: parsed.query,
            orderBy: parsed.orderBy,
          })
        ),
    },
    {
      name: "list_accounts",
      description: "List all bank accounts of the SMB with balances, account numbers and institutions.",
      method: "GET",
      path: "/companies/{companyId}/connections/{connectionId}/data/banking-accounts",
      operationId: "list-accounts",
      inputSchema: connectionListSchema,
      handler: (input) =>
        run(connectionListSchema, input, (parsed) =>
          client.listAccounts({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            page: parsed.page,
            pageSize: parsed.pageSize,
            query: parsed.query,
            orderBy: parsed.orderBy,
          })
        ),
    },
    {
      name: "get_account",
      description: "Get a specified bank account for a given company.",
      method: "GET",
      path: "/companies/{companyId}/connections/{connectionId}/data/banking-accounts/{accountId}",
      operationId: "get-account",
      inputSchema: getAccountSchema,
      handler: (input) =>
        run(getAccountSchema, input, (parsed): Promise<BankAccount> =>
          client.getAccount({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            accountId: parsed.accountId,
          })
        ),
    },
    {
      name: "list_transaction_categories",
      description: "List hierarchical transaction categories that give contextual meaning to transactions.",
      method: "GET",
      path: "/companies/{companyId}/connections/{connectionId}/data/banking-transactionCategories",
      operationId: "list-transaction-categories",
      inputSchema: connectionListSchema,
      handler: (input) =>
        run(connectionListSchema, input, (parsed) =>
          client.listTransactionCategories({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            page: parsed.page,
            pageSize: parsed.pageSize,
            query: parsed.query,
            orderBy: parsed.orderBy,
          })
        ),
    },
    {
      name: "get_transaction_category",
      description: "Get a specified bank transaction category for a given company.",
      method: "GET",
      path: "/companies/{companyId}/connections/{connectionId}/data/banking-transactionCategories/{transactionCategoryId}",
      operationId: "get-transaction-category",
      inputSchema: getTransactionCategorySchema,
      handler: (input) =>
        run(getTransactionCategorySchema, input, (parsed): Promise<TransactionCategory> =>
          client.getTransactionCategory({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            transactionCategoryId: parsed.transactionCategoryId,
          })
        ),
    },
    {
      name: "list_transactions",
      description: "List bank transactions incurred by a bank account of a connection.",
      method: "GET",
      path: "/companies/{companyId}/connections/{connectionId}/data/banking-transactions",
      operationId: "list-transactions",
      inputSchema: connectionListSchema,
      handler: (input) =>
        run(connectionListSchema, input, (parsed) =>
          client.listTransactions({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            page: parsed.page,
            pageSize: parsed.pageSize,
            query: parsed.query,
            orderBy: parsed.orderBy,
          })
        ),
    },
    {
      name: "get_transaction",
      description: "Get a specified bank transaction for a given company.",
      method: "GET",
      path: "/companies/{companyId}/connections/{connectionId}/data/banking-transactions/{transactionId}",
      operationId: "get-transaction",
      inputSchema: getTransactionSchema,
      handler: (input) =>
        run(getTransactionSchema, input, (parsed): Promise<BankTransaction> =>
          client.getTransaction({
            companyId: parsed.companyId,
            connectionId: parsed.connectionId,
            transactionId: parsed.transactionId,
          })
        ),
    },
    {
      name: "list_bank_transactions",
      description: "List bank transactions incurred by a company across all bank accounts.",
      method: "GET",
      path: "/companies/{companyId}/data/banking-transactions",
      operationId: "list-bank-transactions",
      inputSchema: companyListSchema,
      handler: (input) =>
        run(companyListSchema, input, (parsed) =>
          client.listBankTransactions({
            companyId: parsed.companyId,
            page: parsed.page,
            pageSize: parsed.pageSize,
            query: parsed.query,
            orderBy: parsed.orderBy,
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
