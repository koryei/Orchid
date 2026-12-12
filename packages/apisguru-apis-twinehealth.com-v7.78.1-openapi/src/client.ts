/**
 * Zero-dependency TypeScript SDK for the Fitbit Plus (Twine Health) public API.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 *
 * Every operation is one row of the {@link SDK_ENDPOINTS} table. One generic
 * dispatcher implements all of them, and the typed method surface is a merged
 * interface: types are erased, so 62 named methods cost the bundle nothing.
 */
import {
  RefreshMutex,
  UnsafeInputError,
  assertSafeHeader,
  assertSafePathParam,
  assertSafeQuery,
  hasPrototypePollution,
  limitLength,
  redactSecrets,
  safeJsonStringify,
} from "./security.js";

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type JsonObject = { readonly [key: string]: Json };
export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** One `(METHOD, path)` pair of the OpenAPI document. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Paging, sorting, sparse-fieldset and filtering parameters shared by list endpoints. */
export interface ListQuery {
  readonly "page[number]"?: number;
  readonly "page[size]"?: number;
  readonly "page[limit]"?: number;
  readonly "page[cursor]"?: string;
  readonly "page[after]"?: string;
  readonly include?: string;
  readonly sort?: string;
  /** Each entry becomes a `filter[<key>]` query parameter. */
  readonly filters?: { readonly [key: string]: string | number | boolean };
}

export interface Links {
  readonly first?: string;
  readonly last?: string;
  readonly next?: string;
  readonly prev?: string;
  readonly self?: string;
  readonly related?: string;
}

export interface Meta {
  readonly count?: number;
  readonly req_id?: string;
  readonly ignored?: readonly string[];
}

export type Attributes = { readonly [key: string]: Json | undefined };

/** A JSON:API resource object. */
export interface Resource<A = Attributes> {
  readonly id?: string;
  readonly type: string;
  readonly attributes?: A;
  readonly relationships?: JsonObject;
  readonly links?: Links;
}

/** A JSON:API document, single or collection. */
export interface Document<D> {
  readonly data: D;
  readonly included?: readonly Resource[];
  readonly links?: Links;
  readonly meta?: Meta;
}

export interface ErrorItem {
  readonly code?: string;
  readonly detail?: string;
  readonly status?: string;
  readonly title?: string;
  readonly source?: { readonly parameter?: string; readonly pointer?: string };
}

export interface ErrorDocument {
  readonly errors?: readonly ErrorItem[];
  readonly meta?: Meta;
}

export interface PatientAttributes {
  readonly first_name?: string;
  readonly last_name?: string;
  readonly birth_date?: string;
  readonly email_address?: string;
  readonly gender?: "male" | "female" | "other";
  readonly archived?: boolean;
  readonly note?: string;
  readonly enrolled_at?: string;
  readonly invited_at?: string;
  readonly updated_at?: string;
  readonly identifiers?: readonly { readonly system?: string; readonly value?: string; readonly label?: string }[];
}

export interface ActionAttributes {
  readonly title?: string;
  readonly type?: string;
  readonly tracking?: boolean;
  readonly metric_required?: boolean;
  readonly effective_from?: string;
  readonly effective_to?: string;
  readonly details?: JsonObject;
}

export type CalendarEventType = "plan-check-in" | "reminder" | "telephone-call" | "office-visit" | "video-call";
export type AttendeeResponseStatus = "needsAction" | "declined" | "tentative" | "accepted";

export interface CalendarEventAttributes {
  readonly title?: string;
  readonly type?: CalendarEventType;
  readonly all_day?: boolean;
  readonly start_at?: string;
  readonly end_at?: string;
  readonly time_zone?: string;
  readonly location?: string;
  readonly description?: string;
  readonly completed_at?: string;
  readonly completed_by?: JsonObject;
  readonly attendees?: readonly { readonly user?: string; readonly response_status?: AttendeeResponseStatus }[];
}

