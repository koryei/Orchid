/**
 * Semantic MCP server for the Adyen Transfers API (v2).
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
  type Transfer,
  type TransferInfo,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("The three-character ISO currency code."),
    value: z.number().int().describe("The amount of the transaction, in minor units."),
  })
  .strict();

const nameSchema = z
  .object({
    firstName: z.string().optional(),
    fullName: z.string().optional(),
    infix: z.string().optional(),
    lastName: z.string().optional(),
  })
  .strict();

const addressSchema = z
  .object({
    city: z.string().max(3000),
    country: z.string().describe("The two-character ISO-3166-1 alpha-2 country code."),
    houseNumberOrName: z.string().max(3000),
    postalCode: z.string(),
    stateOrProvince: z.string().optional(),
    street: z.string().max(3000),
  })
  .strict();

const bankAccountInfoSchema = z
  .object({
    address: addressSchema.optional(),
    iban: z.string().optional(),
    ownerName: nameSchema.optional(),
  })
  .strict();

const counterpartyInfoSchema = z
  .object({
    balanceAccountId: z.string().optional(),
    bankAccount: bankAccountInfoSchema.optional(),
    transferInstrumentId: z.string().optional(),
  })
  .strict();

const bankSchema = z
  .object({
    priority: z.enum(["crossBorder", "fast", "instant", "internal", "regular", "wire"]).optional(),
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
    balanceAccountId: z.string().optional().describe("The unique identifier of the source balance account."),
    bank: bankSchema.optional().describe("Contains settings for bank transfers."),
    counterparty: counterpartyInfoSchema.describe("The recipient of the funds transfer."),
    description: z.string().max(140).optional().describe("Your description for the transfer."),
    paymentInstrumentId: z.string().optional().describe("The unique identifier of the source payment instrument."),
    reference: z.string().max(80).optional().describe("Your reference for the transfer."),
    referenceForBeneficiary: z.string().max(80).optional().describe("A reference that is sent to the recipient."),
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
      description: "Transfer funds to a balance account, transfer instrument, or third-party bank account.",
      method: "POST",
      path: "/transfers",
      inputSchema: transferFundsInput,
      handler: async (input: unknown): Promise<Transfer> => {
        const parsed = transferFundsInput.parse(input);
        const body: TransferInfo = {
          amount: parsed.amount,
          counterparty: parsed.counterparty,
          ...(parsed.balanceAccountId === undefined ? {} : { balanceAccountId: parsed.balanceAccountId }),
          ...(parsed.bank === undefined ? {} : { bank: parsed.bank }),
          ...(parsed.description === undefined ? {} : { description: parsed.description }),
          ...(parsed.paymentInstrumentId === undefined ? {} : { paymentInstrumentId: parsed.paymentInstrumentId }),
          ...(parsed.reference === undefined ? {} : { reference: parsed.reference }),
          ...(parsed.referenceForBeneficiary === undefined
            ? {}
            : { referenceForBeneficiary: parsed.referenceForBeneficiary }),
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
