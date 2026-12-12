/**
 * Semantic MCP server for the Adyen Configuration API (Balance Platform
 * Service v2).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK. The
 * tools are generated from one compact row per operation.
 */
import { z } from "zod";
import { BalancePlatformClient } from "./transport";
import type { JsonObject } from "./models";
import { ROUTES, pathParamNames } from "./routes";
import { assertSafePathParam, findHostileInput } from "./security";
import {
  accountHolderInfoSchema,
  accountHolderUpdateSchema,
  balanceAccountInfoSchema,
  balanceAccountUpdateSchema,
  bankAccountValidationSchema,
  cardOrderFiltersSchema,
  networkTokenUpdateSchema,
  paginationShape,
  paymentInstrumentBaseSchema,
  paymentInstrumentGroupSchema,
  paymentInstrumentRevealSchema,
  paymentInstrumentUpdateSchema,
  pinChangeSchema,
  revealPinSchema,
  sweepBaseSchema,
  transactionRuleBaseSchema,
  transferRouteRequestSchema,
} from "./mcp-schemas";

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
  for (const name of pathParamNames(pathTemplate)) {
    const value = record[name];
    if (typeof value === "string") {
      assertSafePathParam(name, value);
    }
  }
}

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

/** One row per OpenAPI operation, in declaration order. */
const TOOL_ROWS: readonly ToolRow[] = [
  [
    "createAccountHolder",
    "Creates an account holder linked to a legal entity.",
    accountHolderInfoSchema,
  ],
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
  [
    "getPanOfPaymentInstrument",
    "Returns the primary account number (PAN) of a payment instrument.",
    S.id,
  ],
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
  const names = pathParamNames(path);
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
      for (const name of names) {
        pathParams[name] = String(parsed[name]);
      }
      const rest: JsonObject = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (!names.includes(key)) {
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
      if (names.length > 0) {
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
