/**
 * Zero-dependency TypeScript SDK for the Azure MariaDB Query Performance
 * Insights REST API (2018-06-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export interface QueryTextProperties {
  queryId?: string;
  queryText?: string;
}

export interface QueryText extends Resource {
  properties?: QueryTextProperties;
}

export interface QueryTextsResultList {
  nextLink?: string;
  value?: QueryText[];
}

export interface QueryStatisticProperties {
  aggregationFunction?: string;
  databaseNames?: string[];
  endTime?: string;
  metricDisplayName?: string;
  metricName?: string;
  metricValue?: number;
  metricValueUnit?: string;
  queryExecutionCount?: number;
  queryId?: string;
  startTime?: string;
}

export interface QueryStatistic extends Resource {
  properties?: QueryStatisticProperties;
}

export interface TopQueryStatisticsInputProperties {
  aggregationFunction: string;
  aggregationWindow: string;
  numberOfTopQueries: number;
  observationEndTime: string;
  observationStartTime: string;
  observedMetric: string;
}

export interface TopQueryStatisticsInput {
  properties: TopQueryStatisticsInputProperties;
}

export interface TopQueryStatisticsResultList {
  nextLink?: string;
  value?: QueryStatistic[];
}

export interface WaitStatisticProperties {
  count?: number;
  databaseName?: string;
  endTime?: string;
  eventName?: string;
  eventTypeName?: string;
  queryId?: number;
  startTime?: string;
  totalTimeInMs?: number;
  userId?: number;
}

export interface WaitStatistic extends Resource {
  properties?: WaitStatisticProperties;
}

export interface WaitStatisticsInputProperties {
  aggregationWindow: string;
  observationEndTime: string;
  observationStartTime: string;
}

export interface WaitStatisticsInput {
  properties: WaitStatisticsInputProperties;
}

export interface WaitStatisticsResultList {
  nextLink?: string;
  value?: WaitStatistic[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface ServerScope {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
}

export interface QueryIdScope extends ServerScope {
  queryId: string;
}

export interface QueryStatisticScope extends ServerScope {
  queryStatisticId: string;
}

export interface WaitStatisticsScope extends ServerScope {
  waitStatisticsId: string;
}

export interface ListQueryTextsParams extends ServerScope {
  queryIds: string[];
}

export interface ListTopQueryStatisticsParams extends ServerScope {
  body: TopQueryStatisticsInput;
}

export interface ListWaitStatisticsParams extends ServerScope {
  body: WaitStatisticsInput;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/queryTexts",
    operationId: "QueryTexts_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/queryTexts/{queryId}",
    operationId: "QueryTexts_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/topQueryStatistics",
    operationId: "TopQueryStatistics_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/topQueryStatistics/{queryStatisticId}",
    operationId: "TopQueryStatistics_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/waitStatistics",
    operationId: "WaitStatistics_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/waitStatistics/{waitStatisticsId}",
    operationId: "WaitStatistics_Get",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function requireList(name: string, value: readonly string[]): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value.map((entry, index) => requireValue(`${name}[${index}]`, entry));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type QueryValue = string | number | undefined;
type QueryParams = Record<string, QueryValue>;

export class MariaDbQueryPerformanceInsightsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: QueryParams, multi: Record<string, string[]> = {}): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    for (const [key, values] of Object.entries(multi)) {
      for (const value of values) {
        url.searchParams.append(key, value);
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    body?: unknown,
    multi: Record<string, string[]> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query, multi);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Retrieve the Query-Store query texts for specified queryIds. */
  async listQueryTexts(params: ListQueryTextsParams): Promise<QueryTextsResultList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    const queryIds = requireList("queryIds", params.queryIds);
    return this.request<QueryTextsResultList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/queryTexts",
        { subscriptionId, resourceGroupName, serverName }
      ),
      {},
      undefined,
      { queryIds }
    );
  }

  /** Retrieve the Query-Store query texts for the queryId. */
  async getQueryText(params: QueryIdScope): Promise<QueryText | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    const queryId = requireValue("queryId", params.queryId);
    return this.request<QueryText | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/queryTexts/{queryId}",
        { subscriptionId, resourceGroupName, serverName, queryId }
      ),
      {}
    );
  }

  /** Retrieve the Query-Store top queries for specified metric and aggregation. */
  async listTopQueryStatistics(
    params: ListTopQueryStatisticsParams
  ): Promise<TopQueryStatisticsResultList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<TopQueryStatisticsResultList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/topQueryStatistics",
        { subscriptionId, resourceGroupName, serverName }
      ),
      {},
      params.body
    );
  }

  /** Retrieve the query statistic for specified identifier. */
  async getTopQueryStatistic(params: QueryStatisticScope): Promise<QueryStatistic | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    const queryStatisticId = requireValue("queryStatisticId", params.queryStatisticId);
    return this.request<QueryStatistic | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/topQueryStatistics/{queryStatisticId}",
        { subscriptionId, resourceGroupName, serverName, queryStatisticId }
      ),
      {}
    );
  }

  /** Retrieve wait statistics for specified aggregation window. */
  async listWaitStatistics(params: ListWaitStatisticsParams): Promise<WaitStatisticsResultList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<WaitStatisticsResultList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/waitStatistics",
        { subscriptionId, resourceGroupName, serverName }
      ),
      {},
      params.body
    );
  }

  /** Retrieve wait statistics for specified identifier. */
  async getWaitStatistic(params: WaitStatisticsScope): Promise<WaitStatistic | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    const waitStatisticsId = requireValue("waitStatisticsId", params.waitStatisticsId);
    return this.request<WaitStatistic | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/waitStatistics/{waitStatisticsId}",
        { subscriptionId, resourceGroupName, serverName, waitStatisticsId }
      ),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): MariaDbQueryPerformanceInsightsClient {
  return new MariaDbQueryPerformanceInsightsClient(options);
}
