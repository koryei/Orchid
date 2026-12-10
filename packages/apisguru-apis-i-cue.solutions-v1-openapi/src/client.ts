/**
 * Zero-dependency TypeScript SDK for the iCUE Growth Services API
 * (`apisguru-apis-i-cue.solutions-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController`.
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

/** 100% of the 64 operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/administration/entity", operationId: "get_administration_entity" },
  { method: "POST", path: "/administration/entity", operationId: "post_administration_entity" },
  { method: "PUT", path: "/administration/entity", operationId: "put_administration_entity" },
  { method: "DELETE", path: "/administration/entity/{id}", operationId: "delete_administration_entity_id" },
  { method: "POST", path: "/administration/file-to-json", operationId: "post_administration_file_to_json" },
  { method: "GET", path: "/administration/model", operationId: "get_administration_model" },
  { method: "POST", path: "/administration/model", operationId: "post_administration_model" },
  { method: "GET", path: "/administration/model/{entityId}", operationId: "get_administration_model_entityId" },
  { method: "POST", path: "/administration/model/{entityId}", operationId: "post_administration_model_entityId" },
  { method: "POST", path: "/administration/planning-level/lock", operationId: "post_administration_planning_level_lock" },
  {
    method: "DELETE",
    path: "/administration/planning-level/{entityId}/{id}",
    operationId: "delete_administration_planning_level_entityId_id",
  },
  { method: "POST", path: "/administration/token", operationId: "post_administration_token" },
  { method: "POST", path: "/administration/user", operationId: "post_administration_user" },
  { method: "PUT", path: "/administration/user", operationId: "put_administration_user" },
  { method: "PUT", path: "/administration/user/lock", operationId: "put_administration_user_lock" },
  { method: "GET", path: "/administration/user/{entityId}", operationId: "get_administration_user_entityId" },
  { method: "DELETE", path: "/administration/user/{entityId}/{id}", operationId: "delete_administration_user_entityId_id" },
  { method: "POST", path: "/forecast", operationId: "post_forecast" },
  { method: "POST", path: "/forecast/AI", operationId: "post_forecast_AI" },
  { method: "POST", path: "/forecast/AI/history-and-forecast", operationId: "post_forecast_AI_history_and_forecast" },
  { method: "POST", path: "/forecast/file-to-forecast", operationId: "post_forecast_file_to_forecast" },
  { method: "POST", path: "/forecast/forecast-bottom-up", operationId: "post_forecast_forecast_bottom_up" },
  { method: "POST", path: "/forecast/forecast-top-down", operationId: "post_forecast_forecast_top_down" },
  { method: "POST", path: "/forecast/full-detail", operationId: "post_forecast_full_detail" },
  { method: "POST", path: "/forecast/history-and-forecast", operationId: "post_forecast_history_and_forecast" },
  { method: "POST", path: "/forecast/optimal-parameter", operationId: "post_forecast_optimal_parameter" },
  { method: "POST", path: "/forecast/rerun", operationId: "post_forecast_rerun" },
  { method: "GET", path: "/forecast/result/{jobId}", operationId: "get_forecast_result_jobId" },
  { method: "GET", path: "/forecast/status/{jobId}", operationId: "get_forecast_status_jobId" },
  { method: "GET", path: "/hyperparameter", operationId: "get_hyperparameter" },
  { method: "POST", path: "/hyperparameter", operationId: "post_hyperparameter" },
  { method: "POST", path: "/inventory/amazon-ipi", operationId: "post_inventory_amazon_ipi" },
  { method: "POST", path: "/inventory/caryying-cost", operationId: "post_inventory_caryying_cost" },
  { method: "POST", path: "/inventory/eoq", operationId: "post_inventory_eoq" },
  { method: "POST", path: "/inventory/fill-rate", operationId: "post_inventory_fill_rate" },
  {
    method: "POST",
    path: "/inventory/financial-imapct-forecast-accuracy",
    operationId: "post_inventory_financial_imapct_forecast_accuracy",
  },
  { method: "POST", path: "/inventory/inventory-turnover", operationId: "post_inventory_inventory_turnover" },
  { method: "POST", path: "/inventory/ltd", operationId: "post_inventory_ltd" },
  { method: "POST", path: "/inventory/moq", operationId: "post_inventory_moq" },
  { method: "POST", path: "/inventory/optimal-service-level", operationId: "post_inventory_optimal_service_level" },
  { method: "POST", path: "/inventory/reorder-point", operationId: "post_inventory_reorder_point" },
  { method: "POST", path: "/inventory/safety-stock", operationId: "post_inventory_safety_stock" },
  { method: "POST", path: "/inventory/service-level", operationId: "post_inventory_service_level" },
  { method: "POST", path: "/inventory/turns", operationId: "post_inventory_turns" },
  { method: "POST", path: "/lifecycle/many-to-one", operationId: "post_lifecycle_many_to_one" },
  { method: "POST", path: "/lifecycle/one-to-one", operationId: "post_lifecycle_one_to_one" },
  { method: "POST", path: "/outlier", operationId: "post_outlier" },
  { method: "POST", path: "/portfolio", operationId: "post_portfolio" },
  { method: "POST", path: "/portfolio/abc", operationId: "post_portfolio_abc" },
  { method: "POST", path: "/portfolio/file-to-portfolio", operationId: "post_portfolio_file_to_portfolio" },
  {
    method: "POST",
    path: "/portfolio/forecast-performance-rewind",
    operationId: "post_portfolio_forecast_performance_rewind",
  },
  { method: "POST", path: "/portfolio/xyz", operationId: "post_portfolio_xyz" },
  { method: "POST", path: "/pricing/bundle-pricing", operationId: "post_pricing_bundle_pricing" },
  { method: "POST", path: "/pricing/competitive-pricing", operationId: "post_pricing_competitive_pricing" },
  { method: "POST", path: "/pricing/cost-plus-pricing", operationId: "post_pricing_cost_plus_pricing" },
  { method: "POST", path: "/pricing/decoy-pricing", operationId: "post_pricing_decoy_pricing" },
  { method: "POST", path: "/pricing/odd-pricing", operationId: "post_pricing_odd_pricing" },
  { method: "POST", path: "/pricing/penetration-pricing", operationId: "post_pricing_penetration_pricing" },
  {
    method: "POST",
    path: "/pricing/price-elasticity-of-demand",
    operationId: "post_pricing_price_elasticity_of_demand",
  },
  {
    method: "GET",
    path: "/report/performance/sku-rationalization/{planningLevelId}",
    operationId: "get_report_performance_sku_rationalization_planningLevelId",
  },
  { method: "GET", path: "/report/performance/{planningLevelId}", operationId: "get_report_performance_planningLevelId" },
  {
    method: "GET",
    path: "/report/planning-level/organization",
    operationId: "get_report_planning_level_organization",
  },
  { method: "GET", path: "/report/planning-level/user", operationId: "get_report_planning_level_user" },
  { method: "GET", path: "/report/user", operationId: "get_report_user" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the origin of the OpenAPI document. */
  baseUrl?: string;
  /** User authentication token sent in the `Token` header. */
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
  /** Overrides the client-wide `Token` header for this call. */
  token?: string;
  /** Cancellation signal forwarded to the underlying fetch. */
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function appendForm(form: FormData, key: string, value: string | number | boolean | undefined): void {
  if (value !== undefined) {
    form.set(key, String(value));
  }
}

