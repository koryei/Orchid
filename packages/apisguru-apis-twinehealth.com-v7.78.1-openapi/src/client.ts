/**
 * Zero-dependency TypeScript SDK for the Fitbit Plus (Twine Health) public API.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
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
  sanitizeJsonValue,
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
const FORBIDDEN_QUERY_KEYS = new Set(["__proto__", "constructor", "prototype"]);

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
    if (FORBIDDEN_QUERY_KEYS.has(key)) throw new UnsafeInputError("Unsafe filter parameter name");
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
      if (FORBIDDEN_QUERY_KEYS.has(key)) throw new UnsafeInputError("Unsafe query parameter name");
      url.searchParams.set(key, assertSafeQuery(key, String(value)));
    }
  }
  return url;
}

/** Validates a request body before it is serialised, refusing pollution payloads. */
export function assertSafeBody(body: unknown): string {
  if (hasPrototypePollution(body)) throw new UnsafeInputError("Unsafe request body: prototype pollution");
  return safeJsonStringify(sanitizeJsonValue(body));
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/action", operationId: "createAction" },
  { method: "GET", path: "/action/{id}", operationId: "fetchAction" },
  { method: "PATCH", path: "/action/{id}", operationId: "updateAction" },
  { method: "POST", path: "/bundle", operationId: "createBundle" },
  { method: "GET", path: "/bundle/{id}", operationId: "fetchBundle" },
  { method: "PATCH", path: "/bundle/{id}", operationId: "updateBundle" },
  { method: "GET", path: "/calendar_event", operationId: "fetchCalendarEvents" },
  { method: "POST", path: "/calendar_event", operationId: "createCalendarEvent" },
  { method: "DELETE", path: "/calendar_event/{id}", operationId: "deleteCalendarEvent" },
  { method: "GET", path: "/calendar_event/{id}", operationId: "fetchCalendarEvent" },
  { method: "PATCH", path: "/calendar_event/{id}", operationId: "updateCalendarEvent" },
  { method: "POST", path: "/calendar_event_response", operationId: "createCalendarEventResponse" },
  { method: "GET", path: "/coach", operationId: "fetchCoaches" },
  { method: "GET", path: "/coach/{id}", operationId: "fetchCoach" },
  { method: "GET", path: "/email_history", operationId: "fetchEmailHistories" },
  { method: "GET", path: "/email_history/{id}", operationId: "fetchEmailHistory" },
  { method: "GET", path: "/group", operationId: "fetchGroups" },
  { method: "POST", path: "/group", operationId: "createGroup" },
  { method: "GET", path: "/group/{id}", operationId: "fetchGroup" },
  { method: "GET", path: "/health_profile", operationId: "fetchHealthProfiles" },
  { method: "GET", path: "/health_profile/{id}", operationId: "fetchHealthProfile" },
  { method: "GET", path: "/health_profile_answer", operationId: "fetchHealthProfileAnswers" },
  { method: "GET", path: "/health_profile_answer/{id}", operationId: "fetchHealthProfileAnswer" },
  { method: "GET", path: "/health_profile_question", operationId: "fetchHealthProfileQuestions" },
  { method: "GET", path: "/health_profile_question/{id}", operationId: "fetchHealthProfileQuestion" },
  { method: "GET", path: "/health_question_definition", operationId: "fetchHealthQuestionDefinitions" },
  { method: "GET", path: "/health_question_definition/{id}", operationId: "fetchHealthQuestionDefinition" },
  { method: "POST", path: "/oauth/token", operationId: "createToken" },
  { method: "GET", path: "/oauth/token/{id}/groups", operationId: "fetchTokenGroups" },
  { method: "GET", path: "/oauth/token/{id}/organization", operationId: "fetchTokenOrganization" },
  { method: "GET", path: "/organization/{id}", operationId: "fetchOrganization" },
  { method: "GET", path: "/patient", operationId: "fetchPatients" },
  { method: "POST", path: "/patient", operationId: "createPatient" },
  { method: "PUT", path: "/patient", operationId: "upsertPatient" },
  { method: "GET", path: "/patient/{id}", operationId: "fetchPatient" },
  { method: "PATCH", path: "/patient/{id}", operationId: "updatePatient" },
  { method: "GET", path: "/patient/{id}/coaches", operationId: "fetchPatientCoaches" },
  { method: "GET", path: "/patient/{id}/groups", operationId: "fetchPatientGroups" },
  { method: "GET", path: "/patient_health_metric", operationId: "fetchPatientHealthMetrics" },
  { method: "POST", path: "/patient_health_metric", operationId: "createPatientHealthMetric" },
  { method: "GET", path: "/patient_health_metric/{id}", operationId: "fetchPatientHealthMetric" },
  { method: "GET", path: "/patient_plan_summary", operationId: "fetchPatientPlanSummaries" },
  { method: "GET", path: "/patient_plan_summary/{id}", operationId: "fetchPatientPlanSummary" },
  { method: "PATCH", path: "/patient_plan_summary/{id}", operationId: "updatePatientPlanSummary" },
  { method: "GET", path: "/result", operationId: "fetchPatientHealthResults" },
  { method: "GET", path: "/result/{id}", operationId: "fetchPatientHealthResult" },
  { method: "GET", path: "/reward", operationId: "fetchRewards" },
  { method: "POST", path: "/reward", operationId: "createReward" },
  { method: "GET", path: "/reward/{id}", operationId: "fetchReward" },
  { method: "GET", path: "/reward_earning", operationId: "fetchRewardEarnings" },
  { method: "POST", path: "/reward_earning", operationId: "createRewardEarning" },
  { method: "GET", path: "/reward_earning/{id}", operationId: "fetchRewardEarning" },
  { method: "GET", path: "/reward_earning_fulfillment", operationId: "fetchRewardEarningFulfillments" },
  { method: "POST", path: "/reward_earning_fulfillment", operationId: "createRewardEarningFulfillment" },
  { method: "GET", path: "/reward_earning_fulfillment/{id}", operationId: "fetchRewardEarningFulfillment" },
  { method: "GET", path: "/reward_program", operationId: "fetchRewardPrograms" },
  { method: "POST", path: "/reward_program", operationId: "createRewardProgram" },
  { method: "GET", path: "/reward_program/{id}", operationId: "fetchRewardProgram" },
  { method: "GET", path: "/reward_program/{id}/group", operationId: "fetchRewardProgramGroup" },
  { method: "GET", path: "/reward_program_activation", operationId: "fetchRewardProgramActivations" },
  { method: "POST", path: "/reward_program_activation", operationId: "createRewardProgramActivation" },
  { method: "GET", path: "/reward_program_activation/{id}", operationId: "fetchRewardProgramActivation" },
];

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
        throw new ApiError(redactSecrets(`Twine Health request failed with status ${response.status}`), response.status, parseBody(text));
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

  private get<T>(path: string, id?: string, query?: ListQuery): Promise<T> {
    return this.send<T>("GET", path, id === undefined ? undefined : { id }, { query: toQueryParams(query) });
  }

  private write<T>(method: HttpMethod, path: string, body: JsonObject, id?: string): Promise<T> {
    return this.send<T>(method, path, id === undefined ? undefined : { id }, { body });
  }

  createAction(body: JsonObject): Promise<Document<ActionResource>> {
    return this.write("POST", "/action", body);
  }

  fetchAction(id: string): Promise<Document<ActionResource>> {
    return this.get("/action/{id}", id);
  }

  updateAction(id: string, body: JsonObject): Promise<Document<ActionResource>> {
    return this.write("PATCH", "/action/{id}", body, id);
  }

  createBundle(body: JsonObject): Promise<Document<BundleResource>> {
    return this.write("POST", "/bundle", body);
  }

  fetchBundle(id: string): Promise<Document<BundleResource>> {
    return this.get("/bundle/{id}", id);
  }

  updateBundle(id: string, body: JsonObject): Promise<Document<BundleResource>> {
    return this.write("PATCH", "/bundle/{id}", body, id);
  }

  fetchCalendarEvents(query?: ListQuery): Promise<Document<CalendarEventResource[]>> {
    return this.get("/calendar_event", undefined, query);
  }

  createCalendarEvent(body: JsonObject): Promise<Document<CalendarEventResource>> {
    return this.write("POST", "/calendar_event", body);
  }

  deleteCalendarEvent(id: string): Promise<void> {
    return this.send<void>("DELETE", "/calendar_event/{id}", { id });
  }

  fetchCalendarEvent(id: string): Promise<Document<CalendarEventResource>> {
    return this.get("/calendar_event/{id}", id);
  }

  updateCalendarEvent(id: string, body: JsonObject): Promise<Document<CalendarEventResource>> {
    return this.write("PATCH", "/calendar_event/{id}", body, id);
  }

  createCalendarEventResponse(body: JsonObject): Promise<Document<CalendarEventResponseResource>> {
    return this.write("POST", "/calendar_event_response", body);
  }

  fetchCoaches(query?: ListQuery): Promise<Document<CoachResource[]>> {
    return this.get("/coach", undefined, query);
  }

  fetchCoach(id: string): Promise<Document<CoachResource>> {
    return this.get("/coach/{id}", id);
  }

  fetchEmailHistories(query?: ListQuery): Promise<Document<EmailHistoryResource[]>> {
    return this.get("/email_history", undefined, query);
  }

  fetchEmailHistory(id: string): Promise<Document<EmailHistoryResource>> {
    return this.get("/email_history/{id}", id);
  }

  fetchGroups(query?: ListQuery): Promise<Document<GroupResource[]>> {
    return this.get("/group", undefined, query);
  }

  createGroup(body: JsonObject): Promise<Document<GroupResource>> {
    return this.write("POST", "/group", body);
  }

  fetchGroup(id: string): Promise<Document<GroupResource>> {
    return this.get("/group/{id}", id);
  }

  fetchHealthProfiles(query?: ListQuery): Promise<Document<HealthProfileResource[]>> {
    return this.get("/health_profile", undefined, query);
  }

  fetchHealthProfile(id: string, query?: ListQuery): Promise<Document<HealthProfileResource>> {
    return this.get("/health_profile/{id}", id, query);
  }

  fetchHealthProfileAnswers(query?: ListQuery): Promise<Document<HealthProfileAnswerResource[]>> {
    return this.get("/health_profile_answer", undefined, query);
  }

  fetchHealthProfileAnswer(id: string, query?: ListQuery): Promise<Document<HealthProfileAnswerResource>> {
    return this.get("/health_profile_answer/{id}", id, query);
  }

  fetchHealthProfileQuestions(query?: ListQuery): Promise<Document<HealthProfileQuestionResource[]>> {
    return this.get("/health_profile_question", undefined, query);
  }

  fetchHealthProfileQuestion(id: string, query?: ListQuery): Promise<Document<HealthProfileQuestionResource>> {
    return this.get("/health_profile_question/{id}", id, query);
  }

  fetchHealthQuestionDefinitions(): Promise<Document<HealthQuestionDefinitionResource[]>> {
    return this.get("/health_question_definition");
  }

  fetchHealthQuestionDefinition(id: string): Promise<Document<HealthQuestionDefinitionResource>> {
    return this.get("/health_question_definition/{id}", id);
  }

  createToken(body: JsonObject, query?: ListQuery): Promise<Document<TokenResource>> {
    return this.send("POST", "/oauth/token", undefined, { body, query: toQueryParams(query) });
  }

  fetchTokenGroups(id: string): Promise<Document<GroupResource[]>> {
    return this.get("/oauth/token/{id}/groups", id);
  }

  fetchTokenOrganization(id: string): Promise<Document<OrganizationResource>> {
    return this.get("/oauth/token/{id}/organization", id);
  }

  fetchOrganization(id: string): Promise<Document<OrganizationResource>> {
    return this.get("/organization/{id}", id);
  }

  fetchPatients(query?: ListQuery): Promise<Document<PatientResource[]>> {
    return this.get("/patient", undefined, query);
  }

  createPatient(body: JsonObject): Promise<Document<PatientResource>> {
    return this.write("POST", "/patient", body);
  }

  upsertPatient(body: JsonObject): Promise<Document<PatientResource>> {
    return this.write("PUT", "/patient", body);
  }

  fetchPatient(id: string): Promise<Document<PatientResource>> {
    return this.get("/patient/{id}", id);
  }

  updatePatient(id: string, body: JsonObject): Promise<Document<PatientResource>> {
    return this.write("PATCH", "/patient/{id}", body, id);
  }

  fetchPatientCoaches(id: string): Promise<Document<CoachResource[]>> {
    return this.get("/patient/{id}/coaches", id);
  }

  fetchPatientGroups(id: string): Promise<Document<GroupResource[]>> {
    return this.get("/patient/{id}/groups", id);
  }

  fetchPatientHealthMetrics(query?: ListQuery): Promise<Document<PatientHealthMetricResource[]>> {
    return this.get("/patient_health_metric", undefined, query);
  }

  createPatientHealthMetric(body: JsonObject): Promise<Document<PatientHealthMetricResource>> {
    return this.write("POST", "/patient_health_metric", body);
  }

  fetchPatientHealthMetric(id: string): Promise<Document<PatientHealthMetricResource>> {
    return this.get("/patient_health_metric/{id}", id);
  }

  fetchPatientPlanSummaries(query?: ListQuery): Promise<Document<PatientPlanSummaryResource[]>> {
    return this.get("/patient_plan_summary", undefined, query);
  }

  fetchPatientPlanSummary(id: string, query?: ListQuery): Promise<Document<PatientPlanSummaryResource>> {
    return this.get("/patient_plan_summary/{id}", id, query);
  }

  updatePatientPlanSummary(id: string, body: JsonObject): Promise<Document<PatientPlanSummaryResource>> {
    return this.write("PATCH", "/patient_plan_summary/{id}", body, id);
  }

  fetchPatientHealthResults(query?: ListQuery): Promise<Document<PatientHealthResultResource[]>> {
    return this.get("/result", undefined, query);
  }

  fetchPatientHealthResult(id: string): Promise<Document<PatientHealthResultResource>> {
    return this.get("/result/{id}", id);
  }

  fetchRewards(query?: ListQuery): Promise<Document<RewardResource[]>> {
    return this.get("/reward", undefined, query);
  }

  createReward(body: JsonObject): Promise<Document<RewardResource>> {
    return this.write("POST", "/reward", body);
  }

  fetchReward(id: string): Promise<Document<RewardResource>> {
    return this.get("/reward/{id}", id);
  }

  fetchRewardEarnings(query?: ListQuery): Promise<Document<RewardEarningResource[]>> {
    return this.get("/reward_earning", undefined, query);
  }

  createRewardEarning(body: JsonObject): Promise<Document<RewardEarningResource>> {
    return this.write("POST", "/reward_earning", body);
  }

  fetchRewardEarning(id: string): Promise<Document<RewardEarningResource>> {
    return this.get("/reward_earning/{id}", id);
  }

  fetchRewardEarningFulfillments(query?: ListQuery): Promise<Document<RewardEarningFulfillmentResource[]>> {
    return this.get("/reward_earning_fulfillment", undefined, query);
  }

  createRewardEarningFulfillment(body: JsonObject): Promise<Document<RewardEarningFulfillmentResource>> {
    return this.write("POST", "/reward_earning_fulfillment", body);
  }

  fetchRewardEarningFulfillment(id: string): Promise<Document<RewardEarningFulfillmentResource>> {
    return this.get("/reward_earning_fulfillment/{id}", id);
  }

  fetchRewardPrograms(query?: ListQuery): Promise<Document<RewardProgramResource[]>> {
    return this.get("/reward_program", undefined, query);
  }

  createRewardProgram(body: JsonObject): Promise<Document<RewardProgramResource>> {
    return this.write("POST", "/reward_program", body);
  }

  fetchRewardProgram(id: string): Promise<Document<RewardProgramResource>> {
    return this.get("/reward_program/{id}", id);
  }

  fetchRewardProgramGroup(id: string): Promise<Document<GroupResource[]>> {
    return this.get("/reward_program/{id}/group", id);
  }

  fetchRewardProgramActivations(query?: ListQuery): Promise<Document<RewardProgramActivationResource[]>> {
    return this.get("/reward_program_activation", undefined, query);
  }

  createRewardProgramActivation(body: JsonObject): Promise<Document<RewardProgramActivationResource>> {
    return this.write("POST", "/reward_program_activation", body);
  }

  fetchRewardProgramActivation(id: string): Promise<Document<RewardProgramActivationResource>> {
    return this.get("/reward_program_activation/{id}", id);
  }
}

export function createClient(config: ClientConfig = {}): TwineHealthClient {
  return new TwineHealthClient(config);
}
