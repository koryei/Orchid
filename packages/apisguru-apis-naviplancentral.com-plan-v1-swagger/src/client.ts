/**
 * Zero-dependency TypeScript SDK for the NaviPlan API
 * (`apisguru-apis-naviplancentral.com-plan-v1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/Advisors", operationId: "Advisors_Get" },
  { method: "GET", path: "/api/Advisors/{householdId}/{clientId}", operationId: "Advisors_GetByHouseholdidClientid" },
  { method: "GET", path: "/api/Advisors/{id}", operationId: "Advisors_GetById" },
  { method: "GET", path: "/api/Assumptions", operationId: "Assumptions_GetByPlanid" },
  { method: "GET", path: "/api/BusinessEntities", operationId: "BusinessEntities_GetByPlanid" },
  { method: "GET", path: "/api/BusinessEntities/{id}", operationId: "BusinessEntities_GetByIdPlanid" },
  { method: "GET", path: "/api/Calculations/MonteCarlo", operationId: "Calculations_GetByPlanid" },
  { method: "GET", path: "/api/DefinedBenefitPensions", operationId: "DefinedBenefitPensions_GetByPlanid" },
  { method: "GET", path: "/api/DefinedBenefitPensions/{id}", operationId: "DefinedBenefitPensions_GetByIdPlanid" },
  { method: "POST", path: "/api/Eula/Accept", operationId: "Eula_Accept" },
  { method: "GET", path: "/api/Family", operationId: "Family_GetByPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/Education/{id}/Adjustments", operationId: "GoalAdjustments_GetEducationByIdClientidPlanid" },
  { method: "POST", path: "/api/GoalAdjustments/Education/{id}/Calculations", operationId: "GoalAdjustments_PostEducationByIdGoaladjustmentsPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/GoalSuccessRates", operationId: "GoalAdjustments_GetGoalSuccessRatesByClientidPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/MajorPurchase/{id}/Adjustments", operationId: "GoalAdjustments_GetMajorPurchaseByIdClientidPlanid" },
  { method: "POST", path: "/api/GoalAdjustments/MajorPurchase/{id}/Calculations", operationId: "GoalAdjustments_PostMajorPurchaseByIdGoaladjustmentsPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/Restrictions", operationId: "GoalAdjustments_GetGoalAdjustmentRestrictionsByClientidPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/Retirement/Adjustments", operationId: "GoalAdjustments_GetRetirementByClientidPlanid" },
  { method: "POST", path: "/api/GoalAdjustments/Retirement/Calculations", operationId: "GoalAdjustments_PostRetirementByGoaladjustmentsPlanid" },
  { method: "GET", path: "/api/GoalAdjustments/{id}/WhatAreMyOptions", operationId: "GoalAdjustments_GetWhatAreMyOptionsByIdClientidPlanid" },
  { method: "GET", path: "/api/Goals", operationId: "Goals_GetByPlanid" },
  { method: "GET", path: "/api/Goals/{id}", operationId: "Goals_GetByIdPlanid" },
  { method: "GET", path: "/api/HoldingCompanies", operationId: "HoldingCompanies_GetByPlanid" },
  { method: "GET", path: "/api/HoldingCompanies/{id}", operationId: "HoldingCompanies_GetByIdPlanid" },
  { method: "GET", path: "/api/Households", operationId: "Households_GetByHouseholdid" },
  { method: "GET", path: "/api/Liabilities", operationId: "Liabilities_GetByPlanid" },
  { method: "GET", path: "/api/Liabilities/{id}", operationId: "Liabilities_GetByIdPlanid" },
  { method: "GET", path: "/api/LifestyleAssets", operationId: "LifestyleAssets_GetByPlanid" },
  { method: "GET", path: "/api/LifestyleAssets/{id}", operationId: "LifestyleAssets_GetByIdPlanid" },
  { method: "GET", path: "/api/LivePlan/Goals", operationId: "LivePlan_GetGoalsByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/Goals/Funding", operationId: "LivePlan_GetGoalFundingListByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/Goals/{id}/WhatAreMyOptions", operationId: "LivePlan_GetWhatAreMyOptionsByIdClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/NetWorth/Accounts", operationId: "LivePlan_GetAccountsByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/NetWorth/Liabilities", operationId: "LivePlan_GetLiabilitiesByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/NetWorth/LifestyleAssets", operationId: "LivePlan_GetLifestyleAssetsByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/NetWorth/RealEstate", operationId: "LivePlan_GetRealEstateAssetsByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/Projections/NetWorth", operationId: "LivePlan_GetProjectedNetWorthByClientidPlanid" },
  { method: "GET", path: "/api/LivePlan/Projections/{id}/NeedsVsAbilities", operationId: "LivePlan_GetProjectedNeedsVsAbilitiesByIdClientidPlanid" },
  { method: "GET", path: "/api/NetWorth", operationId: "NetWorth_GetByPlanid" },
  { method: "POST", path: "/api/Password/HasUserSetPassword", operationId: "Password_HasUserSetPassword" },
  { method: "GET", path: "/api/Password/PasswordRequirements", operationId: "Password_PasswordRequirements" },
  { method: "POST", path: "/api/Password/Reset", operationId: "Password_ResetByModel" },
  { method: "POST", path: "/api/Password/Set", operationId: "Password_SetByModel" },
  { method: "GET", path: "/api/PlanInformation", operationId: "PlanInformation_GetByPlanid" },
  { method: "GET", path: "/api/PlanStatuses", operationId: "PlanStatuses_GetByPlanid" },
  { method: "GET", path: "/api/PortfolioAccounts", operationId: "PortfolioAccounts_GetByPlanid" },
  { method: "GET", path: "/api/PortfolioAccounts/{id}", operationId: "PortfolioAccounts_GetByIdPlanid" },
  { method: "GET", path: "/api/ProjectedAnnualSummary", operationId: "ProjectedAnnualSummary_GetByPlanid" },
  { method: "GET", path: "/api/ProjectedAnnualSummary/{id}", operationId: "ProjectedAnnualSummary_GetByIdPlanid" },
  { method: "GET", path: "/api/ProjectedCashFlow", operationId: "ProjectedCashFlow_GetByPlanid" },
  { method: "GET", path: "/api/ProjectedCashFlow/{id}", operationId: "ProjectedCashFlow_GetByIdPlanid" },
  { method: "GET", path: "/api/ProjectedGoals/AssetsFundingGoals", operationId: "ProjectedGoals_GetAssetsFundingGoalsByPlanid" },
  { method: "GET", path: "/api/ProjectedGoals/NeedsVsAbilities", operationId: "ProjectedGoals_GetNeedsVsAbilitiesByPlanid" },
  { method: "GET", path: "/api/ProjectedNetWorth", operationId: "ProjectedNetWorth_GetByPlanid" },
  { method: "GET", path: "/api/ProjectedNetWorth/{id}", operationId: "ProjectedNetWorth_GetByIdPlanid" },
  { method: "GET", path: "/api/RestrictedStocks", operationId: "RestrictedStocks_GetByPlanid" },
  { method: "GET", path: "/api/RestrictedStocks/{id}", operationId: "RestrictedStocks_GetByIdPlanid" },
  { method: "GET", path: "/api/ServiceInformation/Statistics", operationId: "ServiceInformation_Statistics" },
  { method: "GET", path: "/api/StockOptions", operationId: "StockOptions_GetByPlanid" },
  { method: "GET", path: "/api/StockOptions/{id}", operationId: "StockOptions_GetByIdPlanid" },
  { method: "POST", path: "/api/auth/Login", operationId: "Auth_LoginByModel" },
  { method: "GET", path: "/api/auth/LoginConfiguration", operationId: "Auth_PasswordRequirements" },
  { method: "POST", path: "/api/auth/Logout", operationId: "Auth_Logout" },
  { method: "POST", path: "/api/auth/ResumeSession", operationId: "Auth_ResumeSession" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Record<string, string | number>;

/** Constructor options for {@link NaviPlanClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
  /** JSON request body for operations that accept one. */
  body?: unknown;
}

