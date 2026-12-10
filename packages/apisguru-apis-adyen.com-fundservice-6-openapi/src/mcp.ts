/**
 * Semantic MCP server for the Adyen Fund API (v6).
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  FundClient,
  type AccountHolderBalanceRequest,
  type AccountHolderBalanceResponse,
  type AccountHolderTransactionListRequest,
  type AccountHolderTransactionListResponse,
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
  type TransferFundsRequest,
  type TransferFundsResponse,
} from "./client.js";

export const AmountSchema = z
  .object({
    currency: z.string().min(3).max(3).describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

export const SplitAmountSchema = z
  .object({
    currency: z.string().min(3).max(3).optional().describe("Three-character ISO currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

export const SplitTypeSchema = z.enum([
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

export const SplitSchema = z
  .object({
    account: z.string().optional().describe("Account that receives the split amount."),
    amount: SplitAmountSchema,
    description: z.string().optional(),
    reference: z.string().optional(),
    type: SplitTypeSchema,
  })
  .strict();

export const TransactionStatusSchema = z.enum([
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

export const TransactionListForAccountSchema = z
  .object({
    accountCode: z.string().min(1).describe("Account for which to retrieve transactions."),
    page: z.number().int().describe("Page of transactions (fifty per page)."),
  })
  .strict();

export const AccountHolderBalanceInputSchema = z
  .object({
    accountHolderCode: z.string().min(1).describe("Code of the account holder whose balance to retrieve."),
  })
  .strict();

export const AccountHolderTransactionListInputSchema = z
  .object({
    accountHolderCode: z.string().min(1).describe("Code of the account holder owning the accounts."),
    transactionListsPerAccount: z.array(TransactionListForAccountSchema).optional(),
    transactionStatuses: z.array(TransactionStatusSchema).optional(),
  })
  .strict();

export const DebitAccountHolderInputSchema = z
  .object({
    accountHolderCode: z.string().min(1).describe("Code of the account holder."),
    amount: AmountSchema.describe("Amount to be debited from the bank account."),
    bankAccountUUID: z.string().min(1).describe("UUID of the account holder's bank account."),
    description: z.string().max(35).optional().describe("Description of the direct debit."),
    merchantAccount: z.string().min(1).describe("Your merchant account."),
    splits: z.array(SplitSchema).min(1).describe("Instructions on how to split the funds."),
  })
  .strict();

export const PayoutAccountHolderInputSchema = z
  .object({
    accountCode: z.string().min(1).describe("Code of the account from which the payout is made."),
    accountHolderCode: z.string().min(1).describe("Code of the account holder receiving the payout."),
    amount: AmountSchema.optional(),
    bankAccountUUID: z.string().optional().describe("Bank account to pay out to."),
    description: z.string().max(200).optional(),
    merchantReference: z.string().optional(),
    payoutMethodCode: z.string().optional(),
    payoutSpeed: z.enum(["INSTANT", "SAME_DAY", "STANDARD"]).optional(),
  })
  .strict();

export const RefundFundsTransferInputSchema = z
  .object({
    amount: AmountSchema.describe("The amount to be refunded."),
    merchantReference: z.string().optional(),
    originalReference: z.string().min(1).describe("PSP reference of the original fund transfer."),
  })
  .strict();

export const RefundNotPaidOutTransfersInputSchema = z
  .object({
    accountCode: z.string().min(1).describe("Account from which to perform the refunds."),
    accountHolderCode: z.string().min(1).describe("Account holder owning the account."),
  })
  .strict();

export const SetupBeneficiaryInputSchema = z
  .object({
    destinationAccountCode: z.string().min(1).describe("The destination account code."),
    merchantReference: z.string().optional(),
    sourceAccountCode: z.string().min(1).describe("The benefactor account."),
  })
  .strict();

export const TransferFundsInputSchema = z
  .object({
    amount: AmountSchema.describe("The amount to be transferred."),
    destinationAccountCode: z.string().min(1).describe("Account to credit."),
    merchantReference: z.string().optional(),
    sourceAccountCode: z.string().min(1).describe("Account to debit."),
    transferCode: z.string().min(1).describe("Transfer code agreed in the service level agreement."),
  })
  .strict();

export interface MCPTool<Input> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<Input>;
  readonly handler: (input: Input) => Promise<unknown>;
}

export function createMcpTools(client: FundClient): readonly MCPTool<unknown>[] {
  const accountHolderBalance: MCPTool<z.infer<typeof AccountHolderBalanceInputSchema>> = {
    name: "accountHolderBalance",
    description:
      "Returns the balances of every account owned by an account holder, grouped by currency, together with the total balance.",
    method: "POST",
    path: "/accountHolderBalance",
    inputSchema: AccountHolderBalanceInputSchema,
    handler: (input) =>
      client.accountHolderBalance(input as AccountHolderBalanceRequest) as Promise<AccountHolderBalanceResponse>,
  };

  const accountHolderTransactionList: MCPTool<z.infer<typeof AccountHolderTransactionListInputSchema>> = {
    name: "accountHolderTransactionList",
    description:
      "Returns a paged list of transactions for an account holder's accounts, optionally filtered by account and transaction status.",
    method: "POST",
    path: "/accountHolderTransactionList",
    inputSchema: AccountHolderTransactionListInputSchema,
    handler: (input) =>
      client.accountHolderTransactionList(input as AccountHolderTransactionListRequest) as Promise<AccountHolderTransactionListResponse>,
  };

  const debitAccountHolder: MCPTool<z.infer<typeof DebitAccountHolderInputSchema>> = {
    name: "debitAccountHolder",
    description:
      "Sends a direct debit request to an account holder's bank account and settles the funds using the provided split instructions.",
    method: "POST",
    path: "/debitAccountHolder",
    inputSchema: DebitAccountHolderInputSchema,
    handler: (input) =>
      client.debitAccountHolder(input as DebitAccountHolderRequest) as Promise<DebitAccountHolderResponse>,
  };

  const payoutAccountHolder: MCPTool<z.infer<typeof PayoutAccountHolderInputSchema>> = {
    name: "payoutAccountHolder",
    description:
      "Pays out a specified amount from an account to the bank account of the account holder.",
    method: "POST",
    path: "/payoutAccountHolder",
    inputSchema: PayoutAccountHolderInputSchema,
    handler: (input) =>
      client.payoutAccountHolder(input as PayoutAccountHolderRequest) as Promise<PayoutAccountHolderResponse>,
  };

  const refundFundsTransfer: MCPTool<z.infer<typeof RefundFundsTransferInputSchema>> = {
    name: "refundFundsTransfer",
    description: "Refunds funds that were transferred from one account to another.",
    method: "POST",
    path: "/refundFundsTransfer",
    inputSchema: RefundFundsTransferInputSchema,
    handler: (input) =>
      client.refundFundsTransfer(input as RefundFundsTransferRequest) as Promise<RefundFundsTransferResponse>,
  };

  const refundNotPaidOutTransfers: MCPTool<z.infer<typeof RefundNotPaidOutTransfersInputSchema>> = {
    name: "refundNotPaidOutTransfers",
    description:
      "Refunds all transactions of an account that have taken place since the most recent payout.",
    method: "POST",
    path: "/refundNotPaidOutTransfers",
    inputSchema: RefundNotPaidOutTransfersInputSchema,
    handler: (input) =>
      client.refundNotPaidOutTransfers(input as RefundNotPaidOutTransfersRequest) as Promise<RefundNotPaidOutTransfersResponse>,
  };

  const setupBeneficiary: MCPTool<z.infer<typeof SetupBeneficiaryInputSchema>> = {
    name: "setupBeneficiary",
    description:
      "Defines a benefactor/beneficiary relationship between two accounts and transfers the benefactor balance.",
    method: "POST",
    path: "/setupBeneficiary",
    inputSchema: SetupBeneficiaryInputSchema,
    handler: (input) =>
      client.setupBeneficiary(input as SetupBeneficiaryRequest) as Promise<SetupBeneficiaryResponse>,
  };

  const transferFunds: MCPTool<z.infer<typeof TransferFundsInputSchema>> = {
    name: "transferFunds",
    description: "Transfers funds from one platform account to another using a transfer code.",
    method: "POST",
    path: "/transferFunds",
    inputSchema: TransferFundsInputSchema,
    handler: (input) => client.transferFunds(input as TransferFundsRequest) as Promise<TransferFundsResponse>,
  };

  return [
    accountHolderBalance,
    accountHolderTransactionList,
    debitAccountHolder,
    payoutAccountHolder,
    refundFundsTransfer,
    refundNotPaidOutTransfers,
    setupBeneficiary,
    transferFunds,
  ] as readonly MCPTool<unknown>[];
}

export const MCP_TOOLS: readonly MCPTool<unknown>[] = createMcpTools(new FundClient());

export interface McpCallResult {
  readonly content: readonly { readonly type: "text"; readonly text: string }[];
  readonly isError?: boolean;
}

export async function callTool(
  tools: readonly MCPTool<unknown>[],
  name: string,
  rawInput: unknown
): Promise<McpCallResult> {
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) {
    return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  }
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { content: [{ type: "text", text: parsed.error.message }], isError: true };
  }
  try {
    const result = await tool.handler(parsed.data);
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { content: [{ type: "text", text: message }], isError: true };
  }
}

export function createMcpServer(config: SDKConfig = {}): {
  readonly tools: readonly MCPTool<unknown>[];
  readonly call: (name: string, input: unknown) => Promise<McpCallResult>;
} {
  const tools = createMcpTools(new FundClient(config));
  return {
    tools,
    call: (name: string, input: unknown) => callTool(tools, name, input),
  };
}
