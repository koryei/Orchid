/**
 * Zero-dependency TypeScript SDK for the Azure Consumption management API
 * (`apisguru-apis-azure.com-consumption-2018-06-30-swagger`).
 *
 * Access to balances, marketplaces, usage details, reservations, price sheets,
 * budgets, forecasts, tags, cost tags and aggregated cost for Azure Enterprise
 * Subscriptions, using only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 *
 * Every operation is one row in `ROUTES`. The typed methods are installed on
 * the prototype from that table, so the manifest, the client and the MCP server
 * can never drift apart and the bundle stays tiny.
 */

import {
  assertHeaderName,
  assertHeaderValue,
  assertPathParam,
  assertSafeInput,
  redact,
} from "./security";
import { callInit } from "./dispatch";
import type { ClientOptions, EndpointSpec, FetchLike, QueryValue } from "./types";
import type { ConsumptionMethods } from "./methods";

export type * from "./types";

const BILLING = "/providers/Microsoft.Billing/";
const CONSUMPTION = "/providers/Microsoft.Consumption/";
const BILLING_ACCOUNT = BILLING + "billingAccounts/{billingAccountId}";
const BILLING_PERIOD = BILLING + "billingPeriods/{billingPeriodName}";
const DEPARTMENT = BILLING + "departments/{departmentId}";
const ENROLLMENT = BILLING + "enrollmentAccounts/{enrollmentAccountId}";
const MANAGEMENT_GROUP = "/providers/Microsoft.Management/managementGroups/{managementGroupId}";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = SUBSCRIPTION + "/resourceGroups/{resourceGroupName}";
const RESERVATION_ORDER = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const RESERVATION = RESERVATION_ORDER + "/reservations/{reservationId}";
const BUDGETS = SUBSCRIPTION + CONSUMPTION + "budgets";
const RESOURCE_GROUP_BUDGETS = RESOURCE_GROUP + CONSUMPTION + "budgets";

/**
 * `[HTTP method, path template, operationId, client method, call shape]`.
 *
 * Call shapes are interpreted by `callInit`: `0` path params only, `1` OData
 * list query, `2` JSON body, `3` required `$filter`, `4` required `grain` plus
 * optional `$filter`, `5` delete (resolves to `undefined`).
 */
type Route = readonly [string, string, string, string, number];

