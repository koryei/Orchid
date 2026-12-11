/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ApiError } from "./types";
import {
  TRAVERSAL_MESSAGE,
  guardHeaderName,
  guardKey,
  guardPath,
  guardSegment,
  cleanHeaderValue,
  redactText,
  redactValue,
} from "./guard";
import type {
  Balance,
  Budget,
  BudgetsListResult,
  ChargeSummary,
  ClientOptions,
  DataGrain,
  EndpointSpec,
  FetchLike,
  ForecastsListResult,
  ManagementGroupAggregatedCostResult,
  MarketplacesListResult,
  MarketplacesParams,
  OperationListResult,
  PriceSheetParams,
  PriceSheetResult,
  QueryValue,
  RequestOptions,
  ReservationDetailsListResult,
  ReservationRecommendationsListResult,
  ReservationSummariesListResult,
  TagsResult,
  UsageDetailsListResult,
  UsageDetailsParams,
} from "./types";

export * from "./types";

/**
 * Compact route table: `[method, path template, operationId]` for 100% of the
 * operations in the Consumption OpenAPI document. Each path is stored exactly
 * once and shared by the manifest and the typed client methods.
 */
const EP = [
  ["GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances", "Balances_GetForBillingPeriodByBillingAccount"],
  ["GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances", "Balances_GetByBillingAccount"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails", "ReservationsDetails_ListByReservationOrder"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries", "ReservationsSummaries_ListByReservationOrder"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails", "ReservationsDetails_ListByReservationOrderAndReservation"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries", "ReservationsSummaries_ListByReservationOrderAndReservation"],
  ["GET", "/providers/Microsoft.Consumption/operations", "Operations_List"],
  ["GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost", "AggregatedCost_GetForBillingPeriodByManagementGroup"],
  ["GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost", "AggregatedCost_GetByManagementGroup"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default", "PriceSheet_GetByBillingPeriod"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts", "Forecasts_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default", "PriceSheet_Get"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations", "ReservationRecommendations_List"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/budgets", "Budgets_List"],
  ["DELETE", "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", "Budgets_Delete"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", "Budgets_Get"],
  ["PUT", "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", "Budgets_CreateOrUpdate"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/charges", "Charges_ListByScope"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/marketplaces", "Marketplaces_List"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/tags", "Tags_Get"],
  ["GET", "/{scope}/providers/Microsoft.Consumption/usageDetails", "UsageDetails_List"],
] as const;

/** 100% of the operations defined in the Consumption OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = EP.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BASE = "https://management.azure.com";
const VER = "2019-01-01";
const SSRF = "URL origin mismatch (SSRF blocked)";
const RETRYABLE = [429, 502, 503, 504];
const UNAUTHORIZED = 401;
const TIMEOUT = "Request timed out";
const ABORTED = "Request aborted";

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Race a promise against an abort signal so a hanging fetch can never wedge a caller. */
function abortable<T>(promise: Promise<T>, signal: AbortSignal, reason: () => string): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(new Error(reason()));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => {
      signal.removeEventListener("abort", onAbort);
      reject(new Error(reason()));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
  });
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error(ABORTED));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error(ABORTED));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Encode an Azure scope, rejecting traversal segments and encoded separators. */
function scopePath(value: string): string {
  const segments = value.split("/").filter(Boolean).map(guardSegment);
  if (segments.length === 0) {
    throw new Error("Missing path parameter: scope");
  }
  return `/${segments.join("/")}`;
}

function fill(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template
    .replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (!value) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      if (key === "scope") {
        return scopePath(value);
      }
      if (value === "." || value === "..") {
        throw new Error(TRAVERSAL_MESSAGE);
      }
      return guardSegment(value);
    })
    .replace(/\/{2,}/g, "/");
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

function retryDelay(response: Response, attempt: number, base: number, cap: number): number {
  const header = response.headers.get("Retry-After");
  const seconds = Number(header ?? "0");
  if (header !== null && Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, cap);
  }
  return base * (attempt + 1);
}

/** Rebuild an error with every credential occurrence scrubbed. */
function scrub(error: unknown, secret: string | undefined): unknown {
  if (secret === undefined) {
    return error;
  }
  if (error instanceof ApiError) {
    return new ApiError(redactText(error.message, secret), error.status, redactValue(error.body, secret));
  }
  if (error instanceof Error) {
    return new Error(redactText(error.message, secret));
  }
  return error;
}