export interface GroupAttributes {
  readonly name?: string;
  readonly bio?: string;
}

export interface CoachAttributes {
  readonly first_name?: string;
  readonly last_name?: string;
}

export interface OrganizationAttributes {
  readonly name?: string;
}

export interface TokenAttributes {
  readonly access_token?: string;
  readonly refresh_token?: string;
  readonly token_type?: "bearer";
  readonly expires_in?: number;
}

export interface EmailHistoryAttributes {
  readonly email_address?: string;
  readonly email_type?: string;
  readonly send_time?: string;
  readonly status_times?: JsonObject;
}

export interface HealthProfileAttributes {
  readonly stats?: readonly { readonly category?: string; readonly answered?: number; readonly total?: number }[];
}

export interface HealthQuestionDefinitionAttributes {
  readonly text?: string;
  readonly category?: "lifestyle_behaviors" | "mental_wellbeing" | "preventative_care";
  readonly format?: JsonObject;
  readonly requirements?: readonly JsonObject[];
}

export interface PlanSummaryAttributes {
  readonly effective_from?: string;
  readonly time_zone?: string;
  readonly adherence?: JsonObject;
  readonly critical?: JsonObject;
  readonly window_order?: readonly JsonObject[];
}

export interface RewardProgramAttributes {
  readonly name?: string;
  readonly tagline?: string;
  readonly description?: string;
  readonly budget_unit?: "dollar" | "point" | "credit";
  readonly budget_value?: number;
  readonly duration_active?: number;
  readonly fulfill_as_earned?: boolean;
  readonly frozen?: boolean;
  readonly start_at?: string;
  readonly end_at?: string;
}

export interface RewardAttributes {
  readonly description?: string;
  readonly allocated_value?: number;
  readonly allocated_unit?: string;
  readonly allocated_at?: string;
  readonly target_at?: string;
  readonly earned_value?: number;
  readonly fulfilled_value?: number;
}

export type PatientResource = Resource<PatientAttributes>;
export type ActionResource = Resource<ActionAttributes>;
export type BundleResource = Resource;
export type CalendarEventResource = Resource<CalendarEventAttributes>;
export type CalendarEventResponseResource = Resource;
export type CoachResource = Resource<CoachAttributes>;
export type EmailHistoryResource = Resource<EmailHistoryAttributes>;
export type GroupResource = Resource<GroupAttributes>;
export type HealthProfileResource = Resource<HealthProfileAttributes>;
export type HealthProfileAnswerResource = Resource;
export type HealthProfileQuestionResource = Resource;
export type HealthQuestionDefinitionResource = Resource<HealthQuestionDefinitionAttributes>;
export type OrganizationResource = Resource<OrganizationAttributes>;
export type PatientHealthMetricResource = Resource;
export type PatientHealthResultResource = Resource;
export type PatientPlanSummaryResource = Resource<PlanSummaryAttributes>;
export type RewardResource = Resource<RewardAttributes>;
export type RewardEarningResource = Resource;
export type RewardEarningFulfillmentResource = Resource;
export type RewardProgramResource = Resource<RewardProgramAttributes>;
export type RewardProgramActivationResource = Resource;
export type TokenResource = Resource<TokenAttributes>;

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: JsonObject;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  /** Called at most once per expired token, even under concurrent 401 responses. */
  readonly refreshToken?: (expiredToken: string | undefined) => Promise<string>;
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

export { UnsafeInputError } from "./security.js";

const DEFAULT_BASE_URL = "https://api.twinehealth.com/pub";
const JSON_API = "application/vnd.api+json";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PAGE_KEYS = ["page[number]", "page[size]", "page[limit]", "page[cursor]", "page[after]"] as const;
const MAX_RESPONSE_CHARS = 5_000_000;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * One `"METHOD /path operationId"` row per OpenAPI operation. The dispatcher
 * parses the method and path back out, so the table is the single source of
 * truth for {@link SDK_ENDPOINTS} and the MCP tool registry.
 */
