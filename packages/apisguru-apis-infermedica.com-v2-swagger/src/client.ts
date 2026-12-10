/**
 * Zero-dependency TypeScript SDK for the Infermedica API v2
 * (`apisguru-apis-infermedica.com-v2-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Infermedica OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/concepts", operationId: "getConcepts" },
  { method: "GET", path: "/concepts/{id}", operationId: "getConcept" },
  { method: "GET", path: "/conditions", operationId: "getAllConditions" },
  { method: "GET", path: "/conditions/{id}", operationId: "getCondition" },
  { method: "POST", path: "/diagnosis", operationId: "computeDiagnosis" },
  { method: "POST", path: "/explain", operationId: "computeExplanation" },
  { method: "GET", path: "/info", operationId: "getDatabaseInfo" },
  { method: "GET", path: "/lab_tests", operationId: "getAllLabTests" },
  { method: "GET", path: "/lab_tests/{id}", operationId: "getLabTest" },
  { method: "GET", path: "/lookup", operationId: "getMatchingObservation" },
  { method: "POST", path: "/parse", operationId: "getMentions" },
  { method: "POST", path: "/rationale", operationId: "computeRationale" },
  { method: "POST", path: "/red_flags", operationId: "computeRedFlags" },
  { method: "GET", path: "/risk_factors", operationId: "getAllRiskFactors" },
  { method: "GET", path: "/risk_factors/{id}", operationId: "getRiskFactor" },
  { method: "GET", path: "/search", operationId: "getMatchingObservations" },
  { method: "POST", path: "/suggest", operationId: "getSuggestions" },
  { method: "GET", path: "/symptoms", operationId: "getAllSymptoms" },
  { method: "GET", path: "/symptoms/{id}", operationId: "getSymptom" },
  { method: "POST", path: "/triage", operationId: "computeTriage" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters, including repeated (array) values. */
export type QueryInput = Record<string, QueryValue | readonly (string | number)[]>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Infermedica `App-Id` credential, sent as a header when present. */
  appId?: string;
  /** Infermedica `App-Key` credential, sent as a header when present. */
  appKey?: string;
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

/** Age accepted by the diagnostic engine: years, a numeric string or a structured value. */
export type AgeInput = number | string | { value: number; unit?: "year" | "month" };

/** Patient sex accepted by the diagnostic engine. */
export type Sex = "male" | "female";

/** Answer choice attached to a piece of evidence. */
export type ChoiceId = "present" | "absent" | "unknown";

/** Origin of a piece of evidence. */
export type EvidenceSource = "initial" | "suggest" | "predefined" | "red_flags";

/** A single observation (or condition) answer supplied to the engine. */
export interface Evidence {
  id: string;
  choice_id: ChoiceId;
  source?: EvidenceSource;
  observed_at?: string;
}

/** Shared age query parameters. */
export interface AgeQuery {
  ageValue?: number;
  ageUnit?: "year" | "month";
}

/** Age query parameters plus the 5-level triage toggle. */
export interface TriageQuery extends AgeQuery {
  enableTriage5?: boolean;
}

/** Query parameters of `GET /concepts`. */
export interface ConceptsParams {
  ids?: string;
  types?: string;
}

/** Query parameters of `GET /lookup`. */
export interface LookupParams {
  phrase: string;
  sex?: Sex;
  ageValue?: number;
  ageUnit?: "year" | "month";
}

/** Query parameters of `GET /search`. */
export interface SearchParams extends LookupParams {
  maxResults?: number;
  type?: readonly ("symptom" | "risk_factor" | "lab_test")[];
}

/** Query parameters of `POST /red_flags` and `POST /suggest`. */
export interface MaxResultsParams {
  maxResults?: number;
}

/** Concept entry returned by `GET /concepts`. */
export interface ConceptItem {
  id?: string;
  name?: string;
  common_name?: string;
  type?: "condition" | "symptom" | "risk_factor" | "lab_test";
}

/** A patient payload shared by the diagnostic endpoints. */
export interface PatientPayload {
  sex: Sex;
  age: AgeInput;
  evidence?: Evidence[];
  extras?: Record<string, unknown>;
  evaluated_at?: string;
}

/** Request body of `POST /diagnosis`, `POST /red_flags` and `POST /triage`. */
export type DiagnosisRequest = PatientPayload;

/** Request body of `POST /explain`. */
export interface ExplanationRequest extends PatientPayload {
  target: string;
}

