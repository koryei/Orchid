/**
 * Zero-dependency TypeScript SDK for the iCUE Growth Services API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`, `AbortController`.
 */
import type {
  AiPlanningLevelRequest,
  EntityResponse,
  ForecastBottomUpResponse,
  ForecastErrorType,
  ForecastMethodName,
  ForecastPerformanceRequest,
  ForecastResponse,
  FullDetailsForecastResponse,
  HistoryAndForecastResponse,
  HyperparameterModel,
  JobResponse,
  JsonForecastResponse,
  LifecycleManyToOneRequest,
  LifecycleOneToOneRequest,
  MethodDto,
  NewEntityRequest,
  NewModelRequest,
  NewTokenRequest,
  NewUserRequest,
  OptimalParameterResponse,
  OutliersRequest,
  PlanningLevelDataDto,
  PlanningLevelReRunRequest,
  PlanningLevelRequest,
  PortfolioAbcModel,
  PortfolioModel,
  PortfolioRequest,
  PortfolioXyzModel,
  RewindResponse,
  TimeSeriesOutliersResponse,
  ToggleRequest,
  ToggleUserRequest,
} from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact `[METHOD, path]` route table covering all 64 OpenAPI operations. */
const ROUTES: readonly (readonly [string, string])[] = [
  ["GET", "/administration/entity"],
  ["POST", "/administration/entity"],
  ["PUT", "/administration/entity"],
  ["DELETE", "/administration/entity/{id}"],
  ["POST", "/administration/file-to-json"],
  ["GET", "/administration/model"],
  ["POST", "/administration/model"],
  ["GET", "/administration/model/{entityId}"],
  ["POST", "/administration/model/{entityId}"],
  ["POST", "/administration/planning-level/lock"],
  ["DELETE", "/administration/planning-level/{entityId}/{id}"],
  ["POST", "/administration/token"],
  ["POST", "/administration/user"],
  ["PUT", "/administration/user"],
  ["PUT", "/administration/user/lock"],
  ["GET", "/administration/user/{entityId}"],
  ["DELETE", "/administration/user/{entityId}/{id}"],
  ["POST", "/forecast"],
  ["POST", "/forecast/AI"],
  ["POST", "/forecast/AI/history-and-forecast"],
  ["POST", "/forecast/file-to-forecast"],
  ["POST", "/forecast/forecast-bottom-up"],
  ["POST", "/forecast/forecast-top-down"],
  ["POST", "/forecast/full-detail"],
  ["POST", "/forecast/history-and-forecast"],
  ["POST", "/forecast/optimal-parameter"],
  ["POST", "/forecast/rerun"],
  ["GET", "/forecast/result/{jobId}"],
  ["GET", "/forecast/status/{jobId}"],
  ["GET", "/hyperparameter"],
  ["POST", "/hyperparameter"],
  ["POST", "/inventory/amazon-ipi"],
  ["POST", "/inventory/caryying-cost"],
  ["POST", "/inventory/eoq"],
  ["POST", "/inventory/fill-rate"],
  ["POST", "/inventory/financial-imapct-forecast-accuracy"],
  ["POST", "/inventory/inventory-turnover"],
  ["POST", "/inventory/ltd"],
  ["POST", "/inventory/moq"],
  ["POST", "/inventory/optimal-service-level"],
  ["POST", "/inventory/reorder-point"],
  ["POST", "/inventory/safety-stock"],
  ["POST", "/inventory/service-level"],
  ["POST", "/inventory/turns"],
  ["POST", "/lifecycle/many-to-one"],
  ["POST", "/lifecycle/one-to-one"],
  ["POST", "/outlier"],
  ["POST", "/portfolio"],
  ["POST", "/portfolio/abc"],
  ["POST", "/portfolio/file-to-portfolio"],
  ["POST", "/portfolio/forecast-performance-rewind"],
  ["POST", "/portfolio/xyz"],
  ["POST", "/pricing/bundle-pricing"],
  ["POST", "/pricing/competitive-pricing"],
  ["POST", "/pricing/cost-plus-pricing"],
  ["POST", "/pricing/decoy-pricing"],
  ["POST", "/pricing/odd-pricing"],
  ["POST", "/pricing/penetration-pricing"],
  ["POST", "/pricing/price-elasticity-of-demand"],
  ["GET", "/report/performance/sku-rationalization/{planningLevelId}"],
  ["GET", "/report/performance/{planningLevelId}"],
  ["GET", "/report/planning-level/organization"],
  ["GET", "/report/planning-level/user"],
  ["GET", "/report/user"],
];

