import { z } from "zod";
import {
  EbayFinancesClient,
  type ClientOptions,
  type Payout,
  type Payouts,
  type PayoutSummaryResponse,
  type SellerFundsSummaryResponse,
  type TransactionSummaryResponse,
  type Transactions,
  type Transfer,
} from "./client.js";

const marketplaceId = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Value for the X-EBAY-C-MARKETPLACE-ID request header, required for marketplaces outside the US (for example EBAY_GB)."
  );

const filter = z
  .string()
  .min(1)
  .optional()
  .describe(
    "eBay filter expression, for example payoutDate:[2018-12-17T00:00:01.000Z..2018-12-24T00:00:01.000Z] or payoutStatus:{SUCCEEDED}."
  );

const limit = z
  .string()
  .min(1)
  .optional()
  .describe("Number of records to return per page of the result set.");

const offset = z
  .string()
  .min(1)
  .optional()
  .describe("Zero-based index of the first record returned on the current page.");

const sort = z
  .string()
  .min(1)
  .optional()
  .describe("Sort field for the result set, for example payoutDate.");

export const GetPayoutsInput = z.object({ filter, limit, offset, sort, marketplaceId }).strict();
export const GetPayoutInput = z.object({ payoutId: z.string().min(1), marketplaceId }).strict();
export const GetPayoutSummaryInput = z.object({ filter, marketplaceId }).strict();
export const GetSellerFundsSummaryInput = z.object({ marketplaceId }).strict();
export const GetTransactionsInput = z.object({ filter, limit, offset, sort, marketplaceId }).strict();
export const GetTransactionSummaryInput = z.object({ filter, marketplaceId }).strict();
export const GetTransferInput = z.object({ transferId: z.string().min(1), marketplaceId }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function clientFor(options: ClientOptions): EbayFinancesClient {
  return new EbayFinancesClient(options);
}

export function createGetPayoutsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetPayoutsInput>, Payouts> {
  return {
    name: "get_payouts",
    description:
      "Retrieve seller payouts, optionally filtered by payout date range or payout status, with pagination and sorting.",
    method: "GET",
    path: "/payout",
    operationId: "getPayouts",
    inputSchema: GetPayoutsInput,
    handler: async (input) => {
      const parsed = GetPayoutsInput.parse(input);
      return clientFor(options).getPayouts(parsed);
    },
  };
}

export function createGetPayoutTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetPayoutInput>, Payout> {
  return {
    name: "get_payout",
    description: "Retrieve the details of a single seller payout by its unique payout identifier.",
    method: "GET",
    path: "/payout/{payout_Id}",
    operationId: "getPayout",
    inputSchema: GetPayoutInput,
    handler: async (input) => {
      const parsed = GetPayoutInput.parse(input);
      return clientFor(options).getPayout(parsed);
    },
  };
}

export function createGetPayoutSummaryTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetPayoutSummaryInput>, PayoutSummaryResponse> {
  return {
    name: "get_payout_summary",
    description:
      "Retrieve cumulative values for payouts in a particular state or all states: payout count, transaction count and total value.",
    method: "GET",
    path: "/payout_summary",
    operationId: "getPayoutSummary",
    inputSchema: GetPayoutSummaryInput,
    handler: async (input) => {
      const parsed = GetPayoutSummaryInput.parse(input);
      return clientFor(options).getPayoutSummary(parsed);
    },
  };
}

export function createGetSellerFundsSummaryTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetSellerFundsSummaryInput>, SellerFundsSummaryResponse> {
  return {
    name: "get_seller_funds_summary",
    description:
      "Retrieve all pending seller funds that have not yet been distributed through a payout: available, processing and on-hold amounts.",
    method: "GET",
    path: "/seller_funds_summary",
    operationId: "getSellerFundsSummary",
    inputSchema: GetSellerFundsSummaryInput,
    handler: async (input) => {
      const parsed = GetSellerFundsSummaryInput.parse(input);
      return clientFor(options).getSellerFundsSummary(parsed);
    },
  };
}

export function createGetTransactionsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetTransactionsInput>, Transactions> {
  return {
    name: "get_transactions",
    description:
      "Retrieve monetary transactions (sales, refunds, credits, disputes, transfers, withdrawals) with filters, pagination and sorting.",
    method: "GET",
    path: "/transaction",
    operationId: "getTransactions",
    inputSchema: GetTransactionsInput,
    handler: async (input) => {
      const parsed = GetTransactionsInput.parse(input);
      return clientFor(options).getTransactions(parsed);
    },
  };
}

export function createGetTransactionSummaryTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetTransactionSummaryInput>, TransactionSummaryResponse> {
  return {
    name: "get_transaction_summary",
    description:
      "Retrieve cumulative monetary transaction totals by category (sales, refunds, disputes, transfers, withdrawals, holds) for a filter.",
    method: "GET",
    path: "/transaction_summary",
    operationId: "getTransactionSummary",
    inputSchema: GetTransactionSummaryInput,
    handler: async (input) => {
      const parsed = GetTransactionSummaryInput.parse(input);
      return clientFor(options).getTransactionSummary(parsed);
    },
  };
}

export function createGetTransferTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetTransferInput>, Transfer> {
  return {
    name: "get_transfer",
    description:
      "Retrieve detailed information about a TRANSFER transaction, including funding source, amount and associated charges.",
    method: "GET",
    path: "/transfer/{transfer_Id}",
    operationId: "getTransfer",
    inputSchema: GetTransferInput,
    handler: async (input) => {
      const parsed = GetTransferInput.parse(input);
      return clientFor(options).getTransfer(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createGetPayoutsTool() as McpTool<unknown, unknown>,
  createGetPayoutTool() as McpTool<unknown, unknown>,
  createGetPayoutSummaryTool() as McpTool<unknown, unknown>,
  createGetSellerFundsSummaryTool() as McpTool<unknown, unknown>,
  createGetTransactionsTool() as McpTool<unknown, unknown>,
  createGetTransactionSummaryTool() as McpTool<unknown, unknown>,
  createGetTransferTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
