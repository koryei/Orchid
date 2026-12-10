/**
 * Semantic MCP server for the Adyen Configuration API (Balance Platform
 * Service v2).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import {
  BalancePlatformClient,
  type AccountHolderInfo,
  type AccountHolderUpdateRequest,
  type BalanceAccountInfo,
  type BalanceAccountUpdateRequest,
  type BankAccountIdentificationValidationRequest,
  type CreateSweepConfigurationV2,
  type JsonObject,
  type PaymentInstrumentGroupInfo,
  type PaymentInstrumentInfo,
  type PaymentInstrumentRevealRequest,
  type PaymentInstrumentUpdateRequest,
  type PinChangeRequest,
  type RevealPinRequest,
  type TransactionRuleInfo,
  type TransferRouteRequest,
  type UpdateNetworkTokenRequest,
  type UpdateSweepConfigurationV2,
} from "./client";
import { assertSafePathParam, findHostileInput } from "./security";

// ---------------------------------------------------------------------------
// Hostile-input guard
// ---------------------------------------------------------------------------

/**
 * Wraps `schema` so hostile input is rejected before the recursive schema runs.
 *
 * The guard walks the input iteratively (no recursion) and enforces payload
 * size, node count, nesting depth, string length and prototype-pollution key
 * limits, which keeps ReDoS-style and stack-exhausting payloads cheap to reject.
 */