/** Request body of `POST /rationale`. */
export type RationaleRequest = PatientPayload;

/** Request body of `POST /suggest`. */
export interface SuggestRequest {
  sex?: Sex;
  age?: AgeInput;
  evidence?: Evidence[];
  extras?: Record<string, unknown>;
  evaluated_at?: string;
}

/** Request body of `POST /parse`. */
export interface ParseRequest {
  text: string;
  concept_types?: ("symptom" | "risk_factor")[];
  context?: string[];
  correct_spelling?: boolean;
  include_tokens?: boolean;
}

/** Answer choice offered in a follow-up question. */
export interface Choice {
  id: ChoiceId;
  label: string;
}

/** One observation inside a follow-up question. */
export interface QuestionItem {
  id: string;
  name: string;
  choices: Choice[];
}

/** Follow-up question returned by the diagnostic engine. */
export interface Question {
  type?: "single" | "group_single" | "group_multiple";
  text: string;
  items: QuestionItem[];
  extras?: Record<string, unknown>;
}

/** Condition probability entry. */
export interface ConditionProbability {
  id: string;
  name: string;
  probability: number;
  common_name?: string;
}

/** Response of `POST /diagnosis`. */
export interface DiagnosisResponse {
  conditions?: ConditionProbability[];
  question?: Question;
  should_stop?: boolean;
  extras?: Record<string, unknown>;
}

/** Observation referenced by an explanation. */
export interface ExplanationEvidence {
  id: string;
  name: string;
  common_name?: string;
}

/** Response of `POST /explain`. */
export interface ExplanationResponse {
  supporting_evidence: ExplanationEvidence[];
  conflicting_evidence: ExplanationEvidence[];
  unconfirmed_evidence: ExplanationEvidence[];
}

/** Rationale parameter entry. */
export interface RationaleParam {
  id: string;
  name: string;
  common_name?: string;
}

/** Response of `POST /rationale`. */
export interface RationaleResponse {
  type: "r0" | "r1" | "r2" | "r3" | "r4" | "r5" | "r6";
  condition_params?: RationaleParam[];
  observation_params?: RationaleParam[];
}

/** Observation mention returned by `POST /parse`. */
export interface ObservationMention {
  id: string;
  name: string;
  orth: string;
  choice_id: ChoiceId;
  head_position: number;
  positions: number[];
  common_name?: string;
}

/** Response of `POST /parse`. */
export interface ParseResponse {
  mentions: ObservationMention[];
  obvious: boolean;
  tokens?: string[];
}

/** Lab test result entry. */
export interface LabTestResult {
  id: string;
  type: "very_low" | "low" | "normal" | "high" | "very_high" | "absent" | "present";
}

/** Lab test listing entry. */
export interface LabTest {
  id: string;
  name: string;
  category?: string;
  common_name?: string;
  results?: LabTestResult[];
}

/** Lab test details entry. */
export type LabTestDetails = LabTest;

/** Symptom listing entry. */
export interface Symptom {
  id: string;
  name: string;
  sex_filter: "both" | "male" | "female";
  category?: string;
  common_name?: string;
  children?: Record<string, unknown>;
  extras?: Record<string, unknown>;
  image_source?: string;
  image_url?: string;
  parent_id?: string;
  parent_relation?:
    | "base"
    | "duration"
    | "severity"
    | "character"
    | "exacerbating_factor"
    | "diminishing_factor"
    | "location"
    | "radiation";
}

/** Symptom details entry. */
export interface SymptomDetails extends Symptom {
  question: string;
}

/** Risk factor listing entry. */
export interface RiskFactor {
  id: string;
  name: string;
  sex_filter: "both" | "male" | "female";
  category?: string;
  common_name?: string;
  extras?: Record<string, unknown>;
  image_source?: string;
  image_url?: string;
}

/** Risk factor details entry. */
export interface RiskFactorDetails extends RiskFactor {
  question: string;
}

/** Condition listing entry. */
export interface Condition {
  id: string;
  name: string;
  categories: string[];
  sex_filter: "both" | "male" | "female";
  acuteness?: "chronic" | "chronic_with_exacerbations" | "acute_potentially_chronic" | "acute";
  common_name?: string;
  extras?: Record<string, unknown>;
  prevalence?: "very_rare" | "rare" | "moderate" | "common";
  severity?: "mild" | "moderate" | "severe";
  triage_level?: TriageLevel;
}

/** Condition details entry. */
export type ConditionDetails = Condition;

