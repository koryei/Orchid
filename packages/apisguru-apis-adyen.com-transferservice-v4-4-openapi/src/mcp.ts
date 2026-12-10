/**
 * Semantic MCP server for the Adyen Transfers API (TransferService v4).
 * Every tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  TransferServiceClient,
  type CapitalGrant,
  type CapitalGrantInfo,
  type CapitalGrants,
  type ReturnTransferRequest,
  type ReturnTransferResponse,
  type SDKConfig,
  type Transaction,
  type TransactionSearchQuery,
  type TransactionSearchResponse,
  type Transfer,
  type TransferInfo,
} from "./client";

const amountSchema = z
  .object({
    currency: z.string().length(3).describe("Three-character ISO 4217 currency code."),
    value: z.number().int().describe("Amount in minor units."),
  })
  .strict();

const addressSchema = z
  .object({
    city: z.string().optional(),
    country: z.string().min(2).describe("Two-character ISO 3166-1 alpha-2 country code."),
    line1: z.string().optional(),
    line2: z.string().optional(),
    postalCode: z.string().optional(),
    stateOrProvince: z.string().optional(),
  })
  .strict();

const partyIdentificationSchema = z
  .object({
    address: addressSchema.optional(),
    dateOfBirth: z.string().optional(),
    firstName: z.string().optional(),
    fullName: z.string().min(1).describe("The name of the entity."),
    lastName: z.string().optional(),
    reference: z.string().max(150).optional(),
    type: z.enum(["individual", "organization", "unknown"]).optional(),
  })
  .strict();

const additionalBankIdentificationSchema = z
  .object({
    code: z.string().optional(),
    type: z.enum(["gbSortCode", "usRoutingNumber"]).optional(),
  })
  .strict();

const bankAccountIdentificationSchema = z
  .object({
    type: z
      .string()
      .min(1)
      .describe("Identification type, for example iban, numberAndBic, usLocal, ukLocal, seLocal."),
    accountNumber: z.string().optional(),
    iban: z.string().optional(),
    bic: z.string().optional(),
    sortCode: z.string().optional(),
    routingNumber: z.string().optional(),
    bankCode: z.string().optional(),
    branchNumber: z.string().optional(),
    clearingCode: z.string().optional(),
    clearingNumber: z.string().optional(),
    bsbCode: z.string().optional(),
    institutionNumber: z.string().optional(),
    transitNumber: z.string().optional(),
    accountType: z.enum(["checking", "savings"]).optional(),
    additionalBankIdentification: additionalBankIdentificationSchema.optional(),
  })
  .strict();

const bankAccountSchema = z
  .object({
    accountHolder: partyIdentificationSchema,
    accountIdentification: bankAccountIdentificationSchema,
  })
  .strict();

const counterpartyInfoSchema = z
  .object({
    balanceAccountId: z.string().optional(),
    bankAccount: bankAccountSchema.optional(),
    transferInstrumentId: z.string().optional(),
  })
  .strict();

const counterpartySchema = z
  .object({
    accountHolderId: z.string().optional(),
    balanceAccountId: z.string().optional(),
    transferInstrumentId: z.string().optional(),
  })
  .strict();

const linkSchema = z.object({ href: z.string().optional() }).strict();

const linksSchema = z.object({ next: linkSchema.optional(), prev: linkSchema.optional() }).strict();

const capitalBalanceSchema = z
  .object({
    currency: z.string(),
    fee: z.number().int(),
    principal: z.number().int(),
    total: z.number().int(),
  })
  .strict();

const capitalGrantSchema = z
  .object({
    amount: amountSchema.optional(),
    balances: capitalBalanceSchema,
    counterparty: counterpartySchema.optional(),
    fee: z.object({ amount: amountSchema }).strict().optional(),
    grantAccountId: z.string(),
    grantOfferId: z.string(),
    id: z.string(),
    repayment: z
      .object({
        basisPoints: z.number().int(),
        term: z
          .object({ estimatedDays: z.number().int(), maximumDays: z.number().int().optional() })
          .strict()
          .optional(),
        threshold: z.object({ amount: amountSchema }).strict().optional(),
      })
      .strict()
      .optional(),
    status: z.enum(["Pending", "Active", "Repaid"]),
  })
  .strict();

const capitalGrantsSchema = z.object({ grants: z.array(capitalGrantSchema) }).strict();

const resourceReferenceSchema = z
  .object({
    description: z.string().optional(),
    id: z.string().optional(),
    reference: z.string().optional(),
  })
  .strict();

const transactionSchema = z
  .object({
    accountHolder: resourceReferenceSchema,
    amount: amountSchema,
    balanceAccount: resourceReferenceSchema,
    balancePlatform: z.string(),
    bookingDate: z.string(),
    creationDate: z.string().optional(),
    id: z.string(),
    status: z.enum(["booked", "pending"]),
    transfer: z.object({ id: z.string().optional(), reference: z.string() }).strict().optional(),
    valueDate: z.string(),
  })
  .strict();

const transactionSearchResponseSchema = z
  .object({ _links: linksSchema.optional(), data: z.array(transactionSchema).optional() })
  .strict();

const paymentInstrumentSchema = z
  .object({
    description: z.string().optional(),
    id: z.string().optional(),
    reference: z.string().optional(),
    tokenType: z.string().optional(),
  })
  .strict();

const transferSchema = z
  .object({
    accountHolder: resourceReferenceSchema.optional(),
    amount: amountSchema,
    balanceAccount: resourceReferenceSchema.optional(),
    category: z.enum(["bank", "internal", "issuedCard", "platformPayment"]),
    counterparty: z
      .object({
        balanceAccountId: z.string().optional(),
        merchant: z
          .object({
            acquirerId: z.string().optional(),
            mcc: z.string().optional(),
            merchantId: z.string().optional(),
            postalCode: z.string().optional(),
          })
          .strict()
          .optional(),
        transferInstrumentId: z.string().optional(),
      })
      .strict(),
    creationDate: z.string().optional(),
    description: z.string().optional(),
    direction: z.enum(["incoming", "outgoing"]).optional(),
    id: z.string().optional(),
    paymentInstrument: paymentInstrumentSchema.optional(),
    reason: z.string().optional(),
    reference: z.string().optional(),
    referenceForBeneficiary: z.string().optional(),
    status: z.string(),
  })
  .strict();

const returnTransferResponseSchema = z
  .object({
    id: z.string().optional(),
    reference: z.string().optional(),
    status: z.enum(["Authorised", "Declined"]).optional(),
    transferId: z.string().optional(),
  })
  .strict();

const restServiceErrorSchema = z
  .object({
    detail: z.string(),
    errorCode: z.string(),
    instance: z.string().optional(),
    invalidFields: z
      .array(z.object({ message: z.string(), name: z.string(), value: z.string() }).strict())
      .optional(),
    requestId: z.string().optional(),
    response: z.record(z.string(), z.unknown()).optional(),
    status: z.number().int(),
    title: z.string(),
    type: z.string(),
  })
  .strict();

const serviceErrorSchema = z
  .object({
    errorCode: z.string().optional(),
    errorType: z.string().optional(),
    message: z.string().optional(),
    pspReference: z.string().optional(),
    status: z.number().int().optional(),
  })
  .strict();

export const getGrantsInput = z
  .object({
    counterpartyAccountHolderId: z
      .string()
      .optional()
      .describe("The counterparty account holder id used to filter the returned grants."),
  })
  .strict();

export const postGrantsInput = z
  .object({
    counterparty: counterpartySchema
      .optional()
      .describe("The receiving party of the grant. Set an accountHolderId, balanceAccountId, or both."),
    grantAccountId: z.string().min(1).describe("The identifier of the grant account used for the grant."),
    grantOfferId: z.string().min(1).describe("The identifier of the selected grant offer."),
  })
  .strict();

export const getGrantByIdInput = z
  .object({ id: z.string().min(1).describe("The unique identifier of the grant.") })
  .strict();

export const getTransactionsInput = z
  .object({
    balancePlatform: z.string().optional().describe("The unique identifier of the balance platform."),
    paymentInstrumentId: z.string().optional().describe("The unique identifier of the payment instrument."),
    accountHolderId: z.string().optional().describe("The unique identifier of the account holder."),
    balanceAccountId: z.string().optional().describe("The unique identifier of the balance account."),
    cursor: z.string().optional().describe("The cursor returned in the links of the previous response."),
    createdSince: z.string().min(1).describe("Only include transactions created on or after this ISO 8601 instant."),
    createdUntil: z.string().min(1).describe("Only include transactions created on or before this ISO 8601 instant."),
    limit: z.number().int().min(1).max(100).optional().describe("The number of items returned per page, maximum 100."),
  })
  .strict();

export const getTransactionByIdInput = z
  .object({ id: z.string().min(1).describe("The unique identifier of the transaction.") })
  .strict();

export const transferFundsInput = z
  .object({
    amount: amountSchema.describe("The amount of the transfer."),
    balanceAccountId: z.string().optional().describe("The unique identifier of the source balance account."),
    category: z
      .enum(["bank", "internal", "issuedCard", "platformPayment", "card"])
      .describe("The type of transfer."),
    counterparty: counterpartyInfoSchema.describe("The recipient of the funds transfer."),
    description: z.string().max(140).optional().describe("Your description for the transfer."),
    paymentInstrumentId: z.string().optional().describe("The unique identifier of the source payment instrument."),
    priority: z
      .enum(["crossBorder", "fast", "instant", "internal", "regular", "wire"])
      .optional()
      .describe("The priority for the bank transfer."),
    reference: z.string().max(80).optional().describe("Your reference for the transfer."),
    referenceForBeneficiary: z
      .string()
      .max(80)
      .optional()
      .describe("A reference that is sent to the recipient."),
    wwwAuthenticate: z.string().optional().describe("Header value for authenticating through SCA."),
  })
  .strict();

export const returnTransferInput = z
  .object({
    transferId: z.string().min(1).describe("The unique identifier of the transfer to be returned."),
    amount: amountSchema.describe("The amount to be returned."),
    reference: z.string().max(80).optional().describe("Your internal reference for the return."),
  })
  .strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly outputSchema: z.ZodType<unknown>;
  readonly errorSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new TransferServiceClient(config);
  return [
    {
      name: "getGrants",
      description: "Returns a list of grants with status and outstanding balances, optionally filtered by counterparty.",
      method: "GET",
      path: "/grants",
      inputSchema: getGrantsInput,
      outputSchema: capitalGrantsSchema,
      errorSchema: restServiceErrorSchema,
      handler: async (input: unknown): Promise<CapitalGrants> => {
        const parsed = getGrantsInput.parse(input);
        return client.getGrants(
          parsed.counterpartyAccountHolderId !== undefined
            ? { counterpartyAccountHolderId: parsed.counterpartyAccountHolderId }
            : {}
        );
      },
    },
    {
      name: "postGrants",
      description: "Requests the payout of the selected grant offer for a grant account and counterparty.",
      method: "POST",
      path: "/grants",
      inputSchema: postGrantsInput,
      outputSchema: capitalGrantSchema,
      errorSchema: restServiceErrorSchema,
      handler: async (input: unknown): Promise<CapitalGrant> => {
        const parsed = postGrantsInput.parse(input);
        const body: CapitalGrantInfo = {
          grantAccountId: parsed.grantAccountId,
          grantOfferId: parsed.grantOfferId,
          ...(parsed.counterparty ? { counterparty: parsed.counterparty } : {}),
        };
        return client.postGrants(body);
      },
    },
    {
      name: "getGrantById",
      description: "Returns the details of a grant reference identified by its unique identifier.",
      method: "GET",
      path: "/grants/{id}",
      inputSchema: getGrantByIdInput,
      outputSchema: capitalGrantSchema,
      errorSchema: restServiceErrorSchema,
      handler: async (input: unknown): Promise<CapitalGrant> => {
        const parsed = getGrantByIdInput.parse(input);
        return client.getGrantById(parsed.id);
      },
    },
    {
      name: "getTransactions",
      description: "Returns all transactions related to a balance account, account holder, or balance platform.",
      method: "GET",
      path: "/transactions",
      inputSchema: getTransactionsInput,
      outputSchema: transactionSearchResponseSchema,
      errorSchema: restServiceErrorSchema,
      handler: async (input: unknown): Promise<TransactionSearchResponse> => {
        const parsed = getTransactionsInput.parse(input);
        const query: TransactionSearchQuery = {
          createdSince: parsed.createdSince,
          createdUntil: parsed.createdUntil,
          ...(parsed.balancePlatform !== undefined ? { balancePlatform: parsed.balancePlatform } : {}),
          ...(parsed.paymentInstrumentId !== undefined
            ? { paymentInstrumentId: parsed.paymentInstrumentId }
            : {}),
          ...(parsed.accountHolderId !== undefined ? { accountHolderId: parsed.accountHolderId } : {}),
          ...(parsed.balanceAccountId !== undefined ? { balanceAccountId: parsed.balanceAccountId } : {}),
          ...(parsed.cursor !== undefined ? { cursor: parsed.cursor } : {}),
          ...(parsed.limit !== undefined ? { limit: parsed.limit } : {}),
        };
        return client.getTransactions(query);
      },
    },
    {
      name: "getTransactionById",
      description: "Returns a single transaction identified by its unique identifier.",
      method: "GET",
      path: "/transactions/{id}",
      inputSchema: getTransactionByIdInput,
      outputSchema: transactionSchema,
      errorSchema: restServiceErrorSchema,
      handler: async (input: unknown): Promise<Transaction> => {
        const parsed = getTransactionByIdInput.parse(input);
        return client.getTransactionById(parsed.id);
      },
    },
    {
      name: "transferFunds",
      description: "Starts a request to transfer funds to a balance account, transfer instrument, or bank account.",
      method: "POST",
      path: "/transfers",
      inputSchema: transferFundsInput,
      outputSchema: transferSchema,
      errorSchema: serviceErrorSchema,
      handler: async (input: unknown): Promise<Transfer> => {
        const parsed = transferFundsInput.parse(input);
        const body: TransferInfo = {
          amount: parsed.amount,
          category: parsed.category,
          counterparty: parsed.counterparty,
          ...(parsed.balanceAccountId !== undefined ? { balanceAccountId: parsed.balanceAccountId } : {}),
          ...(parsed.description !== undefined ? { description: parsed.description } : {}),
          ...(parsed.paymentInstrumentId !== undefined
            ? { paymentInstrumentId: parsed.paymentInstrumentId }
            : {}),
          ...(parsed.priority !== undefined ? { priority: parsed.priority } : {}),
          ...(parsed.reference !== undefined ? { reference: parsed.reference } : {}),
          ...(parsed.referenceForBeneficiary !== undefined
            ? { referenceForBeneficiary: parsed.referenceForBeneficiary }
            : {}),
        };
        return client.transferFunds(
          body,
          parsed.wwwAuthenticate !== undefined ? { wwwAuthenticate: parsed.wwwAuthenticate } : {}
        );
      },
    },
    {
      name: "returnTransfer",
      description: "Returns previously transferred funds without creating a new transferId.",
      method: "POST",
      path: "/transfers/{transferId}/returns",
      inputSchema: returnTransferInput,
      outputSchema: returnTransferResponseSchema,
      errorSchema: restServiceErrorSchema,
      handler: async (input: unknown): Promise<ReturnTransferResponse> => {
        const parsed = returnTransferInput.parse(input);
        const body: ReturnTransferRequest = {
          amount: parsed.amount,
          ...(parsed.reference !== undefined ? { reference: parsed.reference } : {}),
        };
        return client.returnTransfer(parsed.transferId, body);
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