const ROUTES: readonly string[] = [
  "POST /action createAction",
  "GET /action/{id} fetchAction",
  "PATCH /action/{id} updateAction",
  "POST /bundle createBundle",
  "GET /bundle/{id} fetchBundle",
  "PATCH /bundle/{id} updateBundle",
  "GET /calendar_event fetchCalendarEvents",
  "POST /calendar_event createCalendarEvent",
  "DELETE /calendar_event/{id} deleteCalendarEvent",
  "GET /calendar_event/{id} fetchCalendarEvent",
  "PATCH /calendar_event/{id} updateCalendarEvent",
  "POST /calendar_event_response createCalendarEventResponse",
  "GET /coach fetchCoaches",
  "GET /coach/{id} fetchCoach",
  "GET /email_history fetchEmailHistories",
  "GET /email_history/{id} fetchEmailHistory",
  "GET /group fetchGroups",
  "POST /group createGroup",
  "GET /group/{id} fetchGroup",
  "GET /health_profile fetchHealthProfiles",
  "GET /health_profile/{id} fetchHealthProfile",
  "GET /health_profile_answer fetchHealthProfileAnswers",
  "GET /health_profile_answer/{id} fetchHealthProfileAnswer",
  "GET /health_profile_question fetchHealthProfileQuestions",
  "GET /health_profile_question/{id} fetchHealthProfileQuestion",
  "GET /health_question_definition fetchHealthQuestionDefinitions",
  "GET /health_question_definition/{id} fetchHealthQuestionDefinition",
  "POST /oauth/token createToken",
  "GET /oauth/token/{id}/groups fetchTokenGroups",
  "GET /oauth/token/{id}/organization fetchTokenOrganization",
  "GET /organization/{id} fetchOrganization",
  "GET /patient fetchPatients",
  "POST /patient createPatient",
  "PUT /patient upsertPatient",
  "GET /patient/{id} fetchPatient",
  "PATCH /patient/{id} updatePatient",
  "GET /patient/{id}/coaches fetchPatientCoaches",
  "GET /patient/{id}/groups fetchPatientGroups",
  "GET /patient_health_metric fetchPatientHealthMetrics",
  "POST /patient_health_metric createPatientHealthMetric",
  "GET /patient_health_metric/{id} fetchPatientHealthMetric",
  "GET /patient_plan_summary fetchPatientPlanSummaries",
  "GET /patient_plan_summary/{id} fetchPatientPlanSummary",
  "PATCH /patient_plan_summary/{id} updatePatientPlanSummary",
  "GET /result fetchPatientHealthResults",
  "GET /result/{id} fetchPatientHealthResult",
  "GET /reward fetchRewards",
  "POST /reward createReward",
  "GET /reward/{id} fetchReward",
  "GET /reward_earning fetchRewardEarnings",
  "POST /reward_earning createRewardEarning",
  "GET /reward_earning/{id} fetchRewardEarning",
  "GET /reward_earning_fulfillment fetchRewardEarningFulfillments",
  "POST /reward_earning_fulfillment createRewardEarningFulfillment",
  "GET /reward_earning_fulfillment/{id} fetchRewardEarningFulfillment",
  "GET /reward_program fetchRewardPrograms",
  "POST /reward_program createRewardProgram",
  "GET /reward_program/{id} fetchRewardProgram",
  "GET /reward_program/{id}/group fetchRewardProgramGroup",
  "GET /reward_program_activation fetchRewardProgramActivations",
  "POST /reward_program_activation createRewardProgramActivation",
  "GET /reward_program_activation/{id} fetchRewardProgramActivation",
];

export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => {
  const [method, path, operationId] = row.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
});

