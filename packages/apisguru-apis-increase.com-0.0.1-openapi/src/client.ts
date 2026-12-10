/**
 * Zero-dependency TypeScript SDK for the Increase API (v0.0.1).
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `Headers`,
 * `AbortController`) so it runs unchanged in browsers, Bun, Deno and Node 18+.
 *
 * Every operation is declared exactly once in {@link ROUTES}. The exported
 * {@link SDK_ENDPOINTS} manifest and the typed client methods are both derived
 * from that single table, so there is no duplicated routing boilerplate.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue | readonly QueryValue[] };
export type PathParams = { readonly [key: string]: string };
export type HeaderMap = { readonly [key: string]: string };

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** One OpenAPI operation: HTTP method, path template and operation id. */
export type Route = readonly [method: HttpMethod, path: string, operationId: string];

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: HeaderMap;
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly fetch?: FetchLike;
  readonly headers?: HeaderMap;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface ListPage<T> {
  readonly data: T[];
  readonly next_cursor: string | null;
}

export interface Account {
  readonly id: string;
  readonly name: string;
  readonly currency: string;
  readonly status: string;
  readonly type: string;
  readonly created_at?: string;
  readonly entity_id?: string | null;
  readonly interest_accrued?: string;
  readonly [key: string]: Json | undefined;
}

export interface AccountTransfer {
  readonly id: string;
  readonly amount: number;
  readonly account_id: string;
  readonly destination_account_id: string;
  readonly status: string;
  readonly type: string;
  readonly [key: string]: Json | undefined;
}

export interface AchTransfer {
  readonly id: string;
  readonly account_id: string;
  readonly amount: number;
  readonly status: string;
  readonly type: string;
  readonly [key: string]: Json | undefined;
}

export interface Card {
  readonly id: string;
  readonly account_id: string;
  readonly status: string;
  readonly type: string;
  readonly last4?: string;
  readonly [key: string]: Json | undefined;
}

export interface Transaction {
  readonly id: string;
  readonly account_id: string;
  readonly amount: number;
  readonly type: string;
  readonly [key: string]: Json | undefined;
}

export interface WireTransfer {
  readonly id: string;
  readonly account_id: string;
  readonly amount: number;
  readonly status: string;
  readonly type: string;
  readonly [key: string]: Json | undefined;
}

export type Resource = { readonly [key: string]: Json | undefined };

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    const parsed = body as { code?: unknown } | null;
    this.code = parsed && typeof parsed.code === "string" ? parsed.code : undefined;
  }
}

const DEFAULT_BASE_URL = "https://api.increase.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;
const PATH_PARAM = /\{([^}]+)\}/g;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

