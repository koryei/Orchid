/**
 * Zero-dependency TypeScript SDK for the Azure API Management REST API
 * (Global Policy operations, api-version 2020-06-01-preview).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type HttpMethod = "GET" | "HEAD" | "PUT" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface PolicyContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly value?: string;
    readonly format?: string;
  };
}

export interface PolicyCollection {
  readonly value?: readonly PolicyContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

export interface ErrorBody {
  readonly code?: string;
  readonly message?: string;
}

export interface ErrorResponse {
  readonly error?: ErrorBody;
}

export type PolicyExportFormat = "xml" | "rawxml" | "xml-link" | "rawxml-link";

export interface PolicyGetOptions {
  readonly exportFormat?: PolicyExportFormat;
  readonly signal?: AbortSignal;
}

export interface PolicyWriteOptions {
  readonly ifMatch?: string;
  readonly signal?: AbortSignal;
}

export interface PolicyDeleteOptions {
  readonly ifMatch: string;
  readonly signal?: AbortSignal;
}

export interface EntityTagResult {
  readonly etag: string | null;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly token?: string;
  readonly apiVersion?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: { readonly [key: string]: string },
  query?: { readonly [key: string]: string | undefined }
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, value);
  }
  return url;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/policies";

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PATH, operationId: "Policy_ListByService" },
  { method: "HEAD", path: `${SERVICE_PATH}/{policyId}`, operationId: "Policy_GetEntityTag" },
  { method: "GET", path: `${SERVICE_PATH}/{policyId}`, operationId: "Policy_Get" },
  { method: "PUT", path: `${SERVICE_PATH}/{policyId}`, operationId: "Policy_CreateOrUpdate" },
  { method: "DELETE", path: `${SERVICE_PATH}/{policyId}`, operationId: "Policy_Delete" },
];

export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options: {
      readonly query?: { readonly [key: string]: string | undefined };
      readonly body?: unknown;
      readonly headers?: { readonly [key: string]: string };
      readonly signal?: AbortSignal;
    } = {}
  ): Promise<{ response: Response; text: string }> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, {
      "api-version": this.apiVersion,
      ...options.query,
    });
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return { response, text };
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Azure API Management request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options: {
      readonly query?: { readonly [key: string]: string | undefined };
      readonly body?: unknown;
      readonly headers?: { readonly [key: string]: string };
      readonly signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const { text } = await this.send(method, pathTemplate, pathParams, options);
    return parseBody(text) as T;
  }

  listPolicies(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    signal?: AbortSignal
  ): Promise<PolicyCollection> {
    return this.request<PolicyCollection>("GET", SERVICE_PATH, { subscriptionId, resourceGroupName, serviceName }, { signal });
  }

  getPolicyEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    policyId: string,
    signal?: AbortSignal
  ): Promise<EntityTagResult> {
    return this.send(
      "HEAD",
      `${SERVICE_PATH}/{policyId}`,
      { subscriptionId, resourceGroupName, serviceName, policyId },
      { signal }
    ).then(({ response }) => ({ etag: response.headers.get("etag") }));
  }

  getPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    policyId: string,
    options: PolicyGetOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>(
      "GET",
      `${SERVICE_PATH}/{policyId}`,
      { subscriptionId, resourceGroupName, serviceName, policyId },
      { query: { format: options.exportFormat }, signal: options.signal }
    );
  }

  createOrUpdatePolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    policyId: string,
    policy: PolicyContract,
    options: PolicyWriteOptions = {}
  ): Promise<PolicyContract> {
    const headers: { [key: string]: string } = {};
    if (options.ifMatch !== undefined) headers["If-Match"] = options.ifMatch;
    return this.request<PolicyContract>(
      "PUT",
      `${SERVICE_PATH}/{policyId}`,
      { subscriptionId, resourceGroupName, serviceName, policyId },
      { body: policy, headers, signal: options.signal }
    );
  }

  deletePolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    policyId: string,
    options: PolicyDeleteOptions
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${SERVICE_PATH}/{policyId}`,
      { subscriptionId, resourceGroupName, serviceName, policyId },
      { headers: { "If-Match": options.ifMatch }, signal: options.signal }
    );
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
