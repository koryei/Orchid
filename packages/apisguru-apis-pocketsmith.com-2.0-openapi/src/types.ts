/**
 * Public types for the PocketSmith SDK: API resources, query parameters,
 * request bodies and client configuration.
 */
import type { Account } from "./resources.js";

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };
export type PathParams = { readonly [key: string]: string | number | undefined };

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly developerKey?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export type TransactionQuery = QueryParams & {
  readonly start_date?: string;
  readonly end_date?: string;
  readonly updated_since?: string;
  readonly uncategorised?: number;
  readonly type?: "debit" | "credit";
  readonly needs_review?: number;
  readonly search?: string;
  readonly page?: number;
};

export type EventRangeQuery = QueryParams & {
  readonly start_date: string;
  readonly end_date: string;
};

export type BudgetQuery = QueryParams & {
  readonly roll_up?: boolean;
};

export type BudgetSummaryQuery = QueryParams & {
  readonly period: "weeks" | "months" | "years" | "event";
  readonly interval: number;
  readonly start_date: string;
  readonly end_date: string;
};

export type TrendAnalysisQuery = BudgetSummaryQuery & {
  readonly categories: string;
  readonly scenarios: string;
};

export type EventBehaviour = "one" | "forward" | "all";

export type RepeatType = "once" | "daily" | "weekly" | "fortnightly" | "monthly" | "yearly" | "each weekday";

export type AccountType =
  | "bank"
  | "credits"
  | "cash"
  | "loans"
  | "mortgage"
  | "stocks"
  | "vehicle"
  | "property"
  | "insurance"
  | "other_asset"
  | "other_liability";

export type RefundBehaviour = "debits_are_deductions" | "credits_are_refunds" | null;

export interface AccountUpdate {
  readonly currency_code?: string;
  readonly is_net_worth?: boolean;
  readonly title?: string;
  readonly type?: AccountType;
}

export interface AccountCreate {
  readonly currency_code: string;
  readonly institution_id: number;
  readonly title: string;
  readonly type: AccountType;
}

export interface AccountOrderUpdate {
  readonly accounts: Account[];
}

export interface AttachmentUpdate {
  readonly title?: string;
}

export interface AttachmentCreate {
  readonly file_data?: string;
  readonly file_name?: string;
  readonly title?: string;
}

export interface AttachmentAssign {
  readonly attachment_id?: number;
}

export interface CategoryUpdate {
  readonly colour?: string;
  readonly is_bill?: boolean;
  readonly is_transfer?: boolean;
  readonly parent_id?: number;
  readonly refund_behaviour?: RefundBehaviour;
  readonly roll_up?: boolean;
  readonly title?: string;
}

export interface CategoryCreate {
  readonly title: string;
  readonly colour?: string;
  readonly is_bill?: boolean;
  readonly is_transfer?: boolean;
  readonly parent_id?: number;
  readonly refund_behaviour?: RefundBehaviour;
  readonly roll_up?: boolean;
}

export interface CategoryRuleCreate {
  readonly category_id?: number;
  readonly payee_matches: string;
  readonly apply_to_all?: boolean;
  readonly apply_to_uncategorised?: boolean;
}

export interface EventUpdate {
  readonly behaviour: EventBehaviour;
  readonly amount?: number;
  readonly note?: string;
  readonly repeat_interval?: number;
  readonly repeat_type?: RepeatType;
}

export interface ScenarioEventCreate {
  readonly amount: number;
  readonly category_id: number;
  readonly date: string;
  readonly repeat_type: RepeatType;
  readonly note?: string;
  readonly repeat_interval?: number;
}

export interface InstitutionUpdate {
  readonly currency_code?: string;
  readonly title?: string;
}

export interface InstitutionCreate {
  readonly currency_code: string;
  readonly title: string;
}

export interface TransactionAccountUpdate {
  readonly institution_id?: number;
  readonly starting_balance?: number;
  readonly starting_balance_date?: string;
}

export interface TransactionCreate {
  readonly amount: number;
  readonly date: string;
  readonly payee: string;
  readonly category_id?: number;
  readonly cheque_number?: string;
  readonly is_transfer?: boolean;
  readonly labels?: string;
  readonly memo?: string;
  readonly needs_review?: boolean;
  readonly note?: string;
}

export interface TransactionUpdate {
  readonly amount?: number;
  readonly category_id?: number;
  readonly cheque_number?: string;
  readonly date?: string;
  readonly is_transfer?: boolean;
  readonly labels?: string;
  readonly memo?: string;
  readonly needs_review?: boolean;
  readonly note?: string;
  readonly payee?: string;
}

export interface UserUpdate {
  readonly always_show_base_currency?: boolean;
  readonly base_currency_code?: string;
  readonly beta_user?: boolean;
  readonly email?: string;
  readonly name?: string;
  readonly time_zone?: string;
  readonly week_start_day?: number;
}