/** Parameters of a single operation invocation. */
export interface CallParams {
  /** Values substituted into `{placeholder}` segments of the path. */
  path?: PathParams;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Abort signal forwarded to the request. */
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

const DEFAULT_BASE_URL = "https://demo.uat.naviplancentral.com/plan";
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

/**
 * Typed client for the NaviPlan API.
 *
 * @example
 * const client = new NaviPlanClient();
 * const households = await client.householdsGetByHouseholdid({ query: { householdId: 42 } });
 */
export class NaviPlanClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Fill `{placeholder}` segments of an endpoint template. */
  static fillPath(template: string, params: PathParams = {}): string {
    return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  /** Invoke any endpoint of the API by method, path template and parameters. */
  async call(
    method: string,
    pathTemplate: string,
    params: CallParams = {}
  ): Promise<unknown> {
    const path = NaviPlanClient.fillPath(pathTemplate, params.path);
    return this.request(method, path, params.query ?? {}, { signal: params.signal, body: params.body });
  }

  /** `GET /api/Advisors` */
  async advisorsGet(params: CallParams = {}): Promise<unknown> {
    return this.call("GET", "/api/Advisors", params);
  }

  /** `GET /api/Advisors/{householdId}/{clientId}` */
  async advisorsGetByHouseholdidClientid(
    params: CallParams & { path: PathParams & { householdId: string | number; clientId: string | number } }
  ): Promise<unknown> {
    return this.call("GET", "/api/Advisors/{householdId}/{clientId}", params);
  }

  /** `GET /api/Advisors/{id}` */
  async advisorsGetById(params: CallParams & { path: PathParams & { id: string | number } }): Promise<unknown> {
    return this.call("GET", "/api/Advisors/{id}", params);
  }

  /** `GET /api/Assumptions` */
  async assumptionsGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/Assumptions", params);
  }

