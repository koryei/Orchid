/**
 * Zero-dependency TypeScript SDK for the SalesLoft Platform API v2
 * (`apisguru-apis-salesloft.com-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth bearer token sent in the `Authorization` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Input for one operation invocation. */
export interface CallInput<Path extends object = Record<string, string | number>, Query extends object = Record<string, QueryValue>, Body = unknown> {
  path?: Path;
  query?: Query;
  body?: Body;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://api.salesloft.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const OPERATIONS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v2/account_stages.json", operationId: "getV2AccountStagesJson" },
  { method: "GET", path: "/v2/account_stages/{id}.json", operationId: "getV2AccountStagesIdJson" },
  { method: "GET", path: "/v2/account_tiers.json", operationId: "getV2AccountTiersJson" },
  { method: "GET", path: "/v2/account_tiers/{id}.json", operationId: "getV2AccountTiersIdJson" },
  { method: "POST", path: "/v2/account_upserts.json", operationId: "postV2AccountUpsertsJson" },
  { method: "GET", path: "/v2/accounts.json", operationId: "getV2AccountsJson" },
  { method: "POST", path: "/v2/accounts.json", operationId: "postV2AccountsJson" },
  { method: "DELETE", path: "/v2/accounts/{id}.json", operationId: "deleteV2AccountsIdJson" },
  { method: "GET", path: "/v2/accounts/{id}.json", operationId: "getV2AccountsIdJson" },
  { method: "PUT", path: "/v2/accounts/{id}.json", operationId: "putV2AccountsIdJson" },
  { method: "GET", path: "/v2/action_details/call_instructions.json", operationId: "getV2ActionDetailsCallInstructionsJson" },
  { method: "GET", path: "/v2/action_details/call_instructions/{id}.json", operationId: "getV2ActionDetailsCallInstructionsIdJson" },
  { method: "GET", path: "/v2/actions.json", operationId: "getV2ActionsJson" },
  { method: "GET", path: "/v2/actions/{id}.json", operationId: "getV2ActionsIdJson" },
  { method: "POST", path: "/v2/activities.json", operationId: "postV2ActivitiesJson" },
  { method: "GET", path: "/v2/activities/calls.json", operationId: "getV2ActivitiesCallsJson" },
  { method: "POST", path: "/v2/activities/calls.json", operationId: "postV2ActivitiesCallsJson" },
  { method: "GET", path: "/v2/activities/calls/{id}.json", operationId: "getV2ActivitiesCallsIdJson" },
  { method: "GET", path: "/v2/activities/emails.json", operationId: "getV2ActivitiesEmailsJson" },
  { method: "GET", path: "/v2/activities/emails/{id}.json", operationId: "getV2ActivitiesEmailsIdJson" },
  { method: "GET", path: "/v2/activity_histories", operationId: "getV2ActivityHistories" },
  { method: "GET", path: "/v2/bulk_jobs", operationId: "getV2BulkJobs" },
  { method: "POST", path: "/v2/bulk_jobs", operationId: "postV2BulkJobs" },
  { method: "GET", path: "/v2/bulk_jobs/{bulk_jobs_id}/job_data", operationId: "getV2BulkJobsBulkJobsIdJobData" },
  { method: "POST", path: "/v2/bulk_jobs/{bulk_jobs_id}/job_data", operationId: "postV2BulkJobsBulkJobsIdJobData" },
  { method: "GET", path: "/v2/bulk_jobs/{bulk_jobs_id}/results", operationId: "getV2BulkJobsBulkJobsIdResults" },
  { method: "GET", path: "/v2/bulk_jobs/{id}", operationId: "getV2BulkJobsId" },
  { method: "PUT", path: "/v2/bulk_jobs/{id}", operationId: "putV2BulkJobsId" },
  { method: "GET", path: "/v2/cadence_exports/{id}.json", operationId: "getV2CadenceExportsIdJson" },
  { method: "POST", path: "/v2/cadence_imports.json", operationId: "postV2CadenceImportsJson" },
  { method: "GET", path: "/v2/cadence_memberships.json", operationId: "getV2CadenceMembershipsJson" },
  { method: "POST", path: "/v2/cadence_memberships.json", operationId: "postV2CadenceMembershipsJson" },
  { method: "DELETE", path: "/v2/cadence_memberships/{id}.json", operationId: "deleteV2CadenceMembershipsIdJson" },
  { method: "GET", path: "/v2/cadence_memberships/{id}.json", operationId: "getV2CadenceMembershipsIdJson" },
  { method: "GET", path: "/v2/cadences.json", operationId: "getV2CadencesJson" },
  { method: "GET", path: "/v2/cadences/{id}.json", operationId: "getV2CadencesIdJson" },
  { method: "GET", path: "/v2/calendar/events", operationId: "getV2CalendarEvents" },
  { method: "POST", path: "/v2/calendar/events/upsert", operationId: "postV2CalendarEventsUpsert" },
  { method: "GET", path: "/v2/call_data_records.json", operationId: "getV2CallDataRecordsJson" },
  { method: "GET", path: "/v2/call_data_records/{id}.json", operationId: "getV2CallDataRecordsIdJson" },
  { method: "GET", path: "/v2/call_dispositions.json", operationId: "getV2CallDispositionsJson" },
  { method: "GET", path: "/v2/call_sentiments.json", operationId: "getV2CallSentimentsJson" },
  { method: "POST", path: "/v2/conversations/calls", operationId: "postV2ConversationsCalls" },
  { method: "GET", path: "/v2/crm_activities.json", operationId: "getV2CrmActivitiesJson" },
  { method: "GET", path: "/v2/crm_activities/{id}.json", operationId: "getV2CrmActivitiesIdJson" },
  { method: "GET", path: "/v2/crm_activity_fields.json", operationId: "getV2CrmActivityFieldsJson" },
  { method: "GET", path: "/v2/crm_users.json", operationId: "getV2CrmUsersJson" },
  { method: "GET", path: "/v2/custom_fields.json", operationId: "getV2CustomFieldsJson" },
  { method: "POST", path: "/v2/custom_fields.json", operationId: "postV2CustomFieldsJson" },
  { method: "DELETE", path: "/v2/custom_fields/{id}.json", operationId: "deleteV2CustomFieldsIdJson" },
  { method: "GET", path: "/v2/custom_fields/{id}.json", operationId: "getV2CustomFieldsIdJson" },
  { method: "PUT", path: "/v2/custom_fields/{id}.json", operationId: "putV2CustomFieldsIdJson" },
  { method: "GET", path: "/v2/custom_roles.json", operationId: "getV2CustomRolesJson" },
  { method: "GET", path: "/v2/custom_roles/{id}.json", operationId: "getV2CustomRolesIdJson" },
  { method: "GET", path: "/v2/email_template_attachments.json", operationId: "getV2EmailTemplateAttachmentsJson" },
  { method: "GET", path: "/v2/email_templates.json", operationId: "getV2EmailTemplatesJson" },
  { method: "GET", path: "/v2/email_templates/{id}.json", operationId: "getV2EmailTemplatesIdJson" },
  { method: "POST", path: "/v2/external_emails.json", operationId: "postV2ExternalEmailsJson" },
  { method: "GET", path: "/v2/groups.json", operationId: "getV2GroupsJson" },
  { method: "GET", path: "/v2/groups/{id}.json", operationId: "getV2GroupsIdJson" },
  { method: "GET", path: "/v2/imports.json", operationId: "getV2ImportsJson" },
  { method: "POST", path: "/v2/imports.json", operationId: "postV2ImportsJson" },
  { method: "DELETE", path: "/v2/imports/{id}.json", operationId: "deleteV2ImportsIdJson" },
  { method: "GET", path: "/v2/imports/{id}.json", operationId: "getV2ImportsIdJson" },
  { method: "PUT", path: "/v2/imports/{id}.json", operationId: "putV2ImportsIdJson" },
  { method: "POST", path: "/v2/live_website_tracking_parameters.json", operationId: "postV2LiveWebsiteTrackingParametersJson" },
  { method: "GET", path: "/v2/me.json", operationId: "getV2MeJson" },
  { method: "GET", path: "/v2/meetings.json", operationId: "getV2MeetingsJson" },
  { method: "POST", path: "/v2/meetings/settings/searches.json", operationId: "postV2MeetingsSettingsSearchesJson" },
  { method: "PUT", path: "/v2/meetings/settings/{id}.json", operationId: "putV2MeetingsSettingsIdJson" },
  { method: "PUT", path: "/v2/meetings/{id}.json", operationId: "putV2MeetingsIdJson" },
  { method: "GET", path: "/v2/mime_email_payloads/{id}.json", operationId: "getV2MimeEmailPayloadsIdJson" },
  { method: "GET", path: "/v2/notes.json", operationId: "getV2NotesJson" },
  { method: "POST", path: "/v2/notes.json", operationId: "postV2NotesJson" },
  { method: "DELETE", path: "/v2/notes/{id}.json", operationId: "deleteV2NotesIdJson" },
  { method: "GET", path: "/v2/notes/{id}.json", operationId: "getV2NotesIdJson" },
  { method: "PUT", path: "/v2/notes/{id}.json", operationId: "putV2NotesIdJson" },
  { method: "POST", path: "/v2/ongoing_actions.json", operationId: "postV2OngoingActionsJson" },
  { method: "GET", path: "/v2/pending_emails.json", operationId: "getV2PendingEmailsJson" },
  { method: "PUT", path: "/v2/pending_emails/{id}.json", operationId: "putV2PendingEmailsIdJson" },
  { method: "GET", path: "/v2/people.json", operationId: "getV2PeopleJson" },
  { method: "POST", path: "/v2/people.json", operationId: "postV2PeopleJson" },
  { method: "DELETE", path: "/v2/people/{id}.json", operationId: "deleteV2PeopleIdJson" },
  { method: "GET", path: "/v2/people/{id}.json", operationId: "getV2PeopleIdJson" },
  { method: "PUT", path: "/v2/people/{id}.json", operationId: "putV2PeopleIdJson" },
  { method: "GET", path: "/v2/person_stages.json", operationId: "getV2PersonStagesJson" },
  { method: "POST", path: "/v2/person_stages.json", operationId: "postV2PersonStagesJson" },
  { method: "DELETE", path: "/v2/person_stages/{id}.json", operationId: "deleteV2PersonStagesIdJson" },
  { method: "GET", path: "/v2/person_stages/{id}.json", operationId: "getV2PersonStagesIdJson" },
  { method: "PUT", path: "/v2/person_stages/{id}.json", operationId: "putV2PersonStagesIdJson" },
  { method: "POST", path: "/v2/person_upserts.json", operationId: "postV2PersonUpsertsJson" },
  { method: "GET", path: "/v2/phone_number_assignments.json", operationId: "getV2PhoneNumberAssignmentsJson" },
  { method: "GET", path: "/v2/phone_number_assignments/{id}.json", operationId: "getV2PhoneNumberAssignmentsIdJson" },
  { method: "GET", path: "/v2/phone_numbers/caller_ids.json", operationId: "getV2PhoneNumbersCallerIdsJson" },
  { method: "GET", path: "/v2/phone_numbers/recording_settings/{id}.json", operationId: "getV2PhoneNumbersRecordingSettingsIdJson" },
  { method: "GET", path: "/v2/saved_list_views.json", operationId: "getV2SavedListViewsJson" },
  { method: "POST", path: "/v2/saved_list_views.json", operationId: "postV2SavedListViewsJson" },
  { method: "DELETE", path: "/v2/saved_list_views/{id}.json", operationId: "deleteV2SavedListViewsIdJson" },
  { method: "GET", path: "/v2/saved_list_views/{id}.json", operationId: "getV2SavedListViewsIdJson" },
  { method: "PUT", path: "/v2/saved_list_views/{id}.json", operationId: "putV2SavedListViewsIdJson" },
  { method: "GET", path: "/v2/steps.json", operationId: "getV2StepsJson" },
  { method: "GET", path: "/v2/steps/{id}.json", operationId: "getV2StepsIdJson" },
  { method: "GET", path: "/v2/successes.json", operationId: "getV2SuccessesJson" },
  { method: "GET", path: "/v2/tags.json", operationId: "getV2TagsJson" },
  { method: "GET", path: "/v2/tasks.json", operationId: "getV2TasksJson" },
  { method: "POST", path: "/v2/tasks.json", operationId: "postV2TasksJson" },
  { method: "GET", path: "/v2/tasks/{id}.json", operationId: "getV2TasksIdJson" },
  { method: "PUT", path: "/v2/tasks/{id}.json", operationId: "putV2TasksIdJson" },
  { method: "GET", path: "/v2/team.json", operationId: "getV2TeamJson" },
  { method: "GET", path: "/v2/team_template_attachments.json", operationId: "getV2TeamTemplateAttachmentsJson" },
  { method: "GET", path: "/v2/team_templates.json", operationId: "getV2TeamTemplatesJson" },
  { method: "GET", path: "/v2/team_templates/{id}.json", operationId: "getV2TeamTemplatesIdJson" },
  { method: "POST", path: "/v2/third_party_live_feed_items", operationId: "postV2ThirdPartyLiveFeedItems" },
  { method: "GET", path: "/v2/users.json", operationId: "getV2UsersJson" },
  { method: "GET", path: "/v2/users/{id}.json", operationId: "getV2UsersIdJson" },
  { method: "PUT", path: "/v2/users/{id}.json", operationId: "putV2UsersIdJson" },
  { method: "GET", path: "/v2/webhook_subscriptions", operationId: "getV2WebhookSubscriptions" },
  { method: "POST", path: "/v2/webhook_subscriptions", operationId: "postV2WebhookSubscriptions" },
  { method: "DELETE", path: "/v2/webhook_subscriptions/{id}", operationId: "deleteV2WebhookSubscriptionsId" },
  { method: "GET", path: "/v2/webhook_subscriptions/{id}", operationId: "getV2WebhookSubscriptionsId" },
  { method: "PUT", path: "/v2/webhook_subscriptions/{id}", operationId: "putV2WebhookSubscriptionsId" },
];