export function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: PathParams, query?: QueryParams): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(PATH_PARAM, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        const joined = value.filter((item) => item !== undefined && item !== null).join(",");
        if (joined.length > 0) url.searchParams.set(key, joined);
        continue;
      }
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Single source of truth for every OpenAPI operation of the Increase API. */
const ROUTES: readonly Route[] = [
  ["GET", "/account_numbers", "list_account_numbers"],
  ["POST", "/account_numbers", "create_an_account_number"],
  ["GET", "/account_numbers/{account_number_id}", "retrieve_an_account_number"],
  ["PATCH", "/account_numbers/{account_number_id}", "update_an_account_number"],
  ["GET", "/account_statements", "list_account_statements"],
  ["GET", "/account_statements/{account_statement_id}", "retrieve_an_account_statement"],
  ["GET", "/account_transfers", "list_account_transfers"],
  ["POST", "/account_transfers", "create_an_account_transfer"],
  ["GET", "/account_transfers/{account_transfer_id}", "retrieve_an_account_transfer"],
  ["POST", "/account_transfers/{account_transfer_id}/approve", "approve_an_account_transfer"],
  ["POST", "/account_transfers/{account_transfer_id}/cancel", "cancel_an_account_transfer"],
  ["GET", "/accounts", "list_accounts"],
  ["POST", "/accounts", "create_an_account"],
  ["GET", "/accounts/{account_id}", "retrieve_an_account"],
  ["PATCH", "/accounts/{account_id}", "update_an_account"],
  ["POST", "/accounts/{account_id}/close", "close_an_account"],
  ["GET", "/ach_prenotifications", "list_ach_prenotifications"],
  ["POST", "/ach_prenotifications", "create_an_ach_prenotification"],
  ["GET", "/ach_prenotifications/{ach_prenotification_id}", "retrieve_an_ach_prenotification"],
  ["GET", "/ach_transfers", "list_ach_transfers"],
  ["POST", "/ach_transfers", "create_an_ach_transfer"],
  ["GET", "/ach_transfers/{ach_transfer_id}", "retrieve_an_ach_transfer"],
  ["POST", "/ach_transfers/{ach_transfer_id}/approve", "approve_an_ach_transfer"],
  ["POST", "/ach_transfers/{ach_transfer_id}/cancel", "cancel_a_pending_ach_transfer"],
  ["POST", "/balance_lookups", "look_up_the_balance_for_an_account"],
  ["GET", "/bookkeeping_accounts", "list_bookkeeping_accounts"],
  ["POST", "/bookkeeping_accounts", "create_a_bookkeeping_account"],
  ["GET", "/bookkeeping_entries", "list_bookkeeping_entries"],
  ["POST", "/bookkeeping_entry_sets", "create_a_bookkeeping_entry_set"],
  ["GET", "/card_disputes", "list_card_disputes"],
  ["POST", "/card_disputes", "create_a_card_dispute"],
  ["GET", "/card_disputes/{card_dispute_id}", "retrieve_a_card_dispute"],
  ["GET", "/card_profiles", "list_card_profiles"],
  ["POST", "/card_profiles", "create_a_card_profile"],
  ["GET", "/card_profiles/{card_profile_id}", "retrieve_a_card_profile"],
  ["GET", "/cards", "list_cards"],
  ["POST", "/cards", "create_a_card"],
  ["GET", "/cards/{card_id}", "retrieve_a_card"],
  ["PATCH", "/cards/{card_id}", "update_a_card"],
  ["GET", "/cards/{card_id}/details", "retrieve_sensitive_details_for_a_card"],
  ["GET", "/check_deposits", "list_check_deposits"],
  ["POST", "/check_deposits", "create_a_check_deposit"],
  ["GET", "/check_deposits/{check_deposit_id}", "retrieve_a_check_deposit"],
  ["GET", "/check_transfers", "list_check_transfers"],
  ["POST", "/check_transfers", "create_a_check_transfer"],
  ["GET", "/check_transfers/{check_transfer_id}", "retrieve_a_check_transfer"],
  ["POST", "/check_transfers/{check_transfer_id}/approve", "approve_a_check_transfer"],
  ["POST", "/check_transfers/{check_transfer_id}/cancel", "cancel_a_pending_check_transfer"],
  ["POST", "/check_transfers/{check_transfer_id}/stop_payment", "request_a_stop_payment_on_a_check_transfer"],
  ["GET", "/declined_transactions", "list_declined_transactions"],
  ["GET", "/declined_transactions/{declined_transaction_id}", "retrieve_a_declined_transaction"],
  ["GET", "/digital_wallet_tokens", "list_digital_wallet_tokens"],
  ["GET", "/digital_wallet_tokens/{digital_wallet_token_id}", "retrieve_a_digital_wallet_token"],
  ["GET", "/documents", "list_documents"],
  ["GET", "/documents/{document_id}", "retrieve_a_document"],
  ["GET", "/entities", "list_entities"],
  ["POST", "/entities", "create_an_entity"],
  ["GET", "/entities/{entity_id}", "retrieve_an_entity"],
  ["POST", "/entities/{entity_id}/supplemental_documents", "create_a_supplemental_document_for_an_entity"],
  ["GET", "/event_subscriptions", "list_event_subscriptions"],
  ["POST", "/event_subscriptions", "create_an_event_subscription"],
  ["GET", "/event_subscriptions/{event_subscription_id}", "retrieve_an_event_subscription"],
  ["PATCH", "/event_subscriptions/{event_subscription_id}", "update_an_event_subscription"],
  ["GET", "/events", "list_events"],
  ["GET", "/events/{event_id}", "retrieve_an_event"],
  ["GET", "/exports", "list_exports"],
  ["POST", "/exports", "create_an_export"],
  ["GET", "/exports/{export_id}", "retrieve_an_export"],
  ["GET", "/external_accounts", "list_external_accounts"],
  ["POST", "/external_accounts", "create_an_external_account"],
  ["GET", "/external_accounts/{external_account_id}", "retrieve_an_external_account"],
  ["PATCH", "/external_accounts/{external_account_id}", "update_an_external_account"],
  ["GET", "/files", "list_files"],
  ["POST", "/files", "create_a_file"],
  ["GET", "/files/{file_id}", "retrieve_a_file"],
  ["GET", "/groups/current", "retrieve_group_details"],
  ["GET", "/inbound_ach_transfer_returns", "list_inbound_ach_transfer_returns"],
  ["POST", "/inbound_ach_transfer_returns", "create_an_ach_return"],
  ["GET", "/inbound_ach_transfer_returns/{inbound_ach_transfer_return_id}", "retrieve_an_inbound_ach_transfer_return"],
  ["GET", "/inbound_wire_drawdown_requests", "list_inbound_wire_drawdown_requests"],
  ["GET", "/inbound_wire_drawdown_requests/{inbound_wire_drawdown_request_id}", "retrieve_an_inbound_wire_drawdown_request"],
  ["GET", "/limits", "list_limits"],
  ["POST", "/limits", "create_a_limit"],
  ["GET", "/limits/{limit_id}", "retrieve_a_limit"],
  ["PATCH", "/limits/{limit_id}", "update_a_limit"],
  ["GET", "/oauth_connections", "list_oauth_connections"],
  ["GET", "/oauth_connections/{oauth_connection_id}", "retrieve_an_oauth_connection"],
  ["GET", "/pending_transactions", "list_pending_transactions"],
  ["GET", "/pending_transactions/{pending_transaction_id}", "retrieve_a_pending_transaction"],
  ["GET", "/programs", "list_programs"],
  ["GET", "/programs/{program_id}", "retrieve_a_program"],
  ["GET", "/real_time_decisions/{real_time_decision_id}", "retrieve_a_real_time_decision"],
  ["POST", "/real_time_decisions/{real_time_decision_id}/action", "action_a_real_time_decision"],
  ["GET", "/real_time_payments_transfers", "list_real_time_payments_transfers"],
  ["POST", "/real_time_payments_transfers", "create_a_real_time_payments_transfer"],
  ["GET", "/real_time_payments_transfers/{real_time_payments_transfer_id}", "retrieve_a_real_time_payments_transfer"],
  ["GET", "/routing_numbers", "list_routing_numbers"],
  ["POST", "/simulations/account_statements", "simulate_an_account_statement_being_created"],
  ["POST", "/simulations/account_transfers/{account_transfer_id}/complete", "complete_a_sandbox_account_transfer"],
  ["POST", "/simulations/ach_transfers/{ach_transfer_id}/return", "return_a_sandbox_ach_transfer"],
  ["POST", "/simulations/ach_transfers/{ach_transfer_id}/submit", "submit_a_sandbox_ach_transfer"],
  ["POST", "/simulations/card_authorizations", "simulate_an_authorization_on_a_card"],
  ["POST", "/simulations/card_disputes/{card_dispute_id}/action", "simulates_advancing_the_state_of_a_card_dispute"],
  ["POST", "/simulations/card_refunds", "simulate_a_refund_on_a_card"],
  ["POST", "/simulations/card_settlements", "simulate_settling_a_card_authorization"],
  ["POST", "/simulations/check_deposits/{check_deposit_id}/reject", "reject_a_sandbox_check_deposit"],
  ["POST", "/simulations/check_deposits/{check_deposit_id}/return", "return_a_sandbox_check_deposit"],
  ["POST", "/simulations/check_deposits/{check_deposit_id}/submit", "submit_a_sandbox_check_deposit"],
  ["POST", "/simulations/check_transfers/{check_transfer_id}/deposit", "deposit_a_sandbox_check_transfer"],
  ["POST", "/simulations/check_transfers/{check_transfer_id}/mail", "mail_a_sandbox_check_transfer"],
  ["POST", "/simulations/check_transfers/{check_transfer_id}/return", "return_a_sandbox_check_transfer"],
  ["POST", "/simulations/digital_wallet_token_requests", "simulate_digital_wallet_provisioning_for_a_card"],
  ["POST", "/simulations/documents", "simulate_a_tax_document_being_created"],
  ["POST", "/simulations/inbound_ach_transfers", "simulate_an_ach_transfer_to_your_account"],
  ["POST", "/simulations/inbound_real_time_payments_transfers", "simulate_a_real_time_payments_transfer_to_your_account"],
  ["POST", "/simulations/inbound_wire_drawdown_requests", "simulate_an_inbound_wire_drawdown_request_being_created"],
  ["POST", "/simulations/inbound_wire_transfers", "simulate_a_wire_transfer_to_your_account"],
  ["POST", "/simulations/interest_payment", "simulate_an_interest_payment_to_your_account"],
  ["POST", "/simulations/real_time_payments_transfers/{real_time_payments_transfer_id}/complete", "complete_a_sandbox_real_time_payments_transfer"],
  ["POST", "/simulations/wire_transfers/{wire_transfer_id}/reverse", "reverse_a_sandbox_wire_transfer"],
  ["POST", "/simulations/wire_transfers/{wire_transfer_id}/submit", "submit_a_sandbox_wire_transfer"],
  ["GET", "/transactions", "list_transactions"],
  ["GET", "/transactions/{transaction_id}", "retrieve_a_transaction"],
  ["GET", "/wire_drawdown_requests", "list_wire_drawdown_requests"],
  ["POST", "/wire_drawdown_requests", "create_a_wire_drawdown_request"],
  ["GET", "/wire_drawdown_requests/{wire_drawdown_request_id}", "retrieve_a_wire_drawdown_request"],
  ["GET", "/wire_transfers", "list_wire_transfers"],
  ["POST", "/wire_transfers", "create_a_wire_transfer"],
  ["GET", "/wire_transfers/{wire_transfer_id}", "retrieve_a_wire_transfer"],
  ["POST", "/wire_transfers/{wire_transfer_id}/approve", "approve_a_wire_transfer"],
  ["POST", "/wire_transfers/{wire_transfer_id}/cancel", "cancel_a_pending_wire_transfer"],
];

