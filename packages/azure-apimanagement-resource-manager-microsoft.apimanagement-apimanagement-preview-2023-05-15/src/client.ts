/**
 * Zero-dependency TypeScript SDK for the Azure API Management connectivity
 * check REST surface (api-version 2023-05-01-preview).
 *
 * Pure Web Standards only: fetch, URL, Headers, AbortController.
 */

const API_VERSION = "2023-05-01-preview";
const DEFAULT_BASE_URL = "https://management.azure.com";
const CONNECTIVITY_CHECK_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck";

export type QueryValue = string | number | boolean;
export type QueryParams = Record<string, QueryValue | QueryValue[] | undefined>;
export type HeaderParams = Record<string, string | undefined>;

export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Every (METHOD, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "POST",
    path: CONNECTIVITY_CHECK_PATH,
    operationId: "PerformConnectivityCheckAsync",
  },
];

export type OperationId = "PerformConnectivityCheckAsync";

export type ConnectivityCheckPath = {
  subscriptionId: string | number;
  resourceGroupName: string | number;
  serviceName: string | number;
};

export interface ConnectivityCheckSource {
  region?: string;
  instance?: number;
  serviceTag?: string;
}

export interface ConnectivityCheckDestination {
  address: string;
  port: number;
}

export interface ConnectivityCheckHttpConfiguration {
  method?: "GET" | "POST";
  path?: string;
  headers?: Record<string, string>;
  body?: Record<string, string>;
  validStatusCodes?: number[];
}

export interface ConnectivityCheckProtocolConfiguration {
  http?: ConnectivityCheckHttpConfiguration;
  tcp?: { connectTimeout?: number };
  tls?: {
    validServerCertificateNames?: string[];
    ignoreServerCertificateChain?: boolean;
  };
}

export interface ConnectivityCheckRequest {
  source?: ConnectivityCheckSource;
  destination: ConnectivityCheckDestination;
  protocol?: "TCP" | "HTTP" | "HTTPS" | "HTTP2";
  protocolConfiguration?: ConnectivityCheckProtocolConfiguration;
  preferredIPVersion?: "IPv4" | "IPv6";
}

export interface ConnectivityIssueContext {
  key: string;
  value: string;
}

export interface ConnectivityIssue {
  origin?: string;
  severity?: string;
  type?: string;
  context?: ConnectivityIssueContext[];
}

export interface ConnectivityHop {
  type?: string;
  id?: string;
  address?: string;
  resourceId?: string;
  nextHopIds?: string[];
  issues?: ConnectivityIssue[];
}

export interface ConnectivityCheckResponse {
  hops?: ConnectivityHop[];
  connectionStatus?: string;
  avgLatencyInMs?: number;
  minLatencyInMs?: number;
  maxLatencyInMs?: number;
  probesSent?: number;
  probesFailed?: number;
}

export interface CallOptions {
  path: Record<string, string | number>;
  query?: QueryParams;
  headers?: HeaderParams;
  body?: unknown;
}

export interface PerformConnectivityCheckOptions {
  path: ConnectivityCheckPath;
  query?: QueryParams;
  headers?: HeaderParams;
  body: ConnectivityCheckRequest;
}

export interface SdkResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T | undefined;
  text: string;
}

export class SdkError extends Error {
  readonly status: number;
  readonly retryAfter: number | null;
  readonly body: string;

  constructor(message: string, status: number, retryAfter: number | null, body: string) {
    super(message);
    this.name = "SdkError";
    this.status = status;
    this.retryAfter = retryAfter;
    this.body = body;
  }
}

export interface ClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  token?: string | (() => string | Promise<string>);
  headers?: HeaderParams;
  fetch?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseMs?: number;
}

export interface Client {
  PerformConnectivityCheckAsync: (
    options: PerformConnectivityCheckOptions
  ) => Promise<SdkResponse<ConnectivityCheckResponse>>;
  call: (operationId: OperationId, options: CallOptions) => Promise<SdkResponse>;
  dispatch: (operationId: OperationId, options: CallOptions) => Promise<SdkResponse>;
  endpoint: (operationId: OperationId) => SdkEndpoint;
}