export function hardenSchema(schema: z.ZodTypeAny): z.ZodTypeAny {
  const guard = z.unknown().superRefine((value, ctx) => {
    const problem = findHostileInput(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  });
  return guard.pipe(schema);
}

// ---------------------------------------------------------------------------
// Reusable Zod fragments
// ---------------------------------------------------------------------------

const amountSchema = z.object({
  currency: z.string().length(3).describe("Three-character ISO currency code."),
  value: z.number().int().describe("Amount in minor units."),
});

const statusSchema = z.enum(["active", "closed", "inactive", "suspended"]);

const paginationSchema = {
  offset: z.number().int().min(0).optional().describe("Number of items to skip."),
  limit: z.number().int().min(1).max(100).optional().describe("Maximum items per page (100 max)."),
};

const jsonObjectSchema = z.record(z.unknown());

const accountHolderCapabilitiesSchema = z.record(jsonObjectSchema);

const accountHolderInfoSchema = z.object({
  legalEntityId: z.string().min(1).describe("Unique identifier of the legal entity."),
  balancePlatform: z.string().optional(),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  timeZone: z.string().optional(),
  metadata: z.record(z.string()).optional(),
  capabilities: accountHolderCapabilitiesSchema.optional(),
});

const accountHolderUpdateSchema = accountHolderInfoSchema.partial().extend({
  status: statusSchema.optional(),
  primaryBalanceAccount: z.string().optional(),
});

const balanceAccountInfoSchema = z.object({
  accountHolderId: z.string().min(1).describe("Unique identifier of the account holder."),
  defaultCurrencyCode: z.string().length(3).optional(),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  timeZone: z.string().optional(),
  metadata: z.record(z.string()).optional(),
});

const balanceAccountUpdateSchema = balanceAccountInfoSchema.partial().extend({
  status: statusSchema.optional(),
});

const sweepCounterpartySchema = z.object({
  balanceAccountId: z.string().optional(),
  transferInstrumentId: z.string().optional(),
  merchantAccount: z.string().optional(),
});

const sweepScheduleSchema = z.object({
  type: z.enum(["daily", "weekly", "monthly", "balance", "cron"]),
  cronExpression: z.string().optional(),
});

const sweepPrioritiesSchema = z.array(
  z.enum(["crossBorder", "fast", "instant", "internal", "regular", "wire"])
);

const sweepBaseSchema = z.object({
  schedule: sweepScheduleSchema,
  currency: z.string().length(3),
  counterparty: sweepCounterpartySchema,
  category: z.enum(["bank", "internal", "platformPayment"]).optional(),
  description: z.string().max(140).optional(),
  priorities: sweepPrioritiesSchema.optional(),
  status: z.enum(["active", "inactive"]).optional(),
  sweepAmount: amountSchema.optional(),
  targetAmount: amountSchema.optional(),
  triggerAmount: amountSchema.optional(),
  type: z.enum(["pull", "push"]).optional(),
});

const updateSweepSchema = sweepBaseSchema.partial();

const paymentInstrumentGroupSchema = z.object({
  balancePlatform: z.string().min(1),
  txVariant: z.string().min(1),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  properties: z.record(z.string()).optional(),
});

const paymentInstrumentBaseSchema = z.object({
  balanceAccountId: z.string().min(1),
  issuingCountryCode: z.string().length(2),
  type: z.enum(["bankAccount", "card"]),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  status: statusSchema.optional(),
  statusReason: z.string().optional(),
  paymentInstrumentGroupId: z.string().optional(),
  card: jsonObjectSchema.optional(),
  bankAccount: jsonObjectSchema.optional(),
});

const paymentInstrumentUpdateSchema = z.object({
  balanceAccountId: z.string().optional(),
  status: statusSchema.optional(),
  statusComment: z.string().optional(),
  statusReason: z.string().optional(),
  card: jsonObjectSchema.optional(),
});

const paymentInstrumentRevealSchema = z.object({
  paymentInstrumentId: z.string().min(1),
  encryptedKey: z.string().min(1),
});

const networkTokenUpdateSchema = z.object({
  status: z.enum(["active", "inactive", "suspended", "closed"]).optional(),
});

const entityKeySchema = z.object({
  entityReference: z.string().optional(),
  entityType: z.string().optional(),
});

const intervalSchema = z.object({
  type: z.string().optional(),
  timeZone: z.string().optional(),
  timeOfDay: z.string().optional(),
  duration: z
    .object({
      unit: z.enum(["days", "hours", "minutes", "months", "weeks"]).optional(),
      value: z.number().int().optional(),
    })
    .optional(),
});

const transactionRuleBaseSchema = z.object({
  type: z.enum(["allowList", "blockList", "maxUsage", "velocity"]),
  description: z.string().max(300),
  reference: z.string().max(150),
  status: z.enum(["active", "inactive"]).optional(),
  outcomeType: z.enum(["enforceSCA", "hardBlock", "scoreBased"]).optional(),
  aggregationLevel: z.string().optional(),
  score: z.number().int().min(-100).max(100).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  interval: intervalSchema.optional(),
  entityKey: entityKeySchema.optional(),
  ruleRestrictions: jsonObjectSchema.optional(),
  requestType: z.enum(["authentication", "authorization", "bankTransfer", "tokenization"]).optional(),
});

const pinChangeSchema = z.object({
  paymentInstrumentId: z.string().min(1),
  encryptedKey: z.string().min(1),
  token: z.string().min(1),
  encryptedPinBlock: z.string().min(1),
});

const revealPinSchema = z.object({
  paymentInstrumentId: z.string().min(1),
  encryptedKey: z.string().min(1),
});

const transferRouteRequestSchema = z.object({
  balancePlatform: z.string().optional(),
  category: z.string().optional(),
  country: z.string().optional(),
  currency: z.string().length(3),
  counterparty: jsonObjectSchema.optional(),
  priorities: z.array(z.string()).optional(),
});

const bankAccountValidationSchema = z.object({
  accountIdentification: jsonObjectSchema.describe("Bank account identification details."),
});

const cardOrderFiltersSchema = {
  id: z.string().optional(),
  cardManufacturingProfileId: z.string().optional(),
  status: z.string().optional(),
  txVariantCode: z.string().optional(),
  createdSince: z.string().optional(),
  createdUntil: z.string().optional(),
  lockedSince: z.string().optional(),
  lockedUntil: z.string().optional(),
  serviceCenter: z.string().optional(),
  ...paginationSchema,
};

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

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): BalancePlatformClient {
  if (sharedClient === null) {
    sharedClient = new BalancePlatformClient();
  }
  return sharedClient;
}