function parseBody(text: string): unknown {
  const bounded = limitLength(text, MAX_RESPONSE_CHARS);
  if (bounded.length === 0) return undefined;
  try {
    return JSON.parse(bounded) as unknown;
  } catch {
    return bounded;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Flattens a {@link ListQuery} into literal OpenAPI query parameter names. */
export function toQueryParams(query?: ListQuery): QueryParams {
  const out: { [key: string]: QueryValue } = {};
  if (!query) return out;
  for (const key of PAGE_KEYS) {
    const value = query[key];
    if (value !== undefined) out[key] = value;
  }
  if (query.include !== undefined) out.include = query.include;
  if (query.sort !== undefined) out.sort = query.sort;
  for (const [key, value] of Object.entries(query.filters ?? {})) {
    if (FORBIDDEN_KEYS.has(key)) throw new UnsafeInputError("Unsafe filter parameter name");
    out[`filter[${key}]`] = value;
  }
  return out;
}

/** Builds a request URL, substituting path parameters and appending the query string. */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") throw new UnsafeInputError("Base URL must not embed credentials");
  for (const forbidden of ["@", "\\", "\r", "\n", "\0"]) {
    if (pathTemplate.includes(forbidden)) throw new UnsafeInputError("Unsafe path template");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return assertSafePathParam(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin || url.hostname !== base.hostname) {
    throw new UnsafeInputError("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (FORBIDDEN_KEYS.has(key)) throw new UnsafeInputError("Unsafe query parameter name");
      url.searchParams.set(key, assertSafeQuery(key, String(value)));
    }
  }
  return url;
}

/** Validates a request body before it is serialised, refusing pollution payloads. */
export function assertSafeBody(body: unknown): string {
  if (hasPrototypePollution(body)) throw new UnsafeInputError("Unsafe request body: prototype pollution");
  return safeJsonStringify(body);
}

/** Mutable working copy of the options one dispatcher call carried. */
interface Draft {
  id?: string;
  body?: JsonObject;
  query?: QueryParams;
  headers?: { [key: string]: string };
  signal?: AbortSignal;
}

/** True for any AbortSignal-like object, including the one Bun's fetch hands out. */
function isAbortSignal(value: unknown): value is AbortSignal {
  if (value === null || typeof value !== "object") return false;
  const candidate = value as { aborted?: unknown; addEventListener?: unknown };
  return typeof candidate.aborted === "boolean" && typeof candidate.addEventListener === "function";
}

/** Splits positional SDK arguments (id, body, query/headers/signal options) apart. */
function splitArgs(args: readonly unknown[]): Draft {
  const draft: Draft = {};
  for (const value of args) {
    if (typeof value === "string") draft.id = value;
    else if (isAbortSignal(value)) draft.signal = value;
    else if (value !== null && typeof value === "object") {
      const record = value as { readonly [key: string]: unknown };
      const keys = Object.keys(record);
      if (keys.some((key) => key === "query" || key === "body" || key === "headers" || key === "signal")) {
        Object.assign(draft, record);
      } else if (keys.some((key) => key === "data" || key === "meta")) {
        draft.body = record as JsonObject;
      } else if (keys.every((key) => key.startsWith("page[") || key === "include" || key === "sort" || key === "filters")) {
        draft.query = toQueryParams(record as ListQuery);
      } else {
        draft.headers = record as { [key: string]: string };
      }
    }
  }
  return draft;
}

export class TwineHealthClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly refreshToken?: (expiredToken: string | undefined) => Promise<string>;
  private readonly refreshMutex = new RefreshMutex();
  private token: string | undefined;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.refreshToken = config.refreshToken;

    const headers: { [key: string]: string } = { Accept: JSON_API };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.token) {
      this.token = config.token;
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    }
    this.defaultHeaders = headers;
  }

  private async refresh(expired: string | undefined): Promise<void> {
    if (!this.refreshToken) return;
    await this.refreshMutex.run(async () => {
      if (this.token !== expired) return;
      const next = await this.refreshToken?.(expired);
      if (next) {
        this.token = next;
        (this.defaultHeaders as { [key: string]: string }).Authorization = `Bearer ${assertSafeHeader(
          "Authorization",
          next
        )}`;
      }
    });
  }

  private async send<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(assertSafeHeader(key, key), assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", JSON_API);
        body = assertSafeBody(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = limitLength(await response.text(), MAX_RESPONSE_CHARS);
        if (response.ok) return parseBody(text) as T;
        if (response.status === 401 && this.refreshToken && attempt < this.maxRetries) {
          await this.refresh(this.token);
          attempt += 1;
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          redactSecrets(`Twine Health request failed with status ${response.status}`),
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) {
          if (error instanceof UnsafeInputError) throw error;
          throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed"));
        }
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Runs one operation row with the arguments a caller supplied. */
  async operation(operationId: string, ...args: readonly unknown[]): Promise<unknown> {
    const spec = SDK_ENDPOINTS.find((candidate) => candidate.operationId === operationId);
    if (!spec) throw new Error(`Unknown operation: ${operationId}`);
    const draft = splitArgs(args);
    const pathParams = draft.id === undefined ? undefined : { id: draft.id };
    return this.send(spec.method as HttpMethod, spec.path, pathParams, draft);
  }
}

for (const spec of SDK_ENDPOINTS) {
  const key = spec.operationId;
  if (key in TwineHealthClient.prototype) continue;
  Object.defineProperty(TwineHealthClient.prototype, key, {
    value: function (this: TwineHealthClient, ...args: readonly unknown[]): Promise<unknown> {
      return this.operation(key, ...args);
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
}

export function createClient(config: ClientConfig = {}): TwineHealthClient {
  return new TwineHealthClient(config);
}

/** Typed method surface; the dispatcher installs one implementation per table row. */
export interface TwineHealthClient {
  createAction(body: JsonObject): Promise<Document<ActionResource>>;
  fetchAction(id: string): Promise<Document<ActionResource>>;
  updateAction(id: string, body: JsonObject): Promise<Document<ActionResource>>;
  createBundle(body: JsonObject): Promise<Document<BundleResource>>;
  fetchBundle(id: string): Promise<Document<BundleResource>>;
  updateBundle(id: string, body: JsonObject): Promise<Document<BundleResource>>;
  fetchCalendarEvents(query?: ListQuery): Promise<Document<CalendarEventResource[]>>;
  createCalendarEvent(body: JsonObject): Promise<Document<CalendarEventResource>>;
  deleteCalendarEvent(id: string): Promise<void>;
  fetchCalendarEvent(id: string): Promise<Document<CalendarEventResource>>;
  updateCalendarEvent(id: string, body: JsonObject): Promise<Document<CalendarEventResource>>;
  createCalendarEventResponse(body: JsonObject): Promise<Document<CalendarEventResponseResource>>;
  fetchCoaches(query?: ListQuery): Promise<Document<CoachResource[]>>;
  fetchCoach(id: string): Promise<Document<CoachResource>>;
  fetchEmailHistories(query?: ListQuery): Promise<Document<EmailHistoryResource[]>>;
  fetchEmailHistory(id: string): Promise<Document<EmailHistoryResource>>;
  fetchGroups(query?: ListQuery): Promise<Document<GroupResource[]>>;
  createGroup(body: JsonObject): Promise<Document<GroupResource>>;
  fetchGroup(id: string): Promise<Document<GroupResource>>;
  fetchHealthProfiles(query?: ListQuery): Promise<Document<HealthProfileResource[]>>;
  fetchHealthProfile(id: string, query?: ListQuery): Promise<Document<HealthProfileResource>>;
  fetchHealthProfileAnswers(query?: ListQuery): Promise<Document<HealthProfileAnswerResource[]>>;
  fetchHealthProfileAnswer(id: string, query?: ListQuery): Promise<Document<HealthProfileAnswerResource>>;
  fetchHealthProfileQuestions(query?: ListQuery): Promise<Document<HealthProfileQuestionResource[]>>;
  fetchHealthProfileQuestion(id: string, query?: ListQuery): Promise<Document<HealthProfileQuestionResource>>;
  fetchHealthQuestionDefinitions(): Promise<Document<HealthQuestionDefinitionResource[]>>;
  fetchHealthQuestionDefinition(id: string): Promise<Document<HealthQuestionDefinitionResource>>;
  createToken(body: JsonObject, query?: ListQuery): Promise<Document<TokenResource>>;
  fetchTokenGroups(id: string): Promise<Document<GroupResource[]>>;
  fetchTokenOrganization(id: string): Promise<Document<OrganizationResource>>;
  fetchOrganization(id: string): Promise<Document<OrganizationResource>>;
  fetchPatients(query?: ListQuery): Promise<Document<PatientResource[]>>;
  createPatient(body: JsonObject): Promise<Document<PatientResource>>;
  upsertPatient(body: JsonObject): Promise<Document<PatientResource>>;
  fetchPatient(id: string): Promise<Document<PatientResource>>;
  updatePatient(id: string, body: JsonObject): Promise<Document<PatientResource>>;
  fetchPatientCoaches(id: string): Promise<Document<CoachResource[]>>;
  fetchPatientGroups(id: string): Promise<Document<GroupResource[]>>;
  fetchPatientHealthMetrics(query?: ListQuery): Promise<Document<PatientHealthMetricResource[]>>;
  createPatientHealthMetric(body: JsonObject): Promise<Document<PatientHealthMetricResource>>;
  fetchPatientHealthMetric(id: string): Promise<Document<PatientHealthMetricResource>>;
  fetchPatientPlanSummaries(query?: ListQuery): Promise<Document<PatientPlanSummaryResource[]>>;
  fetchPatientPlanSummary(id: string, query?: ListQuery): Promise<Document<PatientPlanSummaryResource>>;
  updatePatientPlanSummary(id: string, body: JsonObject): Promise<Document<PatientPlanSummaryResource>>;
  fetchPatientHealthResults(query?: ListQuery): Promise<Document<PatientHealthResultResource[]>>;
  fetchPatientHealthResult(id: string): Promise<Document<PatientHealthResultResource>>;
  fetchRewards(query?: ListQuery): Promise<Document<RewardResource[]>>;
  createReward(body: JsonObject): Promise<Document<RewardResource>>;
  fetchReward(id: string): Promise<Document<RewardResource>>;
  fetchRewardEarnings(query?: ListQuery): Promise<Document<RewardEarningResource[]>>;
  createRewardEarning(body: JsonObject): Promise<Document<RewardEarningResource>>;
  fetchRewardEarning(id: string): Promise<Document<RewardEarningResource>>;
  fetchRewardEarningFulfillments(query?: ListQuery): Promise<Document<RewardEarningFulfillmentResource[]>>;
  createRewardEarningFulfillment(body: JsonObject): Promise<Document<RewardEarningFulfillmentResource>>;
  fetchRewardEarningFulfillment(id: string): Promise<Document<RewardEarningFulfillmentResource>>;
  fetchRewardPrograms(query?: ListQuery): Promise<Document<RewardProgramResource[]>>;
  createRewardProgram(body: JsonObject): Promise<Document<RewardProgramResource>>;
  fetchRewardProgram(id: string): Promise<Document<RewardProgramResource>>;
  fetchRewardProgramGroup(id: string): Promise<Document<GroupResource[]>>;
  fetchRewardProgramActivations(query?: ListQuery): Promise<Document<RewardProgramActivationResource[]>>;
  createRewardProgramActivation(body: JsonObject): Promise<Document<RewardProgramActivationResource>>;
  fetchRewardProgramActivation(id: string): Promise<Document<RewardProgramActivationResource>>;
}
