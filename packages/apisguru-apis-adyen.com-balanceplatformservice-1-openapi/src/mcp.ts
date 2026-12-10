/**
 * Semantic MCP server for the Adyen Configuration API
 * (Balance Platform Service v1).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import {
  BalancePlatformClient,
  type AccountHolder,
  type AccountHolderInfo,
  type AccountHolderUpdateRequest,
  type BalanceAccountInfo,
  type BalanceAccountUpdateRequest,
  type BankAccountIdentificationValidationRequest,
  type Document,
  type JsonObject,
  type LegalEntityInfo,
  type LegalEntityInfoRequiredType,
  type PaymentInstrumentGroupInfo,
  type PaymentInstrumentInfo,
  type PaymentInstrumentUpdateRequest,
  type TransactionRuleInfo,
  type TransferInstrumentInfo,
} from "./client";

// ---------------------------------------------------------------------------
// Reusable Zod fragments
// ---------------------------------------------------------------------------

const jsonObjectSchema = z.record(z.unknown());

const paginationSchema = {
  offset: z.number().int().min(0).optional().describe("The number of items that you want to skip."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("The number of items returned per page, maximum 100 items."),
};

const amountSchema = z.object({
  currency: z.string().length(3).describe("Three-character ISO currency code."),
  value: z.number().int().describe("Amount in minor units."),
});

const idSchema = z.object({
  id: z.string().min(1).describe("The unique identifier of the resource."),
});

const idWithPaginationSchema = z.object({
  id: z.string().min(1).describe("The unique identifier of the resource."),
  ...paginationSchema,
});

const phoneSchema = z.object({
  number: z.string().min(1),
  type: z.enum(["Landline", "Mobile"]),
});

const addressSchema = z.object({
  country: z.string().min(2).max(2).describe("Two-character ISO-3166-1 alpha-2 country code."),
  city: z.string().optional(),
  houseNumberOrName: z.string().optional(),
  postalCode: z.string().optional(),
  stateOrProvince: z.string().optional(),
  street: z.string().optional(),
  street2: z.string().optional(),
});

const contactDetailsSchema = z.object({
  email: z.string().min(3),
  phone: phoneSchema,
  address: addressSchema,
  webAddress: z.string().optional(),
});

const capabilitySchema = z.object({
  allowed: z.boolean().optional(),
  allowedLevel: z.enum(["high", "low", "medium", "notApplicable"]).optional(),
  enabled: z.boolean().optional(),
  requested: z.boolean().optional(),
  requestedLevel: z.enum(["high", "low", "medium", "notApplicable"]).optional(),
  verificationStatus: z.enum(["invalid", "pending", "rejected", "valid"]).optional(),
});

const accountHolderStatusSchema = z.enum(["Active", "Closed", "Inactive", "Suspended"]);

const accountHolderInfoSchema = z.object({
  legalEntityId: z.string().min(1).describe("The unique identifier of the legal entity."),
  balancePlatform: z.string().optional(),
  capabilities: z.record(capabilitySchema).optional(),
  contactDetails: contactDetailsSchema.optional(),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  timeZone: z.string().optional(),
});

const accountHolderUpdateBodySchema = accountHolderInfoSchema.partial().extend({
  status: accountHolderStatusSchema.optional(),
  primaryBalanceAccount: z.string().optional(),
});

const balanceAccountInfoSchema = z.object({
  accountHolderId: z.string().min(1).describe("The unique identifier of the account holder."),
  defaultCurrencyCode: z.string().length(3).optional(),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  timeZone: z.string().optional(),
});

const balanceAccountUpdateSchema = balanceAccountInfoSchema.partial().extend({
  status: accountHolderStatusSchema.optional(),
});

const documentSchema = z.object({
  type: z.string().min(1).describe("Type of the document, for example registrationDocument."),
  description: z.string().min(1),
  attachments: z.array(jsonObjectSchema).optional(),
  fileName: z.string().optional(),
  number: z.string().optional(),
  owner: jsonObjectSchema.optional(),
});

const legalEntityInfoSchema = z.object({
  type: z.enum(["individual", "organization"]),
  capabilities: z.record(jsonObjectSchema).optional(),
  entityAssociations: z.array(jsonObjectSchema).optional(),
  individual: jsonObjectSchema.optional(),
  organization: jsonObjectSchema.optional(),
  reference: z.string().max(150).optional(),
});

const legalEntityInfoRequiredTypeSchema = legalEntityInfoSchema.extend({
  type: z.enum(["individual", "organization"]),
});

const paymentInstrumentGroupSchema = z.object({
  balancePlatform: z.string().min(1),
  txVariant: z.string().min(1),
  description: z.string().max(300).optional(),
  properties: z.record(z.string()).optional(),
  reference: z.string().max(150).optional(),
});

const paymentInstrumentBaseSchema = z.object({
  balanceAccountId: z.string().min(1),
  issuingCountryCode: z.string().length(2),
  type: z.enum(["bankAccount", "card"]),
  card: jsonObjectSchema.optional(),
  description: z.string().max(300).optional(),
  paymentInstrumentGroupId: z.string().optional(),
  reference: z.string().max(150).optional(),
  status: z.string().optional(),
});

const paymentInstrumentUpdateSchema = z.object({
  balanceAccountId: z.string().optional(),
  card: jsonObjectSchema.optional(),
  status: z.string().optional(),
  statusComment: z.string().optional(),
});

const intervalSchema = z.object({
  type: z.enum(["daily", "lifetime", "monthly", "perTransaction", "weekly"]),
});

const transactionRuleBaseSchema = z.object({
  type: z.enum(["allowList", "blockList", "maxUsage", "velocity"]),
  description: z.string().max(300),
  reference: z.string().max(150),
  amount: amountSchema.optional(),
  countries: z.array(z.string()).optional(),
  interval: intervalSchema,
  status: z.enum(["active", "inactive"]).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  maxTransactions: z.number().int().min(0).optional(),
  paymentInstrumentGroupId: z.string().optional(),
  paymentInstrumentId: z.string().optional(),
});

const bankAccountInfoSchema = z.object({
  currencyCode: z.string().length(3),
  accountNumber: z.string().optional(),
  accountType: z.string().optional(),
  bankBicSwift: z.string().optional(),
  bankCity: z.string().optional(),
  bankCode: z.string().optional(),
  bankName: z.string().optional(),
  branchCode: z.string().optional(),
  checkCode: z.string().optional(),
  countryCode: z.string().optional(),
  iban: z.string().optional(),
});

const transferInstrumentInfoSchema = z.object({
  legalEntityId: z.string().min(1),
  type: z.enum(["bankAccount", "recurringDetail"]),
  bankAccount: bankAccountInfoSchema,
});

const bankAccountValidationSchema = z.object({
  accountIdentification: jsonObjectSchema.describe("Bank account identification details."),
});

// ---------------------------------------------------------------------------
// Tool plumbing
// ---------------------------------------------------------------------------

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: BalancePlatformClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: BalancePlatformClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: "GET" | "POST" | "PATCH" | "DELETE";
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: BalancePlatformClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: BalancePlatformClient | null = null;

/** Lazily created default client used when a handler receives no explicit one. */
export function getSharedClient(): BalancePlatformClient {
  if (sharedClient === null) {
    sharedClient = new BalancePlatformClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: BalancePlatformClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

// ---------------------------------------------------------------------------
// Tools: one per OpenAPI operation
// ---------------------------------------------------------------------------

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  // Account holders
  defineTool({
    name: "createAccountHolder",
    description: "Creates an account holder linked to a legal entity.",
    method: "POST",
    path: "/accountHolders",
    inputSchema: accountHolderInfoSchema,
    handler: (input, client) => client.createAccountHolder({ ...input } as AccountHolderInfo),
  }),
  defineTool({
    name: "getAccountHolder",
    description: "Returns an account holder by its unique identifier.",
    method: "GET",
    path: "/accountHolders/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.getAccountHolder(input.id),
  }),
  defineTool({
    name: "updateAccountHolder",
    description:
      "Updates an account holder. Parameters omitted from the request are left unchanged.",
    method: "PATCH",
    path: "/accountHolders/{id}",
    inputSchema: idSchema.merge(accountHolderUpdateBodySchema),
    handler: (input, client) => {
      const { id, ...body } = input;
      return client.updateAccountHolder(id, { ...body } as AccountHolderUpdateRequest);
    },
  }),
  defineTool({
    name: "getAllBalanceAccountsOfAccountHolder",
    description:
      "Returns a paginated list of the balance accounts associated with an account holder.",
    method: "GET",
    path: "/accountHolders/{id}/balanceAccounts",
    inputSchema: idWithPaginationSchema,
    handler: (input, client) =>
      client.getAllBalanceAccountsOfAccountHolder(input.id, {
        offset: input.offset,
        limit: input.limit,
      }),
  }),

  // Balance accounts
  defineTool({
    name: "createBalanceAccount",
    description: "Creates a balance account that holds the funds of the associated account holder.",
    method: "POST",
    path: "/balanceAccounts",
    inputSchema: balanceAccountInfoSchema,
    handler: (input, client) => client.createBalanceAccount({ ...input } as BalanceAccountInfo),
  }),
  defineTool({
    name: "getBalanceAccount",
    description: "Returns a balance account and its balances.",
    method: "GET",
    path: "/balanceAccounts/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.getBalanceAccount(input.id),
  }),
  defineTool({
    name: "updateBalanceAccount",
    description: "Updates a balance account.",
    method: "PATCH",
    path: "/balanceAccounts/{id}",
    inputSchema: idSchema.merge(balanceAccountUpdateSchema),
    handler: (input, client) => {
      const { id, ...body } = input;
      return client.updateBalanceAccount(id, { ...body } as BalanceAccountUpdateRequest);
    },
  }),
  defineTool({
    name: "getAllPaymentInstrumentsForBalanceAccount",
    description:
      "Returns a paginated list of the payment instruments associated with a balance account.",
    method: "GET",
    path: "/balanceAccounts/{id}/paymentInstruments",
    inputSchema: idWithPaginationSchema,
    handler: (input, client) =>
      client.getAllPaymentInstrumentsForBalanceAccount(input.id, {
        offset: input.offset,
        limit: input.limit,
      }),
  }),

  // Platform
  defineTool({
    name: "getBalancePlatform",
    description: "Returns a balance platform.",
    method: "GET",
    path: "/balancePlatforms/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.getBalancePlatform(input.id),
  }),
  defineTool({
    name: "getAllAccountHoldersUnderBalancePlatform",
    description:
      "Returns a paginated list of all the account holders that belong to a balance platform.",
    method: "GET",
    path: "/balancePlatforms/{id}/accountHolders",
    inputSchema: idWithPaginationSchema,
    handler: (input, client) =>
      client.getAllAccountHoldersUnderBalancePlatform(input.id, {
        offset: input.offset,
        limit: input.limit,
      }),
  }),

  // Documents
  defineTool({
    name: "uploadDocumentForVerificationChecks",
    description: "Uploads a document for verification checks.",
    method: "POST",
    path: "/documents",
    inputSchema: documentSchema,
    handler: (input, client) => client.uploadDocumentForVerificationChecks({ ...input } as Document),
  }),
  defineTool({
    name: "deleteDocument",
    description: "Deletes a document.",
    method: "DELETE",
    path: "/documents/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.deleteDocument(input.id),
  }),
  defineTool({
    name: "getDocument",
    description: "Returns a document.",
    method: "GET",
    path: "/documents/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.getDocument(input.id),
  }),
  defineTool({
    name: "updateDocument",
    description: "Updates a document.",
    method: "PATCH",
    path: "/documents/{id}",
    inputSchema: idSchema.merge(documentSchema.partial()),
    handler: (input, client) => {
      const { id, ...body } = input;
      return client.updateDocument(id, { ...body } as Document);
    },
  }),

  // Legal entities
  defineTool({
    name: "createLegalEntity",
    description: "Creates a legal entity for the user that will be onboarded in your platform.",
    method: "POST",
    path: "/legalEntities",
    inputSchema: legalEntityInfoRequiredTypeSchema,
    handler: (input, client) =>
      client.createLegalEntity({ ...input } as LegalEntityInfoRequiredType),
  }),
  defineTool({
    name: "getLegalEntity",
    description: "Returns a legal entity.",
    method: "GET",
    path: "/legalEntities/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.getLegalEntity(input.id),
  }),
  defineTool({
    name: "updateLegalEntity",
    description:
      "Updates a legal entity. Sending only the new type changes the legal entity type.",
    method: "PATCH",
    path: "/legalEntities/{id}",
    inputSchema: idSchema.merge(legalEntityInfoSchema.partial()),
    handler: (input, client) => {
      const { id, ...body } = input;
      return client.updateLegalEntity(id, { ...body } as LegalEntityInfo);
    },
  }),

  // Payment instrument groups
  defineTool({
    name: "createPaymentInstrumentGroup",
    description:
      "Creates a payment instrument group to associate and group payment instrument resources.",
    method: "POST",
    path: "/paymentInstrumentGroups",
    inputSchema: paymentInstrumentGroupSchema,
    handler: (input, client) =>
      client.createPaymentInstrumentGroup({ ...input } as PaymentInstrumentGroupInfo),
  }),
  defineTool({
    name: "getPaymentInstrumentGroup",
    description: "Returns the details of a payment instrument group.",
    method: "GET",
    path: "/paymentInstrumentGroups/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.getPaymentInstrumentGroup(input.id),
  }),
  defineTool({
    name: "getAllTransactionRulesForPaymentInstrumentGroup",
    description: "Returns all the transaction rules associated with a payment instrument group.",
    method: "GET",
    path: "/paymentInstrumentGroups/{id}/transactionRules",
    inputSchema: idSchema,
    handler: (input, client) => client.getAllTransactionRulesForPaymentInstrumentGroup(input.id),
  }),

  // Payment instruments
  defineTool({
    name: "createPaymentInstrument",
    description: "Creates a payment instrument to issue a card or a business account.",
    method: "POST",
    path: "/paymentInstruments",
    inputSchema: paymentInstrumentBaseSchema,
    handler: (input, client) =>
      client.createPaymentInstrument({ ...input } as PaymentInstrumentInfo),
  }),
  defineTool({
    name: "getPaymentInstrument",
    description: "Returns the details of a payment instrument.",
    method: "GET",
    path: "/paymentInstruments/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.getPaymentInstrument(input.id),
  }),
  defineTool({
    name: "updatePaymentInstrument",
    description: "Updates a payment instrument, for example its status or its balance account.",
    method: "PATCH",
    path: "/paymentInstruments/{id}",
    inputSchema: idSchema.merge(paymentInstrumentUpdateSchema),
    handler: (input, client) => {
      const { id, ...body } = input;
      return client.updatePaymentInstrument(id, { ...body } as PaymentInstrumentUpdateRequest);
    },
  }),
  defineTool({
    name: "getPanOfPaymentInstrument",
    description: "Returns the primary account number (PAN) of a payment instrument.",
    method: "GET",
    path: "/paymentInstruments/{id}/reveal",
    inputSchema: idSchema,
    handler: (input, client) => client.getPanOfPaymentInstrument(input.id),
  }),
  defineTool({
    name: "getAllTransactionRulesForPaymentInstrument",
    description: "Returns the transaction rules associated with a payment instrument.",
    method: "GET",
    path: "/paymentInstruments/{id}/transactionRules",
    inputSchema: idSchema,
    handler: (input, client) => client.getAllTransactionRulesForPaymentInstrument(input.id),
  }),

  // Transaction rules
  defineTool({
    name: "createTransactionRule",
    description: "Creates a transaction rule that allows or declines transactions.",
    method: "POST",
    path: "/transactionRules",
    inputSchema: transactionRuleBaseSchema,
    handler: (input, client) => client.createTransactionRule({ ...input } as TransactionRuleInfo),
  }),
  defineTool({
    name: "deleteTransactionRule",
    description: "Deletes a transaction rule.",
    method: "DELETE",
    path: "/transactionRules/{transactionRuleId}",
    inputSchema: z.object({ transactionRuleId: z.string().min(1) }),
    handler: (input, client) => client.deleteTransactionRule(input.transactionRuleId),
  }),
  defineTool({
    name: "getTransactionRule",
    description: "Returns the details of a transaction rule.",
    method: "GET",
    path: "/transactionRules/{transactionRuleId}",
    inputSchema: z.object({ transactionRuleId: z.string().min(1) }),
    handler: (input, client) => client.getTransactionRule(input.transactionRuleId),
  }),
  defineTool({
    name: "updateTransactionRule",
    description: "Updates a transaction rule.",
    method: "PATCH",
    path: "/transactionRules/{transactionRuleId}",
    inputSchema: z
      .object({ transactionRuleId: z.string().min(1) })
      .merge(transactionRuleBaseSchema),
    handler: (input, client) => {
      const { transactionRuleId, ...body } = input;
      return client.updateTransactionRule(transactionRuleId, { ...body } as TransactionRuleInfo);
    },
  }),

  // Transfer instruments
  defineTool({
    name: "createTransferInstrument",
    description: "Creates a transfer instrument for a bank account owned by a legal entity.",
    method: "POST",
    path: "/transferInstruments",
    inputSchema: transferInstrumentInfoSchema,
    handler: (input, client) =>
      client.createTransferInstrument({ ...input } as TransferInstrumentInfo),
  }),
  defineTool({
    name: "deleteTransferInstrument",
    description: "Deletes a transfer instrument.",
    method: "DELETE",
    path: "/transferInstruments/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.deleteTransferInstrument(input.id),
  }),
  defineTool({
    name: "getTransferInstrument",
    description: "Returns the details of a transfer instrument.",
    method: "GET",
    path: "/transferInstruments/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.getTransferInstrument(input.id),
  }),
  defineTool({
    name: "updateTransferInstrument",
    description: "Updates a transfer instrument.",
    method: "PATCH",
    path: "/transferInstruments/{id}",
    inputSchema: idSchema.merge(transferInstrumentInfoSchema),
    handler: (input, client) => {
      const { id, ...body } = input;
      return client.updateTransferInstrument(id, { ...body } as TransferInstrumentInfo);
    },
  }),

  // Bank account validation
  defineTool({
    name: "validateBankAccountIdentification",
    description: "Validates bank account identification details before a transfer.",
    method: "POST",
    path: "/validateBankAccountIdentification",
    inputSchema: bankAccountValidationSchema,
    handler: (input, client) =>
      client.validateBankAccountIdentification({
        ...input,
      } as BankAccountIdentificationValidationRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: BalancePlatformClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