export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** `list_accounts` -> `listAccounts`. */
function toMethodName(operationId: string): string {
  return operationId.replace(/_([a-z0-9])/g, (_match, char: string) => char.toUpperCase());
}

/**
 * Map positional method arguments onto the request: leading arguments fill the
 * path parameters in template order, the next one is the query (GET) or the
 * JSON body (everything else).
 */
function callOperation(client: IncreaseClient, method: HttpMethod, path: string, args: readonly unknown[]): Promise<unknown> {
  const keys = Array.from(path.matchAll(PATH_PARAM), (match) => match[1] as string);
  let pathParams: { [key: string]: string } | undefined;
  for (let index = 0; index < keys.length; index += 1) {
    pathParams = { ...pathParams, [keys[index] as string]: String(args[index]) };
  }
  const rest = args[keys.length];
  return method === "GET"
    ? client.request(method, path, pathParams, { query: rest as QueryParams | undefined })
    : client.request(method, path, pathParams, { body: rest });
}

export class IncreaseClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: HeaderMap;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.apiKey) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.apiKey)}`;
    this.defaultHeaders = headers;
  }

  /**
   * Dispatch an arbitrary OpenAPI operation. Every generated typed method and
   * every MCP tool handler funnels through this single entry point.
   */
  async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Increase request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }
}

/** Typed, per-operation surface of {@link IncreaseClient}. */
export interface IncreaseClientApi {
  listAccountNumbers(query?: QueryParams): Promise<ListPage<Resource>>;
  createAnAccountNumber(body?: Resource): Promise<Resource>;
  retrieveAnAccountNumber(accountNumberId: string): Promise<Resource>;
  updateAnAccountNumber(accountNumberId: string, body?: Resource): Promise<Resource>;
  listAccountStatements(query?: QueryParams): Promise<ListPage<Resource>>;
  retrieveAnAccountStatement(accountStatementId: string): Promise<Resource>;
  listAccountTransfers(query?: QueryParams): Promise<ListPage<AccountTransfer>>;
  createAnAccountTransfer(body?: Resource): Promise<AccountTransfer>;
  retrieveAnAccountTransfer(accountTransferId: string): Promise<AccountTransfer>;
  approveAnAccountTransfer(accountTransferId: string): Promise<AccountTransfer>;
  cancelAnAccountTransfer(accountTransferId: string): Promise<AccountTransfer>;
  listAccounts(query?: QueryParams): Promise<ListPage<Account>>;
  createAnAccount(body?: Resource): Promise<Account>;
  retrieveAnAccount(accountId: string): Promise<Account>;
  updateAnAccount(accountId: string, body?: Resource): Promise<Account>;
  closeAnAccount(accountId: string): Promise<Account>;
  listAchPrenotifications(query?: QueryParams): Promise<ListPage<Resource>>;
  createAnAchPrenotification(body?: Resource): Promise<Resource>;
  retrieveAnAchPrenotification(achPrenotificationId: string): Promise<Resource>;
  listAchTransfers(query?: QueryParams): Promise<ListPage<AchTransfer>>;
  createAnAchTransfer(body?: Resource): Promise<AchTransfer>;
  retrieveAnAchTransfer(achTransferId: string): Promise<AchTransfer>;
  approveAnAchTransfer(achTransferId: string): Promise<AchTransfer>;
  cancelAPendingAchTransfer(achTransferId: string): Promise<AchTransfer>;
  lookUpTheBalanceForAnAccount(body?: Resource): Promise<Resource>;
  listBookkeepingAccounts(query?: QueryParams): Promise<ListPage<Resource>>;
  createABookkeepingAccount(body?: Resource): Promise<Resource>;
  listBookkeepingEntries(query?: QueryParams): Promise<ListPage<Resource>>;
  createABookkeepingEntrySet(body?: Resource): Promise<Resource>;
  listCardDisputes(query?: QueryParams): Promise<ListPage<Resource>>;
  createACardDispute(body?: Resource): Promise<Resource>;
  retrieveACardDispute(cardDisputeId: string): Promise<Resource>;
  listCardProfiles(query?: QueryParams): Promise<ListPage<Resource>>;
  createACardProfile(body?: Resource): Promise<Resource>;
  retrieveACardProfile(cardProfileId: string): Promise<Resource>;
  listCards(query?: QueryParams): Promise<ListPage<Card>>;
  createACard(body?: Resource): Promise<Card>;
  retrieveACard(cardId: string): Promise<Card>;
  updateACard(cardId: string, body?: Resource): Promise<Card>;
  retrieveSensitiveDetailsForACard(cardId: string): Promise<Resource>;
  listCheckDeposits(query?: QueryParams): Promise<ListPage<Resource>>;
  createACheckDeposit(body?: Resource): Promise<Resource>;
  retrieveACheckDeposit(checkDepositId: string): Promise<Resource>;
  listCheckTransfers(query?: QueryParams): Promise<ListPage<Resource>>;
  createACheckTransfer(body?: Resource): Promise<Resource>;
  retrieveACheckTransfer(checkTransferId: string): Promise<Resource>;
  approveACheckTransfer(checkTransferId: string): Promise<Resource>;
  cancelAPendingCheckTransfer(checkTransferId: string): Promise<Resource>;
  requestAStopPaymentOnACheckTransfer(checkTransferId: string): Promise<Resource>;
  listDeclinedTransactions(query?: QueryParams): Promise<ListPage<Resource>>;
  retrieveADeclinedTransaction(declinedTransactionId: string): Promise<Resource>;
  listDigitalWalletTokens(query?: QueryParams): Promise<ListPage<Resource>>;
  retrieveADigitalWalletToken(digitalWalletTokenId: string): Promise<Resource>;
  listDocuments(query?: QueryParams): Promise<ListPage<Resource>>;
  retrieveADocument(documentId: string): Promise<Resource>;
  listEntities(query?: QueryParams): Promise<ListPage<Resource>>;
  createAnEntity(body?: Resource): Promise<Resource>;
  retrieveAnEntity(entityId: string): Promise<Resource>;
  createASupplementalDocumentForAnEntity(entityId: string, body?: Resource): Promise<Resource>;
  listEventSubscriptions(query?: QueryParams): Promise<ListPage<Resource>>;
  createAnEventSubscription(body?: Resource): Promise<Resource>;
  retrieveAnEventSubscription(eventSubscriptionId: string): Promise<Resource>;
  updateAnEventSubscription(eventSubscriptionId: string, body?: Resource): Promise<Resource>;
  listEvents(query?: QueryParams): Promise<ListPage<Resource>>;
  retrieveAnEvent(eventId: string): Promise<Resource>;
  listExports(query?: QueryParams): Promise<ListPage<Resource>>;
  createAnExport(body?: Resource): Promise<Resource>;
  retrieveAnExport(exportId: string): Promise<Resource>;
  listExternalAccounts(query?: QueryParams): Promise<ListPage<Resource>>;
  createAnExternalAccount(body?: Resource): Promise<Resource>;
  retrieveAnExternalAccount(externalAccountId: string): Promise<Resource>;
  updateAnExternalAccount(externalAccountId: string, body?: Resource): Promise<Resource>;
  listFiles(query?: QueryParams): Promise<ListPage<Resource>>;
  createAFile(body?: Resource): Promise<Resource>;
  retrieveAFile(fileId: string): Promise<Resource>;
  retrieveGroupDetails(): Promise<Resource>;
  listInboundAchTransferReturns(query?: QueryParams): Promise<ListPage<Resource>>;
  createAnAchReturn(body?: Resource): Promise<Resource>;
  retrieveAnInboundAchTransferReturn(inboundAchTransferReturnId: string): Promise<Resource>;
  listInboundWireDrawdownRequests(query?: QueryParams): Promise<ListPage<Resource>>;
  retrieveAnInboundWireDrawdownRequest(inboundWireDrawdownRequestId: string): Promise<Resource>;
  listLimits(query?: QueryParams): Promise<ListPage<Resource>>;
  createALimit(body?: Resource): Promise<Resource>;
  retrieveALimit(limitId: string): Promise<Resource>;
  updateALimit(limitId: string, body?: Resource): Promise<Resource>;
  listOauthConnections(query?: QueryParams): Promise<ListPage<Resource>>;
  retrieveAnOauthConnection(oauthConnectionId: string): Promise<Resource>;
  listPendingTransactions(query?: QueryParams): Promise<ListPage<Resource>>;
  retrieveAPendingTransaction(pendingTransactionId: string): Promise<Resource>;
  listPrograms(query?: QueryParams): Promise<ListPage<Resource>>;
  retrieveAProgram(programId: string): Promise<Resource>;
  retrieveARealTimeDecision(realTimeDecisionId: string): Promise<Resource>;
  actionARealTimeDecision(realTimeDecisionId: string, body?: Resource): Promise<Resource>;
  listRealTimePaymentsTransfers(query?: QueryParams): Promise<ListPage<Resource>>;
  createARealTimePaymentsTransfer(body?: Resource): Promise<Resource>;
  retrieveARealTimePaymentsTransfer(realTimePaymentsTransferId: string): Promise<Resource>;
  listRoutingNumbers(query?: QueryParams): Promise<ListPage<Resource>>;
  simulateAnAccountStatementBeingCreated(body?: Resource): Promise<Resource>;
  completeASandboxAccountTransfer(accountTransferId: string): Promise<AccountTransfer>;
  returnASandboxAchTransfer(achTransferId: string, body?: Resource): Promise<AchTransfer>;
  submitASandboxAchTransfer(achTransferId: string): Promise<AchTransfer>;
  simulateAnAuthorizationOnACard(body?: Resource): Promise<Resource>;
  simulatesAdvancingTheStateOfACardDispute(cardDisputeId: string, body?: Resource): Promise<Resource>;
  simulateARefundOnACard(body?: Resource): Promise<Transaction>;
  simulateSettlingACardAuthorization(body?: Resource): Promise<Transaction>;
  rejectASandboxCheckDeposit(checkDepositId: string): Promise<Resource>;
  returnASandboxCheckDeposit(checkDepositId: string): Promise<Resource>;
  submitASandboxCheckDeposit(checkDepositId: string): Promise<Resource>;
  depositASandboxCheckTransfer(checkTransferId: string): Promise<Resource>;
  mailASandboxCheckTransfer(checkTransferId: string): Promise<Resource>;
  returnASandboxCheckTransfer(checkTransferId: string, body?: Resource): Promise<Resource>;
  simulateDigitalWalletProvisioningForACard(body?: Resource): Promise<Resource>;
  simulateATaxDocumentBeingCreated(body?: Resource): Promise<Resource>;
  simulateAnAchTransferToYourAccount(body?: Resource): Promise<Resource>;
  simulateARealTimePaymentsTransferToYourAccount(body?: Resource): Promise<Resource>;
  simulateAnInboundWireDrawdownRequestBeingCreated(body?: Resource): Promise<Resource>;
  simulateAWireTransferToYourAccount(body?: Resource): Promise<Resource>;
  simulateAnInterestPaymentToYourAccount(body?: Resource): Promise<Resource>;
  completeASandboxRealTimePaymentsTransfer(realTimePaymentsTransferId: string, body?: Resource): Promise<Resource>;
  reverseASandboxWireTransfer(wireTransferId: string): Promise<WireTransfer>;
  submitASandboxWireTransfer(wireTransferId: string): Promise<WireTransfer>;
  listTransactions(query?: QueryParams): Promise<ListPage<Transaction>>;
  retrieveATransaction(transactionId: string): Promise<Transaction>;
  listWireDrawdownRequests(query?: QueryParams): Promise<ListPage<Resource>>;
  createAWireDrawdownRequest(body?: Resource): Promise<Resource>;
  retrieveAWireDrawdownRequest(wireDrawdownRequestId: string): Promise<Resource>;
  listWireTransfers(query?: QueryParams): Promise<ListPage<WireTransfer>>;
  createAWireTransfer(body?: Resource): Promise<WireTransfer>;
  retrieveAWireTransfer(wireTransferId: string): Promise<WireTransfer>;
  approveAWireTransfer(wireTransferId: string): Promise<WireTransfer>;
  cancelAPendingWireTransfer(wireTransferId: string): Promise<WireTransfer>;
}

export interface IncreaseClient extends IncreaseClientApi {}

const dispatch = IncreaseClient.prototype as unknown as {
  [name: string]: (...args: unknown[]) => Promise<unknown>;
};

for (const [method, path, operationId] of ROUTES) {
  dispatch[toMethodName(operationId)] = function (this: IncreaseClient, ...args: unknown[]): Promise<unknown> {
    return callOperation(this, method, path, args);
  };
}

export function createClient(config: ClientConfig = {}): IncreaseClient {
  return new IncreaseClient(config);
}
