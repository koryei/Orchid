/**
 * Zero-dependency TypeScript SDK for the GSMtasks Project API (v2.4.13).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ClientOptions {
  baseUrl?: string;
  token?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface ApiResponse<T> {
  data: T;
  status: number;
  headers: Headers;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;

type OperationEntry = readonly [method: string, path: string, operationId: string];

const OPERATIONS: readonly OperationEntry[] = [
  ["GET", "/account_roles/", "account_roles_list"],
  ["POST", "/account_roles/", "account_roles_create"],
  ["GET", "/account_roles/{id}/", "account_roles_retrieve"],
  ["PUT", "/account_roles/{id}/", "account_roles_update"],
  ["PATCH", "/account_roles/{id}/", "account_roles_partial_update"],
  ["DELETE", "/account_roles/{id}/", "account_roles_destroy"],
  ["POST", "/account_roles/{id}/activate/", "account_roles_activate_create"],
  ["POST", "/account_roles/{id}/notify/", "account_roles_notify_create"],
  ["GET", "/account_roles/{id}/token/", "account_roles_token_retrieve"],
  ["GET", "/accounts/", "accounts_list"],
  ["GET", "/accounts/{id}/", "accounts_retrieve"],
  ["PUT", "/accounts/{id}/", "accounts_update"],
  ["PATCH", "/accounts/{id}/", "accounts_partial_update"],
  ["GET", "/accounts/{id}/braintree_customer/", "accounts_braintree_customer_retrieve"],
  ["POST", "/accounts/{id}/change_owner/", "accounts_change_owner_create"],
  ["GET", "/accounts/{id}/managers/", "accounts_managers_retrieve"],
  ["POST", "/accounts/{id}/managers/", "accounts_managers_create"],
  ["DELETE", "/accounts/{id}/managers/", "accounts_managers_destroy"],
  ["PUT", "/accounts/{id}/stripe_attach_payment_method/", "accounts_stripe_attach_payment_method_update"],
  ["POST", "/accounts/{id}/stripe_create_setup_intent/", "accounts_stripe_create_setup_intent_create"],
  ["PUT", "/accounts/{id}/stripe_create_setup_intent/", "accounts_stripe_create_setup_intent_update"],
  ["PUT", "/accounts/{id}/stripe_detach_payment_method/", "accounts_stripe_detach_payment_method_update"],
  ["GET", "/accounts/{id}/stripe_get_payment_method/", "accounts_stripe_get_payment_method_retrieve"],
  ["GET", "/accounts/{id}/stripe_get_setup_attempt/", "accounts_stripe_get_setup_attempt_retrieve"],
  ["GET", "/accounts/{id}/stripe_get_setup_intent/", "accounts_stripe_get_setup_intent_retrieve"],
  ["GET", "/accounts/{id}/stripe_payment_methods/", "accounts_stripe_payment_methods_retrieve"],
  ["PUT", "/accounts/{id}/stripe_set_default_payment_method/", "accounts_stripe_set_default_payment_method_update"],
  ["GET", "/accounts/{id}/stripe_setup_intents/", "accounts_stripe_setup_intents_retrieve"],
  ["GET", "/accounts/{id}/workers/", "accounts_workers_retrieve"],
  ["POST", "/accounts/{id}/workers/", "accounts_workers_create"],
  ["DELETE", "/accounts/{id}/workers/", "accounts_workers_destroy"],
  ["GET", "/addons/", "addons_list"],
  ["GET", "/addons/{id}/", "addons_retrieve"],
  ["POST", "/authenticate/", "authenticate_create"],
  ["GET", "/billing/customers/", "billing_customers_list"],
  ["POST", "/billing/customers/", "billing_customers_create"],
  ["GET", "/billing/customers/{id}/", "billing_customers_retrieve"],
  ["PUT", "/billing/customers/{id}/", "billing_customers_update"],
  ["PATCH", "/billing/customers/{id}/", "billing_customers_partial_update"],
  ["GET", "/billing/customers/{id}/client_token/", "billing_customers_client_token_retrieve"],
  ["GET", "/billing/invoices/", "billing_invoices_list"],
  ["GET", "/billing/invoices/{id}/", "billing_invoices_retrieve"],
  ["PUT", "/billing/invoices/{id}/", "billing_invoices_update"],
  ["PATCH", "/billing/invoices/{id}/", "billing_invoices_partial_update"],
  ["POST", "/billing/invoices/{id}/mark_as_paid/", "billing_invoices_mark_as_paid_create"],
  ["GET", "/billing/stripe_payments/", "billing_stripe_payments_list"],
  ["GET", "/billing/stripe_payments/{id}/", "billing_stripe_payments_retrieve"],
  ["GET", "/billing/transactions/", "billing_transactions_list"],
  ["GET", "/billing/transactions/{id}/", "billing_transactions_retrieve"],
  ["GET", "/client_roles/", "client_roles_list"],
  ["POST", "/client_roles/", "client_roles_create"],
  ["GET", "/client_roles/{id}/", "client_roles_retrieve"],
  ["PUT", "/client_roles/{id}/", "client_roles_update"],
  ["PATCH", "/client_roles/{id}/", "client_roles_partial_update"],
  ["POST", "/client_roles/{id}/notify/", "client_roles_notify_create"],
  ["GET", "/clients/", "clients_list"],
  ["POST", "/clients/", "clients_create"],
  ["GET", "/clients/{id}/", "clients_retrieve"],
  ["PUT", "/clients/{id}/", "clients_update"],
  ["PATCH", "/clients/{id}/", "clients_partial_update"],
  ["GET", "/configurations/", "configurations_list"],
  ["GET", "/contact_address_exports/", "contact_address_exports_list"],
  ["GET", "/contact_address_import/", "contact_address_import_list"],
  ["POST", "/contact_address_import/", "contact_address_import_create"],
  ["GET", "/contact_address_import/{id}/", "contact_address_import_retrieve"],
  ["GET", "/contact_addresses/", "contact_addresses_list"],
  ["POST", "/contact_addresses/", "contact_addresses_create"],
  ["GET", "/contact_addresses/{id}/", "contact_addresses_retrieve"],
  ["PUT", "/contact_addresses/{id}/", "contact_addresses_update"],
  ["PATCH", "/contact_addresses/{id}/", "contact_addresses_partial_update"],
  ["GET", "/devices/", "devices_list"],
  ["POST", "/devices/", "devices_create"],
  ["GET", "/devices/{id}/", "devices_retrieve"],
  ["GET", "/docs/schema/", "docs_schema_retrieve"],
  ["GET", "/documents/", "documents_list"],
  ["POST", "/documents/", "documents_create"],
  ["POST", "/documents/batch_delete/", "documents_batch_delete_create"],
  ["GET", "/documents/{id}/", "documents_retrieve"],
  ["DELETE", "/documents/{id}/", "documents_destroy"],
  ["GET", "/emails/", "emails_list"],
  ["POST", "/emails/", "emails_create"],
  ["GET", "/emails/{id}/", "emails_retrieve"],
  ["PUT", "/emails/{id}/", "emails_update"],
  ["PATCH", "/emails/{id}/", "emails_partial_update"],
  ["DELETE", "/emails/{id}/", "emails_destroy"],
  ["POST", "/emails/{id}/resend/", "emails_resend_create"],
  ["GET", "/exports/", "exports_list"],
  ["POST", "/exports/", "exports_create"],
  ["GET", "/exports/{id}/", "exports_retrieve"],
  ["PUT", "/exports/{id}/", "exports_update"],
  ["PATCH", "/exports/{id}/", "exports_partial_update"],
  ["DELETE", "/exports/{id}/", "exports_destroy"],
  ["GET", "/file_uploads/", "file_uploads_list"],
  ["POST", "/file_uploads/", "file_uploads_create"],
  ["GET", "/file_uploads/{id}/", "file_uploads_retrieve"],
  ["GET", "/formrules/", "formrules_list"],
  ["POST", "/formrules/", "formrules_create"],
  ["GET", "/formrules/{id}/", "formrules_retrieve"],
  ["PUT", "/formrules/{id}/", "formrules_update"],
  ["PATCH", "/formrules/{id}/", "formrules_partial_update"],
  ["DELETE", "/formrules/{id}/", "formrules_destroy"],
  ["POST", "/integrations/", "integrations_create"],
  ["GET", "/metafields/", "metafields_list"],
  ["POST", "/metafields/", "metafields_create"],
  ["GET", "/metafields/{id}/", "metafields_retrieve"],
  ["PUT", "/metafields/{id}/", "metafields_update"],
  ["PATCH", "/metafields/{id}/", "metafields_partial_update"],
  ["DELETE", "/metafields/{id}/", "metafields_destroy"],
  ["GET", "/notification_templates/", "notification_templates_list"],
  ["POST", "/notification_templates/", "notification_templates_create"],
  ["GET", "/notification_templates/{id}/", "notification_templates_retrieve"],
  ["PUT", "/notification_templates/{id}/", "notification_templates_update"],
  ["PATCH", "/notification_templates/{id}/", "notification_templates_partial_update"],
  ["DELETE", "/notification_templates/{id}/", "notification_templates_destroy"],
  ["POST", "/notification_templates/{id}/render/", "notification_templates_render_create"],
  ["GET", "/notifications/", "notifications_list"],
  ["POST", "/notifications/", "notifications_create"],
  ["GET", "/notifications/{id}/", "notifications_retrieve"],
  ["GET", "/orders/", "orders_list"],
  ["POST", "/orders/", "orders_create"],
  ["GET", "/orders/{id}/", "orders_retrieve"],
  ["PUT", "/orders/{id}/", "orders_update"],
  ["PATCH", "/orders/{id}/", "orders_partial_update"],
  ["POST", "/password_change/", "password_change_create"],
  ["POST", "/password_reset/", "password_reset_create"],
  ["POST", "/password_reset_confirm/", "password_reset_confirm_create"],
  ["GET", "/push_notifications/", "push_notifications_list"],
  ["POST", "/push_notifications/", "push_notifications_create"],
  ["GET", "/push_notifications/{id}/", "push_notifications_retrieve"],
  ["PUT", "/push_notifications/{id}/", "push_notifications_update"],
  ["PATCH", "/push_notifications/{id}/", "push_notifications_partial_update"],
  ["DELETE", "/push_notifications/{id}/", "push_notifications_destroy"],
  ["POST", "/push_notifications/{id}/resend/", "push_notifications_resend_create"],
  ["GET", "/recurrences/", "recurrences_list"],
  ["POST", "/recurrences/", "recurrences_create"],
  ["GET", "/recurrences/{id}/", "recurrences_retrieve"],
  ["PUT", "/recurrences/{id}/", "recurrences_update"],
  ["PATCH", "/recurrences/{id}/", "recurrences_partial_update"],
  ["POST", "/register/", "register_create"],
  ["GET", "/reports/tasks/states_count/", "reports_tasks_states_count_retrieve"],
  ["GET", "/reviews/", "reviews_list"],
  ["POST", "/reviews/", "reviews_create"],
  ["GET", "/reviews/{id}/", "reviews_retrieve"],
  ["GET", "/route_optimizations/", "route_optimizations_list"],
  ["POST", "/route_optimizations/", "route_optimizations_create"],
  ["GET", "/route_optimizations/{id}/", "route_optimizations_retrieve"],
  ["POST", "/route_optimizations/{id}/commit/", "route_optimizations_commit_create"],
  ["GET", "/route_optimizations/{id}/results/", "route_optimizations_results_retrieve"],
  ["GET", "/route_optimizations/{id}/routes/", "route_optimizations_routes_retrieve"],
  ["POST", "/route_optimizations/{id}/routes/", "route_optimizations_routes_create"],
  ["POST", "/route_optimizations/{id}/schedule/", "route_optimizations_schedule_create"],
  ["GET", "/routes/", "routes_list"],
  ["POST", "/routes/", "routes_create"],
  ["GET", "/routes/{id}/", "routes_retrieve"],
  ["PUT", "/routes/{id}/", "routes_update"],
  ["PATCH", "/routes/{id}/", "routes_partial_update"],
  ["DELETE", "/routes/{id}/", "routes_destroy"],
  ["GET", "/scenes/dashboard/", "scenes_dashboard_list"],
  ["GET", "/scenes/order_list/", "scenes_order_list_list"],
  ["GET", "/scenes/recurrence_list/", "scenes_recurrence_list_list"],
  ["GET", "/scenes/task_list/", "scenes_task_list_list"],
  ["GET", "/signatures/", "signatures_list"],
  ["POST", "/signatures/", "signatures_create"],
  ["POST", "/signatures/batch_delete/", "signatures_batch_delete_create"],
  ["GET", "/signatures/{id}/", "signatures_retrieve"],
  ["DELETE", "/signatures/{id}/", "signatures_destroy"],
  ["GET", "/sms/", "sms_list"],
  ["POST", "/sms/", "sms_create"],
  ["GET", "/sms/{id}/", "sms_retrieve"],
  ["PUT", "/sms/{id}/", "sms_update"],
  ["PATCH", "/sms/{id}/", "sms_partial_update"],
  ["DELETE", "/sms/{id}/", "sms_destroy"],
  ["POST", "/sms/{id}/resend/", "sms_resend_create"],
  ["GET", "/task_address_features/", "task_address_features_list"],
  ["GET", "/task_address_features/{id}/", "task_address_features_retrieve"],
  ["GET", "/task_commands/", "task_commands_list"],
  ["POST", "/task_commands/", "task_commands_create"],
  ["GET", "/task_commands/{id}/", "task_commands_retrieve"],
  ["PUT", "/task_commands/{id}/", "task_commands_update"],
  ["GET", "/task_event_tracks/", "task_event_tracks_list"],
  ["GET", "/task_event_tracks/{id}/", "task_event_tracks_retrieve"],
  ["GET", "/task_events/", "task_events_list"],
  ["GET", "/task_events/{id}/", "task_events_retrieve"],
  ["GET", "/task_exports/", "task_exports_list"],
  ["GET", "/task_forms/", "task_forms_list"],
  ["POST", "/task_forms/", "task_forms_create"],
  ["GET", "/task_forms/{id}/", "task_forms_retrieve"],
  ["PUT", "/task_forms/{id}/", "task_forms_update"],
  ["PATCH", "/task_forms/{id}/", "task_forms_partial_update"],
  ["DELETE", "/task_forms/{id}/", "task_forms_destroy"],
  ["GET", "/task_import/", "task_import_list"],
  ["POST", "/task_import/", "task_import_create"],
  ["GET", "/task_import/{id}/", "task_import_retrieve"],
  ["GET", "/task_import_mapping/", "task_import_mapping_list"],
  ["POST", "/task_import_mapping/", "task_import_mapping_create"],
  ["GET", "/task_import_mapping/{id}/", "task_import_mapping_retrieve"],
  ["GET", "/task_metadatas/", "task_metadatas_list"],
  ["GET", "/task_metadatas/{id}/", "task_metadatas_retrieve"],
  ["GET", "/tasks/", "tasks_list"],
  ["POST", "/tasks/", "tasks_create"],
  ["POST", "/tasks/reorder/", "tasks_reorder_create"],
  ["POST", "/tasks/reposition/", "tasks_reposition_create"],
  ["GET", "/tasks/{id}/", "tasks_retrieve"],
  ["PUT", "/tasks/{id}/", "tasks_update"],
  ["PATCH", "/tasks/{id}/", "tasks_partial_update"],
  ["POST", "/tasks/{id}/accept/", "tasks_accept_create"],
  ["POST", "/tasks/{id}/account_change/", "tasks_account_change_create"],
  ["POST", "/tasks/{id}/activate/", "tasks_activate_create"],
  ["POST", "/tasks/{id}/assign/", "tasks_assign_create"],
  ["POST", "/tasks/{id}/cancel/", "tasks_cancel_create"],
  ["POST", "/tasks/{id}/complete/", "tasks_complete_create"],
  ["GET", "/tasks/{id}/documents/", "tasks_documents_retrieve"],
  ["GET", "/tasks/{id}/events/", "tasks_events_retrieve"],
  ["POST", "/tasks/{id}/fail/", "tasks_fail_create"],
  ["POST", "/tasks/{id}/reject/", "tasks_reject_create"],
  ["GET", "/tasks/{id}/signatures/", "tasks_signatures_retrieve"],
  ["POST", "/tasks/{id}/transit/", "tasks_transit_create"],
  ["POST", "/tasks/{id}/unaccept/", "tasks_unaccept_create"],
  ["POST", "/tasks/{id}/unassign/", "tasks_unassign_create"],
  ["GET", "/time_location_features/", "time_location_features_list"],
  ["POST", "/time_location_features/", "time_location_features_create"],
  ["GET", "/time_location_features/{id}/", "time_location_features_retrieve"],
  ["PUT", "/time_location_features/{id}/", "time_location_features_update"],
  ["PATCH", "/time_location_features/{id}/", "time_location_features_partial_update"],
  ["DELETE", "/time_location_features/{id}/", "time_location_features_destroy"],
  ["GET", "/time_locations/", "time_locations_list"],
  ["POST", "/time_locations/", "time_locations_create"],
  ["GET", "/time_locations/{id}/", "time_locations_retrieve"],
  ["GET", "/trackers/", "trackers_list"],
  ["POST", "/trackers/", "trackers_create"],
  ["GET", "/trackers/{id}/", "trackers_retrieve"],
  ["PUT", "/trackers/{id}/", "trackers_update"],
  ["PATCH", "/trackers/{id}/", "trackers_partial_update"],
  ["GET", "/trackers/{id}/public/", "trackers_public_retrieve"],
  ["GET", "/users/", "users_list"],
  ["POST", "/users/", "users_create"],
  ["GET", "/users/{id}/", "users_retrieve"],
  ["PUT", "/users/{id}/", "users_update"],
  ["PATCH", "/users/{id}/", "users_partial_update"],
  ["DELETE", "/users/{id}/", "users_destroy"],
  ["POST", "/users/{id}/activate/", "users_activate_create"],
  ["GET", "/users/{id}/on_duty/", "users_on_duty_retrieve"],
  ["PUT", "/users/{id}/on_duty/", "users_on_duty_update"],
  ["DELETE", "/users/{id}/on_duty/", "users_on_duty_destroy"],
  ["GET", "/users_on_duty_log/", "users_on_duty_log_list"],
  ["POST", "/users_on_duty_log/", "users_on_duty_log_create"],
  ["GET", "/users_on_duty_log/{id}/", "users_on_duty_log_retrieve"],
  ["GET", "/webhooks/", "webhooks_list"],
  ["POST", "/webhooks/", "webhooks_create"],
  ["GET", "/webhooks/{id}/", "webhooks_retrieve"],
  ["PUT", "/webhooks/{id}/", "webhooks_update"],
  ["PATCH", "/webhooks/{id}/", "webhooks_partial_update"],
  ["DELETE", "/webhooks/{id}/", "webhooks_destroy"],
  ["POST", "/webhooks/{id}/active/", "webhooks_active_create"],
  ["POST", "/webhooks/{id}/inactive/", "webhooks_inactive_create"],
  ["GET", "/worker_features/", "worker_features_list"],
  ["GET", "/worker_features/{user_id}/", "worker_features_retrieve"],
  ["GET", "/worker_tracks/", "worker_tracks_list"],
  ["GET", "/working_state/", "working_state_list"],
  ["POST", "/working_state/", "working_state_create"],
  ["GET", "/working_state/{id}/", "working_state_retrieve"],
];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://api.gsmtasks.com";

function assertHttpUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | boolean | undefined | null>
): URL {
  const base = assertHttpUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string, contentType: string | null): unknown {
  if (text.length === 0) return undefined;
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[") || (contentType ?? "").includes("json")) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return text;
    }
  }
  return text;
}

export class GsmtasksClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
  }

  async request<T>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const upper = method.toUpperCase();
    if (!METHODS.includes(upper as (typeof METHODS)[number])) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const path = fillPath(template, options.pathParams ?? {});
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.token) {
        headers.set("Authorization", sanitizeHeaderValue(`Token ${this.token}`));
      }
      headers.set("Accept", "application/json");
      let payload: string | undefined;
      if (options.body !== undefined) {
        payload = JSON.stringify(options.body);
        headers.set("Content-Type", "application/json");
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url.toString(), {
          method: upper,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type"));
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }
}

export function createClient(options: ClientOptions = {}): GsmtasksClient {
  return new GsmtasksClient(options);
}

export const client = {
  endpoints: SDK_ENDPOINTS,
  create: createClient,
} as const;