/**
 * Typed client for the Azure Consumption management API.
 *
 * @example
 * const client = new ConsumptionClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class ConsumptionClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly tk: string | undefined;
  private readonly tp: (() => string | Promise<string>) | undefined;
  private readonly hd: Readonly<Record<string, string>>;
  private readonly ms: number;
  private readonly mx: number;
  private readonly dl: number;
  private readonly cap: number;
  private readonly fx: FetchLike;
  private cached: string | undefined;
  private inflight: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.apiVersion = options.apiVersion ?? VER;
    this.tk = options.token;
    this.tp = options.tokenProvider;
    this.hd = options.headers ?? {};
    this.ms = options.timeoutMs ?? 15_000;
    this.mx = options.maxRetries ?? 2;
    this.dl = options.baseDelayMs ?? 50;
    this.cap = options.maxRetryAfterMs ?? 2_000;
    this.fx = options.fetch ?? globalThis.fetch;
    for (const key of Object.keys(this.hd)) {
      guardKey(key);
      guardHeaderName(key);
      cleanHeaderValue(this.hd[key] ?? "");
    }
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects non-HTTP protocols, absolute or protocol-relative paths and any
   * result whose origin differs from the configured base URL (SSRF guard).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    guardPath(path);
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//") || path.includes("\\")) {
      throw new Error(SSRF);
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base).origin;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error(SSRF);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      guardKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into one call.
   * Every caller awaiting the same refresh receives the same token.
   */
  private async accessToken(): Promise<string | undefined> {
    if (!this.tp) {
      return this.tk;
    }
    if (this.cached !== undefined) {
      return this.cached;
    }
    if (!this.inflight) {
      this.inflight = Promise.resolve(this.tp()).then(
        (token) => {
          this.cached = token;
          this.inflight = undefined;
          return token;
        },
        (error: unknown) => {
          this.inflight = undefined;
          throw error;
        }
      );
    }
    return this.inflight;
  }

  /** Drop the cached token so the next request performs a fresh refresh. */
  invalidateToken(): void {
    this.cached = undefined;
  }

  /** `GET .../billingAccounts/{billingAccountId}/.../billingPeriods/{billingPeriodName}/.../balances`. */
  async getBalanceForBillingPeriodByBillingAccount(
    billingAccountId: string,
    billingPeriodName: string,
    o: RequestOptions = {}
  ): Promise<Balance> {
    return this.send<Balance>("GET", fill(EP[0][1], { billingAccountId, billingPeriodName }), { signal: o.signal });
  }

  /** `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances`. */
  async getBalanceByBillingAccount(billingAccountId: string, o: RequestOptions = {}): Promise<Balance> {
    return this.send<Balance>("GET", fill(EP[1][1], { billingAccountId }), { signal: o.signal });
  }

  /** `GET .../reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails`. */
  async listReservationDetailsByReservationOrder(
    reservationOrderId: string,
    filter: string,
    o: RequestOptions = {}
  ): Promise<ReservationDetailsListResult> {
    return this.send<ReservationDetailsListResult>("GET", fill(EP[2][1], { reservationOrderId }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET .../reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries`. */
  async listReservationSummariesByReservationOrder(
    reservationOrderId: string,
    grain: DataGrain,
    filter?: string,
    o: RequestOptions = {}
  ): Promise<ReservationSummariesListResult> {
    return this.send<ReservationSummariesListResult>("GET", fill(EP[3][1], { reservationOrderId }), {
      query: { grain, $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET .../reservationorders/{reservationOrderId}/reservations/{reservationId}/.../reservationDetails`. */
  async listReservationDetailsByReservationOrderAndReservation(
    reservationOrderId: string,
    reservationId: string,
    filter: string,
    o: RequestOptions = {}
  ): Promise<ReservationDetailsListResult> {
    return this.send<ReservationDetailsListResult>("GET", fill(EP[4][1], { reservationOrderId, reservationId }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET .../reservationorders/{reservationOrderId}/reservations/{reservationId}/.../reservationSummaries`. */
  async listReservationSummariesByReservationOrderAndReservation(
    reservationOrderId: string,
    reservationId: string,
    grain: DataGrain,
    filter?: string,
    o: RequestOptions = {}
  ): Promise<ReservationSummariesListResult> {
    return this.send<ReservationSummariesListResult>("GET", fill(EP[5][1], { reservationOrderId, reservationId }), {
      query: { grain, $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET /providers/Microsoft.Consumption/operations` - list every Consumption REST operation. */
  async listOperations(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", EP[6][1], { signal: o.signal });
  }

  /** `GET .../managementGroups/{managementGroupId}/.../billingPeriods/{billingPeriodName}/.../aggregatedcost`. */
  async getAggregatedCostForBillingPeriodByManagementGroup(
    managementGroupId: string,
    billingPeriodName: string,
    o: RequestOptions = {}
  ): Promise<ManagementGroupAggregatedCostResult> {
    return this.send<ManagementGroupAggregatedCostResult>(
      "GET",
      fill(EP[7][1], { managementGroupId, billingPeriodName }),
      { signal: o.signal }
    );
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost`. */
  async getAggregatedCostByManagementGroup(
    managementGroupId: string,
    filter?: string,
    o: RequestOptions = {}
  ): Promise<ManagementGroupAggregatedCostResult> {
    return this.send<ManagementGroupAggregatedCostResult>("GET", fill(EP[8][1], { managementGroupId }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/.../billingPeriods/{billingPeriodName}/.../pricesheets/default`. */
  async getPriceSheetByBillingPeriod(
    subscriptionId: string,
    billingPeriodName: string,
    params: PriceSheetParams = {},
    o: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    return this.send<PriceSheetResult>("GET", fill(EP[9][1], { subscriptionId, billingPeriodName }), {
      query: { $expand: params.expand, $skiptoken: params.skipToken, $top: params.top },
      signal: o.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts`. */
  async listForecasts(
    subscriptionId: string,
    filter?: string,
    o: RequestOptions = {}
  ): Promise<ForecastsListResult> {
    return this.send<ForecastsListResult>("GET", fill(EP[10][1], { subscriptionId }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default`. */
  async getPriceSheet(
    subscriptionId: string,
    params: PriceSheetParams = {},
    o: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    return this.send<PriceSheetResult>("GET", fill(EP[11][1], { subscriptionId }), {
      query: { $expand: params.expand, $skiptoken: params.skipToken, $top: params.top },
      signal: o.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations`. */
  async listReservationRecommendations(
    subscriptionId: string,
    filter?: string,
    o: RequestOptions = {}
  ): Promise<ReservationRecommendationsListResult> {
    return this.send<ReservationRecommendationsListResult>("GET", fill(EP[12][1], { subscriptionId }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/budgets`. */
  async listBudgets(scope: string, o: RequestOptions = {}): Promise<BudgetsListResult> {
    return this.send<BudgetsListResult>("GET", fill(EP[13][1], { scope }), { signal: o.signal });
  }

  /** `DELETE /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async deleteBudget(scope: string, budgetName: string, o: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fill(EP[14][1], { scope, budgetName }), { signal: o.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async getBudget(scope: string, budgetName: string, o: RequestOptions = {}): Promise<Budget> {
    return this.send<Budget>("GET", fill(EP[15][1], { scope, budgetName }), { signal: o.signal });
  }

  /** `PUT /{scope}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async createOrUpdateBudget(
    scope: string,
    budgetName: string,
    body: Budget,
    o: RequestOptions = {}
  ): Promise<Budget> {
    return this.send<Budget>("PUT", fill(EP[16][1], { scope, budgetName }), { body, signal: o.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/charges`. */
  async listCharges(scope: string, filter?: string, o: RequestOptions = {}): Promise<ChargeSummary> {
    return this.send<ChargeSummary>("GET", fill(EP[17][1], { scope }), {
      query: { $filter: filter },
      signal: o.signal,
    });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/marketplaces`. */
  async listMarketplaces(
    scope: string,
    params: MarketplacesParams = {},
    o: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    return this.send<MarketplacesListResult>("GET", fill(EP[18][1], { scope }), {
      query: { $filter: params.filter, $top: params.top, $skiptoken: params.skipToken },
      signal: o.signal,
    });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/tags`. */
  async getTags(scope: string, o: RequestOptions = {}): Promise<TagsResult> {
    return this.send<TagsResult>("GET", fill(EP[19][1], { scope }), { signal: o.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Consumption/usageDetails`. */
  async listUsageDetails(
    scope: string,
    params: UsageDetailsParams = {},
    o: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    return this.send<UsageDetailsListResult>("GET", fill(EP[20][1], { scope }), {
      query: {
        $expand: params.expand,
        $filter: params.filter,
        $skiptoken: params.skipToken,
        $top: params.top,
        $apply: params.apply,
      },
      signal: o.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<{ data: unknown }> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const body =
      options.body === undefined ? undefined : JSON.stringify(redactValue(options.body, undefined));
    let replayed = false;
    for (let attempt = 0; ; attempt += 1) {
      const caller = options.signal;
      if (caller?.aborted) {
        throw new Error(ABORTED);
      }
      const token = await this.accessToken();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.ms);
      const forward = (): void => controller.abort();
      caller?.addEventListener("abort", forward, { once: true });
      const reason = (): string => (caller?.aborted ? ABORTED : TIMEOUT);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.hd)) {
          headers.set(guardHeaderName(key), cleanHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${cleanHeaderValue(token)}`);
        }
        const request = this.fx(url, { method, headers, body, signal: controller.signal });
        const response = await abortable(request, controller.signal, reason);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return { data: parsed };
        }
        if (response.status === UNAUTHORIZED && this.tp !== undefined && !replayed) {
          replayed = true;
          if (this.cached === token) {
            this.invalidateToken();
          }
          continue;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.mx) {
          await sleep(retryDelay(response, attempt, this.dl, this.cap), caller);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || caller?.aborted || attempt >= this.mx) {
          throw scrub(error, token);
        }
        await sleep(this.dl * (attempt + 1), caller);
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