/** 100% of the OpenAPI operations, with stable operation ids. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path]) => ({
  method,
  path,
  operationId: method.toLowerCase() + path.replace(/[^\w]+/g, "_"),
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  token?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  token?: string;
  signal?: AbortSignal;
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

/** Parameters of the `POST /forecast/file-to-forecast` upload. */
export interface ForecastFileParams {
  file: Blob;
  method: ForecastMethodName;
  discardData?: boolean;
  errorType?: ForecastErrorType;
  holdOutPeriod?: number;
  noFcst?: number;
  outlierDetection?: boolean;
  periodicity?: number;
}

/** Parameters of the `POST /administration/file-to-json` upload. */
export interface FileToJsonParams {
  file: Blob;
  periodicity: number;
}

/** Parameters of the `POST /portfolio/file-to-portfolio` upload. */
export interface FileToPortfolioParams {
  file: Blob;
}

interface SendOptions extends RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  form?: FormData;
}

/** Base URL of the iCUE Growth Services API. */
export const SDK_BASE_URL = "https://api.i-cue.solutions";

const RETRYABLE = [429, 502, 503, 504];

const sanitize = (value: string): string => {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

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

/** Substitute `{name}` placeholders with URI-encoded path values. */
export function fillPath(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

const appendForm = (form: FormData, key: string, value: string | number | boolean | undefined): void => {
  if (value !== undefined) {
    form.set(key, String(value));
  }
};

/** Typed client for the iCUE Growth Services API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? SDK_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path (SSRF-safe). */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  // Administration -----------------------------------------------------------------

  getOrganizations(o: RequestOptions = {}): Promise<EntityResponse[]> {
    return this.send<EntityResponse[]>("GET", "/administration/entity", o);
  }

  createOrganization(body: NewEntityRequest, o: RequestOptions = {}): Promise<string> {
    return this.send<string>("POST", "/administration/entity", { ...o, body });
  }

  pauseOrganization(body: ToggleRequest, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("PUT", "/administration/entity", { ...o, body });
  }

  deleteOrganization(id: number, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", fillPath("/administration/entity/{id}", { id }), o);
  }

  transformFileToJson(params: FileToJsonParams, o: RequestOptions = {}): Promise<JsonForecastResponse> {
    const form = new FormData();
    form.set("File", params.file);
    appendForm(form, "Periodicity", params.periodicity);
    return this.send<JsonForecastResponse>("POST", "/administration/file-to-json", { ...o, form });
  }

  getCommonModels(o: RequestOptions = {}): Promise<MethodDto[]> {
    return this.send<MethodDto[]>("GET", "/administration/model", o);
  }

  registerModel(body: NewModelRequest, o: RequestOptions = {}): Promise<MethodDto> {
    return this.send<MethodDto>("POST", "/administration/model", { ...o, body });
  }

  getOrganizationModels(entityId: number, o: RequestOptions = {}): Promise<MethodDto[]> {
    return this.send<MethodDto[]>("GET", fillPath("/administration/model/{entityId}", { entityId }), o);
  }

  registerOrganizationModel(entityId: number, body: NewModelRequest, o: RequestOptions = {}): Promise<MethodDto> {
    return this.send<MethodDto>("POST", fillPath("/administration/model/{entityId}", { entityId }), { ...o, body });
  }

  lockPlanningLevel(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/administration/planning-level/lock", o);
  }

  deletePlanningLevel(entityId: number, id: number, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", fillPath("/administration/planning-level/{entityId}/{id}", { entityId, id }), o);
  }

  issueToken(body: NewTokenRequest, o: RequestOptions = {}): Promise<string> {
    return this.send<string>("POST", "/administration/token", { ...o, body });
  }

  createUser(body: NewUserRequest, o: RequestOptions = {}): Promise<string> {
    return this.send<string>("POST", "/administration/user", { ...o, body });
  }

  updateUser(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("PUT", "/administration/user", o);
  }

  lockUser(body: ToggleUserRequest, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("PUT", "/administration/user/lock", { ...o, body });
  }

  getUsers(entityId: number, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", fillPath("/administration/user/{entityId}", { entityId }), o);
  }

  deleteUser(entityId: number, id: number, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", fillPath("/administration/user/{entityId}/{id}", { entityId, id }), o);
  }

  // Forecast & optimization --------------------------------------------------------

  forecast(body: PlanningLevelRequest, o: RequestOptions = {}): Promise<ForecastResponse> {
    return this.send<ForecastResponse>("POST", "/forecast", { ...o, body });
  }

  forecastAi(body: AiPlanningLevelRequest, o: RequestOptions = {}): Promise<JobResponse> {
    return this.send<JobResponse>("POST", "/forecast/AI", { ...o, body });
  }

  forecastAiHistoryAndForecast(body: AiPlanningLevelRequest, o: RequestOptions = {}): Promise<JobResponse> {
    return this.send<JobResponse>("POST", "/forecast/AI/history-and-forecast", { ...o, body });
  }

  forecastFromFile(params: ForecastFileParams, o: RequestOptions = {}): Promise<JobResponse> {
    const form = new FormData();
    form.set("File", params.file);
    form.set("Method", params.method);
    appendForm(form, "DiscardData", params.discardData);
    appendForm(form, "ErrorType", params.errorType);
    appendForm(form, "HoldOutPeriod", params.holdOutPeriod);
    appendForm(form, "NoFcst", params.noFcst);
    appendForm(form, "OutlierDetection", params.outlierDetection);
    appendForm(form, "Periodicity", params.periodicity);
    return this.send<JobResponse>("POST", "/forecast/file-to-forecast", { ...o, form });
  }

  forecastBottomUp(body: PlanningLevelRequest, o: RequestOptions = {}): Promise<ForecastBottomUpResponse> {
    return this.send<ForecastBottomUpResponse>("POST", "/forecast/forecast-bottom-up", { ...o, body });
  }

  forecastTopDown(body: PlanningLevelRequest, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/forecast/forecast-top-down", { ...o, body });
  }

  forecastFullDetail(body: PlanningLevelRequest, o: RequestOptions = {}): Promise<FullDetailsForecastResponse> {
    return this.send<FullDetailsForecastResponse>("POST", "/forecast/full-detail", { ...o, body });
  }

  forecastHistoryAndForecast(body: PlanningLevelRequest, o: RequestOptions = {}): Promise<HistoryAndForecastResponse> {
    return this.send<HistoryAndForecastResponse>("POST", "/forecast/history-and-forecast", { ...o, body });
  }

  forecastOptimalParameter(body: PlanningLevelRequest, o: RequestOptions = {}): Promise<OptimalParameterResponse> {
    return this.send<OptimalParameterResponse>("POST", "/forecast/optimal-parameter", { ...o, body });
  }

  forecastRerun(body: PlanningLevelReRunRequest, o: RequestOptions = {}): Promise<ForecastResponse> {
    return this.send<ForecastResponse>("POST", "/forecast/rerun", { ...o, body });
  }

  getForecastResult(jobId: number, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", fillPath("/forecast/result/{jobId}", { jobId }), o);
  }

  getForecastStatus(jobId: number, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", fillPath("/forecast/status/{jobId}", { jobId }), o);
  }

  getOutliers(body: OutliersRequest, o: RequestOptions = {}): Promise<TimeSeriesOutliersResponse[]> {
    return this.send<TimeSeriesOutliersResponse[]>("POST", "/outlier", { ...o, body });
  }

  // Hyperparameters ----------------------------------------------------------------

  getHyperparameters(o: RequestOptions = {}): Promise<HyperparameterModel> {
    return this.send<HyperparameterModel>("GET", "/hyperparameter", o);
  }

  setHyperparameters(body: HyperparameterModel, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/hyperparameter", { ...o, body });
  }

  // Inventory ----------------------------------------------------------------------

  calculateAmazonIpi(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/amazon-ipi", o);
  }

  calculateCarryingCost(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/caryying-cost", o);
  }

  calculateEoq(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/eoq", o);
  }

  calculateFillRate(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/fill-rate", o);
  }

  calculateFinancialImpactForecastAccuracy(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/financial-imapct-forecast-accuracy", o);
  }

  calculateInventoryTurnover(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/inventory-turnover", o);
  }

  calculateLeadTimeDemand(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/ltd", o);
  }

  calculateMinimumOrderQuantity(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/moq", o);
  }

  calculateOptimalServiceLevel(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/optimal-service-level", o);
  }

  calculateReorderPoint(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/reorder-point", o);
  }

  calculateSafetyStock(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/safety-stock", o);
  }

  calculateServiceLevel(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/service-level", o);
  }

  calculateInventoryTurns(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/turns", o);
  }

  // Lifecycle ----------------------------------------------------------------------

  lifecycleManyToOne(body: LifecycleManyToOneRequest, o: RequestOptions = {}): Promise<PlanningLevelDataDto> {
    return this.send<PlanningLevelDataDto>("POST", "/lifecycle/many-to-one", { ...o, body });
  }

  lifecycleOneToOne(body: LifecycleOneToOneRequest, o: RequestOptions = {}): Promise<PlanningLevelDataDto> {
    return this.send<PlanningLevelDataDto>("POST", "/lifecycle/one-to-one", { ...o, body });
  }

  // Portfolio ----------------------------------------------------------------------

  analyzePortfolio(body: PortfolioRequest, o: RequestOptions = {}): Promise<PortfolioModel[]> {
    return this.send<PortfolioModel[]>("POST", "/portfolio", { ...o, body });
  }

  analyzePortfolioAbc(body: PortfolioRequest, o: RequestOptions = {}): Promise<PortfolioAbcModel[]> {
    return this.send<PortfolioAbcModel[]>("POST", "/portfolio/abc", { ...o, body });
  }

  portfolioFromFile(params: FileToPortfolioParams, o: RequestOptions = {}): Promise<unknown> {
    const form = new FormData();
    form.set("File", params.file);
    return this.send<unknown>("POST", "/portfolio/file-to-portfolio", { ...o, form });
  }

  analyzeForecastPerformanceRewind(body: ForecastPerformanceRequest, o: RequestOptions = {}): Promise<RewindResponse> {
    return this.send<RewindResponse>("POST", "/portfolio/forecast-performance-rewind", { ...o, body });
  }

  analyzePortfolioXyz(body: PortfolioRequest, o: RequestOptions = {}): Promise<PortfolioXyzModel[]> {
    return this.send<PortfolioXyzModel[]>("POST", "/portfolio/xyz", { ...o, body });
  }

  // Pricing ------------------------------------------------------------------------

  calculateBundlePricing(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/bundle-pricing", o);
  }

  calculateCompetitivePricing(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/competitive-pricing", o);
  }

  calculateCostPlusPricing(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/cost-plus-pricing", o);
  }

  calculateDecoyPricing(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/decoy-pricing", o);
  }

  calculateOddPricing(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/odd-pricing", o);
  }

  calculatePenetrationPricing(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/penetration-pricing", o);
  }

  calculatePriceElasticityOfDemand(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/price-elasticity-of-demand", o);
  }

  // Reporting ----------------------------------------------------------------------

  getSkuRationalizationReport(planningLevelId: number, o: RequestOptions = {}): Promise<PortfolioModel[]> {
    return this.send<PortfolioModel[]>(
      "GET",
      fillPath("/report/performance/sku-rationalization/{planningLevelId}", { planningLevelId }),
      o
    );
  }

  getPerformanceReport(planningLevelId: string, o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", fillPath("/report/performance/{planningLevelId}", { planningLevelId }), o);
  }

  getOrganizationPlanningLevels(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", "/report/planning-level/organization", o);
  }

  getUserPlanningLevels(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", "/report/planning-level/user", o);
  }

  getUserUsageStatistics(o: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", "/report/user", o);
  }

  // Transport ----------------------------------------------------------------------

  private async send<T>(method: string, path: string, init: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const token = init.token ?? this.token;
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      init.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token !== "") {
          headers.set("Token", sanitize(token));
        }
        let body: BodyInit | undefined;
        if (init.form !== undefined) {
          body = init.form;
        } else if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(init.body);
        }
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", forward);
      }
    }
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
