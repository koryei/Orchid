/**
 * Semantic MCP (Model Context Protocol) server surface for the Fire Financial
 * Services Business API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link FireClient}.
 */
import { z } from "zod";
import { FireClient } from "./client";

/** A single MCP tool exposing one API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: FireClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: FireClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: FireClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const ican = z.number().int().positive().describe("The fire.com account identifier (ican)");
const batchUuid = z.string().min(1).max(64).describe("The uuid of the batch");
const itemUuid = z.string().min(1).max(64).describe("The uuid of the batch item");
const cardId = z.number().int().positive().describe("The card id assigned by fire.com");
const mandateUuid = z.string().min(1).max(64).describe("The uuid of the direct debit mandate");
const directDebitUuid = z.string().min(1).max(64).describe("The uuid of the direct debit payment");
const paymentUuid = z.string().min(1).max(64).describe("The unique id for the payment transaction");
const limit = z.number().int().min(1).max(200).describe("The number of records to return");
const offset = z.number().int().min(0).describe("The page offset - the record number the list starts at");
const pageOffset = offset.optional();
const pageLimit = limit.optional();
const currencyCode = z.enum(["EUR", "GBP"]).describe("The currency code - EUR or GBP");

const transactionTypes = z
  .array(z.string().min(1))
  .min(1)
  .describe("One or more transaction types to include, repeatable");

const orderDetailsSchema = z
  .object({
    comment1: z.string().optional(),
    comment2: z.string().optional(),
    customerNumber: z.string().optional(),
    deliveryAddressLine1: z.string().optional(),
    deliveryAddressLine2: z.string().optional(),
    deliveryCity: z.string().optional(),
    deliveryCountry: z.string().max(2).optional(),
    deliveryPostCode: z.string().optional(),
    merchantCustomerIdentification: z.string().optional(),
    merchantNumber: z.string().optional(),
    orderId: z.string().optional(),
    productId: z.string().optional(),
    variableReference: z.string().optional(),
  })
  .strict();

const newAccountSchema = z
  .object({
    acceptFeesAndCharges: z.boolean().optional(),
    accountName: z.string().max(50).optional(),
    currency: currencyCode.optional(),
  })
  .strict();

const newApiApplicationSchema = z
  .object({
    applicationName: z.string().optional(),
    enabled: z.boolean().optional(),
    expiry: z.string().optional(),
    ican: z.number().int().optional(),
    numberOfPayeeApprovalsRequired: z.number().int().min(0).optional(),
    numberOfPaymentApprovalsRequired: z.number().int().min(0).optional(),
    permissions: z.array(z.string()).optional(),
  })
  .strict();

const authenticationSchema = z
  .object({
    clientId: z.string().min(1),
    clientSecret: z.string().min(1),
    grantType: z.enum(["AccessToken"]).optional(),
    nonce: z.number().int(),
    refreshToken: z.string().min(1),
  })
  .strict();

const newPaymentRequestSchema = z
  .object({
    additionalFields: z.string().optional(),
    amount: z.number().int().nonnegative().optional(),
    collectFields: z.string().optional(),
    currency: currencyCode,
    description: z.string().min(1),
    expiry: z.string().optional(),
    icanTo: z.number().int().positive(),
    mandatoryFields: z.string().optional(),
    maxNumberPayments: z.number().int().positive().optional(),
    myRef: z.string().min(1),
    orderDetails: orderDetailsSchema.optional(),
    returnUrl: z.string().optional(),
    type: z.enum(["OTHER"]),
  })
  .strict();

const newBatchSchema = z
  .object({
    batchName: z.string().optional(),
    callbackUrl: z.string().optional(),
    currency: z.string().min(3).max(3).optional(),
    jobNumber: z.string().optional(),
    type: z.enum(["BANK_TRANSFER", "INTERNAL_TRANSFER", "INTERNATIONAL_TRANSFER"]).optional(),
  })
  .strict();

const batchesQuery = {
  batchStatus: z.enum(["SUBMITTED", "REMOVED", "SUCCEEDED", "FAILED"]).optional(),
  batchTypes: z.enum(["INTERNAL_TRANSFER", "BANK_TRANSFER", "INTERNATIONAL_TRANSFER", "NEW_PAYEE"]).optional(),
  orderBy: z.enum(["DATE"]).optional(),
  order: z.enum(["DESC", "ASC"]).optional(),
};

const bankTransferMode1Schema = z
  .object({
    amount: z.number().int().positive(),
    icanFrom: z.number().int().positive(),
    myRef: z.string().optional(),
    payeeId: z.number().int().positive(),
    payeeType: z.literal("PAYEE_ID"),
    yourRef: z.string().optional(),
  })
  .strict();

const bankTransferMode2Schema = z
  .object({
    amount: z.number().int().positive(),
    destAccountHolderName: z.string().min(1),
    destAccountNumber: z.string().optional(),
    destIban: z.string().optional(),
    destNsc: z.string().optional(),
    icanFrom: z.number().int().positive(),
    myRef: z.string().optional(),
    payeeType: z.literal("ACCOUNT_DETAILS"),
    yourRef: z.string().optional(),
  })
  .strict();

const bankTransferSchema = z.union([bankTransferMode1Schema, bankTransferMode2Schema]);

const internalTransferSchema = z
  .object({
    amount: z.number().int().positive(),
    icanFrom: z.number().int().positive(),
    icanTo: z.number().int().positive(),
    ref: z.string().optional(),
  })
  .strict();

const internationalTransferSchema = z
  .object({
    amount: z.number().int().positive(),
    icanFrom: z.number().int().positive(),
    myRef: z.string().optional(),
    payeeId: z.number().int().positive(),
    paymentReason: z.string().optional(),
    yourRef: z.string().optional(),
  })
  .strict();

const newCardSchema = z
  .object({
    acceptFeesAndCharges: z.boolean().optional(),
    addressType: z.enum(["HOME", "BUSINESS"]).optional(),
    cardPin: z.string().min(4).max(8).optional(),
    eurIcan: z.number().int().optional(),
    gbpIcan: z.number().int().optional(),
    userId: z.number().int().optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_accounts",
    description: "Lists all fire.com Accounts, ordered by alias ascending and paginatable.",
    method: "GET",
    path: "/v1/accounts",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getAccounts(),
  }),
  defineTool({
    name: "add_account",
    description: "Creates a new fire.com account. Note a charge applies to each new account.",
    method: "POST",
    path: "/v1/accounts",
    inputSchema: z.object({ body: newAccountSchema }).strict(),
    handler: (input, client) => client.addAccount(input.body),
  }),
  defineTool({
    name: "get_account_by_id",
    description: "Retrieves the details of a fire.com Account by its ican.",
    method: "GET",
    path: "/v1/accounts/{ican}",
    inputSchema: z.object({ ican }).strict(),
    handler: (input, client) => client.getAccountById(input.ican),
  }),
  defineTool({
    name: "get_transactions_by_account_id_v1",
    description: "Lists transactions for an account (v1, deprecated - prefer the v3 tool).",
    method: "GET",
    path: "/v1/accounts/{ican}/transactions",
    inputSchema: z.object({ ican, limit, offset }).strict(),
    handler: (input, client) => client.getTransactionsByAccountIdv1(input.ican, { limit: input.limit, offset: input.offset }),
  }),
  defineTool({
    name: "get_transactions_by_account_id_filtered",
    description: "Lists transactions for an account filtered by date range, keyword and transaction types (v1).",
    method: "GET",
    path: "/v1/accounts/{ican}/transactions/filter",
    inputSchema: z
      .object({
        ican,
        dateRangeFrom: z.number().int().describe("Millisecond epoch start date"),
        dateRangeTo: z.number().int().describe("Millisecond epoch end date"),
        searchKeyword: z.string().describe("Search term matched against the transaction reference"),
        transactionTypes,
        offset,
      })
      .strict(),
    handler: (input, client) =>
      client.getTransactionsByAccountIdFiltered(input.ican, {
        dateRangeFrom: input.dateRangeFrom,
        dateRangeTo: input.dateRangeTo,
        searchKeyword: input.searchKeyword,
        transactionTypes: input.transactionTypes,
        offset: input.offset,
      }),
  }),
  defineTool({
    name: "create_api_application",
    description: "Creates a new API Application with the specified permissions.",
    method: "POST",
    path: "/v1/apps",
    inputSchema: z.object({ body: newApiApplicationSchema }).strict(),
    handler: (input, client) => client.createApiApplication(input.body),
  }),
  defineTool({
    name: "authenticate",
    description: "Exchanges an application refresh token, client id and hashed client key for a bearer access token.",
    method: "POST",
    path: "/v1/apps/accesstokens",
    inputSchema: z.object({ body: authenticationSchema }).strict(),
    handler: (input, client) => client.authenticate(input.body),
  }),
  defineTool({
    name: "get_list_of_aspsps",
    description: "Lists ASPSPs (banks) available for Open Banking payments, optionally filtered by currency.",
    method: "GET",
    path: "/v1/aspsps",
    inputSchema: z.object({ currency: z.string().length(3).optional() }).strict(),
    handler: (input, client) => client.getListOfAspsps(input.currency),
  }),
  defineTool({
    name: "get_batches",
    description: "Lists batches filtered by status and type, ordered by date.",
    method: "GET",
    path: "/v1/batches",
    inputSchema: z.object(batchesQuery).strict(),
    handler: (input, client) => client.getBatches(input),
  }),
  defineTool({
    name: "create_batch_payment",
    description: "Opens a new batch of payments; the first step of the batch payment lifecycle.",
    method: "POST",
    path: "/v1/batches",
    inputSchema: z.object({ body: newBatchSchema }).strict(),
    handler: (input, client) => client.createBatchPayment(input.body),
  }),
  defineTool({
    name: "cancel_batch_payment",
    description: "Cancels a batch while it is still in the OPEN state.",
    method: "DELETE",
    path: "/v1/batches/{batchUuid}",
    inputSchema: z.object({ batchUuid }).strict(),
    handler: (input, client) => client.cancelBatchPayment(input.batchUuid),
  }),
  defineTool({
    name: "get_details_single_batch",
    description: "Returns the details of a single batch by uuid.",
    method: "GET",
    path: "/v1/batches/{batchUuid}",
    inputSchema: z.object({ batchUuid }).strict(),
    handler: (input, client) => client.getDetailsSingleBatch(input.batchUuid),
  }),
  defineTool({
    name: "submit_batch",
    description: "Submits a batch for approval or immediate processing; only valid in the OPEN state.",
    method: "PUT",
    path: "/v1/batches/{batchUuid}",
    inputSchema: z.object({ batchUuid }).strict(),
    handler: (input, client) => client.submitBatch(input.batchUuid),
  }),
  defineTool({
    name: "get_list_of_approvers_for_batch",
    description: "Lists the users who must approve a batch.",
    method: "GET",
    path: "/v1/batches/{batchUuid}/approvals",
    inputSchema: z.object({ batchUuid }).strict(),
    handler: (input, client) => client.getListofApproversForBatch(input.batchUuid),
  }),
  defineTool({
    name: "get_items_batch_bank_transfer",
    description: "Lists the bank transfer items of a batch with pagination.",
    method: "GET",
    path: "/v1/batches/{batchUuid}/banktransfers",
    inputSchema: z.object({ batchUuid, offset: pageOffset, limit: pageLimit }).strict(),
    handler: (input, client) => client.getItemsBatchBankTransfer(input.batchUuid, input.offset, input.limit),
  }),
  defineTool({
    name: "add_bank_transfer_batch_payment",
    description: "Adds a bank transfer payment to a batch by payee id (Mode 1) or account details (Mode 2).",
    method: "POST",
    path: "/v1/batches/{batchUuid}/banktransfers",
    inputSchema: z.object({ batchUuid, body: bankTransferSchema }).strict(),
    handler: (input, client) => client.addBankTransferBatchPayment(input.batchUuid, input.body),
  }),
  defineTool({
    name: "delete_bank_transfer_batch_payment",
    description: "Removes a bank transfer payment from a batch before it is submitted.",
    method: "DELETE",
    path: "/v1/batches/{batchUuid}/banktransfers/{itemUuid}",
    inputSchema: z.object({ batchUuid, itemUuid }).strict(),
    handler: (input, client) => client.deleteBankTransferBatchPayment(input.batchUuid, input.itemUuid),
  }),
  defineTool({
    name: "get_items_batch_internal_transfer",
    description: "Lists the internal transfer items of a batch with pagination.",
    method: "GET",
    path: "/v1/batches/{batchUuid}/internaltransfers",
    inputSchema: z.object({ batchUuid, offset: pageOffset, limit: pageLimit }).strict(),
    handler: (input, client) => client.getItemsBatchInternalTransfer(input.batchUuid, input.offset, input.limit),
  }),
  defineTool({
    name: "add_internal_transfer_batch_payment",
    description: "Adds an internal transfer between two fire.com accounts to a batch.",
    method: "POST",
    path: "/v1/batches/{batchUuid}/internaltransfers",
    inputSchema: z.object({ batchUuid, body: internalTransferSchema }).strict(),
    handler: (input, client) => client.addInternalTransferBatchPayment(input.batchUuid, input.body),
  }),
  defineTool({
    name: "delete_internal_transfer_batch_payment",
    description: "Removes an internal transfer payment from a batch before it is submitted.",
    method: "DELETE",
    path: "/v1/batches/{batchUuid}/internaltransfers/{itemUuid}",
    inputSchema: z.object({ batchUuid, itemUuid }).strict(),
    handler: (input, client) => client.deleteInternalTransferBatchPayment(input.batchUuid, input.itemUuid),
  }),
  defineTool({
    name: "get_list_of_cards",
    description: "Lists the debit cards linked to your fire.com account.",
    method: "GET",
    path: "/v1/cards",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getListofCards(),
  }),
  defineTool({
    name: "create_new_card",
    description: "Creates a new debit card linked to your GBP and/or EUR fire.com accounts.",
    method: "POST",
    path: "/v1/cards",
    inputSchema: z.object({ body: newCardSchema }).strict(),
    handler: (input, client) => client.createNewCard(input.body),
  }),
  defineTool({
    name: "block_card",
    description: "Blocks a card so no further transactions can be carried out with it.",
    method: "POST",
    path: "/v1/cards/{cardId}/block",
    inputSchema: z.object({ cardId }).strict(),
    handler: (input, client) => client.blockCard(input.cardId),
  }),
  defineTool({
    name: "get_list_of_card_transactions",
    description: "Lists the transactions made with a specific debit card.",
    method: "GET",
    path: "/v1/cards/{cardId}/transactions",
    inputSchema: z.object({ cardId, limit: pageLimit, offset: pageOffset }).strict(),
    handler: (input, client) => client.getListofCardTransactions(input.cardId, input.limit, input.offset),
  }),
  defineTool({
    name: "unblock_card",
    description: "Unblocks a card so transactions can be carried out with it again.",
    method: "POST",
    path: "/v1/cards/{cardId}/unblock",
    inputSchema: z.object({ cardId }).strict(),
    handler: (input, client) => client.unblockCard(input.cardId),
  }),
  defineTool({
    name: "get_direct_debits_for_mandate_uuid",
    description: "Retrieves every direct debit payment associated with a mandate.",
    method: "GET",
    path: "/v1/directdebits",
    inputSchema: z.object({ mandateUuid }).strict(),
    handler: (input, client) => client.getDirectDebitsForMandateUuid(input.mandateUuid),
  }),
  defineTool({
    name: "get_direct_debit_by_uuid",
    description: "Retrieves all details of a single direct debit collection or payment.",
    method: "GET",
    path: "/v1/directdebits/{directDebitUuid}",
    inputSchema: z.object({ directDebitUuid }).strict(),
    handler: (input, client) => client.getDirectDebitByUuid(input.directDebitUuid),
  }),
  defineTool({
    name: "reject_direct_debit",
    description: "Rejects a direct debit payment whose status is still RECEIVED.",
    method: "POST",
    path: "/v1/directdebits/{directDebitUuid}/reject",
    inputSchema: z.object({ directDebitUuid }).strict(),
    handler: (input, client) => client.rejectDirectDebit(input.directDebitUuid),
  }),
  defineTool({
    name: "get_direct_debit_mandates",
    description: "Lists all direct debit mandates on the account.",
    method: "GET",
    path: "/v1/mandates",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getDirectDebitMandates(),
  }),
  defineTool({
    name: "get_mandate",
    description: "Retrieves all details for a single direct debit mandate.",
    method: "GET",
    path: "/v1/mandates/{mandateUuid}",
    inputSchema: z.object({ mandateUuid }).strict(),
    handler: (input, client) => client.getMandate(input.mandateUuid),
  }),
  defineTool({
    name: "update_mandate_alias",
    description: "Updates the alias of a direct debit mandate.",
    method: "POST",
    path: "/v1/mandates/{mandateUuid}",
    inputSchema: z.object({ mandateUuid, alias: z.string().min(1).max(64).optional() }).strict(),
    handler: (input, client) => client.updateMandateAlias(input.mandateUuid, input.alias),
  }),
  defineTool({
    name: "activate_mandate",
    description: "Activates a mandate that is in the REJECT_REQUESTED status.",
    method: "POST",
    path: "/v1/mandates/{mandateUuid}/activate",
    inputSchema: z.object({ mandateUuid }).strict(),
    handler: (input, client) => client.activateMandate(input.mandateUuid),
  }),
  defineTool({
    name: "cancel_mandate",
    description: "Cancels a direct debit mandate.",
    method: "POST",
    path: "/v1/mandates/{mandateUuid}/cancel",
    inputSchema: z.object({ mandateUuid }).strict(),
    handler: (input, client) => client.cancelMandateByUuid(input.mandateUuid),
  }),
  defineTool({
    name: "get_payees",
    description: "Lists all payee bank accounts, ordered by payee name ascending.",
    method: "GET",
    path: "/v1/payees",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getPayees(),
  }),
  defineTool({
    name: "new_payment_request",
    description: "Creates a Fire Open Payment request and returns a shareable payment code.",
    method: "POST",
    path: "/v1/paymentrequests",
    inputSchema: z.object({ body: newPaymentRequestSchema }).strict(),
    handler: (input, client) => client.newPaymentRequest(input.body),
  }),
  defineTool({
    name: "get_payment_details",
    description: "Returns the details and status of a Fire Open Payment.",
    method: "GET",
    path: "/v1/payments/{paymentUuid}",
    inputSchema: z.object({ paymentUuid }).strict(),
    handler: (input, client) => client.getPaymentDetails(input.paymentUuid),
  }),
  defineTool({
    name: "get_user",
    description: "Returns the details of a specific fire.com user.",
    method: "GET",
    path: "/v1/user/{userId}",
    inputSchema: z.object({ userId: z.number().int().positive().describe("The user id assigned by fire.com") }).strict(),
    handler: (input, client) => client.getUser(input.userId),
  }),
  defineTool({
    name: "get_users",
    description: "Returns every fire.com user on the account.",
    method: "GET",
    path: "/v1/users",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getUsers(),
  }),
  defineTool({
    name: "get_items_batch_international_transfer",
    description: "Lists the international transfer items of a batch with pagination.",
    method: "GET",
    path: "/v2/batches/{batchUuid}/internationaltransfers",
    inputSchema: z.object({ batchUuid, offset: pageOffset, limit: pageLimit }).strict(),
    handler: (input, client) => client.getItemsBatchInternationalTransfer(input.batchUuid, input.offset, input.limit),
  }),
  defineTool({
    name: "add_international_transfer_batch_payment",
    description: "Adds an international transfer payment to a batch using an existing payee id.",
    method: "POST",
    path: "/v2/batches/{batchUuid}/internationaltransfers",
    inputSchema: z.object({ batchUuid, body: internationalTransferSchema }).strict(),
    handler: (input, client) => client.addInternationalTransferBatchPayment(input.batchUuid, input.body),
  }),
  defineTool({
    name: "delete_international_transfer_batch_payment",
    description: "Removes an international transfer payment from a batch before it is submitted.",
    method: "DELETE",
    path: "/v2/batches/{batchUuid}/internationaltransfers/{itemUuid}",
    inputSchema: z.object({ batchUuid, itemUuid }).strict(),
    handler: (input, client) => client.deleteInternationalTransferBatchPayment(input.batchUuid, input.itemUuid),
  }),
  defineTool({
    name: "get_transactions_by_account_id_v3",
    description: "Lists transactions for an account (v3) with limit and date range filters plus cursor paging.",
    method: "GET",
    path: "/v3/accounts/{ican}/transactions",
    inputSchema: z
      .object({
        ican,
        limit: pageLimit,
        dateRangeFrom: z.number().int().optional(),
        dateRangeTo: z.number().int().optional(),
        startAfter: z.string().min(1).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getTransactionsByAccountIdv3(input.ican, {
        limit: input.limit,
        dateRangeFrom: input.dateRangeFrom,
        dateRangeTo: input.dateRangeTo,
        startAfter: input.startAfter,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: FireClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