/** Triage level produced by the engine. */
export type TriageLevel = "emergency_ambulance" | "emergency" | "consultation_24" | "consultation" | "self_care";

/** Serious observation reported by triage. */
export interface SeriousObservation {
  id: string;
  name: string;
  common_name?: string;
  is_emergency?: boolean;
}

/** Response of `POST /triage`. */
export interface TriageResponse {
  triage_level?: TriageLevel;
  root_cause?: "r1" | "r2" | "r3" | "r4" | "r5" | "r6" | "r7" | "r8" | "r9" | "r10" | "r11" | "r12";
  serious?: SeriousObservation[];
  teleconsultation_applicable?: boolean;
}

/** Search hit returned by `GET /search` and `GET /lookup`. */
export interface SearchResult {
  id: string;
  label: string;
}

/** Suggestion entry returned by `POST /suggest` and `POST /red_flags`. */
export interface SuggestResult {
  id: string;
  name: string;
  common_name?: string;
}

/** Response of `GET /info`. */
export interface Info {
  symptoms_count: number;
  conditions_count: number;
  risk_factors_count: number;
  lab_tests_count: number;
  updated_at: string;
  api_version?: string;
}

const DEFAULT_BASE_URL = "https://api.infermedica.com/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%2e") || raw.includes("%2E")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function appendQuery(url: URL, query: QueryInput): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "object") {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function ageQuery(params: AgeQuery): Record<string, QueryValue> {
  return { "age.value": params.ageValue, "age.unit": params.ageUnit };
}

function triageQuery(params: TriageQuery): Record<string, QueryValue> {
  return { ...ageQuery(params), enable_triage_5: params.enableTriage5 };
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

/**
 * Typed client for the Infermedica API v2.
 *
 * @example
 * const client = new OrchidClient({ appId, appKey });
 * const symptoms = await client.getAllSymptoms({ ageValue: 34 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly appKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.appKey = options.appKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: Record<string, string | number | boolean>, query?: QueryInput): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base).origin;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${origin}${new URL(base).pathname.replace(/\/+$/, "")}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** `GET /concepts` - list concepts filtered by ids and types. */
  getConcepts(params: ConceptsParams = {}, options: RequestOptions = {}): Promise<ConceptItem[]> {
    return this.request<ConceptItem[]>("GET", "/concepts", {
      query: { ids: params.ids, types: params.types },
      options,
    });
  }

  /** `GET /concepts/{id}` - fetch a single concept. */
  getConcept(id: string, options: RequestOptions = {}): Promise<ConceptItem> {
    return this.request<ConceptItem>("GET", "/concepts/{id}", {
      pathParams: { id },
      options,
    });
  }

  /** `GET /conditions` - list all conditions. */
  getAllConditions(params: TriageQuery = {}, options: RequestOptions = {}): Promise<Condition[]> {
    return this.request<Condition[]>("GET", "/conditions", { query: triageQuery(params), options });
  }

  /** `GET /conditions/{id}` - condition details. */
  getCondition(id: string, params: TriageQuery = {}, options: RequestOptions = {}): Promise<ConditionDetails> {
    return this.request<ConditionDetails>("GET", "/conditions/{id}", {
      pathParams: { id },
      query: triageQuery(params),
      options,
    });
  }

  /** `POST /diagnosis` - query the diagnostic engine. */
  computeDiagnosis(body: DiagnosisRequest, options: RequestOptions = {}): Promise<DiagnosisResponse> {
    return this.request<DiagnosisResponse>("POST", "/diagnosis", { body, options });
  }

  /** `POST /explain` - explain which evidence impacts a condition's probability. */
  computeExplanation(body: ExplanationRequest, options: RequestOptions = {}): Promise<ExplanationResponse> {
    return this.request<ExplanationResponse>("POST", "/explain", { body, options });
  }

  /** `GET /info` - database information of the diagnostic engine. */
  getDatabaseInfo(params: AgeQuery = {}, options: RequestOptions = {}): Promise<Info> {
    return this.request<Info>("GET", "/info", { query: ageQuery(params), options });
  }

  /** `GET /lab_tests` - list all lab tests. */
  getAllLabTests(params: AgeQuery = {}, options: RequestOptions = {}): Promise<LabTest[]> {
    return this.request<LabTest[]>("GET", "/lab_tests", { query: ageQuery(params), options });
  }

  /** `GET /lab_tests/{id}` - lab test details. */
  getLabTest(id: string, params: AgeQuery = {}, options: RequestOptions = {}): Promise<LabTestDetails> {
    return this.request<LabTestDetails>("GET", "/lab_tests/{id}", {
      pathParams: { id },
      query: ageQuery(params),
      options,
    });
  }

  /** `GET /lookup` - single observation matching a phrase. */
  getMatchingObservation(params: LookupParams, options: RequestOptions = {}): Promise<SearchResult> {
    return this.request<SearchResult>("GET", "/lookup", {
      query: {
        phrase: params.phrase,
        sex: params.sex,
        "age.value": params.ageValue,
        "age.unit": params.ageUnit,
      },
      options,
    });
  }

  /** `POST /parse` - mentions of observations found in free text. */
  getMentions(body: ParseRequest, options: RequestOptions = {}): Promise<ParseResponse> {
    return this.request<ParseResponse>("POST", "/parse", { body, options });
  }

  /** `POST /rationale` - rationale behind a follow-up question. */
  computeRationale(body: RationaleRequest, options: RequestOptions = {}): Promise<RationaleResponse> {
    return this.request<RationaleResponse>("POST", "/rationale", { body, options });
  }

  /** `POST /red_flags` - possible red flag symptoms. */
  computeRedFlags(
    body: DiagnosisRequest,
    params: MaxResultsParams = {},
    options: RequestOptions = {}
  ): Promise<SuggestResult[]> {
    return this.request<SuggestResult[]>("POST", "/red_flags", {
      query: { max_results: params.maxResults },
      body,
      options,
    });
  }

  /** `GET /risk_factors` - list all risk factors. */
  getAllRiskFactors(params: TriageQuery = {}, options: RequestOptions = {}): Promise<RiskFactor[]> {
    return this.request<RiskFactor[]>("GET", "/risk_factors", { query: triageQuery(params), options });
  }

  /** `GET /risk_factors/{id}` - risk factor details. */
  getRiskFactor(id: string, params: TriageQuery = {}, options: RequestOptions = {}): Promise<RiskFactorDetails> {
    return this.request<RiskFactorDetails>("GET", "/risk_factors/{id}", {
      pathParams: { id },
      query: triageQuery(params),
      options,
    });
  }

  /** `GET /search` - observations matching a phrase. */
  getMatchingObservations(params: SearchParams, options: RequestOptions = {}): Promise<SearchResult[]> {
    return this.request<SearchResult[]>("GET", "/search", {
      query: {
        phrase: params.phrase,
        sex: params.sex,
        "age.value": params.ageValue,
        "age.unit": params.ageUnit,
        max_results: params.maxResults,
        type: params.type,
      },
      options,
    });
  }

  /** `POST /suggest` - related symptoms for the current evidence. */
  getSuggestions(
    body: SuggestRequest,
    params: MaxResultsParams = {},
    options: RequestOptions = {}
  ): Promise<SuggestResult[]> {
    return this.request<SuggestResult[]>("POST", "/suggest", {
      query: { max_results: params.maxResults },
      body,
      options,
    });
  }

  /** `GET /symptoms` - list all symptoms. */
  getAllSymptoms(params: TriageQuery = {}, options: RequestOptions = {}): Promise<Symptom[]> {
    return this.request<Symptom[]>("GET", "/symptoms", { query: triageQuery(params), options });
  }

  /** `GET /symptoms/{id}` - symptom details. */
  getSymptom(id: string, params: TriageQuery = {}, options: RequestOptions = {}): Promise<SymptomDetails> {
    return this.request<SymptomDetails>("GET", "/symptoms/{id}", {
      pathParams: { id },
      query: triageQuery(params),
      options,
    });
  }

  /** `POST /triage` - triage level for the given patient. */
  computeTriage(body: DiagnosisRequest, options: RequestOptions = {}): Promise<TriageResponse> {
    return this.request<TriageResponse>("POST", "/triage", { body, options });
  }

  private async request<T>(
    method: string,
    path: string,
    call: {
      pathParams?: Record<string, string | number | boolean>;
      query?: QueryInput;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, call.pathParams, call.query);
    const payload = call.body === undefined ? undefined : JSON.stringify(call.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.appId !== undefined) {
          headers.set("App-Id", sanitizeHeaderValue(this.appId));
        }
        if (this.appKey !== undefined) {
          headers.set("App-Key", sanitizeHeaderValue(this.appKey));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
        call.options.signal?.removeEventListener("abort", forwardAbort);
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
