/**
 * Semantic MCP server for the Adyen Fund API (v3).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  FundServiceClient,
  type AccountHolderBalanceRequest,
  type AccountHolderBalanceResponse,
  type AccountHolderTransactionListRequest,
  type AccountHolderTransactionListResponse,
  type Amount,
  type DebitAccountHolderRequest,
  type DebitAccountHolderResponse,
  type PayoutAccountHolderRequest,
  type PayoutAccountHolderResponse,
  type RefundFundsTransferRequest,
  type RefundFundsTransferResponse,
  type RefundNotPaidOutTransfersRequest,
  type RefundNotPaidOutTransfersResponse,
  type SDKConfig,
  type SetupBeneficiaryRequest,
  type SetupBeneficiaryResponse,
  type Split,
  type SplitAmount,
  type TransferFundsRequest,
  type TransferFundsResponse,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO 4217 currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const splitAmountSchema = z
  .object({
    currency: z.string().length(3).optional().describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const splitTypeSchema = z.enum([
  "BalanceAccount",
  "Commission",
  "Default",
  "MarketPlace",
  "PaymentFee",
  "PaymentFeeAcquiring",
  "PaymentFeeAdyen",
  "PaymentFeeAdyenCommission",
  "PaymentFeeAdyenMarkup",
  "PaymentFeeInterchange",
  "PaymentFeeSchemeFee",
  "Remainder",
  "Surcharge",
  "Tip",
  "VAT",
  "Verification",
]);

const splitSchema = z
  .object({
    account: z.string().optional().describe("Account that receives the split amount."),
    amount: splitAmountSchema,
    description: z.string().optional(),
    reference: z.string().optional(),
    type: splitTypeSchema,
  })
  .strict();

const transactionListForAccountSchema = z
  .object({
    TransactionListForAccount: z
      .object({
        accountCode: z.string().min(1),
        page: z.number().int().min(1),
      })
      .strict()
      .optional(),
  })
  .strict();

export const accountHolderBalanceInput = z
  .object({
    accountHolderCode: z.string().min(1).describe("The code of the account holder."),
  })
  .strict();

export const accountHolderTransactionListInput = z
  .object({
    accountHolderCode: z.string().min(1).describe("The code of the account holder."),
    transactionListsPerAccount: z
      .array(transactionListForAccountSchema)
      .optional()
      .describe("Accounts to include in the transaction list."),
    transactionStatuses: z
      .array(z.string())
      .optional()
      .describe("Transaction statuses to include; all are included when omitted."),
  })
  .strict();

export const debitAccountHolderInput = z
  .object({
    accountHolderCode: z.string().min(1),
    amount: amountSchema,
    bankAccountUUID: z.string().min(1).describe("UUID of the account holder's bank account."),
    description: z.string().max(35).optional(),
    merchantAccount: z.string().min(1),
    splits: z.array(splitSchema).min(1).describe("How the debited funds are distributed."),
  })
  .strict();

export const payoutAccountHolderInput = z
  .object({
    accountCode: z.string().min(1).describe("The account the payout is made from."),
    accountHolderCode: z.string().min(1).describe("The account holder receiving the payout."),
    amount: amountSchema.optional(),
    bankAccountUUID: z.string().optional(),
    description: z.string().max(200).optional(),
    merchantReference: z.string().optional(),
  })
  .strict();

export const refundFundsTransferInput = z
  .object({
    amount: amountSchema,
    merchantReference: z.string().optional(),
    originalReference: z.string().min(1).describe("PSP reference of the original fund transfer."),
  })
  .strict();

export const refundNotPaidOutTransfersInput = z
  .object({
    accountCode: z.string().min(1),
    accountHolderCode: z.string().min(1),
  })
  .strict();

export const setupBeneficiaryInput = z
  .object({
    destinationAccountCode: z.string().min(1),
    merchantReference: z.string().optional(),
    sourceAccountCode: z.string().min(1),
  })
  .strict();

export const transferFundsInput = z
  .object({
    amount: amountSchema,
    destinationAccountCode: z.string().min(1),
    merchantReference: z.string().optional(),
    sourceAccountCode: z.string().min(1),
    transferCode: z.string().min(1),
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
  const client = new FundServiceClient(config);
  return [
    {
      name: "accountHolderBalance",
      description: "Get the balances of an account holder, grouped per account and currency.",
      method: "POST",
      path: "/accountHolderBalance",
      inputSchema: accountHolderBalanceInput,
      handler: async (input: unknown): Promise<AccountHolderBalanceResponse> => {
        const parsed = accountHolderBalanceInput.parse(input);
        const body: AccountHolderBalanceRequest = { accountHolderCode: parsed.accountHolderCode };
        return client.accountHolderBalance(body);
      },
    },
    {
      name: "accountHolderTransactionList",
      description: "List transactions of an account holder's accounts, fifty per account per page.",
      method: "POST",
      path: "/accountHolderTransactionList",
      inputSchema: accountHolderTransactionListInput,
      handler: async (input: unknown): Promise<AccountHolderTransactionListResponse> => {
        const parsed = accountHolderTransactionListInput.parse(input);
        const body: AccountHolderTransactionListRequest = {
          accountHolderCode: parsed.accountHolderCode,
          ...(parsed.transactionListsPerAccount
            ? { transactionListsPerAccount: parsed.transactionListsPerAccount }
            : {}),
          ...(parsed.transactionStatuses ? { transactionStatuses: parsed.transactionStatuses } : {}),
        };
        return client.accountHolderTransactionList(body);
      },
    },
    {
      name: "debitAccountHolder",
      description: "Send a direct debit request to an account holder's bank account.",
      method: "POST",
      path: "/debitAccountHolder",
      inputSchema: debitAccountHolderInput,
      handler: async (input: unknown): Promise<DebitAccountHolderResponse> => {
        const parsed = debitAccountHolderInput.parse(input);
        const splits: Split[] = parsed.splits.map((item) => {
          const amount: SplitAmount = {
            value: item.amount.value,
            ...(item.amount.currency ? { currency: item.amount.currency } : {}),
          };
          return {
            amount,
            type: item.type,
            ...(item.account ? { account: item.account } : {}),
            ...(item.description ? { description: item.description } : {}),
            ...(item.reference ? { reference: item.reference } : {}),
          };
        });
        const body: DebitAccountHolderRequest = {
          accountHolderCode: parsed.accountHolderCode,
          amount: parsed.amount,
          bankAccountUUID: parsed.bankAccountUUID,
          merchantAccount: parsed.merchantAccount,
          splits,
          ...(parsed.description ? { description: parsed.description } : {}),
        };
        return client.debitAccountHolder(body);
      },
    },
    {
      name: "payoutAccountHolder",
      description: "Pay out a specified amount from an account to the account holder's bank account.",
      method: "POST",
      path: "/payoutAccountHolder",
      inputSchema: payoutAccountHolderInput,
      handler: async (input: unknown): Promise<PayoutAccountHolderResponse> => {
        const parsed = payoutAccountHolderInput.parse(input);
        const amount: Amount | undefined = parsed.amount;
        const body: PayoutAccountHolderRequest = {
          accountCode: parsed.accountCode,
          accountHolderCode: parsed.accountHolderCode,
          ...(amount ? { amount } : {}),
          ...(parsed.bankAccountUUID ? { bankAccountUUID: parsed.bankAccountUUID } : {}),
          ...(parsed.description ? { description: parsed.description } : {}),
          ...(parsed.merchantReference ? { merchantReference: parsed.merchantReference } : {}),
        };
        return client.payoutAccountHolder(body);
      },
    },
    {
      name: "refundFundsTransfer",
      description: "Refund funds transferred from one account to another.",
      method: "POST",
      path: "/refundFundsTransfer",
      inputSchema: refundFundsTransferInput,
      handler: async (input: unknown): Promise<RefundFundsTransferResponse> => {
        const parsed = refundFundsTransferInput.parse(input);
        const body: RefundFundsTransferRequest = {
          amount: parsed.amount,
          originalReference: parsed.originalReference,
          ...(parsed.merchantReference ? { merchantReference: parsed.merchantReference } : {}),
        };
        return client.refundFundsTransfer(body);
      },
    },
    {
      name: "refundNotPaidOutTransfers",
      description: "Refund all transactions of an account since the most recent payout.",
      method: "POST",
      path: "/refundNotPaidOutTransfers",
      inputSchema: refundNotPaidOutTransfersInput,
      handler: async (input: unknown): Promise<RefundNotPaidOutTransfersResponse> => {
        const parsed = refundNotPaidOutTransfersInput.parse(input);
        const body: RefundNotPaidOutTransfersRequest = {
          accountCode: parsed.accountCode,
          accountHolderCode: parsed.accountHolderCode,
        };
        return client.refundNotPaidOutTransfers(body);
      },
    },
    {
      name: "setupBeneficiary",
      description: "Designate a beneficiary account and transfer the benefactor's current balance.",
      method: "POST",
      path: "/setupBeneficiary",
      inputSchema: setupBeneficiaryInput,
      handler: async (input: unknown): Promise<SetupBeneficiaryResponse> => {
        const parsed = setupBeneficiaryInput.parse(input);
        const body: SetupBeneficiaryRequest = {
          destinationAccountCode: parsed.destinationAccountCode,
          sourceAccountCode: parsed.sourceAccountCode,
          ...(parsed.merchantReference ? { merchantReference: parsed.merchantReference } : {}),
        };
        return client.setupBeneficiary(body);
      },
    },
    {
      name: "transferFunds",
      description: "Transfer funds from one platform account to another with a transfer code.",
      method: "POST",
      path: "/transferFunds",
      inputSchema: transferFundsInput,
      handler: async (input: unknown): Promise<TransferFundsResponse> => {
        const parsed = transferFundsInput.parse(input);
        const body: TransferFundsRequest = {
          amount: parsed.amount,
          destinationAccountCode: parsed.destinationAccountCode,
          sourceAccountCode: parsed.sourceAccountCode,
          transferCode: parsed.transferCode,
          ...(parsed.merchantReference ? { merchantReference: parsed.merchantReference } : {}),
        };
        return client.transferFunds(body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
