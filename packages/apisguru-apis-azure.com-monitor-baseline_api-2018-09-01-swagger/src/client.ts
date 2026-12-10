/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Baseline API (2018-09-01).
 * Built on Web Standards only: fetch, URL, Headers and AbortController.
 */

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const API_VERSION = "2018-09-01";

export const BASELINE_PATH = "/{resourceUri}/providers/microsoft.insights/baseline";
export const METRIC_BASELINE_PATH = "/{resourceUri}/providers/microsoft.insights/baseline/{metricName}";

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

/** Manifest of every (METHOD, path) pair defined by the OpenAPI document. */
export const SDK_ENDPOINTS: EndpointDescriptor[] = [
  { method: "GET", path: BASELINE_PATH, operationId: "Baseline_Get" },
  { method: "GET", path: METRIC_BASELINE_PATH, operationId: "MetricBaseline_Get" },
];

export interface LocalizableString {
  value: string;
  localizedValue?: string;
}

export interface Baseline {
  sensitivity: string;
  lowThresholds: number[];
  highThresholds: number[];
}

export interface BaselineMetadataValue {
  name?: LocalizableString;
  value?: string;
}

export interface BaselineProperties {
  aggregation?: string;
  baseline?: Baseline[];
  interval?: string;
  metadata?: BaselineMetadataValue[];
  timespan?: string;
  timestamps?: string[];
}

export interface BaselineResponse {
  id?: string;
  name?: LocalizableString;
  properties?: BaselineProperties;
  type?: string;
}

export interface ErrorResponse {
  code?: string;
  message?: string;
}

export type BaselineResultType = "Data" | "Metadata";

export interface BaselineQuery {
  metricNames?: string;
  timespan?: string;
  interval?: string;
  aggregation?: string;
  sensitivities?: string;
  resultType?: BaselineResultType;
  apiVersion?: string;
  metricNamespace?: string;
  filter?: string;
}

export interface ClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  token?: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly body: string;

  constructor(status: number, message: string, code?: string, body = "") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

function appendParam(params: URLSearchParams, key: string, value: string | undefined): void {
  if (value !== undefined && value !== "") params.set(key, value);
}

function buildQueryString(query: BaselineQuery, apiVersion: string): string {
  const params = new URLSearchParams();
  appendParam(params, "metricnames", query.metricNames);
  appendParam(params, "timespan", query.timespan);
  appendParam(params, "interval", query.interval);
  appendParam(params, "aggregation", query.aggregation);
  appendParam(params, "sensitivities", query.sensitivities);
  appendParam(params, "resultType", query.resultType);
  appendParam(params, "api-version", query.apiVersion ?? apiVersion);
  appendParam(params, "metricnamespace", query.metricNamespace);
  appendParam(params, "$filter", query.filter);
  const serialized = params.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

/** Normalizes a resource URI into an absolute resource path (slashes preserved). */
export function resourcePath(resourceUri: string): string {
  const trimmed = resourceUri.trim().replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) throw new Error("resourceUri must not be empty");
  return `/${trimmed}`;
}

function parseJsonBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function asErrorResponse(payload: unknown): ErrorResponse | undefined {
  if (payload === null || typeof payload !== "object") return undefined;
  const record = payload as Record<string, unknown>;
  const code = typeof record.code === "string" ? record.code : undefined;
  const message = typeof record.message === "string" ? record.message : undefined;
  if (code === undefined && message === undefined) return undefined;
  return { code, message };
}

export class MonitorBaselineClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly signal: AbortSignal | undefined;
  private token: string | undefined;
  private readonly fetchImpl: typeof fetch;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = config.apiVersion ?? API_VERSION;
    this.token = config.token;
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.signal = config.signal;
  }

  /** Rotates the bearer token (for example after an OAuth refresh). */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  /** Builds the fully qualified request URL for a templated path. */
  buildUrl(path: string, query: BaselineQuery = {}): string {
    return `${this.baseUrl}${path}${buildQueryString(query, this.apiVersion)}`;
  }

  private async dispatch(url: string, method: string, headers: Headers, signal?: AbortSignal): Promise<Response> {
    const controller = new AbortController();
    const outer = signal ?? this.signal;
    const forward = (): void => controller.abort(outer?.reason);
    if (outer) {
      if (outer.aborted) controller.abort(outer.reason);
      else outer.addEventListener("abort", forward, { once: true });
    }
    try {
      return await this.fetchImpl(url, { method, headers, signal: controller.signal });
    } finally {
      outer?.removeEventListener("abort", forward);
    }
  }

  /** Executes a request and decodes the JSON payload, mapping failures to ApiError. */
  async request<T>(method: string, path: string, query: BaselineQuery = {}, signal?: AbortSignal): Promise<T> {
    const headers = new Headers({ accept: "application/json" });
    if (this.token !== undefined && this.token.length > 0) {
      headers.set("authorization", `Bearer ${this.token}`);
    }
    const response = await this.dispatch(this.buildUrl(path, query), method, headers, signal);
    const text = await response.text();
    const payload = parseJsonBody(text);
    if (!response.ok) {
      const error = asErrorResponse(payload);
      const message = error?.message ?? `Request failed with status ${response.status}`;
      throw new ApiError(response.status, message, error?.code, text);
    }
    return payload as T;
  }

  /** Baseline_Get: baseline values for every metric of a resource. */
  getBaseline(resourceUri: string, query: BaselineQuery = {}, signal?: AbortSignal): Promise<BaselineResponse> {
    return this.request<BaselineResponse>("GET", `${resourcePath(resourceUri)}/providers/microsoft.insights/baseline`, query, signal);
  }

  /** MetricBaseline_Get: baseline values for a single metric of a resource. */
  getMetricBaseline(
    resourceUri: string,
    metricName: string,
    query: BaselineQuery = {},
    signal?: AbortSignal
  ): Promise<BaselineResponse> {
    const name = metricName.trim();
    if (name.length === 0) throw new Error("metricName must not be empty");
    const path = `${resourcePath(resourceUri)}/providers/microsoft.insights/baseline/${encodeURIComponent(name)}`;
    return this.request<BaselineResponse>("GET", path, query, signal);
  }
}
