import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Attachment,
  type ClientOptions,
  type CompanyConfiguration,
  type CompanySyncStatus,
  type CreateExpenseRequest,
  type CreateExpenseResponse,
  type DataConnection,
  type MappingOptions,
  type PostSync,
  type SyncInitiated,
  type TransactionMetadata,
  type TransactionMetadataList,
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

/** Semantic MCP server exposing every operation of the Codat Expense API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-codat.io-sync-for-expenses-prealpha-openapi";
const SERVER_VERSION = "prealpha";

const companyId = z
  .string()
  .uuid()
  .describe("Unique identifier for your SMB in Codat (companyId path parameter)");
const syncId = z.string().uuid().describe("Unique identifier for a sync (syncId path parameter)");
const transactionId = z
  .string()
  .min(1)
  .describe("The unique identifier for your SMB's transaction (transactionId path parameter)");

const recordRef = z
  .object({ id: z.string().min(1).optional().describe("Identifier of the linked mapping record") })
  .strict();

const transactionType = z
  .enum([
    "Payment",
    "Refund",
    "Reward",
    "Chargeback",
    "TransferIn",
    "TransferOut",
    "AdjustmentIn",
    "AdjustmentOut",
  ])
  .describe("The type of transaction");

const expenseTransactionLine = z
  .object({
    accountRef: recordRef.describe("Account the line is posted to"),
    netAmount: z.number().describe("Amount of the line, exclusive of tax"),
    taxAmount: z.number().describe("Amount of tax for the line"),
    taxRateRef: recordRef.optional().describe("Tax rate applied to the line"),
    trackingRefs: z
      .array(recordRef)
      .min(1)
      .max(10)
      .optional()
      .describe("Tracking categories attached to the line"),
  })
  .strict();

const expenseTransaction = z
  .object({
    id: z.string().uuid().describe("Your unique identifier for the transaction"),
    type: transactionType,
    issueDate: z.string().min(1).describe("Date the transaction was recorded (ISO 8601)"),
    currency: z.string().min(1).describe("Currency the transaction was recorded in"),
    currencyRate: z.number().nullable().optional().describe("Rate into the company base currency"),
    lines: z
      .array(expenseTransactionLine)
      .min(1)
      .max(100)
      .describe("Array of transaction lines")
      .optional(),
    merchantName: z.string().optional().describe("Name of the merchant where the purchase took place"),
    notes: z.string().optional().describe("Private company notes about the transaction"),
  })
  .strict();

const companyConfigurationBody = z
  .object({
    bankAccount: z
      .object({ id: z.string().min(1).optional() })
      .strict()
      .optional()
      .describe("Bank account purchases are made from"),
    customer: z
      .object({ id: z.string().min(1).optional() })
      .strict()
      .optional()
      .describe("Customer all income activity is associated to"),
    supplier: z
      .object({ id: z.string().min(1).optional() })
      .strict()
      .optional()
      .describe("Supplier all purchases are associated to"),
  })
  .strict();

const createExpenseBody = z
  .object({
    items: z
      .array(expenseTransaction)
      .min(1)
      .max(50)
      .optional()
      .describe("Expense transactions to ingest as one dataset"),
  })
  .strict();

const postSyncBody = z
  .object({
    datasetIds: z
      .array(z.string().uuid())
      .min(1)
      .nullable()
      .optional()
      .describe("Dataset ids to push in this sync"),
  })
  .strict();

const companyOnlySchema = z.object({ companyId }).strict();
const companyConfigSchema = z.object({ companyId, config: companyConfigurationBody }).strict();
const createExpenseSchema = z.object({ companyId, request: createExpenseBody }).strict();
const initiateSyncSchema = z.object({ companyId, request: postSyncBody }).strict();
const syncStatusSchema = z.object({ companyId, syncId }).strict();
const listTransactionsSchema = z
  .object({
    companyId,
    syncId,
    page: z.number().int().min(0).describe("Page number"),
    pageSize: z.number().int().min(1).max(5000).optional().describe("Records per page"),
  })
  .strict();
const transactionStatusSchema = z.object({ companyId, syncId, transactionId }).strict();
const uploadAttachmentSchema = z
  .object({
    companyId,
    syncId,
    transactionId,
    fileName: z.string().min(1).optional().describe("File name of the uploaded attachment"),
    content: z.string().min(1).describe("Attachment payload (text or base64 encoded bytes)"),
    mediaType: z.string().min(1).optional().describe("Media type of the attachment"),
  })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_company_configuration",
      description: "Gets a company's expense sync configuration (GET .../sync/expenses/config).",
      method: "GET",
      path: "/companies/{companyId}/sync/expenses/config",
      operationId: "get-company-configuration",
      inputSchema: companyOnlySchema,
      handler: (input) =>
        run(
          companyOnlySchema,
          input,
          async (parsed): Promise<CompanyConfiguration> => client.getCompanyConfiguration(parsed.companyId)
        ),
    },
    {
      name: "save_company_configuration",
      description: "Sets a company's expense sync configuration (POST .../sync/expenses/config).",
      method: "POST",
      path: "/companies/{companyId}/sync/expenses/config",
      operationId: "save-company-configuration",
      inputSchema: companyConfigSchema,
      handler: (input) =>
        run(
          companyConfigSchema,
          input,
          async (parsed): Promise<CompanyConfiguration> =>
            client.saveCompanyConfiguration(parsed.companyId, parsed.config)
        ),
    },
    {
      name: "create_partner_expense_connection",
      description: "Creates a Partner Expense data connection (POST .../connections/partnerExpense).",
      method: "POST",
      path: "/companies/{companyId}/sync/expenses/connections/partnerExpense",
      operationId: "create-partner-expense-connection",
      inputSchema: companyOnlySchema,
      handler: (input) =>
        run(
          companyOnlySchema,
          input,
          async (parsed): Promise<DataConnection> => client.createPartnerExpenseConnection(parsed.companyId)
        ),
    },
    {
      name: "create_expense_dataset",
      description: "Creates an expense dataset from expense transactions (POST .../data/expense-transactions).",
      method: "POST",
      path: "/companies/{companyId}/sync/expenses/data/expense-transactions",
      operationId: "create-expense-dataset",
      inputSchema: createExpenseSchema,
      handler: (input) =>
        run(
          createExpenseSchema,
          input,
          async (parsed): Promise<CreateExpenseResponse> =>
            client.createExpenseDataset(parsed.companyId, parsed.request as CreateExpenseRequest)
        ),
    },
    {
      name: "get_mapping_options",
      description: "Gets the expense mapping options for a company's accounting software (GET .../mappingOptions).",
      method: "GET",
      path: "/companies/{companyId}/sync/expenses/mappingOptions",
      operationId: "get-mapping-options",
      inputSchema: companyOnlySchema,
      handler: (input) =>
        run(
          companyOnlySchema,
          input,
          async (parsed): Promise<MappingOptions> => client.getMappingOptions(parsed.companyId)
        ),
    },
    {
      name: "initiate_sync",
      description: "Initiates a sync of pending expense transactions (POST .../sync/expenses/syncs).",
      method: "POST",
      path: "/companies/{companyId}/sync/expenses/syncs",
      operationId: "intiate-sync",
      inputSchema: initiateSyncSchema,
      handler: (input) =>
        run(
          initiateSyncSchema,
          input,
          async (parsed): Promise<SyncInitiated> =>
            client.initiateSync(parsed.companyId, parsed.request as PostSync)
        ),
    },
    {
      name: "get_last_successful_sync",
      description: "Gets the status of the last successful sync (GET .../syncs/lastSuccessful/status).",
      method: "GET",
      path: "/companies/{companyId}/sync/expenses/syncs/lastSuccessful/status",
      operationId: "get-last-successful-sync",
      inputSchema: companyOnlySchema,
      handler: (input) =>
        run(
          companyOnlySchema,
          input,
          async (parsed): Promise<CompanySyncStatus> => client.getLastSuccessfulSync(parsed.companyId)
        ),
    },
    {
      name: "get_latest_sync",
      description: "Gets the latest sync status (GET .../syncs/latest/status).",
      method: "GET",
      path: "/companies/{companyId}/sync/expenses/syncs/latest/status",
      operationId: "get-latest-sync",
      inputSchema: companyOnlySchema,
      handler: (input) =>
        run(
          companyOnlySchema,
          input,
          async (parsed): Promise<CompanySyncStatus> => client.getLatestSync(parsed.companyId)
        ),
    },
    {
      name: "list_syncs",
      description: "Gets a list of sync statuses (GET .../syncs/list/status).",
      method: "GET",
      path: "/companies/{companyId}/sync/expenses/syncs/list/status",
      operationId: "list-syncs",
      inputSchema: companyOnlySchema,
      handler: (input) =>
        run(
          companyOnlySchema,
          input,
          async (parsed): Promise<CompanySyncStatus[]> => client.listSyncs(parsed.companyId)
        ),
    },
    {
      name: "get_sync_by_id",
      description: "Gets the sync status for a specified sync (GET .../syncs/{syncId}/status).",
      method: "GET",
      path: "/companies/{companyId}/sync/expenses/syncs/{syncId}/status",
      operationId: "get-sync-by-id",
      inputSchema: syncStatusSchema,
      handler: (input) =>
        run(
          syncStatusSchema,
          input,
          async (parsed): Promise<CompanySyncStatus> => client.getSyncById(parsed.companyId, parsed.syncId)
        ),
    },
    {
      name: "list_sync_transactions",
      description: "Gets the transactions and status for a sync (GET .../syncs/{syncId}/transactions).",
      method: "GET",
      path: "/companies/{companyId}/sync/expenses/syncs/{syncId}/transactions",
      operationId: "list-sync-transactions",
      inputSchema: listTransactionsSchema,
      handler: (input) =>
        run(
          listTransactionsSchema,
          input,
          async (parsed): Promise<TransactionMetadataList> =>
            client.listSyncTransactions(parsed.companyId, parsed.syncId, {
              page: parsed.page,
              pageSize: parsed.pageSize,
            })
        ),
    },
    {
      name: "get_sync_transaction",
      description: "Gets the status of a transaction for a sync (GET .../syncs/{syncId}/transactions/{transactionId}).",
      method: "GET",
      path: "/companies/{companyId}/sync/expenses/syncs/{syncId}/transactions/{transactionId}",
      operationId: "get-sync-transaction",
      inputSchema: transactionStatusSchema,
      handler: (input) =>
        run(
          transactionStatusSchema,
          input,
          async (parsed): Promise<TransactionMetadata[]> =>
            client.getSyncTransaction(parsed.companyId, parsed.syncId, parsed.transactionId)
        ),
    },
    {
      name: "upload_attachment",
      description: "Uploads an attachment against a transaction (POST .../transactions/{transactionId}/attachments).",
      method: "POST",
      path: "/companies/{companyId}/sync/expenses/syncs/{syncId}/transactions/{transactionId}/attachments",
      operationId: "upload-attachment",
      inputSchema: uploadAttachmentSchema,
      handler: (input) =>
        run(
          uploadAttachmentSchema,
          input,
          async (parsed): Promise<Attachment> => {
            const blob = new Blob([parsed.content], {
              type: parsed.mediaType ?? "application/octet-stream",
            });
            const named =
              parsed.fileName === undefined
                ? blob
                : new File([blob], parsed.fileName, { type: blob.type });
            return client.uploadAttachment(parsed.companyId, parsed.syncId, parsed.transactionId, named);
          }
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
