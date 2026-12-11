/**
 * Semantic MCP server for the Adyen Configuration API (Balance Platform
 * Service v2).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK. The
 * tools are generated from one compact row per operation.
 */
import { z } from "zod";
import { BalancePlatformClient } from "./base";
import type { JsonObject } from "./models";
import { ROUTES } from "./routes";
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

const paginationShape = {
  offset: z.number().int().min(0).optional().describe("Number of items to skip."),
  limit: z.number().int().min(1).max(100).optional().describe("Maximum items per page (100 max)."),
};

const jsonObjectSchema = z.record(z.unknown());

const accountHolderInfoSchema = z.object({
  legalEntityId: z.string().min(1).describe("Unique identifier of the legal entity."),
  balancePlatform: z.string().optional(),
  description: z.string().max(300).optional(),
  reference: z.string().max(150).optional(),
  timeZone: z.string().optional(),
  metadata: z.record(z.string()).optional(),
  capabilities: z.record(jsonObjectSchema).optional(),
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

const sweepBaseSchema = z.object({
  schedule: z.object({
    type: z.enum(["daily", "weekly", "monthly", "balance", "cron"]),
    cronExpression: z.string().optional(),
  }),
  currency: z.string().length(3),
  counterparty: z.object({
    balanceAccountId: z.string().optional(),
    transferInstrumentId: z.string().optional(),
    merchantAccount: z.string().optional(),
  }),
  category: z.enum(["bank", "internal", "platformPayment"]).optional(),
  description: z.string().max(140).optional(),
  priorities: z
    .array(z.enum(["crossBorder", "fast", "instant", "internal", "regular", "wire"]))
    .optional(),
  status: z.enum(["active", "inactive"]).optional(),
  sweepAmount: amountSchema.optional(),
  targetAmount: amountSchema.optional(),
  triggerAmount: amountSchema.optional(),
  type: z.enum(["pull", "push"]).optional(),
});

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
  interval: z
    .object({
      type: z.string().optional(),
      timeZone: z.string().optional(),
      timeOfDay: z.string().optional(),
      duration: z
        .object({
          unit: z.enum(["days", "hours", "minutes", "months", "weeks"]).optional(),
          value: z.number().int().optional(),
        })
        .optional(),
    })
    .optional(),
  entityKey: z
    .object({
      entityReference: z.string().optional(),
      entityType: z.string().optional(),
    })
    .optional(),
  ruleRestrictions: jsonObjectSchema.optional(),
  requestType: z
    .enum(["authentication", "authorization", "bankTransfer", "tokenization"])
    .optional(),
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

const cardOrderFiltersSchema = z.object({
  id: z.string().optional(),
  cardManufacturingProfileId: z.string().optional(),
  status: z.string().optional(),
  txVariantCode: z.string().optional(),
  createdSince: z.string().optional(),
  createdUntil: z.string().optional(),
  lockedSince: z.string().optional(),
  lockedUntil: z.string().optional(),
  serviceCenter: z.string().optional(),
  ...paginationShape,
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

// ---------------------------------------------------------------------------
// Tools: one row per OpenAPI operation
// ---------------------------------------------------------------------------

/** Short schema aliases keep every tool row compact. */
const S = {
  id: z.object({ id: z.string().min(1).describe("Unique identifier of the resource.") }),
  idPage: z.object({ id: z.string().min(1), ...paginationShape }),
  sweep: z.object({ balanceAccountId: z.string().min(1), sweepId: z.string().min(1) }),
  grantOffer: z.object({ grantOfferId: z.string().min(1) }),
  networkToken: z.object({ networkTokenId: z.string().min(1) }),
  transactionRule: z.object({ transactionRuleId: z.string().min(1) }),
};

/** One MCP tool row: SDK method, description, input schema. */
type ToolRow = readonly [string, string, z.ZodTypeAny];

const TOOL_ROWS: readonly ToolRow[] = [
  ["createAccountHolder", "Creates an account holder linked to a legal entity.", accountHolderInfoSchema],
  ["getAccountHolder", "Returns an account holder by its unique identifier.", S.id],
  [
    "updateAccountHolder",
    "Updates an account holder. Parameters omitted from the request are left unchanged.",
    S.id.merge(accountHolderUpdateSchema),
  ],
  [
    "getAllBalanceAccountsOfAccountHolder",
    "Returns a paginated list of the balance accounts associated with an account holder.",
    S.idPage,
  ],
  [
    "getTaxForm",
    "Generates a tax form for account holders operating in the US.",
    z.object({
      id: z.string().min(1),
      formType: z.enum(["US1099k", "US1099nec"]),
      year: z.number().int().min(1900).max(2999),
    }),
  ],
  [
    "createBalanceAccount",
    "Creates a balance account that holds the funds of the associated account holder.",
    balanceAccountInfoSchema,
  ],
  [
    "getAllSweepsForBalanceAccount",
    "Returns a list of the sweeps configured for a balance account.",
    z.object({ balanceAccountId: z.string().min(1), ...paginationShape }),
  ],
  [
    "createSweep",
    "Creates a sweep that moves funds from or to a balance account.",
    z.object({ balanceAccountId: z.string().min(1) }).merge(sweepBaseSchema),
  ],
  ["deleteSweep", "Deletes a sweep for a balance account.", S.sweep],
  ["getSweep", "Returns a sweep of a balance account.", S.sweep],
  [
    "updateSweep",
    "Updates a sweep. Parameters omitted from the request are left unchanged.",
    S.sweep.merge(sweepBaseSchema.partial()),
  ],
  ["getBalanceAccount", "Returns a balance account with its balances.", S.id],
  ["updateBalanceAccount", "Updates a balance account.", S.id.merge(balanceAccountUpdateSchema)],
  [
    "getPaymentInstrumentsLinkedToBalanceAccount",
    "Returns a paginated list of the payment instruments associated with a balance account.",
    z.object({ id: z.string().min(1), status: z.string().optional(), ...paginationShape }),
  ],
  ["getBalancePlatform", "Returns a balance platform.", S.id],
  [
    "getAllAccountHoldersUnderBalancePlatform",
    "Returns a paginated list of all the account holders that belong to a balance platform.",
    S.idPage,
  ],
  ["listCardOrders", "Returns a paginated list of card orders.", cardOrderFiltersSchema],
  ["getCardOrderItems", "Returns the item list of a specific card order.", S.idPage],
  ["getGrantAccount", "Returns the details of a grant account.", S.id],
  [
    "getAllAvailableGrantOffers",
    "Returns all grant offers available for an account holder.",
    z.object({ accountHolderId: z.string().min(1) }),
  ],
  ["getGrantOffer", "Returns the details of a single grant offer.", S.grantOffer],
  ["getNetworkToken", "Returns the details of a network token.", S.networkToken],
  [
    "updateNetworkToken",
    "Updates the status of a network token.",
    S.networkToken.merge(networkTokenUpdateSchema),
  ],
  [
    "createPaymentInstrumentGroup",
    "Creates a payment instrument group to associate payment instrument resources.",
    paymentInstrumentGroupSchema,
  ],
  ["getPaymentInstrumentGroup", "Returns the details of a payment instrument group.", S.id],
  [
    "getAllTransactionRulesForPaymentInstrumentGroup",
    "Returns all transaction rules associated with a payment instrument group.",
    S.id,
  ],
  [
    "createPaymentInstrument",
    "Creates a payment instrument to issue a card or a business account.",
    paymentInstrumentBaseSchema,
  ],
  [
    "revealDataOfPaymentInstrument",
    "Returns the encrypted PAN, CVC and expiry of a payment instrument.",
    paymentInstrumentRevealSchema,
  ],
  ["getPaymentInstrument", "Returns the details of a payment instrument.", S.id],
  [
    "updatePaymentInstrument",
    "Updates a payment instrument, for example its status or balance account.",
    S.id.merge(paymentInstrumentUpdateSchema),
  ],
  ["listNetworkTokens", "Lists the network tokens connected to a payment instrument.", S.id],
  ["getPanOfPaymentInstrument", "Returns the primary account number (PAN) of a payment instrument.", S.id],
  [
    "getAllTransactionRulesForPaymentInstrument",
    "Returns the transaction rules associated with a payment instrument.",
    S.id,
  ],
  ["changeCardPin", "Changes the personal identification number (PIN) of a card.", pinChangeSchema],
  ["revealCardPin", "Returns an encrypted PIN block containing the PIN of a card.", revealPinSchema],
  [
    "getPublicKey",
    "Returns an RSA public key used to encrypt or decrypt card data.",
    z.object({
      purpose: z.string().optional().describe("pinChange, pinReveal or panReveal."),
      format: z.string().optional().describe("jwk or pem."),
    }),
  ],
  [
    "createTransactionRule",
    "Creates a transaction rule that allows or declines transactions.",
    transactionRuleBaseSchema,
  ],
  ["deleteTransactionRule", "Deletes a transaction rule.", S.transactionRule],
  ["getTransactionRule", "Returns the details of a transaction rule.", S.transactionRule],
  [
    "updateTransactionRule",
    "Updates a transaction rule.",
    S.transactionRule.merge(transactionRuleBaseSchema),
  ],
  [
    "calculateTransferRoutes",
    "Returns available transfer routes for a country, currency and counterparty.",
    transferRouteRequestSchema,
  ],
  [
    "validateBankAccountIdentification",
    "Validates bank account identification details before a transfer.",
    bankAccountValidationSchema,
  ],
];

/**
 * Wraps one row into a tool.
 *
 * The handler forwards the parsed input positionally in the SDK convention
 * (path parameters, body, query), so the generated SDK methods stay generic.
 */
function makeTool(sdkMethod: string, description: string, rawSchema: z.ZodTypeAny): McpTool {
  const route = ROUTES.find((row) => row[2] === sdkMethod);
  if (route === undefined) {
    throw new Error(`Unknown SDK method: ${sdkMethod}`);
  }
  const [method, path, , queryFlag] = route;
  const takesBody = method === "POST" || method === "PATCH";
  const takesQuery = queryFlag !== undefined;
  const pathParamNames = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
  const inputSchema: z.ZodTypeAny = hardenSchema(rawSchema);
  return {
    name: sdkMethod,
    description,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: BalancePlatformClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      assertPathParameters(path, parsed);
      const active = client ?? getSharedClient();
      const pathParams: Record<string, string> = {};
      for (const name of pathParamNames) {
        pathParams[name] = String(parsed[name]);
      }
      const rest: JsonObject = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (!pathParamNames.includes(key)) {
          rest[key] = value;
        }
      }
      const call = (active as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[
        sdkMethod
      ];
      if (call === undefined) {
        throw new Error(`Unknown SDK method: ${sdkMethod}`);
      }
      const args: unknown[] = [];
      if (pathParamNames.length > 0) {
        args.push(pathParams);
      }
      if (takesBody) {
        args.push(rest);
      }
      if (takesQuery) {
        args.push(rest);
      }
      return call.apply(active, args);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = TOOL_ROWS.map(([sdkMethod, description, schema]) =>
  makeTool(sdkMethod, description, schema)
);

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
