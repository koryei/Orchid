/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management client.
 *
 * Every operation is one row of the route table below and one generic request
 * function serves them all. Path placeholders such as `{subscriptionId}` are
 * filled from the params object and sanitized, so hostile input is refused
 * before it reaches `fetch`.
 */

import { buildHeaders } from "./headers";
import { operationName } from "./naming";
import {
  assertNoPrototypePollution,
  redactMessage,
  sanitizePathSegment,
  sanitizeQueryValue,
  ValidationError,
} from "./sanitize";
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  OperationName,
  OperationTypes,
  QueryValue,
  RequestOptions,
} from "./types";

export { operationName };

const RO = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const R = `${RO}/reservations/{reservationId}`;
const C = "/providers/Microsoft.Consumption";
const S = "/subscriptions/{subscriptionId}";
const B = `${S}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}`;
const SB = `${S}${C}/budgets`;
const RB = `${S}/resourceGroups/{resourceGroupName}${C}/budgets`;

/** `METHOD path operationId` rows covering 100% of the OpenAPI document. */
const ROUTES: readonly string[] = [
  `GET ${RO}${C}/reservationDetails ReservationsDetails_ListByReservationOrder`,
  `GET ${RO}${C}/reservationSummaries ReservationsSummaries_ListByReservationOrder`,
  `GET ${R}${C}/reservationDetails ReservationsDetails_ListByReservationOrderAndReservation`,
  `GET ${R}${C}/reservationSummaries ReservationsSummaries_ListByReservationOrderAndReservation`,
  `GET ${C}/operations Operations_List`,
  `GET ${B}${C}/marketplaces Marketplaces_ListByBillingPeriod`,
  `GET ${B}${C}/pricesheets/default PriceSheet_GetByBillingPeriod`,
  `GET ${B}${C}/usageDetails UsageDetails_ListByBillingPeriod`,
  `GET ${SB} Budgets_List`,
  `DELETE ${SB}/{budgetName} Budgets_Delete`,
  `GET ${SB}/{budgetName} Budgets_Get`,
  `PUT ${SB}/{budgetName} Budgets_CreateOrUpdate`,
  `GET ${S}${C}/marketplaces Marketplaces_List`,
  `GET ${S}${C}/pricesheets/default PriceSheet_Get`,
  `GET ${S}${C}/usageDetails UsageDetails_List`,
  `GET ${RB} Budgets_ListByResourceGroupName`,
  `DELETE ${RB}/{budgetName} Budgets_DeleteByResourceGroupName`,
  `GET ${RB}/{budgetName} Budgets_GetByResourceGroupName`,
  `PUT ${RB}/{budgetName} Budgets_CreateOrUpdateByResourceGroupName`,
];

/** The route table parsed into its three fields. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
});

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-31";
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

function retryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Interpolate and sanitize every `{placeholder}` of a route path. */
function fillPath(template: string, params: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) {
      throw new ValidationError(`Missing required path parameter: ${name}`);
    }
    return sanitizePathSegment(String(value), name);
  });
}