/** Route table in first-appearance order (100% of the OpenAPI operations). */
const ROUTES: readonly Route[] = [
  ["GET", BILLING_ACCOUNT + BILLING_PERIOD + CONSUMPTION + "balances", "Balances_GetForBillingPeriodByBillingAccount", "getBalanceForBillingPeriodByBillingAccount", 0],
  ["GET", BILLING_ACCOUNT + BILLING_PERIOD + CONSUMPTION + "marketplaces", "Marketplaces_ListForBillingPeriodByBillingAccount", "listMarketplacesForBillingPeriodByBillingAccount", 1],
  ["GET", BILLING_ACCOUNT + BILLING_PERIOD + CONSUMPTION + "usageDetails", "UsageDetails_ListForBillingPeriodByBillingAccount", "listUsageDetailsForBillingPeriodByBillingAccount", 1],
  ["GET", BILLING_ACCOUNT + CONSUMPTION + "balances", "Balances_GetByBillingAccount", "getBalanceByBillingAccount", 0],
  ["GET", BILLING_ACCOUNT + CONSUMPTION + "costTags", "CostTags_Get", "getCostTags", 0],
  ["PUT", BILLING_ACCOUNT + CONSUMPTION + "costTags", "CostTags_CreateOrUpdate", "createOrUpdateCostTags", 2],
  ["GET", BILLING_ACCOUNT + CONSUMPTION + "marketplaces", "Marketplaces_ListByBillingAccount", "listMarketplacesByBillingAccount", 1],
  ["GET", BILLING_ACCOUNT + CONSUMPTION + "usageDetails", "UsageDetails_ListByBillingAccount", "listUsageDetailsByBillingAccount", 1],
  ["GET", DEPARTMENT + BILLING_PERIOD + CONSUMPTION + "marketplaces", "Marketplaces_ListForBillingPeriodByDepartment", "listMarketplacesForBillingPeriodByDepartment", 1],
  ["GET", DEPARTMENT + BILLING_PERIOD + CONSUMPTION + "usageDetails", "UsageDetails_ListForBillingPeriodByDepartment", "listUsageDetailsForBillingPeriodByDepartment", 1],
  ["GET", DEPARTMENT + CONSUMPTION + "marketplaces", "Marketplaces_ListByDepartment", "listMarketplacesByDepartment", 1],
  ["GET", DEPARTMENT + CONSUMPTION + "usageDetails", "UsageDetails_ListByDepartment", "listUsageDetailsByDepartment", 1],
  ["GET", ENROLLMENT + BILLING_PERIOD + CONSUMPTION + "marketplaces", "Marketplaces_ListForBillingPeriodByEnrollmentAccount", "listMarketplacesForBillingPeriodByEnrollmentAccount", 1],
  ["GET", ENROLLMENT + BILLING_PERIOD + CONSUMPTION + "usageDetails", "UsageDetails_ListForBillingPeriodByEnrollmentAccount", "listUsageDetailsForBillingPeriodByEnrollmentAccount", 1],
  ["GET", ENROLLMENT + CONSUMPTION + "marketplaces", "Marketplaces_ListByEnrollmentAccount", "listMarketplacesByEnrollmentAccount", 1],
  ["GET", ENROLLMENT + CONSUMPTION + "usageDetails", "UsageDetails_ListByEnrollmentAccount", "listUsageDetailsByEnrollmentAccount", 1],
  ["GET", RESERVATION_ORDER + CONSUMPTION + "reservationDetails", "ReservationsDetails_ListByReservationOrder", "listReservationDetailsByReservationOrder", 3],
  ["GET", RESERVATION_ORDER + CONSUMPTION + "reservationSummaries", "ReservationsSummaries_ListByReservationOrder", "listReservationSummariesByReservationOrder", 4],
  ["GET", RESERVATION + CONSUMPTION + "reservationDetails", "ReservationsDetails_ListByReservationOrderAndReservation", "listReservationDetailsByReservationOrderAndReservation", 3],
  ["GET", RESERVATION + CONSUMPTION + "reservationSummaries", "ReservationsSummaries_ListByReservationOrderAndReservation", "listReservationSummariesByReservationOrderAndReservation", 4],
  ["GET", CONSUMPTION + "operations", "Operations_List", "listOperations", 0],
  ["GET", "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}" + CONSUMPTION + "tags", "Tags_Get", "getTags", 0],
  ["GET", MANAGEMENT_GROUP + BILLING_PERIOD + "/Microsoft.Consumption/aggregatedcost", "AggregatedCost_GetForBillingPeriodByManagementGroup", "getAggregatedCostForBillingPeriodByManagementGroup", 0],
  ["GET", MANAGEMENT_GROUP + BILLING_PERIOD + CONSUMPTION + "usageDetails", "UsageDetails_ListForBillingPeriodByManagementGroup", "listUsageDetailsForBillingPeriodByManagementGroup", 1],
  ["GET", MANAGEMENT_GROUP + CONSUMPTION + "aggregatedcost", "AggregatedCost_GetByManagementGroup", "getAggregatedCostByManagementGroup", 0],
  ["GET", MANAGEMENT_GROUP + CONSUMPTION + "usageDetails", "UsageDetails_ListByManagementGroup", "listUsageDetailsByManagementGroup", 1],
  ["GET", SUBSCRIPTION + BILLING_PERIOD + CONSUMPTION + "marketplaces", "Marketplaces_ListByBillingPeriod", "listMarketplacesByBillingPeriod", 1],
  ["GET", SUBSCRIPTION + BILLING_PERIOD + CONSUMPTION + "pricesheets/default", "PriceSheet_GetByBillingPeriod", "getPriceSheetByBillingPeriod", 1],
  ["GET", SUBSCRIPTION + BILLING_PERIOD + CONSUMPTION + "usageDetails", "UsageDetails_ListByBillingPeriod", "listUsageDetailsByBillingPeriod", 1],
  ["GET", BUDGETS, "Budgets_List", "listBudgets", 0],
  ["DELETE", BUDGETS + "/{budgetName}", "Budgets_Delete", "deleteBudget", 5],
  ["GET", BUDGETS + "/{budgetName}", "Budgets_Get", "getBudget", 0],
  ["PUT", BUDGETS + "/{budgetName}", "Budgets_CreateOrUpdate", "createOrUpdateBudget", 2],
  ["GET", SUBSCRIPTION + CONSUMPTION + "forecasts", "Forecasts_List", "listForecasts", 1],
  ["GET", SUBSCRIPTION + CONSUMPTION + "marketplaces", "Marketplaces_List", "listMarketplaces", 1],
  ["GET", SUBSCRIPTION + CONSUMPTION + "pricesheets/default", "PriceSheet_Get", "getPriceSheet", 1],
  ["GET", SUBSCRIPTION + CONSUMPTION + "reservationRecommendations", "ReservationRecommendations_List", "listReservationRecommendations", 1],
  ["GET", SUBSCRIPTION + CONSUMPTION + "usageDetails", "UsageDetails_List", "listUsageDetails", 1],
  ["GET", RESOURCE_GROUP_BUDGETS, "Budgets_ListByResourceGroupName", "listBudgetsByResourceGroupName", 0],
  ["DELETE", RESOURCE_GROUP_BUDGETS + "/{budgetName}", "Budgets_DeleteByResourceGroupName", "deleteBudgetByResourceGroupName", 5],
  ["GET", RESOURCE_GROUP_BUDGETS + "/{budgetName}", "Budgets_GetByResourceGroupName", "getBudgetByResourceGroupName", 0],
  ["PUT", RESOURCE_GROUP_BUDGETS + "/{budgetName}", "Budgets_CreateOrUpdateByResourceGroupName", "createOrUpdateBudgetByResourceGroupName", 2],
];