  /** `GET /api/BusinessEntities` */
  async businessEntitiesGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/BusinessEntities", params);
  }

  /** `GET /api/BusinessEntities/{id}` */
  async businessEntitiesGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/BusinessEntities/{id}", params);
  }

  /** `GET /api/Calculations/MonteCarlo` */
  async calculationsGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/Calculations/MonteCarlo", params);
  }

  /** `GET /api/DefinedBenefitPensions` */
  async definedBenefitPensionsGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/DefinedBenefitPensions", params);
  }

  /** `GET /api/DefinedBenefitPensions/{id}` */
  async definedBenefitPensionsGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/DefinedBenefitPensions/{id}", params);
  }

  /** `POST /api/Eula/Accept` */
  async eulaAccept(params: CallParams = {}): Promise<unknown> {
    return this.call("POST", "/api/Eula/Accept", params);
  }

  /** `GET /api/Family` */
  async familyGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/Family", params);
  }

  /** `GET /api/GoalAdjustments/Education/{id}/Adjustments` */
  async goalAdjustmentsGetEducationByIdClientidPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/GoalAdjustments/Education/{id}/Adjustments", params);
  }

  /** `POST /api/GoalAdjustments/Education/{id}/Calculations` */
  async goalAdjustmentsPostEducationByIdGoaladjustmentsPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string }; body: unknown }
  ): Promise<unknown> {
    return this.call("POST", "/api/GoalAdjustments/Education/{id}/Calculations", params);
  }

  /** `GET /api/GoalAdjustments/GoalSuccessRates` */
  async goalAdjustmentsGetGoalSuccessRatesByClientidPlanid(
    params: CallParams & { query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/GoalAdjustments/GoalSuccessRates", params);
  }

  /** `GET /api/GoalAdjustments/MajorPurchase/{id}/Adjustments` */
  async goalAdjustmentsGetMajorPurchaseByIdClientidPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/GoalAdjustments/MajorPurchase/{id}/Adjustments", params);
  }

  /** `POST /api/GoalAdjustments/MajorPurchase/{id}/Calculations` */
  async goalAdjustmentsPostMajorPurchaseByIdGoaladjustmentsPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string }; body: unknown }
  ): Promise<unknown> {
    return this.call("POST", "/api/GoalAdjustments/MajorPurchase/{id}/Calculations", params);
  }

  /** `GET /api/GoalAdjustments/Restrictions` */
  async goalAdjustmentsGetGoalAdjustmentRestrictionsByClientidPlanid(
    params: CallParams & { query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/GoalAdjustments/Restrictions", params);
  }

  /** `GET /api/GoalAdjustments/Retirement/Adjustments` */
  async goalAdjustmentsGetRetirementByClientidPlanid(
    params: CallParams & { query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/GoalAdjustments/Retirement/Adjustments", params);
  }

  /** `POST /api/GoalAdjustments/Retirement/Calculations` */
  async goalAdjustmentsPostRetirementByGoaladjustmentsPlanid(
    params: CallParams & { query: { planId: string }; body: unknown }
  ): Promise<unknown> {
    return this.call("POST", "/api/GoalAdjustments/Retirement/Calculations", params);
  }

  /** `GET /api/GoalAdjustments/{id}/WhatAreMyOptions` */
  async goalAdjustmentsGetWhatAreMyOptionsByIdClientidPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/GoalAdjustments/{id}/WhatAreMyOptions", params);
  }

  /** `GET /api/Goals` */
  async goalsGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/Goals", params);
  }

  /** `GET /api/Goals/{id}` */
  async goalsGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/Goals/{id}", params);
  }

  /** `GET /api/HoldingCompanies` */
  async holdingCompaniesGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/HoldingCompanies", params);
  }

  /** `GET /api/HoldingCompanies/{id}` */
  async holdingCompaniesGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/HoldingCompanies/{id}", params);
  }

  /** `GET /api/Households` */
  async householdsGetByHouseholdid(
    params: CallParams & { query?: { householdId?: number } } = {}
  ): Promise<unknown> {
    return this.call("GET", "/api/Households", params);
  }

  /** `GET /api/Liabilities` */
  async liabilitiesGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/Liabilities", params);
  }

  /** `GET /api/Liabilities/{id}` */
  async liabilitiesGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/Liabilities/{id}", params);
  }

  /** `GET /api/LifestyleAssets` */
  async lifestyleAssetsGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/LifestyleAssets", params);
  }

  /** `GET /api/LifestyleAssets/{id}` */
  async lifestyleAssetsGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/LifestyleAssets/{id}", params);
  }

  /** `GET /api/LivePlan/Goals` */
  async livePlanGetGoalsByClientidPlanid(
    params: CallParams & { query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/LivePlan/Goals", params);
  }

  /** `GET /api/LivePlan/Goals/Funding` */
  async livePlanGetGoalFundingListByClientidPlanid(
    params: CallParams & { query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/LivePlan/Goals/Funding", params);
  }

  /** `GET /api/LivePlan/Goals/{id}/WhatAreMyOptions` */
  async livePlanGetWhatAreMyOptionsByIdClientidPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/LivePlan/Goals/{id}/WhatAreMyOptions", params);
  }

  /** `GET /api/LivePlan/NetWorth/Accounts` */
  async livePlanGetAccountsByClientidPlanid(
    params: CallParams & { query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/LivePlan/NetWorth/Accounts", params);
  }

  /** `GET /api/LivePlan/NetWorth/Liabilities` */
  async livePlanGetLiabilitiesByClientidPlanid(
    params: CallParams & { query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/LivePlan/NetWorth/Liabilities", params);
  }

  /** `GET /api/LivePlan/NetWorth/LifestyleAssets` */
  async livePlanGetLifestyleAssetsByClientidPlanid(
    params: CallParams & { query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/LivePlan/NetWorth/LifestyleAssets", params);
  }

  /** `GET /api/LivePlan/NetWorth/RealEstate` */
  async livePlanGetRealEstateAssetsByClientidPlanid(
    params: CallParams & { query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/LivePlan/NetWorth/RealEstate", params);
  }

  /** `GET /api/LivePlan/Projections/NetWorth` */
  async livePlanGetProjectedNetWorthByClientidPlanid(
    params: CallParams & { query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/LivePlan/Projections/NetWorth", params);
  }

  /** `GET /api/LivePlan/Projections/{id}/NeedsVsAbilities` */
  async livePlanGetProjectedNeedsVsAbilitiesByIdClientidPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string; clientId?: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/LivePlan/Projections/{id}/NeedsVsAbilities", params);
  }

  /** `GET /api/NetWorth` */
  async netWorthGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/NetWorth", params);
  }

  /** `POST /api/Password/HasUserSetPassword` */
  async passwordHasUserSetPassword(params: CallParams = {}): Promise<unknown> {
    return this.call("POST", "/api/Password/HasUserSetPassword", params);
  }

  /** `GET /api/Password/PasswordRequirements` */
  async passwordPasswordRequirements(params: CallParams = {}): Promise<unknown> {
    return this.call("GET", "/api/Password/PasswordRequirements", params);
  }

  /** `POST /api/Password/Reset` */
  async passwordResetByModel(params: CallParams & { body: unknown }): Promise<unknown> {
    return this.call("POST", "/api/Password/Reset", params);
  }

  /** `POST /api/Password/Set` */
  async passwordSetByModel(params: CallParams & { body: unknown }): Promise<unknown> {
    return this.call("POST", "/api/Password/Set", params);
  }

  /** `GET /api/PlanInformation` */
  async planInformationGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/PlanInformation", params);
  }

  /** `GET /api/PlanStatuses` */
  async planStatusesGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/PlanStatuses", params);
  }

  /** `GET /api/PortfolioAccounts` */
  async portfolioAccountsGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/PortfolioAccounts", params);
  }

  /** `GET /api/PortfolioAccounts/{id}` */
  async portfolioAccountsGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/PortfolioAccounts/{id}", params);
  }

  /** `GET /api/ProjectedAnnualSummary` */
  async projectedAnnualSummaryGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/ProjectedAnnualSummary", params);
  }

  /** `GET /api/ProjectedAnnualSummary/{id}` */
  async projectedAnnualSummaryGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/ProjectedAnnualSummary/{id}", params);
  }

  /** `GET /api/ProjectedCashFlow` */
  async projectedCashFlowGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/ProjectedCashFlow", params);
  }

  /** `GET /api/ProjectedCashFlow/{id}` */
  async projectedCashFlowGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/ProjectedCashFlow/{id}", params);
  }

  /** `GET /api/ProjectedGoals/AssetsFundingGoals` */
  async projectedGoalsGetAssetsFundingGoalsByPlanid(
    params: CallParams & { query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/ProjectedGoals/AssetsFundingGoals", params);
  }

  /** `GET /api/ProjectedGoals/NeedsVsAbilities` */
  async projectedGoalsGetNeedsVsAbilitiesByPlanid(
    params: CallParams & { query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/ProjectedGoals/NeedsVsAbilities", params);
  }

  /** `GET /api/ProjectedNetWorth` */
  async projectedNetWorthGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/ProjectedNetWorth", params);
  }

  /** `GET /api/ProjectedNetWorth/{id}` */
  async projectedNetWorthGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/ProjectedNetWorth/{id}", params);
  }

  /** `GET /api/RestrictedStocks` */
  async restrictedStocksGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/RestrictedStocks", params);
  }

  /** `GET /api/RestrictedStocks/{id}` */
  async restrictedStocksGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/RestrictedStocks/{id}", params);
  }

  /** `GET /api/ServiceInformation/Statistics` */
  async serviceInformationStatistics(params: CallParams = {}): Promise<unknown> {
    return this.call("GET", "/api/ServiceInformation/Statistics", params);
  }

  /** `GET /api/StockOptions` */
  async stockOptionsGetByPlanid(params: CallParams & { query: { planId: string } }): Promise<unknown> {
    return this.call("GET", "/api/StockOptions", params);
  }

  /** `GET /api/StockOptions/{id}` */
  async stockOptionsGetByIdPlanid(
    params: CallParams & { path: PathParams & { id: string | number }; query: { planId: string } }
  ): Promise<unknown> {
    return this.call("GET", "/api/StockOptions/{id}", params);
  }

  /** `POST /api/auth/Login` */
  async authLoginByModel(params: CallParams & { body: unknown }): Promise<unknown> {
    return this.call("POST", "/api/auth/Login", params);
  }

  /** `GET /api/auth/LoginConfiguration` */
  async authPasswordRequirements(params: CallParams = {}): Promise<unknown> {
    return this.call("GET", "/api/auth/LoginConfiguration", params);
  }

  /** `POST /api/auth/Logout` */
  async authLogout(params: CallParams = {}): Promise<unknown> {
    return this.call("POST", "/api/auth/Logout", params);
  }

  /** `POST /api/auth/ResumeSession` */
  async authResumeSession(params: CallParams = {}): Promise<unknown> {
    return this.call("POST", "/api/auth/ResumeSession", params);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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

/** Convenience factory mirroring `new NaviPlanClient(options)`. */
export function createClient(options: ClientOptions = {}): NaviPlanClient {
  return new NaviPlanClient(options);
}
