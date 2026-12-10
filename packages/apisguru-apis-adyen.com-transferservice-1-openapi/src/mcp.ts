/**
 * Semantic MCP server for the Adyen Transfers API (v1).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  TransfersClient,
  type GetTransactionsParams,
  type SDKConfig,
  type Transaction,
  type TransactionSearchResponse,
  type TransferInfoOld,
  type TransferOld,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("The three-character ISO currency code."),
    value: z.number().int().describe("The amount of the transaction, in minor units."),
  })
  .strict();

const partyIdentificationSchema = z
  .object({
    balanceAccountId: z.string().optional().describe("Unique identifier of the balance account."),
    paymentInstrumentId: z.string().optional().describe("Unique identifier of the payment instrument."),
  })
  .strict();

export const getTransactionsInput = z
  .object({
    balancePlatform: z
      .string()
      .optional()
      .describe("The unique identifier of the balance platform. Required if no balanceAccountId or accountHolderId."),
    paymentInstrumentId: z.string().optional().describe("The unique identifier of the payment instrument."),
    accountHolderId: z.string().optional().describe("The unique identifier of the account holder."),
    balanceAccountId: z.string().optional().describe("The unique identifier of the balance account."),
    cursor: z.string().optional().describe("The cursor returned in the links of the previous response."),
    createdSince: z.string().describe("Only include transactions created on or after this ISO 8601 point in time."),
    createdUntil: z.string().describe("Only include transactions created on or before this ISO 8601 point in time."),
    limit: z.number().int().min(1).max(100).optional().describe("The number of items returned per page, maximum 100."),
  })
  .strict();

export const getTransactionInput = z
  .object({
    id: z.string().min(1).describe("The unique identifier of the transaction."),
  })
  .strict();

export const transferFundsInput = z
  .object({
    amount: amountSchema.describe("The amount of the transfer."),
    description: z
      .string()
      .max(140)
      .optional()
      .describe("A human-readable description for the transfer, alphanumeric characters and hyphens."),
    destination: partyIdentificationSchema.describe("Contains information about the resource receiving the funds."),
    reference: z.string().max(80).optional().describe("Your unique reference for the transfer."),
    source: partyIdentificationSchema.describe("Contains information about the resource providing the funds."),
    wwwAuthenticate: z.string().optional().describe("Header used for authenticating through SCA."),
  })
  .strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new TransfersClient(config);
  return [
    {
      name: "getTransactions",
      description: "Get all transactions related to a balance account, account holder, or balance platform.",
      method: "GET",
      path: "/transactions",
      inputSchema: getTransactionsInput,
      handler: async (input: unknown): Promise<TransactionSearchResponse> => {
        const parsed = getTransactionsInput.parse(input);
        const params: GetTransactionsParams = {
          createdSince: parsed.createdSince,
          createdUntil: parsed.createdUntil,
          ...(parsed.balancePlatform === undefined ? {} : { balancePlatform: parsed.balancePlatform }),
          ...(parsed.paymentInstrumentId === undefined ? {} : { paymentInstrumentId: parsed.paymentInstrumentId }),
          ...(parsed.accountHolderId === undefined ? {} : { accountHolderId: parsed.accountHolderId }),
          ...(parsed.balanceAccountId === undefined ? {} : { balanceAccountId: parsed.balanceAccountId }),
          ...(parsed.cursor === undefined ? {} : { cursor: parsed.cursor }),
          ...(parsed.limit === undefined ? {} : { limit: parsed.limit }),
        };
        return client.getTransactions(params);
      },
    },
    {
      name: "getTransaction",
      description: "Get a single transaction by its unique identifier.",
      method: "GET",
      path: "/transactions/{id}",
      inputSchema: getTransactionInput,
      handler: async (input: unknown): Promise<Transaction> => {
        const parsed = getTransactionInput.parse(input);
        return client.getTransaction(parsed.id);
      },
    },
    {
      name: "transferFunds",
      description: "Transfer funds between balance accounts or to a transfer instrument within your platform.",
      method: "POST",
      path: "/transfers",
      inputSchema: transferFundsInput,
      handler: async (input: unknown): Promise<TransferOld> => {
        const parsed = transferFundsInput.parse(input);
        const body: TransferInfoOld = {
          amount: parsed.amount,
          destination: parsed.destination,
          source: parsed.source,
          ...(parsed.description === undefined ? {} : { description: parsed.description }),
          ...(parsed.reference === undefined ? {} : { reference: parsed.reference }),
        };
        return client.transferFunds(
          body,
          parsed.wwwAuthenticate === undefined ? {} : { wwwAuthenticate: parsed.wwwAuthenticate }
        );
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