/**
 * Typed client for the iCUE Growth Services API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.ICUE_TOKEN });
 * const organizations = await client.getOrganizations();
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
    this.baseUrl = options.baseUrl ?? SDK_BASE_URL;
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

  // ---------------------------------------------------------------------------
  // Administration
  // ---------------------------------------------------------------------------

  /** `GET /administration/entity` — Get all organizations. */
  getOrganizations(options: RequestOptions = {}): Promise<EntityResponse[]> {
    return this.send<EntityResponse[]>("GET", "/administration/entity", options);
  }

  /** `POST /administration/entity` — Create organization. */
  createOrganization(body: NewEntityRequest, options: RequestOptions = {}): Promise<string> {
    return this.send<string>("POST", "/administration/entity", { ...options, body });
  }

  /** `PUT /administration/entity` — Pause organization. */
  pauseOrganization(body: ToggleRequest, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("PUT", "/administration/entity", { ...options, body });
  }

  /** `DELETE /administration/entity/{id}` — Delete organization. */
  deleteOrganization(id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", fillPath("/administration/entity/{id}", { id }), options);
  }

  /** `POST /administration/file-to-json` — Transform data file to JSON format. */
  transformFileToJson(params: FileToJsonParams, options: RequestOptions = {}): Promise<JsonForecastResponse> {
    const form = new FormData();
    form.set("File", params.file);
    appendForm(form, "Periodicity", params.periodicity);
    return this.send<JsonForecastResponse>("POST", "/administration/file-to-json", { ...options, form });
  }

  /** `GET /administration/model` — Get all common models. */
  getCommonModels(options: RequestOptions = {}): Promise<MethodDto[]> {
    return this.send<MethodDto[]>("GET", "/administration/model", options);
  }

  /** `POST /administration/model` — Register a forecasting model for all organizations. */
  registerModel(body: NewModelRequest, options: RequestOptions = {}): Promise<MethodDto> {
    return this.send<MethodDto>("POST", "/administration/model", { ...options, body });
  }

  /** `GET /administration/model/{entityId}` — Get models registered for an organization. */
  getOrganizationModels(entityId: number, options: RequestOptions = {}): Promise<MethodDto[]> {
    return this.send<MethodDto[]>("GET", fillPath("/administration/model/{entityId}", { entityId }), options);
  }

  /** `POST /administration/model/{entityId}` — Register a model for a single organization. */
  registerOrganizationModel(entityId: number, body: NewModelRequest, options: RequestOptions = {}): Promise<MethodDto> {
    return this.send<MethodDto>("POST", fillPath("/administration/model/{entityId}", { entityId }), {
      ...options,
      body,
    });
  }

  /** `POST /administration/planning-level/lock` — Lock planning level against modification. */
  lockPlanningLevel(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/administration/planning-level/lock", options);
  }

  /** `DELETE /administration/planning-level/{entityId}/{id}` — Delete planning level. */
  deletePlanningLevel(entityId: number, id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>(
      "DELETE",
      fillPath("/administration/planning-level/{entityId}/{id}", { entityId, id }),
      options
    );
  }

  /** `POST /administration/token` — Issue a token. */
  issueToken(body: NewTokenRequest, options: RequestOptions = {}): Promise<string> {
    return this.send<string>("POST", "/administration/token", { ...options, body });
  }

  /** `POST /administration/user` — Create a user for an entity/organization. */
  createUser(body: NewUserRequest, options: RequestOptions = {}): Promise<string> {
    return this.send<string>("POST", "/administration/user", { ...options, body });
  }

  /** `PUT /administration/user` — Update user. */
  updateUser(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("PUT", "/administration/user", options);
  }

  /** `PUT /administration/user/lock` — Lock user. */
  lockUser(body: ToggleUserRequest, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("PUT", "/administration/user/lock", { ...options, body });
  }

  /** `GET /administration/user/{entityId}` — Get all users of an organization. */
  getUsers(entityId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", fillPath("/administration/user/{entityId}", { entityId }), options);
  }

  /** `DELETE /administration/user/{entityId}/{id}` — Delete user. */
  deleteUser(entityId: number, id: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("DELETE", fillPath("/administration/user/{entityId}/{id}", { entityId, id }), options);
  }

  // ---------------------------------------------------------------------------
  // Insight-driven planning (forecast & optimization)
  // ---------------------------------------------------------------------------

  /** `POST /forecast` — Forecast only, for faster results. */
  forecast(body: PlanningLevelRequest, options: RequestOptions = {}): Promise<ForecastResponse> {
    return this.send<ForecastResponse>("POST", "/forecast", { ...options, body });
  }

  /** `POST /forecast/AI` — Forecast utilizing advanced machine learning models. */
  forecastAi(body: AiPlanningLevelRequest, options: RequestOptions = {}): Promise<JobResponse> {
    return this.send<JobResponse>("POST", "/forecast/AI", { ...options, body });
  }

  /** `POST /forecast/AI/history-and-forecast` — History and forecast via ML models. */
  forecastAiHistoryAndForecast(body: AiPlanningLevelRequest, options: RequestOptions = {}): Promise<JobResponse> {
    return this.send<JobResponse>("POST", "/forecast/AI/history-and-forecast", { ...options, body });
  }

  /** `POST /forecast/file-to-forecast` — Forecast from an Excel/CSV file. */
  forecastFromFile(params: ForecastFileParams, options: RequestOptions = {}): Promise<JobResponse> {
    const form = new FormData();
    form.set("File", params.file);
    form.set("Method", params.method);
    appendForm(form, "DiscardData", params.discardData);
    appendForm(form, "ErrorType", params.errorType);
    appendForm(form, "HoldOutPeriod", params.holdOutPeriod);
    appendForm(form, "NoFcst", params.noFcst);
    appendForm(form, "OutlierDetection", params.outlierDetection);
    appendForm(form, "Periodicity", params.periodicity);
    return this.send<JobResponse>("POST", "/forecast/file-to-forecast", { ...options, form });
  }

  /** `POST /forecast/forecast-bottom-up` — Bottom-up forecasting. */
  forecastBottomUp(body: PlanningLevelRequest, options: RequestOptions = {}): Promise<ForecastBottomUpResponse> {
    return this.send<ForecastBottomUpResponse>("POST", "/forecast/forecast-bottom-up", { ...options, body });
  }

  /** `POST /forecast/forecast-top-down` — Top-down forecasting. */
  forecastTopDown(body: PlanningLevelRequest, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/forecast/forecast-top-down", { ...options, body });
  }

  /** `POST /forecast/full-detail` — Full forecast details, including error, trend, seasonality and outliers. */
  forecastFullDetail(body: PlanningLevelRequest, options: RequestOptions = {}): Promise<FullDetailsForecastResponse> {
    return this.send<FullDetailsForecastResponse>("POST", "/forecast/full-detail", { ...options, body });
  }

  /** `POST /forecast/history-and-forecast` — History and forecast per time series. */
  forecastHistoryAndForecast(
    body: PlanningLevelRequest,
    options: RequestOptions = {}
  ): Promise<HistoryAndForecastResponse> {
    return this.send<HistoryAndForecastResponse>("POST", "/forecast/history-and-forecast", { ...options, body });
  }

  /** `POST /forecast/optimal-parameter` — Optimal parameter per method. */
  forecastOptimalParameter(body: PlanningLevelRequest, options: RequestOptions = {}): Promise<OptimalParameterResponse> {
    return this.send<OptimalParameterResponse>("POST", "/forecast/optimal-parameter", { ...options, body });
  }

  /** `POST /forecast/rerun` — Rerun a previously uploaded planning level. */
  forecastRerun(body: PlanningLevelReRunRequest, options: RequestOptions = {}): Promise<ForecastResponse> {
    return this.send<ForecastResponse>("POST", "/forecast/rerun", { ...options, body });
  }

  /** `GET /forecast/result/{jobId}` — Forecast result. */
  getForecastResult(jobId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", fillPath("/forecast/result/{jobId}", { jobId }), options);
  }

  /** `GET /forecast/status/{jobId}` — Forecast status. */
  getForecastStatus(jobId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", fillPath("/forecast/status/{jobId}", { jobId }), options);
  }

  /** `POST /outlier` — Identify outliers per time series. */
  getOutliers(body: OutliersRequest, options: RequestOptions = {}): Promise<TimeSeriesOutliersResponse[]> {
    return this.send<TimeSeriesOutliersResponse[]>("POST", "/outlier", { ...options, body });
  }

  // ---------------------------------------------------------------------------
  // Hyperparameter management
  // ---------------------------------------------------------------------------

  /** `GET /hyperparameter` — Get entity global hyperparameters. */
  getHyperparameters(options: RequestOptions = {}): Promise<HyperparameterModel> {
    return this.send<HyperparameterModel>("GET", "/hyperparameter", options);
  }

  /** `POST /hyperparameter` — Set entity global hyperparameters. */
  setHyperparameters(body: HyperparameterModel, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/hyperparameter", { ...options, body });
  }

  // ---------------------------------------------------------------------------
  // Inventory management
  // ---------------------------------------------------------------------------

  /** `POST /inventory/amazon-ipi` — Calculate the Amazon Inventory Performance Index. */
  calculateAmazonIpi(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/amazon-ipi", options);
  }

  /** `POST /inventory/caryying-cost` — Carrying cost. */
  calculateCarryingCost(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/caryying-cost", options);
  }

  /** `POST /inventory/eoq` — Calculate economic order quantity. */
  calculateEoq(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/eoq", options);
  }

  /** `POST /inventory/fill-rate` — Calculate fill rate. */
  calculateFillRate(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/fill-rate", options);
  }

  /** `POST /inventory/financial-imapct-forecast-accuracy` — Financial impact of forecast accuracy. */
  calculateFinancialImpactForecastAccuracy(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/financial-imapct-forecast-accuracy", options);
  }

  /** `POST /inventory/inventory-turnover` — Inventory turnover. */
  calculateInventoryTurnover(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/inventory-turnover", options);
  }

  /** `POST /inventory/ltd` — Calculate lead time demand. */
  calculateLeadTimeDemand(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/ltd", options);
  }

  /** `POST /inventory/moq` — Calculate minimum order quantity. */
  calculateMinimumOrderQuantity(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/moq", options);
  }

  /** `POST /inventory/optimal-service-level` — Calculate optimal service level. */
  calculateOptimalServiceLevel(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/optimal-service-level", options);
  }

  /** `POST /inventory/reorder-point` — Re-order point. */
  calculateReorderPoint(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/reorder-point", options);
  }

  /** `POST /inventory/safety-stock` — Safety stock. */
  calculateSafetyStock(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/safety-stock", options);
  }

  /** `POST /inventory/service-level` — Calculate service level. */
  calculateServiceLevel(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/service-level", options);
  }

  /** `POST /inventory/turns` — Calculate inventory turns. */
  calculateInventoryTurns(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/inventory/turns", options);
  }

  // ---------------------------------------------------------------------------
  // Product lifecycle management
  // ---------------------------------------------------------------------------

  /** `POST /lifecycle/many-to-one` — Map many old products to one new product. */
  lifecycleManyToOne(body: LifecycleManyToOneRequest, options: RequestOptions = {}): Promise<PlanningLevelDataDto> {
    return this.send<PlanningLevelDataDto>("POST", "/lifecycle/many-to-one", { ...options, body });
  }

  /** `POST /lifecycle/one-to-one` — Map one old product to one new product. */
  lifecycleOneToOne(body: LifecycleOneToOneRequest, options: RequestOptions = {}): Promise<PlanningLevelDataDto> {
    return this.send<PlanningLevelDataDto>("POST", "/lifecycle/one-to-one", { ...options, body });
  }

  // ---------------------------------------------------------------------------
  // Portfolio performance management
  // ---------------------------------------------------------------------------

  /** `POST /portfolio` — ABCxyz analysis. */
  analyzePortfolio(body: PortfolioRequest, options: RequestOptions = {}): Promise<PortfolioModel[]> {
    return this.send<PortfolioModel[]>("POST", "/portfolio", { ...options, body });
  }

  /** `POST /portfolio/abc` — ABC analysis. */
  analyzePortfolioAbc(body: PortfolioRequest, options: RequestOptions = {}): Promise<PortfolioAbcModel[]> {
    return this.send<PortfolioAbcModel[]>("POST", "/portfolio/abc", { ...options, body });
  }

  /** `POST /portfolio/file-to-portfolio` — ABCxyz analysis from a file upload. */
  portfolioFromFile(params: FileToPortfolioParams, options: RequestOptions = {}): Promise<unknown> {
    const form = new FormData();
    form.set("File", params.file);
    return this.send<unknown>("POST", "/portfolio/file-to-portfolio", { ...options, form });
  }

  /** `POST /portfolio/forecast-performance-rewind` — Rewind and compare internal versus iCUE performance. */
  analyzeForecastPerformanceRewind(body: ForecastPerformanceRequest, options: RequestOptions = {}): Promise<RewindResponse> {
    return this.send<RewindResponse>("POST", "/portfolio/forecast-performance-rewind", { ...options, body });
  }

  /** `POST /portfolio/xyz` — XYZ analysis. */
  analyzePortfolioXyz(body: PortfolioRequest, options: RequestOptions = {}): Promise<PortfolioXyzModel[]> {
    return this.send<PortfolioXyzModel[]>("POST", "/portfolio/xyz", { ...options, body });
  }

  // ---------------------------------------------------------------------------
  // Pricing
  // ---------------------------------------------------------------------------

  /** `POST /pricing/bundle-pricing` — Bundle pricing. */
  calculateBundlePricing(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/bundle-pricing", options);
  }

  /** `POST /pricing/competitive-pricing` — Competitive pricing. */
  calculateCompetitivePricing(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/competitive-pricing", options);
  }

  /** `POST /pricing/cost-plus-pricing` — Cost-plus pricing. */
  calculateCostPlusPricing(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/cost-plus-pricing", options);
  }

  /** `POST /pricing/decoy-pricing` — Decoy pricing. */
  calculateDecoyPricing(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/decoy-pricing", options);
  }

  /** `POST /pricing/odd-pricing` — Odd pricing. */
  calculateOddPricing(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/odd-pricing", options);
  }

  /** `POST /pricing/penetration-pricing` — Penetration pricing. */
  calculatePenetrationPricing(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/penetration-pricing", options);
  }

  /** `POST /pricing/price-elasticity-of-demand` — Price elasticity of demand. */
  calculatePriceElasticityOfDemand(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("POST", "/pricing/price-elasticity-of-demand", options);
  }

  // ---------------------------------------------------------------------------
  // Reporting and monitoring
  // ---------------------------------------------------------------------------

  /** `GET /report/performance/sku-rationalization/{planningLevelId}` — SKU rationalization report. */
  getSkuRationalizationReport(planningLevelId: number, options: RequestOptions = {}): Promise<PortfolioModel[]> {
    return this.send<PortfolioModel[]>(
      "GET",
      fillPath("/report/performance/sku-rationalization/{planningLevelId}", { planningLevelId }),
      options
    );
  }

  /** `GET /report/performance/{planningLevelId}` — Month over month performance per planning level. */
  getPerformanceReport(planningLevelId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", fillPath("/report/performance/{planningLevelId}", { planningLevelId }), options);
  }

  /** `GET /report/planning-level/organization` — Planning levels of the organization. */
  getOrganizationPlanningLevels(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", "/report/planning-level/organization", options);
  }

  /** `GET /report/planning-level/user` — Planning levels of the user. */
  getUserPlanningLevels(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", "/report/planning-level/user", options);
  }

  /** `GET /report/user` — Usage statistics per user. */
  getUserUsageStatistics(options: RequestOptions = {}): Promise<unknown> {
    return this.send<unknown>("GET", "/report/user", options);
  }

  // ---------------------------------------------------------------------------
  // Transport
  // ---------------------------------------------------------------------------

  private async send<T>(method: string, path: string, init: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const token = init.token ?? this.token;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token !== "") {
          headers.set("Token", sanitizeHeaderValue(token));
        }
        let body: BodyInit | undefined;
        if (init.form !== undefined) {
          body = init.form;
        } else if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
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
        init.signal?.removeEventListener("abort", forwardAbort);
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