/**
 * Rejects path parameters that could escape the configured API path.
 *
 * Runs on the parsed tool input so every tool is covered by the same rule.
 */
export function assertPathParameters(pathTemplate: string, input: unknown): void {
  if (input === null || typeof input !== "object") {
    return;
  }
  const record = input as Record<string, unknown>;
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name === undefined) {
      continue;
    }
    const value = record[name];
    if (typeof value === "string") {
      assertSafePathParam(name, value);
    }
  }
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  const inputSchema: z.ZodTypeAny = hardenSchema(spec.inputSchema);
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema,
    handler: (input: unknown, client?: BalancePlatformClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as z.infer<S>;
      assertPathParameters(spec.path, parsed);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const idSchema = z.object({ id: z.string().min(1).describe("Unique identifier of the resource.") });

const idWithPaginationSchema = z.object({
  id: z.string().min(1),
  ...paginationSchema,
});

const balanceAccountSweepSchema = z.object({
  balanceAccountId: z.string().min(1),
  sweepId: z.string().min(1),
});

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
    inputSchema: idSchema.merge(accountHolderUpdateSchema),
    handler: (input, client) => {
      const { id, ...body } = input;
      return client.updateAccountHolder(id, { ...body } as AccountHolderUpdateRequest);
    },
  }),
  defineTool({
    name: "getAllBalanceAccountsOfAccountHolder",
    description: "Returns a paginated list of the balance accounts associated with an account holder.",
    method: "GET",
    path: "/accountHolders/{id}/balanceAccounts",
    inputSchema: idWithPaginationSchema,
    handler: (input, client) =>
      client.getAllBalanceAccountsOfAccountHolder(input.id, {
        offset: input.offset,
        limit: input.limit,
      }),
  }),
  defineTool({
    name: "getTaxForm",
    description: "Generates a tax form for account holders operating in the US.",
    method: "GET",
    path: "/accountHolders/{id}/taxForms",
    inputSchema: z.object({
      id: z.string().min(1),
      formType: z.enum(["US1099k", "US1099nec"]),
      year: z.number().int().min(1900).max(2999),
    }),
    handler: (input, client) =>
      client.getTaxForm(input.id, { formType: input.formType, year: input.year }),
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
    name: "getAllSweepsForBalanceAccount",
    description: "Returns a list of the sweeps configured for a balance account.",
    method: "GET",
    path: "/balanceAccounts/{balanceAccountId}/sweeps",
    inputSchema: z.object({
      balanceAccountId: z.string().min(1),
      ...paginationSchema,
    }),
    handler: (input, client) =>
      client.getAllSweepsForBalanceAccount(input.balanceAccountId, {
        offset: input.offset,
        limit: input.limit,
      }),
  }),
  defineTool({
    name: "createSweep",
    description: "Creates a sweep that moves funds from or to a balance account.",
    method: "POST",
    path: "/balanceAccounts/{balanceAccountId}/sweeps",
    inputSchema: z.object({ balanceAccountId: z.string().min(1) }).merge(sweepBaseSchema),
    handler: (input, client) => {
      const { balanceAccountId, ...body } = input;
      return client.createSweep(balanceAccountId, { ...body } as CreateSweepConfigurationV2);
    },
  }),
  defineTool({
    name: "deleteSweep",
    description: "Deletes a sweep for a balance account.",
    method: "DELETE",
    path: "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}",
    inputSchema: balanceAccountSweepSchema,
    handler: (input, client) => client.deleteSweep(input.balanceAccountId, input.sweepId),
  }),
  defineTool({
    name: "getSweep",
    description: "Returns a sweep of a balance account.",
    method: "GET",
    path: "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}",
    inputSchema: balanceAccountSweepSchema,
    handler: (input, client) => client.getSweep(input.balanceAccountId, input.sweepId),
  }),
  defineTool({
    name: "updateSweep",
    description: "Updates a sweep. Parameters omitted from the request are left unchanged.",
    method: "PATCH",
    path: "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}",
    inputSchema: balanceAccountSweepSchema.merge(updateSweepSchema),
    handler: (input, client) => {
      const { balanceAccountId, sweepId, ...body } = input;
      return client.updateSweep(
        balanceAccountId,
        sweepId,
        { ...body } as UpdateSweepConfigurationV2
      );
    },
  }),
  defineTool({
    name: "getBalanceAccount",
    description: "Returns a balance account with its balances.",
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
    name: "getPaymentInstrumentsLinkedToBalanceAccount",
    description: "Returns a paginated list of the payment instruments associated with a balance account.",
    method: "GET",
    path: "/balanceAccounts/{id}/paymentInstruments",
    inputSchema: z.object({
      id: z.string().min(1),
      status: z.string().optional(),
      ...paginationSchema,
    }),
    handler: (input, client) =>
      client.getPaymentInstrumentsLinkedToBalanceAccount(input.id, {
        offset: input.offset,
        limit: input.limit,
        status: input.status,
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
    description: "Returns a paginated list of all the account holders that belong to a balance platform.",
    method: "GET",
    path: "/balancePlatforms/{id}/accountHolders",
    inputSchema: idWithPaginationSchema,
    handler: (input, client) =>
      client.getAllAccountHoldersUnderBalancePlatform(input.id, {
        offset: input.offset,
        limit: input.limit,
      }),
  }),

  // Card orders
  defineTool({
    name: "listCardOrders",
    description: "Returns a paginated list of card orders.",
    method: "GET",
    path: "/cardorders",
    inputSchema: z.object(cardOrderFiltersSchema),
    handler: (input, client) =>
      client.listCardOrders({
        id: input.id,
        cardManufacturingProfileId: input.cardManufacturingProfileId,
        status: input.status,
        txVariantCode: input.txVariantCode,
        createdSince: input.createdSince,
        createdUntil: input.createdUntil,
        lockedSince: input.lockedSince,
        lockedUntil: input.lockedUntil,
        serviceCenter: input.serviceCenter,
        offset: input.offset,
        limit: input.limit,
      }),
  }),
  defineTool({
    name: "getCardOrderItems",
    description: "Returns the item list of a specific card order.",
    method: "GET",
    path: "/cardorders/{id}/items",
    inputSchema: idWithPaginationSchema,
    handler: (input, client) =>
      client.getCardOrderItems(input.id, { offset: input.offset, limit: input.limit }),
  }),

  // Grant accounts and offers
  defineTool({
    name: "getGrantAccount",
    description: "Returns the details of a grant account.",
    method: "GET",
    path: "/grantAccounts/{id}",
    inputSchema: idSchema,
    handler: (input, client) => client.getGrantAccount(input.id),
  }),
  defineTool({
    name: "getAllAvailableGrantOffers",
    description: "Returns all grant offers available for an account holder.",
    method: "GET",
    path: "/grantOffers",
    inputSchema: z.object({ accountHolderId: z.string().min(1) }),
    handler: (input, client) =>
      client.getAllAvailableGrantOffers({ accountHolderId: input.accountHolderId }),
  }),
  defineTool({
    name: "getGrantOffer",
    description: "Returns the details of a single grant offer.",
    method: "GET",
    path: "/grantOffers/{grantOfferId}",
    inputSchema: z.object({ grantOfferId: z.string().min(1) }),
    handler: (input, client) => client.getGrantOffer(input.grantOfferId),
  }),

  // Network tokens
  defineTool({
    name: "getNetworkToken",
    description: "Returns the details of a network token.",
    method: "GET",
    path: "/networkTokens/{networkTokenId}",
    inputSchema: z.object({ networkTokenId: z.string().min(1) }),
    handler: (input, client) => client.getNetworkToken(input.networkTokenId),
  }),
  defineTool({
    name: "updateNetworkToken",
    description: "Updates the status of a network token.",
    method: "PATCH",
    path: "/networkTokens/{networkTokenId}",
    inputSchema: z.object({ networkTokenId: z.string().min(1) }).merge(networkTokenUpdateSchema),
    handler: (input, client) => {
      const { networkTokenId, ...body } = input;
      return client.updateNetworkToken(networkTokenId, { ...body } as UpdateNetworkTokenRequest);
    },
  }),

  // Payment instrument groups
  defineTool({
    name: "createPaymentInstrumentGroup",
    description: "Creates a payment instrument group to associate payment instrument resources.",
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
    description: "Returns all transaction rules associated with a payment instrument group.",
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
    name: "revealDataOfPaymentInstrument",
    description: "Returns the encrypted PAN, CVC and expiry of a payment instrument.",
    method: "POST",
    path: "/paymentInstruments/reveal",
    inputSchema: paymentInstrumentRevealSchema,
    handler: (input, client) =>
      client.revealDataOfPaymentInstrument({ ...input } as PaymentInstrumentRevealRequest),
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
    description: "Updates a payment instrument, for example its status or balance account.",
    method: "PATCH",
    path: "/paymentInstruments/{id}",
    inputSchema: idSchema.merge(paymentInstrumentUpdateSchema),
    handler: (input, client) => {
      const { id, ...body } = input;
      return client.updatePaymentInstrument(id, { ...body } as PaymentInstrumentUpdateRequest);
    },
  }),
  defineTool({
    name: "listNetworkTokens",
    description: "Lists the network tokens connected to a payment instrument.",
    method: "GET",
    path: "/paymentInstruments/{id}/networkTokens",
    inputSchema: idSchema,
    handler: (input, client) => client.listNetworkTokens(input.id),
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

  // Card PIN
  defineTool({
    name: "changeCardPin",
    description: "Changes the personal identification number (PIN) of a card.",
    method: "POST",
    path: "/pins/change",
    inputSchema: pinChangeSchema,
    handler: (input, client) => client.changeCardPin({ ...input } as PinChangeRequest),
  }),
  defineTool({
    name: "revealCardPin",
    description: "Returns an encrypted PIN block containing the PIN of a card.",
    method: "POST",
    path: "/pins/reveal",
    inputSchema: revealPinSchema,
    handler: (input, client) => client.revealCardPin({ ...input } as RevealPinRequest),
  }),
  defineTool({
    name: "getPublicKey",
    description: "Returns an RSA public key used to encrypt or decrypt card data.",
    method: "GET",
    path: "/publicKey",
    inputSchema: z.object({
      purpose: z.string().optional().describe("pinChange, pinReveal or panReveal."),
      format: z.string().optional().describe("jwk or pem."),
    }),
    handler: (input, client) =>
      client.getPublicKey({ purpose: input.purpose, format: input.format }),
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

  // Transfer routes and bank account validation
  defineTool({
    name: "calculateTransferRoutes",
    description: "Returns available transfer routes for a country, currency and counterparty.",
    method: "POST",
    path: "/transferRoutes/calculate",
    inputSchema: transferRouteRequestSchema,
    handler: (input, client) =>
      client.calculateTransferRoutes({ ...input } as TransferRouteRequest),
  }),
  defineTool({
    name: "validateBankAccountIdentification",
    description: "Validates bank account identification details before a transfer.",
    method: "POST",
    path: "/validateBankAccountIdentification",
    inputSchema: bankAccountValidationSchema,
    handler: (input, client) =>
      client.validateBankAccountIdentification(
        { ...input } as BankAccountIdentificationValidationRequest
      ),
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
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
