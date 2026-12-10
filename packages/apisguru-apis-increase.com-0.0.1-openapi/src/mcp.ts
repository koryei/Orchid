/**
 * Semantic MCP server for the Increase API (v0.0.1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link IncreaseClient}.
 */
import { z } from "zod";
import { IncreaseClient, type ClientConfig, type Json, type QueryParams } from "./client.js";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonSchema), z.record(jsonSchema)])
);

const id = (description: string) => z.string().min(1).max(200).describe(description);

const queryValue = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z
  .record(z.union([queryValue, z.array(queryValue)]))
  .describe("Query-string parameters for the operation (cursor, limit, filters, ...).");
const bodySchema = z
  .record(jsonSchema)
  .describe("JSON request body matching the OpenAPI request schema for this operation.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: IncreaseClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

const emptySchema = z.object({}).strict();
const bodyOnly = z.object({ body: bodySchema.optional() }).strict();
const queryOnly = z.object({ query: querySchema.optional() }).strict();
const pathOnly = (key: string, description: string) => z.object({ [key]: id(description) }).strict();
const pathAndBody = (key: string, description: string) =>
  z.object({ [key]: id(description), body: bodySchema.optional() }).strict();

/** Typed accessor for a dynamic path parameter key. */
function pathValue(input: unknown, key: string): string {
  const record = input as { readonly [field: string]: unknown };
  const value = record[key];
  if (typeof value !== "string") throw new Error(`Missing path parameter ${key}`);
  return value;
}

function bodyValue(input: unknown): { readonly [key: string]: Json } {
  const record = input as { readonly body?: unknown };
  const body = record.body;
  return body && typeof body === "object" ? (body as { readonly [key: string]: Json }) : {};
}

function queryValueOf(input: unknown): QueryParams {
  const record = input as { readonly query?: unknown };
  const query = record.query;
  return query && typeof query === "object" ? (query as QueryParams) : {};
}

type Handler = (input: unknown, context: McpToolContext) => Promise<unknown>;

interface Operation {
  readonly method: "GET" | "POST" | "PATCH" | "DELETE";
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: Handler;
}

function operation(entry: Operation): McpTool {
  return defineTool({
    name: `increase_${entry.operationId}`,
    description: entry.summary,
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema: entry.inputSchema,
    handler: entry.handler,
  });
}

const listOperation = (operationId: string, path: string, summary: string): McpTool =>
  operation({
    method: "GET",
    path,
    operationId,
    summary,
    inputSchema: queryOnly,
    handler: async (input, { client }) => client.request("GET", path, undefined, { query: queryValueOf(input) }),
  });

const createOperation = (operationId: string, path: string, summary: string): McpTool =>
  operation({
    method: "POST",
    path,
    operationId,
    summary,
    inputSchema: bodyOnly,
    handler: async (input, { client }) => client.request("POST", path, undefined, { body: bodyValue(input) }),
  });

const retrieveOperation = (operationId: string, path: string, paramKey: string, summary: string): McpTool =>
  operation({
    method: "GET",
    path,
    operationId,
    summary,
    inputSchema: pathOnly(paramKey, `Identifier used to populate {${paramKey}} in the path.`),
    handler: async (input, { client }) => client.request("GET", path, { [paramKey]: pathValue(input, paramKey) }),
  });

const updateOperation = (
  operationId: string,
  method: "PATCH" | "POST",
  path: string,
  paramKey: string,
  summary: string
): McpTool =>
  operation({
    method,
    path,
    operationId,
    summary,
    inputSchema: pathAndBody(paramKey, `Identifier used to populate {${paramKey}} in the path.`),
    handler: async (input, { client }) =>
      client.request(method, path, { [paramKey]: pathValue(input, paramKey) }, { body: bodyValue(input) }),
  });

const actionOperation = (operationId: string, path: string, paramKey: string, summary: string): McpTool =>
  operation({
    method: "POST",
    path,
    operationId,
    summary,
    inputSchema: pathOnly(paramKey, `Identifier used to populate {${paramKey}} in the path.`),
    handler: async (input, { client }) => client.request("POST", path, { [paramKey]: pathValue(input, paramKey) }),
  });

const simulationOperation = (
  operationId: string,
  path: string,
  summary: string,
  paramKey?: string
): McpTool =>
  paramKey
    ? operation({
        method: "POST",
        path,
        operationId,
        summary,
        inputSchema: pathAndBody(paramKey, `Identifier used to populate {${paramKey}} in the path.`),
        handler: async (input, { client }) =>
          client.request("POST", path, { [paramKey]: pathValue(input, paramKey) }, { body: bodyValue(input) }),
      })
    : operation({
        method: "POST",
        path,
        operationId,
        summary,
        inputSchema: bodyOnly,
        handler: async (input, { client }) => client.request("POST", path, undefined, { body: bodyValue(input) }),
      });

export const MCP_TOOLS: readonly McpTool[] = [
  listOperation("list_account_numbers", "/account_numbers", "List Account Numbers."),
  createOperation("create_an_account_number", "/account_numbers", "Create an Account Number."),
  retrieveOperation("retrieve_an_account_number", "/account_numbers/{account_number_id}", "account_number_id", "Retrieve an Account Number."),
  updateOperation("update_an_account_number", "PATCH", "/account_numbers/{account_number_id}", "account_number_id", "Update an Account Number."),
  listOperation("list_account_statements", "/account_statements", "List Account Statements."),
  retrieveOperation("retrieve_an_account_statement", "/account_statements/{account_statement_id}", "account_statement_id", "Retrieve an Account Statement."),
  listOperation("list_account_transfers", "/account_transfers", "List Account Transfers."),
  createOperation("create_an_account_transfer", "/account_transfers", "Create an Account Transfer."),
  retrieveOperation("retrieve_an_account_transfer", "/account_transfers/{account_transfer_id}", "account_transfer_id", "Retrieve an Account Transfer."),
  actionOperation("approve_an_account_transfer", "/account_transfers/{account_transfer_id}/approve", "account_transfer_id", "Approve an Account Transfer."),
  actionOperation("cancel_an_account_transfer", "/account_transfers/{account_transfer_id}/cancel", "account_transfer_id", "Cancel an Account Transfer."),
  listOperation("list_accounts", "/accounts", "List Accounts."),
  createOperation("create_an_account", "/accounts", "Create an Account."),
  retrieveOperation("retrieve_an_account", "/accounts/{account_id}", "account_id", "Retrieve an Account."),
  updateOperation("update_an_account", "PATCH", "/accounts/{account_id}", "account_id", "Update an Account."),
  actionOperation("close_an_account", "/accounts/{account_id}/close", "account_id", "Close an Account."),
  listOperation("list_ach_prenotifications", "/ach_prenotifications", "List ACH Prenotifications."),
  createOperation("create_an_ach_prenotification", "/ach_prenotifications", "Create an ACH Prenotification."),
  retrieveOperation("retrieve_an_ach_prenotification", "/ach_prenotifications/{ach_prenotification_id}", "ach_prenotification_id", "Retrieve an ACH Prenotification."),
  listOperation("list_ach_transfers", "/ach_transfers", "List ACH Transfers."),
  createOperation("create_an_ach_transfer", "/ach_transfers", "Create an ACH Transfer."),
  retrieveOperation("retrieve_an_ach_transfer", "/ach_transfers/{ach_transfer_id}", "ach_transfer_id", "Retrieve an ACH Transfer."),
  actionOperation("approve_an_ach_transfer", "/ach_transfers/{ach_transfer_id}/approve", "ach_transfer_id", "Approve an ACH Transfer."),
  actionOperation("cancel_a_pending_ach_transfer", "/ach_transfers/{ach_transfer_id}/cancel", "ach_transfer_id", "Cancel a pending ACH Transfer."),
  createOperation("look_up_the_balance_for_an_account", "/balance_lookups", "Look up the balance for an Account."),
  listOperation("list_bookkeeping_accounts", "/bookkeeping_accounts", "List Bookkeeping Accounts."),
  createOperation("create_a_bookkeeping_account", "/bookkeeping_accounts", "Create a Bookkeeping Account."),
  listOperation("list_bookkeeping_entries", "/bookkeeping_entries", "List Bookkeeping Entries."),
  createOperation("create_a_bookkeeping_entry_set", "/bookkeeping_entry_sets", "Create a Bookkeeping Entry Set."),
  listOperation("list_card_disputes", "/card_disputes", "List Card Disputes."),
  createOperation("create_a_card_dispute", "/card_disputes", "Create a Card Dispute."),
  retrieveOperation("retrieve_a_card_dispute", "/card_disputes/{card_dispute_id}", "card_dispute_id", "Retrieve a Card Dispute."),
  listOperation("list_card_profiles", "/card_profiles", "List Card Profiles."),
  createOperation("create_a_card_profile", "/card_profiles", "Create a Card Profile."),
  retrieveOperation("retrieve_a_card_profile", "/card_profiles/{card_profile_id}", "card_profile_id", "Retrieve a Card Profile."),
  listOperation("list_cards", "/cards", "List Cards."),
  createOperation("create_a_card", "/cards", "Create a Card."),
  retrieveOperation("retrieve_a_card", "/cards/{card_id}", "card_id", "Retrieve a Card."),
  updateOperation("update_a_card", "PATCH", "/cards/{card_id}", "card_id", "Update a Card."),
  retrieveOperation("retrieve_sensitive_details_for_a_card", "/cards/{card_id}/details", "card_id", "Retrieve sensitive details for a Card."),
  listOperation("list_check_deposits", "/check_deposits", "List Check Deposits."),
  createOperation("create_a_check_deposit", "/check_deposits", "Create a Check Deposit."),
  retrieveOperation("retrieve_a_check_deposit", "/check_deposits/{check_deposit_id}", "check_deposit_id", "Retrieve a Check Deposit."),
  listOperation("list_check_transfers", "/check_transfers", "List Check Transfers."),
  createOperation("create_a_check_transfer", "/check_transfers", "Create a Check Transfer."),
  retrieveOperation("retrieve_a_check_transfer", "/check_transfers/{check_transfer_id}", "check_transfer_id", "Retrieve a Check Transfer."),
  actionOperation("approve_a_check_transfer", "/check_transfers/{check_transfer_id}/approve", "check_transfer_id", "Approve a Check Transfer."),
  actionOperation("cancel_a_pending_check_transfer", "/check_transfers/{check_transfer_id}/cancel", "check_transfer_id", "Cancel a pending Check Transfer."),
  actionOperation("request_a_stop_payment_on_a_check_transfer", "/check_transfers/{check_transfer_id}/stop_payment", "check_transfer_id", "Request a stop payment on a Check Transfer."),
  listOperation("list_declined_transactions", "/declined_transactions", "List Declined Transactions."),
  retrieveOperation("retrieve_a_declined_transaction", "/declined_transactions/{declined_transaction_id}", "declined_transaction_id", "Retrieve a Declined Transaction."),
  listOperation("list_digital_wallet_tokens", "/digital_wallet_tokens", "List Digital Wallet Tokens."),
  retrieveOperation("retrieve_a_digital_wallet_token", "/digital_wallet_tokens/{digital_wallet_token_id}", "digital_wallet_token_id", "Retrieve a Digital Wallet Token."),
  listOperation("list_documents", "/documents", "List Documents."),
  retrieveOperation("retrieve_a_document", "/documents/{document_id}", "document_id", "Retrieve a Document."),
  listOperation("list_entities", "/entities", "List Entities."),
  createOperation("create_an_entity", "/entities", "Create an Entity."),
  retrieveOperation("retrieve_an_entity", "/entities/{entity_id}", "entity_id", "Retrieve an Entity."),
  updateOperation("create_a_supplemental_document_for_an_entity", "POST", "/entities/{entity_id}/supplemental_documents", "entity_id", "Create a supplemental document for an Entity."),
  listOperation("list_event_subscriptions", "/event_subscriptions", "List Event Subscriptions."),
  createOperation("create_an_event_subscription", "/event_subscriptions", "Create an Event Subscription."),
  retrieveOperation("retrieve_an_event_subscription", "/event_subscriptions/{event_subscription_id}", "event_subscription_id", "Retrieve an Event Subscription."),
  updateOperation("update_an_event_subscription", "PATCH", "/event_subscriptions/{event_subscription_id}", "event_subscription_id", "Update an Event Subscription."),
  listOperation("list_events", "/events", "List Events."),
  retrieveOperation("retrieve_an_event", "/events/{event_id}", "event_id", "Retrieve an Event."),
  listOperation("list_exports", "/exports", "List Exports."),
  createOperation("create_an_export", "/exports", "Create an Export."),
  retrieveOperation("retrieve_an_export", "/exports/{export_id}", "export_id", "Retrieve an Export."),
  listOperation("list_external_accounts", "/external_accounts", "List External Accounts."),
  createOperation("create_an_external_account", "/external_accounts", "Create an External Account."),
  retrieveOperation("retrieve_an_external_account", "/external_accounts/{external_account_id}", "external_account_id", "Retrieve an External Account."),
  updateOperation("update_an_external_account", "PATCH", "/external_accounts/{external_account_id}", "external_account_id", "Update an External Account."),
  listOperation("list_files", "/files", "List Files."),
  createOperation("create_a_file", "/files", "Create a File."),
  retrieveOperation("retrieve_a_file", "/files/{file_id}", "file_id", "Retrieve a File."),
  operation({
    method: "GET",
    path: "/groups/current",
    operationId: "retrieve_group_details",
    summary: "Retrieve Group details.",
    inputSchema: emptySchema,
    handler: async (_input, { client }) => client.request("GET", "/groups/current"),
  }),
  listOperation("list_inbound_ach_transfer_returns", "/inbound_ach_transfer_returns", "List Inbound ACH Transfer Returns."),
  createOperation("create_an_ach_return", "/inbound_ach_transfer_returns", "Create an ACH Return."),
  retrieveOperation("retrieve_an_inbound_ach_transfer_return", "/inbound_ach_transfer_returns/{inbound_ach_transfer_return_id}", "inbound_ach_transfer_return_id", "Retrieve an Inbound ACH Transfer Return."),
  listOperation("list_inbound_wire_drawdown_requests", "/inbound_wire_drawdown_requests", "List Inbound Wire Drawdown Requests."),
  retrieveOperation("retrieve_an_inbound_wire_drawdown_request", "/inbound_wire_drawdown_requests/{inbound_wire_drawdown_request_id}", "inbound_wire_drawdown_request_id", "Retrieve an Inbound Wire Drawdown Request."),
  listOperation("list_limits", "/limits", "List Limits."),
  createOperation("create_a_limit", "/limits", "Create a Limit."),
  retrieveOperation("retrieve_a_limit", "/limits/{limit_id}", "limit_id", "Retrieve a Limit."),
  updateOperation("update_a_limit", "PATCH", "/limits/{limit_id}", "limit_id", "Update a Limit."),
  listOperation("list_oauth_connections", "/oauth_connections", "List OAuth Connections."),
  retrieveOperation("retrieve_an_oauth_connection", "/oauth_connections/{oauth_connection_id}", "oauth_connection_id", "Retrieve an OAuth Connection."),
  listOperation("list_pending_transactions", "/pending_transactions", "List Pending Transactions."),
  retrieveOperation("retrieve_a_pending_transaction", "/pending_transactions/{pending_transaction_id}", "pending_transaction_id", "Retrieve a Pending Transaction."),
  listOperation("list_programs", "/programs", "List Programs."),
  retrieveOperation("retrieve_a_program", "/programs/{program_id}", "program_id", "Retrieve a Program."),
  retrieveOperation("retrieve_a_real_time_decision", "/real_time_decisions/{real_time_decision_id}", "real_time_decision_id", "Retrieve a Real-Time Decision."),
  updateOperation("action_a_real_time_decision", "POST", "/real_time_decisions/{real_time_decision_id}/action", "real_time_decision_id", "Action a Real-Time Decision."),
  listOperation("list_real_time_payments_transfers", "/real_time_payments_transfers", "List Real Time Payments Transfers."),
  createOperation("create_a_real_time_payments_transfer", "/real_time_payments_transfers", "Create a Real Time Payments Transfer."),
  retrieveOperation("retrieve_a_real_time_payments_transfer", "/real_time_payments_transfers/{real_time_payments_transfer_id}", "real_time_payments_transfer_id", "Retrieve a Real Time Payments Transfer."),
  listOperation("list_routing_numbers", "/routing_numbers", "List Routing Numbers."),
  simulationOperation("simulate_an_account_statement_being_created", "/simulations/account_statements", "Simulate an Account Statement being created."),
  simulationOperation("complete_a_sandbox_account_transfer", "/simulations/account_transfers/{account_transfer_id}/complete", "Complete a Sandbox Account Transfer.", "account_transfer_id"),
  simulationOperation("return_a_sandbox_ach_transfer", "/simulations/ach_transfers/{ach_transfer_id}/return", "Return a Sandbox ACH Transfer.", "ach_transfer_id"),
  simulationOperation("submit_a_sandbox_ach_transfer", "/simulations/ach_transfers/{ach_transfer_id}/submit", "Submit a Sandbox ACH Transfer.", "ach_transfer_id"),
  simulationOperation("simulate_an_authorization_on_a_card", "/simulations/card_authorizations", "Simulate an authorization on a Card."),
  simulationOperation("simulates_advancing_the_state_of_a_card_dispute", "/simulations/card_disputes/{card_dispute_id}/action", "Simulates advancing the state of a card dispute.", "card_dispute_id"),
  simulationOperation("simulate_a_refund_on_a_card", "/simulations/card_refunds", "Simulate a refund on a card."),
  simulationOperation("simulate_settling_a_card_authorization", "/simulations/card_settlements", "Simulate settling a card authorization."),
  simulationOperation("reject_a_sandbox_check_deposit", "/simulations/check_deposits/{check_deposit_id}/reject", "Reject a Sandbox Check Deposit.", "check_deposit_id"),
  simulationOperation("return_a_sandbox_check_deposit", "/simulations/check_deposits/{check_deposit_id}/return", "Return a Sandbox Check Deposit.", "check_deposit_id"),
  simulationOperation("submit_a_sandbox_check_deposit", "/simulations/check_deposits/{check_deposit_id}/submit", "Submit a Sandbox Check Deposit.", "check_deposit_id"),
  simulationOperation("deposit_a_sandbox_check_transfer", "/simulations/check_transfers/{check_transfer_id}/deposit", "Deposit a Sandbox Check Transfer.", "check_transfer_id"),
  simulationOperation("mail_a_sandbox_check_transfer", "/simulations/check_transfers/{check_transfer_id}/mail", "Mail a Sandbox Check Transfer.", "check_transfer_id"),
  simulationOperation("return_a_sandbox_check_transfer", "/simulations/check_transfers/{check_transfer_id}/return", "Return a Sandbox Check Transfer.", "check_transfer_id"),
  simulationOperation("simulate_digital_wallet_provisioning_for_a_card", "/simulations/digital_wallet_token_requests", "Simulate digital wallet provisioning for a card."),
  simulationOperation("simulate_a_tax_document_being_created", "/simulations/documents", "Simulate a tax document being created."),
  simulationOperation("simulate_an_ach_transfer_to_your_account", "/simulations/inbound_ach_transfers", "Simulate an ACH Transfer to your account."),
  simulationOperation("simulate_a_real_time_payments_transfer_to_your_account", "/simulations/inbound_real_time_payments_transfers", "Simulate a Real Time Payments Transfer to your account."),
  simulationOperation("simulate_an_inbound_wire_drawdown_request_being_created", "/simulations/inbound_wire_drawdown_requests", "Simulate an Inbound Wire Drawdown request being created."),
  simulationOperation("simulate_a_wire_transfer_to_your_account", "/simulations/inbound_wire_transfers", "Simulate a Wire Transfer to your account."),
  simulationOperation("simulate_an_interest_payment_to_your_account", "/simulations/interest_payment", "Simulate an Interest Payment to your account."),
  simulationOperation("complete_a_sandbox_real_time_payments_transfer", "/simulations/real_time_payments_transfers/{real_time_payments_transfer_id}/complete", "Complete a Sandbox Real Time Payments Transfer.", "real_time_payments_transfer_id"),
  simulationOperation("reverse_a_sandbox_wire_transfer", "/simulations/wire_transfers/{wire_transfer_id}/reverse", "Reverse a Sandbox Wire Transfer.", "wire_transfer_id"),
  simulationOperation("submit_a_sandbox_wire_transfer", "/simulations/wire_transfers/{wire_transfer_id}/submit", "Submit a Sandbox Wire Transfer.", "wire_transfer_id"),
  listOperation("list_transactions", "/transactions", "List Transactions."),
  retrieveOperation("retrieve_a_transaction", "/transactions/{transaction_id}", "transaction_id", "Retrieve a Transaction."),
  listOperation("list_wire_drawdown_requests", "/wire_drawdown_requests", "List Wire Drawdown Requests."),
  createOperation("create_a_wire_drawdown_request", "/wire_drawdown_requests", "Create a Wire Drawdown Request."),
  retrieveOperation("retrieve_a_wire_drawdown_request", "/wire_drawdown_requests/{wire_drawdown_request_id}", "wire_drawdown_request_id", "Retrieve a Wire Drawdown Request."),
  listOperation("list_wire_transfers", "/wire_transfers", "List Wire Transfers."),
  createOperation("create_a_wire_transfer", "/wire_transfers", "Create a Wire Transfer."),
  retrieveOperation("retrieve_a_wire_transfer", "/wire_transfers/{wire_transfer_id}", "wire_transfer_id", "Retrieve a Wire Transfer."),
  actionOperation("approve_a_wire_transfer", "/wire_transfers/{wire_transfer_id}/approve", "wire_transfer_id", "Approve a Wire Transfer."),
  actionOperation("cancel_a_pending_wire_transfer", "/wire_transfers/{wire_transfer_id}/cancel", "wire_transfer_id", "Cancel a pending Wire Transfer."),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new IncreaseClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }));
}
