/**
 * Zero-dependency TypeScript SDK for the Azure Service Fabric Resource
 * Provider.
 *
 * Every operation is generated from the compact route table in
 * `./endpoints.ts`, so a method is one row instead of one hand-written
 * function. Only Web Standards are used: `fetch`, `URL`, `Headers`,
 * `AbortController`.
 */
import { ROWS, methodName } from "./endpoints";
import {
  assertSafeBaseUrl,
  assertSafeEndpointPath,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryValue,
  redact,
} from "./security";
import type {
  ClientOptions,
  Cluster,
  ClusterCodeVersionsListResult,
  ClusterListResult,
  ClusterParams,
  ClusterVersionsGetByEnvironmentParams,
  ClusterVersionsGetParams,
  ClusterVersionsListByEnvironmentParams,
  ClusterVersionsListParams,
  ClustersCreateParams,
  ClustersListByResourceGroupParams,
  ClustersListParams,
  ClustersUpdateParams,
  EndpointSpec,
  FetchLike,
  OperationListResult,
  OperationParams,
  OperationsListParams,
  QueryValue,
  RequestOptions,
} from "./types";

export type * from "./types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-06-01-preview";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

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

/** Interpolate `{name}` placeholders from the parameter bag. */
function fill(template: string, params: OperationParams): string {
  const bag = params as unknown as Record<string, string | undefined>;
  const path = template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = bag[key];
    if (!value) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathParam(key, value));
  });
  return assertSafeEndpointPath(path);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Typed client for the Azure Service Fabric Resource Provider. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.origin = new URL(this.baseUrl).origin;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Credential-free description of an error, safe for logs and MCP output. */
  describeError(error: unknown): string {
    const message = error instanceof Error ? error.message : "Unknown error";
    return redact(message, [this.accessToken, ...Object.values(this.headers)]);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const url = new URL(base.origin + assertSafeEndpointPath(path));
    if (url.origin !== base.origin) {
      throw new Error("Refusing cross-origin request target");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Execute one table row: interpolate the path, then send the request. */
  async request<T>(method: string, path: string, params: OperationParams, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(fill(path, params), { "api-version": params.apiVersion ?? this.apiVersion });
    const body = params.body;
    if (body !== undefined) {
      assertSafeJson(body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertSafeHeader(key, value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeader("authorization", this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length === 0) {
          parsed = undefined;
        } else {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw this.scrub(error);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }

    throw new Error(`Request failed`);
  }

  /** Strip credentials from an error before it can reach a log or a caller. */
  private scrub(error: unknown): unknown {
    const safe = this.describeError(error);
    if (error instanceof Error && safe !== error.message) {
      return new Error(safe);
    }
    return error;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Typed operation methods generated from the route table. */
export interface OrchidClient {
  operationsList(params?: OperationsListParams, options?: RequestOptions): Promise<OperationListResult>;
  clustersList(params: ClustersListParams, options?: RequestOptions): Promise<ClusterListResult>;
  clusterVersionsList(
    params: ClusterVersionsListParams,
    options?: RequestOptions
  ): Promise<ClusterCodeVersionsListResult>;
  clusterVersionsGet(
    params: ClusterVersionsGetParams,
    options?: RequestOptions
  ): Promise<ClusterCodeVersionsListResult>;
  clusterVersionsListByEnvironment(
    params: ClusterVersionsListByEnvironmentParams,
    options?: RequestOptions
  ): Promise<ClusterCodeVersionsListResult>;
  clusterVersionsGetByEnvironment(
    params: ClusterVersionsGetByEnvironmentParams,
    options?: RequestOptions
  ): Promise<ClusterCodeVersionsListResult>;
  clustersDelete(params: ClusterParams, options?: RequestOptions): Promise<undefined>;
  clustersGet(params: ClusterParams, options?: RequestOptions): Promise<Cluster>;
  clustersUpdate(params: ClustersUpdateParams, options?: RequestOptions): Promise<Cluster>;
  clustersCreate(params: ClustersCreateParams, options?: RequestOptions): Promise<Cluster>;
  clustersListByResourceGroup(
    params: ClustersListByResourceGroupParams,
    options?: RequestOptions
  ): Promise<ClusterListResult>;
}

type OperationMethod = (this: OrchidClient, params?: OperationParams, options?: RequestOptions) => Promise<unknown>;

const methods = OrchidClient.prototype as unknown as Record<string, OperationMethod>;
for (const [method, path, operationId] of ROWS) {
  methods[methodName(operationId)] = function (params = {}, options = {}): Promise<unknown> {
    return this.request(method, path, params, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