const parseBody = (text: string, contentType: string | null): unknown => {
  if (!text) return undefined;
  if (contentType && contentType.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
};

const retryAfterSeconds = (header: string | null): number | null => {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(header);
  if (!Number.isNaN(date)) return Math.max(0, Math.ceil((date - Date.now()) / 1000));
  return null;
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const applyHeaders = (target: Headers, source: HeaderParams | undefined): void => {
  if (!source) return;
  for (const name of Object.keys(source)) {
    const value = source[name];
    if (value !== undefined) target.set(name, value);
  }
};

export function createClient(config: ClientConfig = {}): Client {
  const fetcher = config.fetch ?? fetch;
  const baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const apiVersion = config.apiVersion ?? API_VERSION;
  const timeoutMs = config.timeoutMs ?? 30_000;
  const maxRetries = config.maxRetries ?? 2;
  const retryBaseMs = config.retryBaseMs ?? 250;

  let tokenPromise: Promise<string> | null = null;

  const resolveToken = (): Promise<string> => {
    const source = config.token;
    if (typeof source === "string") return Promise.resolve(source);
    if (!source) return Promise.resolve("");
    if (!tokenPromise) {
      tokenPromise = Promise.resolve()
        .then(() => source())
        .finally(() => {
          tokenPromise = null;
        });
    }
    return tokenPromise;
  };

  const buildUrl = (template: string, options: CallOptions): string => {
    const pathname = template.replace(/\{([^}]+)\}/g, (match: string, name: string): string => {
      const value = options.path[name];
      if (value === undefined || value === null || value === "") {
        throw new SdkError(`Missing path parameter "${name}" for ${template}`, 0, null, "");
      }
      return encodeURIComponent(String(value));
    });
    const search = new URLSearchParams();
    const query = options.query ?? {};
    for (const name of Object.keys(query).sort()) {
      const value = query[name];
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) search.append(name, String(item));
      } else {
        search.append(name, String(value));
      }
    }
    if (!search.has("api-version")) search.set("api-version", apiVersion);
    const queryString = search.toString();
    return `${baseUrl}${pathname}${queryString ? `?${queryString}` : ""}`;
  };

  const delayFor = (header: string | null, attempt: number): number => {
    const seconds = retryAfterSeconds(header);
    if (seconds !== null) return Math.min(seconds * 1000, 60_000);
    const jitter = 0.7 + Math.random() * 0.3;
    return Math.round(retryBaseMs * 2 ** attempt * jitter);
  };

  const execute = async <T>(
    method: string,
    template: string,
    options: CallOptions
  ): Promise<SdkResponse<T>> => {
    const url = buildUrl(template, options);
    const headers = new Headers();
    applyHeaders(headers, config.headers);
    applyHeaders(headers, options.headers);
    const token = await resolveToken();
    if (token) headers.set("authorization", `Bearer ${token}`);
    if (options.body !== undefined && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          init.body =
            typeof options.body === "string" ? options.body : JSON.stringify(options.body);
        }
        const response = await fetcher(url, init);
        const text = await response.text();
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503;
        if (retryable && attempt < maxRetries) {
          attempt += 1;
          await sleep(delayFor(response.headers.get("retry-after"), attempt));
          continue;
        }
        if (!response.ok) {
          throw new SdkError(
            `HTTP ${response.status} for ${method} ${template}`,
            response.status,
            retryAfterSeconds(response.headers.get("retry-after")),
            text
          );
        }
        return {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
          data: parseBody(text, response.headers.get("content-type")) as T | undefined,
        };
      } catch (error) {
        if (error instanceof SdkError) throw error;
        if (error instanceof Error && error.name === "AbortError") {
          throw new SdkError(
            `Request timed out after ${timeoutMs}ms: ${method} ${url}`,
            0,
            null,
            ""
          );
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
  };

  const endpoint = (operationId: OperationId): SdkEndpoint => {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) throw new SdkError(`Unknown operation "${operationId}"`, 0, null, "");
    return found;
  };

  const dispatch = (operationId: OperationId, options: CallOptions): Promise<SdkResponse> => {
    const found = endpoint(operationId);
    return execute(found.method, found.path, options);
  };

  const PerformConnectivityCheckAsync = (
    options: PerformConnectivityCheckOptions
  ): Promise<SdkResponse<ConnectivityCheckResponse>> =>
    execute<ConnectivityCheckResponse>("POST", CONNECTIVITY_CHECK_PATH, {
      path: options.path,
      query: options.query,
      headers: options.headers,
      body: options.body,
    });

  return {
    PerformConnectivityCheckAsync,
    call: dispatch,
    dispatch,
    endpoint,
  };
}
