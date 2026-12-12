/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2019-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The request engine, retry policy and ARM path guards live in `@factory/core`.
 */
import {
  ArmApiError,
  buildUrl,
  expandPath,
  pathParamNames,
  sendRequest,
  type KitFetch,
  type QueryValue,
  type RequestEngineConfig,
} from "@factory/core/consumption-kit";
import { OAuthTokenProvider } from "@factory/core/oauth-token-provider";
import { API_ROWS, ROW_BY_OPERATION, hasBody, methodName, queryFields } from "./endpoints";
import type { EndpointSpec } from "./types";

export { ArmApiError as ApiError };
export { OAuthTokenProvider };
export { withAbort } from "@factory/core/abort-kit";
export type { OAuthToken, OAuthTokenProviderOptions, TokenRefresher } from "@factory/core/oauth-token-provider";
export type { QueryValue };
export type { Balance, Budget, EndpointSpec, ListResult, Operation, UsageDetail } from "./types";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = KitFetch;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Signature shared by every generated operation method. */
export type OperationMethod = (
  params?: Record<string, unknown>,
  options?: RequestOptions
) => Promise<unknown>;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = API_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-05-01";

/** One method per OpenAPI operation, installed from the endpoint table. */
export interface OrchidMethods {
  balancesGetForBillingPeriodByBillingAccount: OperationMethod;
  balancesGetByBillingAccount: OperationMethod;
  reservationsDetailsListByBillingAccountId: OperationMethod;
  reservationsSummariesListByBillingAccountId: OperationMethod;
  reservationRecommendationsListByBillingAccountId: OperationMethod;
  reservationsDetailsListByReservationOrder: OperationMethod;
  reservationsSummariesListByReservationOrder: OperationMethod;
  reservationsDetailsListByReservationOrderAndReservation: OperationMethod;
  reservationsSummariesListByReservationOrderAndReservation: OperationMethod;
  operationsList: OperationMethod;
  aggregatedCostGetForBillingPeriodByManagementGroup: OperationMethod;
  aggregatedCostGetByManagementGroup: OperationMethod;
  priceSheetGetByBillingPeriod: OperationMethod;
  forecastsList: OperationMethod;
  priceSheetGet: OperationMethod;
  reservationRecommendationsList: OperationMethod;
  budgetsList: OperationMethod;
  budgetsDelete: OperationMethod;
  budgetsGet: OperationMethod;
  budgetsCreateOrUpdate: OperationMethod;
  chargesListByScope: OperationMethod;
  marketplacesList: OperationMethod;
  tagsGet: OperationMethod;
  usageDetailsList: OperationMethod;
}

export interface OrchidClient extends OrchidMethods {}

/**
 * Typed client for the Azure Consumption Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const balances = await client.balancesGetByBillingAccount({ billingAccountId: "123456" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly engine: RequestEngineConfig;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.engine = {
      baseUrl: this.baseUrl,
      headers: options.headers ?? {},
      accessToken: options.accessToken,
      timeoutMs: options.timeoutMs ?? 15_000,
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 50,
      fetchFn: options.fetch ?? globalThis.fetch,
    };
    const methods = this as unknown as Record<string, OperationMethod>;
    for (const row of API_ROWS) {
      methods[methodName(row[2])] = (params, callOptions) =>
        this.invoke(row[2], params ?? {}, callOptions);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return buildUrl(this.baseUrl, path, query);
  }

  /** Executes one operation of the endpoint table with a flat input object. */
  async invoke<T = unknown>(
    operationId: string,
    values: Record<string, unknown> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const row = ROW_BY_OPERATION.get(operationId);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const pathValues: Record<string, string> = {};
    for (const name of pathParamNames(row[1])) {
      const value = values[name];
      if (typeof value !== "string") {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      pathValues[name] = value;
    }
    const apiVersion = values.apiVersion;
    const query: Record<string, QueryValue> = {
      "api-version": typeof apiVersion === "string" ? apiVersion : this.apiVersion,
    };
    for (const field of queryFields(row)) {
      query[field.query] = values[field.param] as QueryValue;
    }
    return sendRequest<T>(
      this.engine,
      row[0],
      expandPath(row[1], pathValues),
      query,
      hasBody(row) ? values.body : undefined,
      options.signal
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/**
 * Builds a client whose bearer token comes from a single-flight
 * {@link OAuthTokenProvider}, so concurrent callers never race a refresh.
 */
export async function clientWithToken(
  provider: OAuthTokenProvider,
  options: ClientOptions = {}
): Promise<OrchidClient> {
  const accessToken = await provider.getToken();
  return new OrchidClient({ ...options, accessToken });
}
