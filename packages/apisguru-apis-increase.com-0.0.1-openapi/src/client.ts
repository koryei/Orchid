/**
 * Zero-dependency TypeScript SDK for the Increase API (v0.0.1).
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `Headers`,
 * `AbortController`) so it runs unchanged in browsers, Bun, Deno and Node 18+.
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
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/account_numbers", operationId: "list_account_numbers" },
  { method: "POST", path: "/account_numbers", operationId: "create_an_account_number" },
  { method: "GET", path: "/account_numbers/{account_number_id}", operationId: "retrieve_an_account_number" },
  { method: "PATCH", path: "/account_numbers/{account_number_id}", operationId: "update_an_account_number" },
  { method: "GET", path: "/account_statements", operationId: "list_account_statements" },
  { method: "GET", path: "/account_statements/{account_statement_id}", operationId: "retrieve_an_account_statement" },
  { method: "GET", path: "/account_transfers", operationId: "list_account_transfers" },
  { method: "POST", path: "/account_transfers", operationId: "create_an_account_transfer" },
  { method: "GET", path: "/account_transfers/{account_transfer_id}", operationId: "retrieve_an_account_transfer" },
  { method: "POST", path: "/account_transfers/{account_transfer_id}/approve", operationId: "approve_an_account_transfer" },
  { method: "POST", path: "/account_transfers/{account_transfer_id}/cancel", operationId: "cancel_an_account_transfer" },
  { method: "GET", path: "/accounts", operationId: "list_accounts" },
  { method: "POST", path: "/accounts", operationId: "create_an_account" },
  { method: "GET", path: "/accounts/{account_id}", operationId: "retrieve_an_account" },
  { method: "PATCH", path: "/accounts/{account_id}", operationId: "update_an_account" },
  { method: "POST", path: "/accounts/{account_id}/close", operationId: "close_an_account" },
  { method: "GET", path: "/ach_prenotifications", operationId: "list_ach_prenotifications" },
  { method: "POST", path: "/ach_prenotifications", operationId: "create_an_ach_prenotification" },
  { method: "GET", path: "/ach_prenotifications/{ach_prenotification_id}", operationId: "retrieve_an_ach_prenotification" },
  { method: "GET", path: "/ach_transfers", operationId: "list_ach_transfers" },
  { method: "POST", path: "/ach_transfers", operationId: "create_an_ach_transfer" },
  { method: "GET", path: "/ach_transfers/{ach_transfer_id}", operationId: "retrieve_an_ach_transfer" },
  { method: "POST", path: "/ach_transfers/{ach_transfer_id}/approve", operationId: "approve_an_ach_transfer" },
  { method: "POST", path: "/ach_transfers/{ach_transfer_id}/cancel", operationId: "cancel_a_pending_ach_transfer" },
  { method: "POST", path: "/balance_lookups", operationId: "look_up_the_balance_for_an_account" },
  { method: "GET", path: "/bookkeeping_accounts", operationId: "list_bookkeeping_accounts" },
  { method: "POST", path: "/bookkeeping_accounts", operationId: "create_a_bookkeeping_account" },
  { method: "GET", path: "/bookkeeping_entries", operationId: "list_bookkeeping_entries" },
  { method: "POST", path: "/bookkeeping_entry_sets", operationId: "create_a_bookkeeping_entry_set" },
  { method: "GET", path: "/card_disputes", operationId: "list_card_disputes" },
  { method: "POST", path: "/card_disputes", operationId: "create_a_card_dispute" },
  { method: "GET", path: "/card_disputes/{card_dispute_id}", operationId: "retrieve_a_card_dispute" },
  { method: "GET", path: "/card_profiles", operationId: "list_card_profiles" },
  { method: "POST", path: "/card_profiles", operationId: "create_a_card_profile" },
  { method: "GET", path: "/card_profiles/{card_profile_id}", operationId: "retrieve_a_card_profile" },
  { method: "GET", path: "/cards", operationId: "list_cards" },
  { method: "POST", path: "/cards", operationId: "create_a_card" },
  { method: "GET", path: "/cards/{card_id}", operationId: "retrieve_a_card" },
  { method: "PATCH", path: "/cards/{card_id}", operationId: "update_a_card" },
  { method: "GET", path: "/cards/{card_id}/details", operationId: "retrieve_sensitive_details_for_a_card" },
  { method: "GET", path: "/check_deposits", operationId: "list_check_deposits" },
  { method: "POST", path: "/check_deposits", operationId: "create_a_check_deposit" },
  { method: "GET", path: "/check_deposits/{check_deposit_id}", operationId: "retrieve_a_check_deposit" },
  { method: "GET", path: "/check_transfers", operationId: "list_check_transfers" },
  { method: "POST", path: "/check_transfers", operationId: "create_a_check_transfer" },
  { method: "GET", path: "/check_transfers/{check_transfer_id}", operationId: "retrieve_a_check_transfer" },
  { method: "POST", path: "/check_transfers/{check_transfer_id}/approve", operationId: "approve_a_check_transfer" },
  { method: "POST", path: "/check_transfers/{check_transfer_id}/cancel", operationId: "cancel_a_pending_check_transfer" },
  { method: "POST", path: "/check_transfers/{check_transfer_id}/stop_payment", operationId: "request_a_stop_payment_on_a_check_transfer" },
  { method: "GET", path: "/declined_transactions", operationId: "list_declined_transactions" },
  { method: "GET", path: "/declined_transactions/{declined_transaction_id}", operationId: "retrieve_a_declined_transaction" },
  { method: "GET", path: "/digital_wallet_tokens", operationId: "list_digital_wallet_tokens" },
  { method: "GET", path: "/digital_wallet_tokens/{digital_wallet_token_id}", operationId: "retrieve_a_digital_wallet_token" },
  { method: "GET", path: "/documents", operationId: "list_documents" },
  { method: "GET", path: "/documents/{document_id}", operationId: "retrieve_a_document" },
  { method: "GET", path: "/entities", operationId: "list_entities" },
  { method: "POST", path: "/entities", operationId: "create_an_entity" },
  { method: "GET", path: "/entities/{entity_id}", operationId: "retrieve_an_entity" },
  { method: "POST", path: "/entities/{entity_id}/supplemental_documents", operationId: "create_a_supplemental_document_for_an_entity" },
  { method: "GET", path: "/event_subscriptions", operationId: "list_event_subscriptions" },
  { method: "POST", path: "/event_subscriptions", operationId: "create_an_event_subscription" },
  { method: "GET", path: "/event_subscriptions/{event_subscription_id}", operationId: "retrieve_an_event_subscription" },
  { method: "PATCH", path: "/event_subscriptions/{event_subscription_id}", operationId: "update_an_event_subscription" },
  { method: "GET", path: "/events", operationId: "list_events" },
  { method: "GET", path: "/events/{event_id}", operationId: "retrieve_an_event" },
  { method: "GET", path: "/exports", operationId: "list_exports" },
  { method: "POST", path: "/exports", operationId: "create_an_export" },
  { method: "GET", path: "/exports/{export_id}", operationId: "retrieve_an_export" },
  { method: "GET", path: "/external_accounts", operationId: "list_external_accounts" },
  { method: "POST", path: "/external_accounts", operationId: "create_an_external_account" },
  { method: "GET", path: "/external_accounts/{external_account_id}", operationId: "retrieve_an_external_account" },
  { method: "PATCH", path: "/external_accounts/{external_account_id}", operationId: "update_an_external_account" },
  { method: "GET", path: "/files", operationId: "list_files" },
  { method: "POST", path: "/files", operationId: "create_a_file" },
  { method: "GET", path: "/files/{file_id}", operationId: "retrieve_a_file" },
  { method: "GET", path: "/groups/current", operationId: "retrieve_group_details" },
  { method: "GET", path: "/inbound_ach_transfer_returns", operationId: "list_inbound_ach_transfer_returns" },
  { method: "POST", path: "/inbound_ach_transfer_returns", operationId: "create_an_ach_return" },
  { method: "GET", path: "/inbound_ach_transfer_returns/{inbound_ach_transfer_return_id}", operationId: "retrieve_an_inbound_ach_transfer_return" },
  { method: "GET", path: "/inbound_wire_drawdown_requests", operationId: "list_inbound_wire_drawdown_requests" },
  { method: "GET", path: "/inbound_wire_drawdown_requests/{inbound_wire_drawdown_request_id}", operationId: "retrieve_an_inbound_wire_drawdown_request" },
  { method: "GET", path: "/limits", operationId: "list_limits" },
  { method: "POST", path: "/limits", operationId: "create_a_limit" },
  { method: "GET", path: "/limits/{limit_id}", operationId: "retrieve_a_limit" },
  { method: "PATCH", path: "/limits/{limit_id}", operationId: "update_a_limit" },
  { method: "GET", path: "/oauth_connections", operationId: "list_oauth_connections" },
  { method: "GET", path: "/oauth_connections/{oauth_connection_id}", operationId: "retrieve_an_oauth_connection" },
  { method: "GET", path: "/pending_transactions", operationId: "list_pending_transactions" },
  { method: "GET", path: "/pending_transactions/{pending_transaction_id}", operationId: "retrieve_a_pending_transaction" },
  { method: "GET", path: "/programs", operationId: "list_programs" },
  { method: "GET", path: "/programs/{program_id}", operationId: "retrieve_a_program" },
  { method: "GET", path: "/real_time_decisions/{real_time_decision_id}", operationId: "retrieve_a_real_time_decision" },
  { method: "POST", path: "/real_time_decisions/{real_time_decision_id}/action", operationId: "action_a_real_time_decision" },
  { method: "GET", path: "/real_time_payments_transfers", operationId: "list_real_time_payments_transfers" },
  { method: "POST", path: "/real_time_payments_transfers", operationId: "create_a_real_time_payments_transfer" },
  { method: "GET", path: "/real_time_payments_transfers/{real_time_payments_transfer_id}", operationId: "retrieve_a_real_time_payments_transfer" },
  { method: "GET", path: "/routing_numbers", operationId: "list_routing_numbers" },
  { method: "POST", path: "/simulations/account_statements", operationId: "simulate_an_account_statement_being_created" },
  { method: "POST", path: "/simulations/account_transfers/{account_transfer_id}/complete", operationId: "complete_a_sandbox_account_transfer" },
  { method: "POST", path: "/simulations/ach_transfers/{ach_transfer_id}/return", operationId: "return_a_sandbox_ach_transfer" },
  { method: "POST", path: "/simulations/ach_transfers/{ach_transfer_id}/submit", operationId: "submit_a_sandbox_ach_transfer" },
  { method: "POST", path: "/simulations/card_authorizations", operationId: "simulate_an_authorization_on_a_card" },
  { method: "POST", path: "/simulations/card_disputes/{card_dispute_id}/action", operationId: "simulates_advancing_the_state_of_a_card_dispute" },
  { method: "POST", path: "/simulations/card_refunds", operationId: "simulate_a_refund_on_a_card" },
  { method: "POST", path: "/simulations/card_settlements", operationId: "simulate_settling_a_card_authorization" },
  { method: "POST", path: "/simulations/check_deposits/{check_deposit_id}/reject", operationId: "reject_a_sandbox_check_deposit" },
  { method: "POST", path: "/simulations/check_deposits/{check_deposit_id}/return", operationId: "return_a_sandbox_check_deposit" },
  { method: "POST", path: "/simulations/check_deposits/{check_deposit_id}/submit", operationId: "submit_a_sandbox_check_deposit" },
  { method: "POST", path: "/simulations/check_transfers/{check_transfer_id}/deposit", operationId: "deposit_a_sandbox_check_transfer" },
  { method: "POST", path: "/simulations/check_transfers/{check_transfer_id}/mail", operationId: "mail_a_sandbox_check_transfer" },
  { method: "POST", path: "/simulations/check_transfers/{check_transfer_id}/return", operationId: "return_a_sandbox_check_transfer" },
  { method: "POST", path: "/simulations/digital_wallet_token_requests", operationId: "simulate_digital_wallet_provisioning_for_a_card" },
  { method: "POST", path: "/simulations/documents", operationId: "simulate_a_tax_document_being_created" },
  { method: "POST", path: "/simulations/inbound_ach_transfers", operationId: "simulate_an_ach_transfer_to_your_account" },
  { method: "POST", path: "/simulations/inbound_real_time_payments_transfers", operationId: "simulate_a_real_time_payments_transfer_to_your_account" },
  { method: "POST", path: "/simulations/inbound_wire_drawdown_requests", operationId: "simulate_an_inbound_wire_drawdown_request_being_created" },
  { method: "POST", path: "/simulations/inbound_wire_transfers", operationId: "simulate_a_wire_transfer_to_your_account" },
  { method: "POST", path: "/simulations/interest_payment", operationId: "simulate_an_interest_payment_to_your_account" },
  { method: "POST", path: "/simulations/real_time_payments_transfers/{real_time_payments_transfer_id}/complete", operationId: "complete_a_sandbox_real_time_payments_transfer" },
  { method: "POST", path: "/simulations/wire_transfers/{wire_transfer_id}/reverse", operationId: "reverse_a_sandbox_wire_transfer" },
  { method: "POST", path: "/simulations/wire_transfers/{wire_transfer_id}/submit", operationId: "submit_a_sandbox_wire_transfer" },
  { method: "GET", path: "/transactions", operationId: "list_transactions" },
  { method: "GET", path: "/transactions/{transaction_id}", operationId: "retrieve_a_transaction" },
  { method: "GET", path: "/wire_drawdown_requests", operationId: "list_wire_drawdown_requests" },
  { method: "POST", path: "/wire_drawdown_requests", operationId: "create_a_wire_drawdown_request" },
  { method: "GET", path: "/wire_drawdown_requests/{wire_drawdown_request_id}", operationId: "retrieve_a_wire_drawdown_request" },
  { method: "GET", path: "/wire_transfers", operationId: "list_wire_transfers" },
  { method: "POST", path: "/wire_transfers", operationId: "create_a_wire_transfer" },
  { method: "GET", path: "/wire_transfers/{wire_transfer_id}", operationId: "retrieve_a_wire_transfer" },
  { method: "POST", path: "/wire_transfers/{wire_transfer_id}/approve", operationId: "approve_a_wire_transfer" },
  { method: "POST", path: "/wire_transfers/{wire_transfer_id}/cancel", operationId: "cancel_a_pending_wire_transfer" },
];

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

  listAccountNumbers(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/account_numbers", undefined, { query });
  }

  createAnAccountNumber(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/account_numbers", undefined, { body });
  }

  retrieveAnAccountNumber(accountNumberId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/account_numbers/{account_number_id}", { account_number_id: accountNumberId });
  }

  updateAnAccountNumber(accountNumberId: string, body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("PATCH", "/account_numbers/{account_number_id}", { account_number_id: accountNumberId }, { body });
  }

  listAccountStatements(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/account_statements", undefined, { query });
  }

  retrieveAnAccountStatement(accountStatementId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/account_statements/{account_statement_id}", { account_statement_id: accountStatementId });
  }

  listAccountTransfers(query: QueryParams = {}): Promise<ListPage<AccountTransfer>> {
    return this.request<ListPage<AccountTransfer>>("GET", "/account_transfers", undefined, { query });
  }

  createAnAccountTransfer(body: Resource = {}): Promise<AccountTransfer> {
    return this.request<AccountTransfer>("POST", "/account_transfers", undefined, { body });
  }

  retrieveAnAccountTransfer(accountTransferId: string): Promise<AccountTransfer> {
    return this.request<AccountTransfer>("GET", "/account_transfers/{account_transfer_id}", { account_transfer_id: accountTransferId });
  }

  approveAnAccountTransfer(accountTransferId: string): Promise<AccountTransfer> {
    return this.request<AccountTransfer>("POST", "/account_transfers/{account_transfer_id}/approve", { account_transfer_id: accountTransferId });
  }

  cancelAnAccountTransfer(accountTransferId: string): Promise<AccountTransfer> {
    return this.request<AccountTransfer>("POST", "/account_transfers/{account_transfer_id}/cancel", { account_transfer_id: accountTransferId });
  }

  listAccounts(query: QueryParams = {}): Promise<ListPage<Account>> {
    return this.request<ListPage<Account>>("GET", "/accounts", undefined, { query });
  }

  createAnAccount(body: Resource = {}): Promise<Account> {
    return this.request<Account>("POST", "/accounts", undefined, { body });
  }

  retrieveAnAccount(accountId: string): Promise<Account> {
    return this.request<Account>("GET", "/accounts/{account_id}", { account_id: accountId });
  }

  updateAnAccount(accountId: string, body: Resource = {}): Promise<Account> {
    return this.request<Account>("PATCH", "/accounts/{account_id}", { account_id: accountId }, { body });
  }

  closeAnAccount(accountId: string): Promise<Account> {
    return this.request<Account>("POST", "/accounts/{account_id}/close", { account_id: accountId });
  }

  listAchPrenotifications(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/ach_prenotifications", undefined, { query });
  }

  createAnAchPrenotification(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/ach_prenotifications", undefined, { body });
  }

  retrieveAnAchPrenotification(achPrenotificationId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/ach_prenotifications/{ach_prenotification_id}", { ach_prenotification_id: achPrenotificationId });
  }

  listAchTransfers(query: QueryParams = {}): Promise<ListPage<AchTransfer>> {
    return this.request<ListPage<AchTransfer>>("GET", "/ach_transfers", undefined, { query });
  }

  createAnAchTransfer(body: Resource = {}): Promise<AchTransfer> {
    return this.request<AchTransfer>("POST", "/ach_transfers", undefined, { body });
  }

  retrieveAnAchTransfer(achTransferId: string): Promise<AchTransfer> {
    return this.request<AchTransfer>("GET", "/ach_transfers/{ach_transfer_id}", { ach_transfer_id: achTransferId });
  }

  approveAnAchTransfer(achTransferId: string): Promise<AchTransfer> {
    return this.request<AchTransfer>("POST", "/ach_transfers/{ach_transfer_id}/approve", { ach_transfer_id: achTransferId });
  }

  cancelAPendingAchTransfer(achTransferId: string): Promise<AchTransfer> {
    return this.request<AchTransfer>("POST", "/ach_transfers/{ach_transfer_id}/cancel", { ach_transfer_id: achTransferId });
  }

  lookUpTheBalanceForAnAccount(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/balance_lookups", undefined, { body });
  }

  listBookkeepingAccounts(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/bookkeeping_accounts", undefined, { query });
  }

  createABookkeepingAccount(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/bookkeeping_accounts", undefined, { body });
  }

  listBookkeepingEntries(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/bookkeeping_entries", undefined, { query });
  }

  createABookkeepingEntrySet(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/bookkeeping_entry_sets", undefined, { body });
  }

  listCardDisputes(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/card_disputes", undefined, { query });
  }

  createACardDispute(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/card_disputes", undefined, { body });
  }

  retrieveACardDispute(cardDisputeId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/card_disputes/{card_dispute_id}", { card_dispute_id: cardDisputeId });
  }

  listCardProfiles(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/card_profiles", undefined, { query });
  }

  createACardProfile(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/card_profiles", undefined, { body });
  }

  retrieveACardProfile(cardProfileId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/card_profiles/{card_profile_id}", { card_profile_id: cardProfileId });
  }

  listCards(query: QueryParams = {}): Promise<ListPage<Card>> {
    return this.request<ListPage<Card>>("GET", "/cards", undefined, { query });
  }

  createACard(body: Resource = {}): Promise<Card> {
    return this.request<Card>("POST", "/cards", undefined, { body });
  }

  retrieveACard(cardId: string): Promise<Card> {
    return this.request<Card>("GET", "/cards/{card_id}", { card_id: cardId });
  }

  updateACard(cardId: string, body: Resource = {}): Promise<Card> {
    return this.request<Card>("PATCH", "/cards/{card_id}", { card_id: cardId }, { body });
  }

  retrieveSensitiveDetailsForACard(cardId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/cards/{card_id}/details", { card_id: cardId });
  }

  listCheckDeposits(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/check_deposits", undefined, { query });
  }

  createACheckDeposit(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/check_deposits", undefined, { body });
  }

  retrieveACheckDeposit(checkDepositId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/check_deposits/{check_deposit_id}", { check_deposit_id: checkDepositId });
  }

  listCheckTransfers(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/check_transfers", undefined, { query });
  }

  createACheckTransfer(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/check_transfers", undefined, { body });
  }

  retrieveACheckTransfer(checkTransferId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/check_transfers/{check_transfer_id}", { check_transfer_id: checkTransferId });
  }

  approveACheckTransfer(checkTransferId: string): Promise<Resource> {
    return this.request<Resource>("POST", "/check_transfers/{check_transfer_id}/approve", { check_transfer_id: checkTransferId });
  }

  cancelAPendingCheckTransfer(checkTransferId: string): Promise<Resource> {
    return this.request<Resource>("POST", "/check_transfers/{check_transfer_id}/cancel", { check_transfer_id: checkTransferId });
  }

  requestAStopPaymentOnACheckTransfer(checkTransferId: string): Promise<Resource> {
    return this.request<Resource>("POST", "/check_transfers/{check_transfer_id}/stop_payment", { check_transfer_id: checkTransferId });
  }

  listDeclinedTransactions(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/declined_transactions", undefined, { query });
  }

  retrieveADeclinedTransaction(declinedTransactionId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/declined_transactions/{declined_transaction_id}", { declined_transaction_id: declinedTransactionId });
  }

  listDigitalWalletTokens(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/digital_wallet_tokens", undefined, { query });
  }

  retrieveADigitalWalletToken(digitalWalletTokenId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/digital_wallet_tokens/{digital_wallet_token_id}", { digital_wallet_token_id: digitalWalletTokenId });
  }

  listDocuments(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/documents", undefined, { query });
  }

  retrieveADocument(documentId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/documents/{document_id}", { document_id: documentId });
  }

  listEntities(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/entities", undefined, { query });
  }

  createAnEntity(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/entities", undefined, { body });
  }

  retrieveAnEntity(entityId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/entities/{entity_id}", { entity_id: entityId });
  }

  createASupplementalDocumentForAnEntity(entityId: string, body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/entities/{entity_id}/supplemental_documents", { entity_id: entityId }, { body });
  }

  listEventSubscriptions(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/event_subscriptions", undefined, { query });
  }

  createAnEventSubscription(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/event_subscriptions", undefined, { body });
  }

  retrieveAnEventSubscription(eventSubscriptionId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/event_subscriptions/{event_subscription_id}", { event_subscription_id: eventSubscriptionId });
  }

  updateAnEventSubscription(eventSubscriptionId: string, body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("PATCH", "/event_subscriptions/{event_subscription_id}", { event_subscription_id: eventSubscriptionId }, { body });
  }

  listEvents(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/events", undefined, { query });
  }

  retrieveAnEvent(eventId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/events/{event_id}", { event_id: eventId });
  }

  listExports(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/exports", undefined, { query });
  }

  createAnExport(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/exports", undefined, { body });
  }

  retrieveAnExport(exportId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/exports/{export_id}", { export_id: exportId });
  }

  listExternalAccounts(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/external_accounts", undefined, { query });
  }

  createAnExternalAccount(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/external_accounts", undefined, { body });
  }

  retrieveAnExternalAccount(externalAccountId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/external_accounts/{external_account_id}", { external_account_id: externalAccountId });
  }

  updateAnExternalAccount(externalAccountId: string, body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("PATCH", "/external_accounts/{external_account_id}", { external_account_id: externalAccountId }, { body });
  }

  listFiles(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/files", undefined, { query });
  }

  createAFile(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/files", undefined, { body });
  }

  retrieveAFile(fileId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/files/{file_id}", { file_id: fileId });
  }

  retrieveGroupDetails(): Promise<Resource> {
    return this.request<Resource>("GET", "/groups/current");
  }

  listInboundAchTransferReturns(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/inbound_ach_transfer_returns", undefined, { query });
  }

  createAnAchReturn(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/inbound_ach_transfer_returns", undefined, { body });
  }

  retrieveAnInboundAchTransferReturn(inboundAchTransferReturnId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/inbound_ach_transfer_returns/{inbound_ach_transfer_return_id}", { inbound_ach_transfer_return_id: inboundAchTransferReturnId });
  }

  listInboundWireDrawdownRequests(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/inbound_wire_drawdown_requests", undefined, { query });
  }

  retrieveAnInboundWireDrawdownRequest(inboundWireDrawdownRequestId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/inbound_wire_drawdown_requests/{inbound_wire_drawdown_request_id}", { inbound_wire_drawdown_request_id: inboundWireDrawdownRequestId });
  }

  listLimits(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/limits", undefined, { query });
  }

  createALimit(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/limits", undefined, { body });
  }

  retrieveALimit(limitId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/limits/{limit_id}", { limit_id: limitId });
  }

  updateALimit(limitId: string, body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("PATCH", "/limits/{limit_id}", { limit_id: limitId }, { body });
  }

  listOauthConnections(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/oauth_connections", undefined, { query });
  }

  retrieveAnOauthConnection(oauthConnectionId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/oauth_connections/{oauth_connection_id}", { oauth_connection_id: oauthConnectionId });
  }

  listPendingTransactions(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/pending_transactions", undefined, { query });
  }

  retrieveAPendingTransaction(pendingTransactionId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/pending_transactions/{pending_transaction_id}", { pending_transaction_id: pendingTransactionId });
  }

  listPrograms(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/programs", undefined, { query });
  }

  retrieveAProgram(programId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/programs/{program_id}", { program_id: programId });
  }

  retrieveARealTimeDecision(realTimeDecisionId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/real_time_decisions/{real_time_decision_id}", { real_time_decision_id: realTimeDecisionId });
  }

  actionARealTimeDecision(realTimeDecisionId: string, body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/real_time_decisions/{real_time_decision_id}/action", { real_time_decision_id: realTimeDecisionId }, { body });
  }

  listRealTimePaymentsTransfers(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/real_time_payments_transfers", undefined, { query });
  }

  createARealTimePaymentsTransfer(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/real_time_payments_transfers", undefined, { body });
  }

  retrieveARealTimePaymentsTransfer(realTimePaymentsTransferId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/real_time_payments_transfers/{real_time_payments_transfer_id}", { real_time_payments_transfer_id: realTimePaymentsTransferId });
  }

  listRoutingNumbers(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/routing_numbers", undefined, { query });
  }

  simulateAnAccountStatementBeingCreated(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/account_statements", undefined, { body });
  }

  completeASandboxAccountTransfer(accountTransferId: string): Promise<AccountTransfer> {
    return this.request<AccountTransfer>("POST", "/simulations/account_transfers/{account_transfer_id}/complete", { account_transfer_id: accountTransferId });
  }

  returnASandboxAchTransfer(achTransferId: string, body: Resource = {}): Promise<AchTransfer> {
    return this.request<AchTransfer>("POST", "/simulations/ach_transfers/{ach_transfer_id}/return", { ach_transfer_id: achTransferId }, { body });
  }

  submitASandboxAchTransfer(achTransferId: string): Promise<AchTransfer> {
    return this.request<AchTransfer>("POST", "/simulations/ach_transfers/{ach_transfer_id}/submit", { ach_transfer_id: achTransferId });
  }

  simulateAnAuthorizationOnACard(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/card_authorizations", undefined, { body });
  }

  simulatesAdvancingTheStateOfACardDispute(cardDisputeId: string, body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/card_disputes/{card_dispute_id}/action", { card_dispute_id: cardDisputeId }, { body });
  }

  simulateARefundOnACard(body: Resource = {}): Promise<Transaction> {
    return this.request<Transaction>("POST", "/simulations/card_refunds", undefined, { body });
  }

  simulateSettlingACardAuthorization(body: Resource = {}): Promise<Transaction> {
    return this.request<Transaction>("POST", "/simulations/card_settlements", undefined, { body });
  }

  rejectASandboxCheckDeposit(checkDepositId: string): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/check_deposits/{check_deposit_id}/reject", { check_deposit_id: checkDepositId });
  }

  returnASandboxCheckDeposit(checkDepositId: string): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/check_deposits/{check_deposit_id}/return", { check_deposit_id: checkDepositId });
  }

  submitASandboxCheckDeposit(checkDepositId: string): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/check_deposits/{check_deposit_id}/submit", { check_deposit_id: checkDepositId });
  }

  depositASandboxCheckTransfer(checkTransferId: string): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/check_transfers/{check_transfer_id}/deposit", { check_transfer_id: checkTransferId });
  }

  mailASandboxCheckTransfer(checkTransferId: string): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/check_transfers/{check_transfer_id}/mail", { check_transfer_id: checkTransferId });
  }

  returnASandboxCheckTransfer(checkTransferId: string, body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/check_transfers/{check_transfer_id}/return", { check_transfer_id: checkTransferId }, { body });
  }

  simulateDigitalWalletProvisioningForACard(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/digital_wallet_token_requests", undefined, { body });
  }

  simulateATaxDocumentBeingCreated(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/documents", undefined, { body });
  }

  simulateAnAchTransferToYourAccount(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/inbound_ach_transfers", undefined, { body });
  }

  simulateARealTimePaymentsTransferToYourAccount(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/inbound_real_time_payments_transfers", undefined, { body });
  }

  simulateAnInboundWireDrawdownRequestBeingCreated(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/inbound_wire_drawdown_requests", undefined, { body });
  }

  simulateAWireTransferToYourAccount(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/inbound_wire_transfers", undefined, { body });
  }

  simulateAnInterestPaymentToYourAccount(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/interest_payment", undefined, { body });
  }

  completeASandboxRealTimePaymentsTransfer(realTimePaymentsTransferId: string, body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/simulations/real_time_payments_transfers/{real_time_payments_transfer_id}/complete", { real_time_payments_transfer_id: realTimePaymentsTransferId }, { body });
  }

  reverseASandboxWireTransfer(wireTransferId: string): Promise<WireTransfer> {
    return this.request<WireTransfer>("POST", "/simulations/wire_transfers/{wire_transfer_id}/reverse", { wire_transfer_id: wireTransferId });
  }

  submitASandboxWireTransfer(wireTransferId: string): Promise<WireTransfer> {
    return this.request<WireTransfer>("POST", "/simulations/wire_transfers/{wire_transfer_id}/submit", { wire_transfer_id: wireTransferId });
  }

  listTransactions(query: QueryParams = {}): Promise<ListPage<Transaction>> {
    return this.request<ListPage<Transaction>>("GET", "/transactions", undefined, { query });
  }

  retrieveATransaction(transactionId: string): Promise<Transaction> {
    return this.request<Transaction>("GET", "/transactions/{transaction_id}", { transaction_id: transactionId });
  }

  listWireDrawdownRequests(query: QueryParams = {}): Promise<ListPage<Resource>> {
    return this.request<ListPage<Resource>>("GET", "/wire_drawdown_requests", undefined, { query });
  }

  createAWireDrawdownRequest(body: Resource = {}): Promise<Resource> {
    return this.request<Resource>("POST", "/wire_drawdown_requests", undefined, { body });
  }

  retrieveAWireDrawdownRequest(wireDrawdownRequestId: string): Promise<Resource> {
    return this.request<Resource>("GET", "/wire_drawdown_requests/{wire_drawdown_request_id}", { wire_drawdown_request_id: wireDrawdownRequestId });
  }

  listWireTransfers(query: QueryParams = {}): Promise<ListPage<WireTransfer>> {
    return this.request<ListPage<WireTransfer>>("GET", "/wire_transfers", undefined, { query });
  }

  createAWireTransfer(body: Resource = {}): Promise<WireTransfer> {
    return this.request<WireTransfer>("POST", "/wire_transfers", undefined, { body });
  }

  retrieveAWireTransfer(wireTransferId: string): Promise<WireTransfer> {
    return this.request<WireTransfer>("GET", "/wire_transfers/{wire_transfer_id}", { wire_transfer_id: wireTransferId });
  }

  approveAWireTransfer(wireTransferId: string): Promise<WireTransfer> {
    return this.request<WireTransfer>("POST", "/wire_transfers/{wire_transfer_id}/approve", { wire_transfer_id: wireTransferId });
  }

  cancelAPendingWireTransfer(wireTransferId: string): Promise<WireTransfer> {
    return this.request<WireTransfer>("POST", "/wire_transfers/{wire_transfer_id}/cancel", { wire_transfer_id: wireTransferId });
  }
}

export function createClient(config: ClientConfig = {}): IncreaseClient {
  return new IncreaseClient(config);
}