/** 100% of the operations defined in the SalesLoft OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS;

function toOperationId(operation: EndpointSpec): string {
  return operation.operationId;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function appendQuery(url: URL, key: string, value: QueryValue): void {
  if (value === undefined || value === null || value === "") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      url.searchParams.append(key, String(item));
    }
    return;
  }
  url.searchParams.set(key, String(value));
}

function encodeFormBody(body: unknown): string | undefined {
  if (body === undefined || body === null) {
    return undefined;
  }
  const params = new URLSearchParams();
  const walk = (prefix: string, value: unknown): void => {
    if (value === undefined || value === null) {
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(`${prefix}[${index}]`, item));
      return;
    }
    if (typeof value === "object") {
      for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
        walk(prefix ? `${prefix}[${key}]` : key, nested);
      }
      return;
    }
    params.append(prefix, String(value));
  };
  if (typeof body === "object") {
    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      walk(key, value);
    }
  } else {
    params.append("data", String(body));
  }
  return params.toString();
}

function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params?.[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the SalesLoft Platform API v2.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.SALESLOFT_TOKEN });
 * const people = await client.request("GET", "/v2/people.json", { query: { per_page: 10 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      appendQuery(url, key, value);
    }
    return url;
  }

  /** Declared operations of the underlying OpenAPI document. */
  get endpoints(): readonly EndpointSpec[] {
    return OPERATIONS;
  }

  /** Invoke one operation by method and path template. */
  async request<T = unknown>(
    method: string,
    pathTemplate: string,
    input: CallInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const operation = OPERATIONS.find(
      (entry) => entry.method === method.toUpperCase() && entry.path === pathTemplate
    );
    if (!operation) {
      throw new Error(`Unknown operation: ${method.toUpperCase()} ${pathTemplate}`);
    }
    const path = fillPath(operation.path, input.path);
    const url = this.buildUrl(path, input.query);
    return this.send<T>(operation.method, url, path, input.body, options);
  }

  /** Invoke one operation from the OpenAPI manifest by its index. */
  async call<T = unknown>(
    operationId: string,
    input: CallInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const operation = OPERATIONS.find((entry) => toOperationId(entry) === operationId);
    if (!operation) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(operation.method, operation.path, input, options);
  }

  private async send<T>(
    method: string,
    url: URL,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        const encoded = encodeFormBody(body);
        if (encoded !== undefined && method !== "GET" && method !== "HEAD") {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          init.body = encoded;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
