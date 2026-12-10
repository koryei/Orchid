/**
 * Semantic MCP server for the Adyen Fund API (v5).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  FundApiClient,
  type AccountHolderBalanceResponse,
  type AccountHolderTransactionListResponse,
  type DebitAccountHolderResponse,
  type PayoutAccountHolderResponse,
  type RefundFundsTransferResponse,
  type RefundNotPaidOutTransfersResponse,
  type SDKConfig,
  type SetupBeneficiaryResponse,
  type TransferFundsResponse,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const splitAmountSchema = z
  .object({
    currency: z.string().length(3).optional(),
    value: z.number().int(),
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
    account: z.string().optional(),
    amount: splitAmountSchema,
    description: z.string().optional(),
    reference: z.string().optional(),
    type: splitTypeSchema,
  })
  .strict();

const transactionStatusSchema = z.enum([
  "BalanceNotPaidOutTransfer",
  "BalancePlatformSweep",
  "BalancePlatformSweepReturned",
  "Chargeback",
  "ChargebackCorrection",
  "ChargebackCorrectionReceived",
  "ChargebackReceived",
  "ChargebackReversed",
  "ChargebackReversedCorrection",
  "ChargebackReversedCorrectionReceived",
  "ChargebackReversedReceived",
  "Converted",
  "CreditClosed",
  "CreditFailed",
  "CreditReversed",
  "CreditReversedReceived",
  "CreditSuspended",
  "Credited",
  "DebitFailed",
  "DebitReversedReceived",
  "Debited",
  "DebitedReversed",
  "DepositCorrectionCredited",
  "DepositCorrectionDebited",
  "Fee",
  "FundTransfer",
  "FundTransferReversed",
  "InvoiceDeductionCredited",
  "InvoiceDeductionDebited",
  "ManualCorrected",
  "ManualCorrectionCredited",
  "ManualCorrectionDebited",
  "MerchantPayin",
  "MerchantPayinReversed",
  "Payout",
  "PayoutReversed",
  "PendingCredit",
  "PendingDebit",
  "PendingFundTransfer",
  "ReCredited",
  "ReCreditedReceived",
  "SecondChargeback",
  "SecondChargebackCorrection",
  "SecondChargebackCorrectionReceived",
  "SecondChargebackReceived",
]);

const transactionListForAccountSchema = z
  .object({
    accountCode: z.string().min(1).describe("The account for which to retrieve the transactions."),
    page: z.number().int().min(1).describe("The page of transactions to retrieve."),
  })
  .strict();

const payoutSpeedSchema = z.enum(["INSTANT", "SAME_DAY", "STANDARD"]);

export const accountHolderBalanceInput = z
  .object({
    accountHolderCode: z.string().min(1).describe("The code of the account holder whose balance to retrieve."),
  })
  .strict();

export const accountHolderTransactionListInput = z
  .object({
    accountHolderCode: z.string().min(1),
    transactionListsPerAccount: z.array(transactionListForAccountSchema).optional(),
    transactionStatuses: z.array(transactionStatusSchema).optional(),
  })
  .strict();

export const debitAccountHolderInput = z
  .object({
    accountHolderCode: z.string().min(1),
    amount: amountSchema.describe("The amount to be debited from the bank account."),
    bankAccountUUID: z.string().min(1),
    description: z.string().max(35).optional(),
    merchantAccount: z.string().min(1),
    splits: z.array(splitSchema).min(1),
  })
  .strict();

export const payoutAccountHolderInput = z
  .object({
    accountCode: z.string().min(1),
    accountHolderCode: z.string().min(1),
    amount: amountSchema.optional(),
    bankAccountUUID: z.string().optional(),
    description: z.string().max(200).optional(),
    merchantReference: z.string().optional(),
    payoutMethodCode: z.string().optional(),
    payoutSpeed: payoutSpeedSchema.optional(),
  })
  .strict();

export const refundFundsTransferInput = z
  .object({
    amount: amountSchema,
    merchantReference: z.string().optional(),
    originalReference: z.string().min(1).describe("A PSP reference of the original fund transfer."),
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
    sourceAccountCode: z.string().min(1).describe("The benefactor account."),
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

interface ToolDefinition<Schema extends z.ZodType<unknown>, Result> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: Schema;
  run: (input: z.output<Schema>) => Promise<Result>;
}

function defineTool<Schema extends z.ZodType<unknown>, Result>(
  definition: ToolDefinition<Schema, Result>
): MCPTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    inputSchema: definition.inputSchema,
    handler: async (input: unknown): Promise<Result> => definition.run(definition.inputSchema.parse(input)),
  };
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new FundApiClient(config);
  return [
    defineTool({
      name: "accountHolderBalance",
      description: "Returns the account balances of an account holder, grouped by currency.",
      method: "POST",
      path: "/accountHolderBalance",
      inputSchema: accountHolderBalanceInput,
      run: (input): Promise<AccountHolderBalanceResponse> => client.accountHolderBalance(input),
    }),
    defineTool({
      name: "accountHolderTransactionList",
      description: "Returns a paginated list of transactions for an account holder's accounts.",
      method: "POST",
      path: "/accountHolderTransactionList",
      inputSchema: accountHolderTransactionListInput,
      run: (input): Promise<AccountHolderTransactionListResponse> =>
        client.accountHolderTransactionList(input),
    }),
    defineTool({
      name: "debitAccountHolder",
      description: "Sends a direct debit request to an account holder's bank account.",
      method: "POST",
      path: "/debitAccountHolder",
      inputSchema: debitAccountHolderInput,
      run: (input): Promise<DebitAccountHolderResponse> => client.debitAccountHolder(input),
    }),
    defineTool({
      name: "payoutAccountHolder",
      description: "Pays out a specified amount from an account to the bank account of the account holder.",
      method: "POST",
      path: "/payoutAccountHolder",
      inputSchema: payoutAccountHolderInput,
      run: (input): Promise<PayoutAccountHolderResponse> => client.payoutAccountHolder(input),
    }),
    defineTool({
      name: "refundFundsTransfer",
      description: "Refunds funds previously transferred from one account to another.",
      method: "POST",
      path: "/refundFundsTransfer",
      inputSchema: refundFundsTransferInput,
      run: (input): Promise<RefundFundsTransferResponse> => client.refundFundsTransfer(input),
    }),
    defineTool({
      name: "refundNotPaidOutTransfers",
      description: "Refunds all transactions of an account since the most recent payout.",
      method: "POST",
      path: "/refundNotPaidOutTransfers",
      inputSchema: refundNotPaidOutTransfersInput,
      run: (input): Promise<RefundNotPaidOutTransfersResponse> =>
        client.refundNotPaidOutTransfers(input),
    }),
    defineTool({
      name: "setupBeneficiary",
      description: "Defines a benefactor and beneficiary relationship and transfers the current balance.",
      method: "POST",
      path: "/setupBeneficiary",
      inputSchema: setupBeneficiaryInput,
      run: (input): Promise<SetupBeneficiaryResponse> => client.setupBeneficiary(input),
    }),
    defineTool({
      name: "transferFunds",
      description: "Transfers funds from one platform account to another using a transfer code.",
      method: "POST",
      path: "/transferFunds",
      inputSchema: transferFundsInput,
      run: (input): Promise<TransferFundsResponse> => client.transferFunds(input),
    }),
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
