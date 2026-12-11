/**
 * API resource types returned by the PocketSmith API.
 */

export interface CurrencySeparators {
  readonly major?: string;
  readonly minor?: string;
}

export interface Currency {
  readonly id?: string;
  readonly name?: string;
  readonly symbol?: string;
  readonly minor_unit?: number;
  readonly separators?: CurrencySeparators;
}

export interface TimeZone {
  readonly abbreviation?: string;
  readonly formatted_name?: string;
  readonly formatted_offset?: string;
  readonly identifier?: string;
  readonly name?: string;
  readonly utc_offset?: number;
}

export interface Scenario {
  readonly id?: number;
  readonly title?: string;
  readonly type?: "no-interest" | "savings" | "debt";
  readonly description?: string;
  readonly interest_rate?: number;
  readonly interest_rate_repeat_id?: number;
  readonly starting_balance?: number;
  readonly starting_balance_date?: string;
  readonly current_balance?: number;
  readonly current_balance_date?: string;
  readonly current_balance_exchange_rate?: number;
  readonly current_balance_in_base_currency?: number;
  readonly safe_balance?: number;
  readonly safe_balance_in_base_currency?: number;
  readonly closing_balance?: number;
  readonly closing_balance_date?: string;
  readonly achieve_date?: string;
  readonly "maximum-value"?: number;
  readonly "minimum-value"?: number;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface Institution {
  readonly id?: number;
  readonly title?: string;
  readonly currency_code?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface TransactionAccount {
  readonly id?: number;
  readonly name?: string;
  readonly number?: string;
  readonly type?: string;
  readonly currency_code?: string;
  readonly current_balance?: number;
  readonly current_balance_date?: string;
  readonly current_balance_exchange_rate?: number;
  readonly current_balance_in_base_currency?: number;
  readonly safe_balance?: number;
  readonly safe_balance_in_base_currency?: number;
  readonly starting_balance?: number;
  readonly starting_balance_date?: string;
  readonly institution?: Institution;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface Category {
  readonly id?: number;
  readonly title?: string;
  readonly colour?: string;
  readonly is_bill?: boolean;
  readonly is_transfer?: boolean;
  readonly roll_up?: boolean;
  readonly parent_id?: number | null;
  readonly refund_behaviour?: "debits_are_deductions" | "credits_are_refunds" | null;
  readonly children?: Category[];
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface Account {
  readonly id?: number;
  readonly title?: string;
  readonly type?: string;
  readonly currency_code?: string;
  readonly current_balance?: number;
  readonly current_balance_date?: string;
  readonly current_balance_exchange_rate?: number;
  readonly current_balance_in_base_currency?: number;
  readonly safe_balance?: number;
  readonly safe_balance_in_base_currency?: number;
  readonly is_net_worth?: boolean;
  readonly primary_scenario?: Scenario;
  readonly primary_transaction_account?: TransactionAccount;
  readonly scenarios?: Scenario[];
  readonly transaction_accounts?: TransactionAccount[];
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface Attachment {
  readonly id?: number;
  readonly title?: string;
  readonly file_name?: string;
  readonly content_type?: string;
  readonly content_type_meta?: { readonly title?: string; readonly description?: string; readonly extension?: string };
  readonly original_url?: string;
  readonly variants?: { readonly large_url?: string; readonly thumb_url?: string };
  readonly type?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface CategoryRule {
  readonly id?: number;
  readonly payee_matches?: string;
  readonly category?: Category;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface Event {
  readonly id?: string;
  readonly series_id?: number;
  readonly series_start_id?: string;
  readonly amount?: number;
  readonly amount_in_base_currency?: number;
  readonly category?: Category;
  readonly scenario?: Scenario;
  readonly colour?: string;
  readonly currency_code?: string;
  readonly date?: string;
  readonly note?: string;
  readonly repeat_interval?: number;
  readonly repeat_type?: "once" | "daily" | "weekly" | "fortnightly" | "monthly" | "yearly" | "each weekday";
  readonly infinite_series?: boolean;
}

export interface Transaction {
  readonly id?: number;
  readonly amount?: number;
  readonly amount_in_base_currency?: number;
  readonly category?: Category;
  readonly cheque_number?: string;
  readonly closing_balance?: number;
  readonly created_at?: string;
  readonly date?: string;
  readonly is_transfer?: boolean;
  readonly labels?: string[];
  readonly memo?: string;
  readonly needs_review?: boolean;
  readonly note?: string;
  readonly original_payee?: string;
  readonly payee?: string;
  readonly status?: "pending" | "posted";
  readonly transaction_account?: TransactionAccount;
  readonly type?: "debit" | "credit";
  readonly updated_at?: string;
  readonly upload_source?: string;
}

export interface Period {
  readonly actual_amount?: number;
  readonly currency_code?: string;
  readonly current?: boolean;
  readonly end_date?: string;
  readonly forecast_amount?: number;
  readonly over_budget?: boolean;
  readonly over_by?: number;
  readonly percentage_used?: number;
  readonly refund_amount?: number;
  readonly start_date?: string;
  readonly under_budget?: boolean;
  readonly under_by?: number;
}

export interface BudgetAnalysis {
  readonly average_actual_amount?: number;
  readonly average_forecast_amount?: number;
  readonly currency_code?: string;
  readonly end_date?: string;
  readonly periods?: Period[];
  readonly start_date?: string;
  readonly total_actual_amount?: number;
  readonly total_forecast_amount?: number;
  readonly total_over_by?: number;
  readonly total_under_by?: number;
}

export interface BudgetAnalysisPackage {
  readonly category?: Category;
  readonly expense?: BudgetAnalysis;
  readonly income?: BudgetAnalysis;
  readonly is_transfer?: boolean;
}

export interface SavedSearch {
  readonly id?: number;
  readonly title?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface User {
  readonly id?: number;
  readonly login?: string;
  readonly name?: string;
  readonly email?: string;
  readonly avatar_url?: string;
  readonly base_currency_code?: string;
  readonly always_show_base_currency?: boolean;
  readonly beta_user?: boolean;
  readonly available_accounts?: number;
  readonly available_budgets?: number;
  readonly time_zone?: string;
  readonly week_start_day?: number;
  readonly is_reviewing_transactions?: boolean;
  readonly using_multiple_currencies?: boolean;
  readonly forecast_start_date?: string;
  readonly forecast_end_date?: string;
  readonly forecast_last_accessed_at?: string;
  readonly forecast_last_updated_at?: string;
  readonly forecast_needs_recalculate?: boolean;
  readonly forecast_defer_recalculate?: boolean;
  readonly last_activity_at?: string;
  readonly last_logged_in_at?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

export interface ErrorResponse {
  readonly error?: string;
}