/** 100% of the operations defined in the Consumption OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Path template parameters keyed by template placeholder name. */
type PathParams = Readonly<Record<string, string | undefined>>;

/** Substitute `{placeholders}` with validated, URL-encoded path segments. */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertPathParam(key, value));
  });
}

/** Decode a response body, keeping non-JSON text when the status was an error. */
export function parseBody(text: string, ok: boolean): unknown {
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
 * Reject absolute URLs, protocol-relative paths and backslash tricks so a
 * request can never escape the configured API origin (SSRF).
 */
export function assertSameOrigin(path: string, base: string): void {
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//") || path.includes("\\") || path.includes("@")) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  const resolved = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  if (resolved.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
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

/**
 * Typed client for the Azure Consumption management API.
 *
 * @example
 * const client = new ConsumptionClient({ token: process.env.AZURE_TOKEN });
 * const balances = await client.getBalanceForBillingPeriodByBillingAccount("123456", "201702");
 */
export class ConsumptionClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private t: string | undefined;
  private readonly rt: (() => Promise<string>) | undefined;
  private rf: Promise<string> | null = null;
  private readonly h: Readonly<Record<string, string>>;
  private readonly to: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly md: number;
  private readonly sl: (ms: number) => Promise<void>;
  private readonly f: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2018-06-30";
    this.t = options.token ?? options.oauth?.token;
    this.rt = options.oauth?.refresh;
    this.h = options.headers ?? {};
    this.to = options.timeoutMs ?? 15_000;
    this.mr = options.maxRetries ?? 2;
    this.bd = options.baseDelayMs ?? 50;
    this.md = options.maxRetryDelayMs ?? 2_000;
    this.sl =
      options.sleep ??
      ((ms) =>
        new Promise((resolve) => {
          setTimeout(resolve, ms);
        }));
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Current bearer token, if any (never persisted outside this instance). */
  get currentToken(): string | undefined {
    return this.t;
  }

  /**
   * Single-flight OAuth refresh: every concurrent caller awaits the same
   * in-flight promise, so N racing 401 responses trigger exactly one exchange.
   */
  async refreshAccessToken(): Promise<string> {
    if (this.rf !== null) {
      return this.rf;
    }
    const refresh = this.rt;
    if (!refresh) {
      throw new ApiError("No OAuth refresh function configured", 0, undefined);
    }
    this.rf = (async (): Promise<string> => {
      try {
        const next = await refresh();
        if (typeof next !== "string" || next.length === 0) {
          throw new ApiError("OAuth refresh returned an empty token", 0, undefined);
        }
        this.t = next;
        return next;
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        throw new ApiError(error instanceof Error ? redact(error.message) : "OAuth refresh failed", 0, undefined);
      } finally {
        this.rf = null;
      }
    })();
    return this.rf;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    assertSameOrigin(path, base);
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Issue one request against a concrete path and return the parsed payload. */
  request(
    method: string,
    path: string,
    init: { query?: Record<string, QueryValue>; body?: unknown; signal?: AbortSignal } = {}
  ): Promise<unknown> {
    return this.sendRaw(method, path, init.query, init.body, init.signal);
  }

  private async sendRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<unknown> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    if (body !== undefined) {
      assertSafeInput(body);
    }
    const bodyText = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;
    let reauthenticated = false;

    for (let attempt = 0; attempt <= this.mr; attempt += 1) {
      if (signal?.aborted) {
        throw new Error(`Request aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.to);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.h)) {
          headers.set(assertHeaderName(key), assertHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.t !== undefined) {
          headers.set("Authorization", `Bearer ${assertHeaderValue(this.t)}`);
        }

        const response = await this.f(url, { method, headers, body: bodyText, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        const status = response.status;

        if (response.ok) {
          return parsed;
        }
        if (status === 401 && this.rt && !reauthenticated && attempt < this.mr) {
          reauthenticated = true;
          await this.refreshAccessToken();
          continue;
        }
        if ((status === 429 || (status > 501 && status < 505)) && attempt < this.mr) {
          const header = response.headers.get("Retry-After");
          const seconds = header === null ? 0 : Number(header.trim());
          const backoff = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : this.bd * 2 ** attempt;
          await this.sl(Math.min(backoff, this.md));
          continue;
        }
        throw new ApiError(redact(`HTTP ${status} for ${method} ${path}`), status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (signal?.aborted) {
          throw new Error(`Request aborted: ${method} ${path}`);
        }
        if (timedOut && attempt === this.mr) {
          throw new Error(`Request timed out after ${this.to}ms: ${method} ${path}`);
        }
        if (attempt < this.mr) {
          await this.sl(this.bd * (attempt + 1));
          continue;
        }
        throw error instanceof Error && error.message.length > 0
          ? new Error(redact(error.message))
          : new Error(`Request failed: ${method} ${path}`);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redact(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** The client exposes every typed operation declared in `ConsumptionMethods`. */
export interface ConsumptionClient extends ConsumptionMethods {}

const METHODS = ConsumptionClient.prototype as unknown as Record<string, unknown>;

for (const [method, template, , name, shape] of ROUTES) {
  const keys = [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
  METHODS[name] = async function (this: ConsumptionClient, ...args: unknown[]): Promise<unknown> {
    const params: Record<string, string> = {};
    for (let index = 0; index < keys.length; index += 1) {
      params[keys[index] as string] = args[index] as string;
    }
    const call = this.request(method, fillPath(template, params), callInit(shape, args.slice(keys.length)));
    return shape === 5 ? call.then(() => undefined) : call;
  };
}

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
