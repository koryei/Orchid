/**
 * Zero-dependency TypeScript SDK for the Azure API Management WorkspaceLinks
 * resource manager API (2023-09-01-preview).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

export interface ErrorResponse {
  readonly error?: ErrorDetail & { readonly details?: readonly ErrorDetail[] };
}

export interface WorkspaceLinksProperties {
  readonly workspaceId?: string;
  readonly tenantId?: string;
  readonly gatewayId?: string;
  readonly portalId?: string;
  readonly developerPortalId?: string;
  readonly managementApiId?: string;
  readonly configurationApiId?: string;
}

export interface WorkspaceLinksResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: WorkspaceLinksProperties;
}

export interface WorkspaceLinksListResult {
  readonly value?: readonly WorkspaceLinksResource[];
  readonly nextLink?: string;
}

export interface ServicePathParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName: string;
}

export interface WorkspacePathParams extends ServicePathParams {
  readonly workspaceId: string;
}

export interface RequestOptions {
  readonly query?: { readonly [key: string]: string | number | boolean | undefined };
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly subscriptionId?: string;
  readonly apiVersion?: string;
  readonly token?: string;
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
const DEFAULT_API_VERSION = "2023-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;
const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaceLinks";

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PREFIX, operationId: "ApiManagementWorkspaceLinks_ListByService" },
  { method: "GET", path: `${SERVICE_PREFIX}/{workspaceId}`, operationId: "ApiManagementWorkspaceLink_Get" },
];

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(name: string, value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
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
  query?: RequestOptions["query"]
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(key, value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${resolved}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export class ApiManagementWorkspaceLinksClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = config.subscriptionId;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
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
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, {
      "api-version": this.apiVersion,
      ...options?.query,
    });
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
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
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `ApiManagement request failed with status ${response.status}`,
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

  private resolveSubscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (!value) throw new Error("Missing subscriptionId: pass it to the client config or the method");
    return value;
  }

  listByService(params: ServicePathParams): Promise<WorkspaceLinksListResult> {
    return this.send("GET", SERVICE_PREFIX, {
      subscriptionId: this.resolveSubscription(params.subscriptionId),
      resourceGroupName: params.resourceGroupName ?? "",
      serviceName: params.serviceName,
    }) as Promise<WorkspaceLinksListResult>;
  }

  get(params: WorkspacePathParams): Promise<WorkspaceLinksResource> {
    return this.send("GET", `${SERVICE_PREFIX}/{workspaceId}`, {
      subscriptionId: this.resolveSubscription(params.subscriptionId),
      resourceGroupName: params.resourceGroupName ?? "",
      serviceName: params.serviceName,
      workspaceId: params.workspaceId,
    }) as Promise<WorkspaceLinksResource>;
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementWorkspaceLinksClient {
  return new ApiManagementWorkspaceLinksClient(config);
}