/**
 * Typed client for the Azure Consumption Management API.
 *
 * Path parameters, query values, headers and bodies are validated before they
 * reach `fetch`: path traversal, CRLF injection, SSRF origin overrides and
 * prototype-polluting payloads are refused with a {@link ValidationError}.
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Redact the access token from any message before it leaves the client. */
  redact(message: string): string {
    return redactMessage(message, [this.accessToken]);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n\u0000]/.test(path)) {
      throw new ValidationError("Invalid control character in request path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new ValidationError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin || url.username !== "" || url.password !== "") {
      throw new ValidationError("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname.split("/").some((segment) => segment === ".." || segment === ".")) {
      throw new ValidationError("Path traversal blocked in request path");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(String(value), key));
      }
    }
    return url;
  }

  /** Execute one operation of the route table by its camel-cased name. */
  async call<N extends OperationName>(
    name: N,
    params: OperationTypes[N][0] = {} as OperationTypes[N][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes[N][1]> {
    const route = SDK_ENDPOINTS.find((row) => operationName(row.operationId) === name);
    if (route === undefined) {
      throw new ValidationError(`Unknown operation: ${name}`);
    }
    const values = params as unknown as Record<string, unknown>;
    const query: Record<string, QueryValue> = {
      "api-version": (values.apiVersion as string) ?? this.apiVersion,
      $filter: values.filter as string,
      $expand: values.expand as string,
      $top: values.top as number,
      $skiptoken: values.skiptoken as string,
      grain: values.grain as string,
    };
    return this.send<OperationTypes[N][1]>(route.method, fillPath(route.path, values), query, values.body, options);
  }

  /** `GET .../reservationDetails` for a reservation order. */
  reservationsDetailsListByReservationOrder(
    params: OperationTypes["reservationsDetailsListByReservationOrder"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["reservationsDetailsListByReservationOrder"][1]> {
    return this.call("reservationsDetailsListByReservationOrder", params, options);
  }

  /** `GET .../reservationSummaries` for a reservation order. */
  reservationsSummariesListByReservationOrder(
    params: OperationTypes["reservationsSummariesListByReservationOrder"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["reservationsSummariesListByReservationOrder"][1]> {
    return this.call("reservationsSummariesListByReservationOrder", params, options);
  }

  /** `GET .../reservationDetails` for a single reservation. */
  reservationsDetailsListByReservationOrderAndReservation(
    params: OperationTypes["reservationsDetailsListByReservationOrderAndReservation"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["reservationsDetailsListByReservationOrderAndReservation"][1]> {
    return this.call("reservationsDetailsListByReservationOrderAndReservation", params, options);
  }

  /** `GET .../reservationSummaries` for a single reservation. */
  reservationsSummariesListByReservationOrderAndReservation(
    params: OperationTypes["reservationsSummariesListByReservationOrderAndReservation"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["reservationsSummariesListByReservationOrderAndReservation"][1]> {
    return this.call("reservationsSummariesListByReservationOrderAndReservation", params, options);
  }

  /** `GET /providers/Microsoft.Consumption/operations` — list RP operations. */
  operationsList(
    params: OperationTypes["operationsList"][0] = {},
    options: RequestOptions = {}
  ): Promise<OperationTypes["operationsList"][1]> {
    return this.call("operationsList", params, options);
  }

  /** `GET .../marketplaces` scoped to a billing period and subscription. */
  marketplacesListByBillingPeriod(
    params: OperationTypes["marketplacesListByBillingPeriod"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["marketplacesListByBillingPeriod"][1]> {
    return this.call("marketplacesListByBillingPeriod", params, options);
  }

  /** `GET .../pricesheets/default` scoped to a billing period and subscription. */
  priceSheetGetByBillingPeriod(
    params: OperationTypes["priceSheetGetByBillingPeriod"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["priceSheetGetByBillingPeriod"][1]> {
    return this.call("priceSheetGetByBillingPeriod", params, options);
  }

  /** `GET .../usageDetails` scoped to a billing period and subscription. */
  usageDetailsListByBillingPeriod(
    params: OperationTypes["usageDetailsListByBillingPeriod"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["usageDetailsListByBillingPeriod"][1]> {
    return this.call("usageDetailsListByBillingPeriod", params, options);
  }

  /** `GET` the budgets of a subscription. */
  budgetsList(
    params: OperationTypes["budgetsList"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["budgetsList"][1]> {
    return this.call("budgetsList", params, options);
  }

  /** `DELETE` a subscription budget. */
  budgetsDelete(
    params: OperationTypes["budgetsDelete"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["budgetsDelete"][1]> {
    return this.call("budgetsDelete", params, options);
  }

  /** `GET` a subscription budget by name. */
  budgetsGet(
    params: OperationTypes["budgetsGet"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["budgetsGet"][1]> {
    return this.call("budgetsGet", params, options);
  }

  /** `PUT` a subscription budget. */
  budgetsCreateOrUpdate(
    params: OperationTypes["budgetsCreateOrUpdate"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["budgetsCreateOrUpdate"][1]> {
    return this.call("budgetsCreateOrUpdate", params, options);
  }

  /** `GET` the marketplaces of a subscription. */
  marketplacesList(
    params: OperationTypes["marketplacesList"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["marketplacesList"][1]> {
    return this.call("marketplacesList", params, options);
  }

  /** `GET` the price sheet of a subscription. */
  priceSheetGet(
    params: OperationTypes["priceSheetGet"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["priceSheetGet"][1]> {
    return this.call("priceSheetGet", params, options);
  }

  /** `GET` the usage details of a subscription. */
  usageDetailsList(
    params: OperationTypes["usageDetailsList"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["usageDetailsList"][1]> {
    return this.call("usageDetailsList", params, options);
  }

  /** `GET` the budgets of a resource group. */
  budgetsListByResourceGroupName(
    params: OperationTypes["budgetsListByResourceGroupName"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["budgetsListByResourceGroupName"][1]> {
    return this.call("budgetsListByResourceGroupName", params, options);
  }

  /** `DELETE` a resource group budget. */
  budgetsDeleteByResourceGroupName(
    params: OperationTypes["budgetsDeleteByResourceGroupName"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["budgetsDeleteByResourceGroupName"][1]> {
    return this.call("budgetsDeleteByResourceGroupName", params, options);
  }

  /** `GET` a resource group budget by name. */
  budgetsGetByResourceGroupName(
    params: OperationTypes["budgetsGetByResourceGroupName"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["budgetsGetByResourceGroupName"][1]> {
    return this.call("budgetsGetByResourceGroupName", params, options);
  }

  /** `PUT` a resource group budget. */
  budgetsCreateOrUpdateByResourceGroupName(
    params: OperationTypes["budgetsCreateOrUpdateByResourceGroupName"][0],
    options: RequestOptions = {}
  ): Promise<OperationTypes["budgetsCreateOrUpdateByResourceGroupName"][1]> {
    return this.call("budgetsCreateOrUpdateByResourceGroupName", params, options);
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertNoPrototypePollution(body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = {
          method,
          headers: buildHeaders(this.headers, this.accessToken, body !== undefined),
          signal: controller.signal,
        };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError("Response body too large", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (retryable(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof ValidationError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(this.redact(`Request failed for ${method} ${path}: ${message}`));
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

export type * from "./types";
