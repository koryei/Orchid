/**
 * Zero-dependency TypeScript SDK for the Azure API Management (2022-04-01-preview)
 * Portal Revision REST API exposed by `management.azure.com`.
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so
 * the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface PortalRevisionProperties {
  readonly description?: string;
  readonly statusDetails?: string;
  readonly status?: string;
  readonly isCurrent?: boolean;
  readonly createdDateTime?: string;
  readonly updatedDateTime?: string;
}

export interface PortalRevisionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PortalRevisionProperties;
}

export interface PortalRevisionCollection {
  readonly value?: readonly PortalRevisionContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: readonly { readonly code?: string; readonly message?: string }[];
  };
}

export interface PortalRevisionEntityTag {
  readonly etag: string | null;
  readonly status: number;
}

export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

export interface PortalRevisionScope extends ServiceScope {
  readonly portalRevisionId: string;
}

export interface ListPortalRevisionsInput extends ServiceScope {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

export interface CreateOrUpdatePortalRevisionInput extends PortalRevisionScope {
  readonly body: PortalRevisionContract;
}

export interface UpdatePortalRevisionInput extends PortalRevisionScope {
  readonly ifMatch: string;
  readonly body: PortalRevisionContract;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface RequestOptions {
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly bearerToken?: string;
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

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2022-04-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_REVISIONS_PATH = `${SERVICE_PATH}/portalRevisions`;
const PORTAL_REVISION_PATH = `${PORTAL_REVISIONS_PATH}/{portalRevisionId}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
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
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PORTAL_REVISIONS_PATH, operationId: "PortalRevision_ListByService" },
  { method: "HEAD", path: PORTAL_REVISION_PATH, operationId: "PortalRevision_GetEntityTag" },
  { method: "GET", path: PORTAL_REVISION_PATH, operationId: "PortalRevision_Get" },
  { method: "PUT", path: PORTAL_REVISION_PATH, operationId: "PortalRevision_CreateOrUpdate" },
  { method: "PATCH", path: PORTAL_REVISION_PATH, operationId: "PortalRevision_Update" },
];

function serviceParams(scope: ServiceScope): { [key: string]: string } {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function revisionParams(scope: PortalRevisionScope): { [key: string]: string } {
  return { ...serviceParams(scope), portalRevisionId: scope.portalRevisionId };
}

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
    if (config.bearerToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.bearerToken)}`;
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    query: QueryParams,
    body?: unknown,
    extraHeaders?: { readonly [key: string]: string }
  ): Promise<Response> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, { ...query, "api-version": this.apiVersion });
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(extraHeaders ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(url, { method, headers, body: payload, signal: controller.signal });
        if (response.ok) return response;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt);
          attempt += 1;
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `API Management request failed with status ${response.status}`,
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
    query: QueryParams,
    body?: unknown,
    extraHeaders?: { readonly [key: string]: string }
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, query, body, extraHeaders);
    const text = await response.text();
    return parseBody(text) as T;
  }

  listPortalRevisions(input: ListPortalRevisionsInput): Promise<PortalRevisionCollection> {
    return this.request<PortalRevisionCollection>("GET", PORTAL_REVISIONS_PATH, serviceParams(input), {
      $filter: input.filter,
      $top: input.top,
      $skip: input.skip,
    });
  }

  getPortalRevisionEntityTag(input: PortalRevisionScope): Promise<PortalRevisionEntityTag> {
    return this.send("HEAD", PORTAL_REVISION_PATH, revisionParams(input), {}).then((response) => ({
      etag: response.headers.get("etag"),
      status: response.status,
    }));
  }

  getPortalRevision(input: PortalRevisionScope): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>("GET", PORTAL_REVISION_PATH, revisionParams(input), {});
  }

  createOrUpdatePortalRevision(input: CreateOrUpdatePortalRevisionInput): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>(
      "PUT",
      PORTAL_REVISION_PATH,
      revisionParams(input),
      {},
      input.body
    );
  }

  updatePortalRevision(input: UpdatePortalRevisionInput): Promise<PortalRevisionContract> {
    return this.request<PortalRevisionContract>(
      "PATCH",
      PORTAL_REVISION_PATH,
      revisionParams(input),
      {},
      input.body,
      { "If-Match": input.ifMatch }
    );
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
