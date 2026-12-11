/**
 * Zero-dependency TypeScript SDK for the Google Cloud App Hub API (v1).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every operation is one row of the table in `./endpoints`; the typed methods
 * and {@link SDK_ENDPOINTS} are derived from it.
 */
import { ROWS } from "./endpoints";
import type { Row } from "./endpoints";
import {
  DEFAULT_JSON_LIMITS,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeJson,
  assertSafeQuery,
  encodePathValue,
  redactError,
  redactSecrets,
} from "./security";
import type {
  Application,
  CancelOperationRequest,
  DetachServiceProjectAttachmentRequest,
  DetachServiceProjectAttachmentResponse,
  Empty,
  ListApplicationsResponse,
  ListDiscoveredServicesResponse,
  ListDiscoveredWorkloadsResponse,
  ListLocationsResponse,
  ListOperationsResponse,
  ListServiceProjectAttachmentsResponse,
  ListServicesResponse,
  ListWorkloadsResponse,
  LookupServiceProjectAttachmentResponse,
  Operation,
  Policy,
  Service,
  ServiceProjectAttachment,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  Workload,
} from "./types";

/** Default API origin for App Hub. */
export const DEFAULT_BASE_URL = "https://apphub.googleapis.com";

/** OAuth scope required by every App Hub operation. */
export const CLOUD_PLATFORM_SCOPE = "https://www.googleapis.com/auth/cloud-platform";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link AppHubClient}. */
export interface AppHubClientConfig {
  baseUrl?: string;
  token?: AuthToken;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Query parameters shared by every App Hub request. */
export interface CommonQuery {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Parameters for a single operation: path params, query params and paging. */
export interface Params extends CommonQuery {
  name?: string;
  parent?: string;
  resource?: string;
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  requestId?: string;
  updateMask?: string;
  applicationId?: string;
  serviceId?: string;
  serviceProjectAttachmentId?: string;
  workloadId?: string;
  "options.requestedPolicyVersion"?: number;
}

/** Backwards-compatible aliases for per-operation parameter bags. */
export type ListApplicationsParams = Params;
export type ListLocationsParams = Params;

/** Anything accepted as a request body. */
export type Body = object;

/** Error thrown for non-2xx responses and malformed payloads. */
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

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row: Row) => ({
  method: row[0],
  path: row[1],
  operationId: `apphub.projects.locations.${row[2].replace(/_/g, ".")}`,
}));

const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

const sleep = (ms: number): Promise<void> =>
  ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();

const extractErrorMessage = (body: unknown): string | undefined => {
  const error = (body as { error?: { message?: unknown } } | undefined)?.error;
  return typeof error?.message === "string" && error.message.length > 0 ? error.message : undefined;
};

const appendQuery = (url: URL, query: Record<string, unknown>): void => {
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      url.searchParams.set(key, String(value));
    }
  }
};

/**
 * Parse a `Retry-After` header, which is either a number of seconds or an
 * HTTP date. Returns milliseconds clamped to {@link MAX_RETRY_AFTER_MS}.
 */
const retryAfterMs = (header: string | null): number => {
  if (!header) return 0;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.min(Math.max(seconds, 0) * 1000, MAX_RETRY_AFTER_MS);
  const date = Date.parse(header);
  return Number.isNaN(date) ? 0 : Math.max(0, Math.min(date - Date.now(), MAX_RETRY_AFTER_MS));
};

const isAbort = (error: unknown): boolean =>
  error instanceof Error && error.name === "AbortError";

/**
 * Validate an API origin: no credentials, no path prefix, no query and no
 * fragment. This blocks origin-override tricks such as
 * `https://apphub.googleapis.com@evil.example`.
 */
const parseOrigin = (baseUrl: string): URL => {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.username || url.password) throw new Error("Base URL must not contain credentials");
  if (url.search || url.hash) throw new Error("Base URL must not contain a query or fragment");
  if (url.pathname.length > 1) throw new Error("Base URL must not contain a path");
  return url;
};

/** Path parameter names of a path template, in order. */
const templateKeys = (path: string): string[] =>
  [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");

/** camelCase method name for a snake_case operation name. */
export const methodName = (name: string): string =>
  name.replace(/_([a-z0-9])/g, (_all: string, char: string) => char.toUpperCase());

/** Client for the Google Cloud App Hub API. */
export class AppHubClient {
  readonly baseUrl: string;
  private readonly config: AppHubClientConfig;
  private readonly origin: string;
  private readonly protocol: string;
  private inflightToken: Promise<string | undefined> | null = null;

  constructor(config: AppHubClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const parsed = parseOrigin(this.baseUrl);
    this.origin = parsed.origin;
    this.protocol = parsed.protocol;
    const target = this as unknown as Record<string, unknown>;
    for (const [method, path, name, flags] of ROWS) {
      const takesBody = flags.includes("B");
      const keys = templateKeys(path);
      const spec: EndpointSpec = { method, path, operationId: name };
      target[methodName(name)] = (
        params: Params = {},
        bodyOrOptions?: Body | RequestOptions,
        maybeOptions?: RequestOptions,
      ): Promise<unknown> => {
        const query: Record<string, unknown> = { ...params };
        const pathParams: Record<string, string> = {};
        for (const key of keys) {
          const value = query[key];
          if (typeof value === "string") pathParams[key] = value;
          delete query[key];
        }
        return this.request(spec, {
          ...((takesBody ? maybeOptions : bodyOrOptions) as RequestOptions | undefined),
          pathParams,
          query,
          body: takesBody ? (bodyOrOptions ?? {}) : undefined,
        });
      };
    }
  }

  private secrets(): string[] {
    const token = this.config.token;
    const values: (string | undefined)[] = [this.config.apiKey];
    if (typeof token === "string") values.push(token);
    return values.filter((value): value is string => typeof value === "string" && value.length > 0);
  }

  /**
   * Resolve the bearer token once per refresh: concurrent requests share the
   * same in-flight promise (single-flight) so a token endpoint is never hit
   * by a thundering herd, and it is cleared once settled so the next request
   * refreshes again.
   */
  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    if (typeof token === "string") return this.formatToken(token);
    this.inflightToken ??= (async () => {
      try {
        return this.formatToken(await token());
      } finally {
        this.inflightToken = null;
      }
    })();
    return this.inflightToken;
  }

  private formatToken(value: string): string | undefined {
    if (/\r|\n/.test(value)) throw new Error("Invalid CRLF sequence in auth token");
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(
    spec: EndpointSpec,
    pathParams: Record<string, string | number | boolean>,
    query: Record<string, unknown>,
  ): string {
    if (this.protocol !== "https:" && this.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${this.protocol}`);
    }
    const resolved = spec.path.replace(/\{([^}]+)\}/g, (_all: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) throw new Error(`Missing required path parameter: ${key}`);
      return encodePathValue(value);
    });
    const url = new URL(this.baseUrl + resolved);
    if (url.origin !== this.origin) throw new Error("URL origin mismatch (SSRF blocked)");
    assertSafeQuery(query);
    appendQuery(url, query);
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    spec: EndpointSpec,
    options: RequestOptions & {
      body?: unknown;
      pathParams?: Record<string, string | number | boolean>;
      query?: Record<string, unknown>;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const query: Record<string, unknown> = { ...options.query };
    if (this.config.apiKey && query.key === undefined) query.key = this.config.apiKey;
    const url = this.buildUrl(spec, options.pathParams ?? {}, query);
    if (options.body !== undefined) assertSafeJson(options.body, DEFAULT_JSON_LIMITS);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const secrets = this.secrets();
    const hasBody = payload !== undefined && spec.method !== "GET" && spec.method !== "HEAD";

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const source of [this.config.headers, options.headers]) {
        for (const [key, value] of Object.entries(source ?? {})) {
          headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
        }
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", assertSafeHeaderValue(auth));
      if (hasBody) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      if (options.signal?.aborted) controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: spec.method,
          headers,
          body: hasBody ? payload : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                redactSecrets(text, secrets),
              );
            }
            parsed = text;
          }
        }
        if (response.ok) return (text.length === 0 ? {} : parsed) as T;
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          await sleep(
            retryAfterMs(response.headers.get("Retry-After")) || baseDelayMs * (attempt + 1),
          );
          continue;
        }
        throw new ApiError(
          redactSecrets(extractErrorMessage(parsed) ?? `HTTP ${response.status}`, secrets),
          response.status,
          parsed,
        );
      } catch (error) {
        const redacted = redactError(error, secrets);
        const retryable =
          !isAbort(redacted) &&
          !options.signal?.aborted &&
          (!(redacted instanceof ApiError) || RETRYABLE.has(redacted.status));
        if (!retryable || attempt >= maxRetries) throw redacted;
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Typed operation methods, one per row of the endpoint table. */
export interface AppHubMethods {
  deleteServiceProjectAttachment(params: Params, options?: RequestOptions): Promise<Operation>;
  getServiceProjectAttachment(
    params: Params,
    options?: RequestOptions,
  ): Promise<ServiceProjectAttachment>;
  patchWorkload(params: Params, body: Workload, options?: RequestOptions): Promise<Operation>;
  listLocations(params: Params, options?: RequestOptions): Promise<ListLocationsResponse>;
  listOperations(params: Params, options?: RequestOptions): Promise<ListOperationsResponse>;
  cancelOperation(
    params: Params,
    body?: CancelOperationRequest,
    options?: RequestOptions,
  ): Promise<Empty>;
  detachServiceProjectAttachment(
    params: Params,
    body?: DetachServiceProjectAttachmentRequest,
    options?: RequestOptions,
  ): Promise<DetachServiceProjectAttachmentResponse>;
  lookupServiceProjectAttachment(
    params: Params,
    options?: RequestOptions,
  ): Promise<LookupServiceProjectAttachmentResponse>;
  listApplications(params: Params, options?: RequestOptions): Promise<ListApplicationsResponse>;
  createApplication(params: Params, body: Application, options?: RequestOptions): Promise<Operation>;
  listDiscoveredServices(
    params: Params,
    options?: RequestOptions,
  ): Promise<ListDiscoveredServicesResponse>;
  listDiscoveredWorkloads(
    params: Params,
    options?: RequestOptions,
  ): Promise<ListDiscoveredWorkloadsResponse>;
  listServiceProjectAttachments(
    params: Params,
    options?: RequestOptions,
  ): Promise<ListServiceProjectAttachmentsResponse>;
  createServiceProjectAttachment(
    params: Params,
    body: ServiceProjectAttachment,
    options?: RequestOptions,
  ): Promise<Operation>;
  listServices(params: Params, options?: RequestOptions): Promise<ListServicesResponse>;
  createService(params: Params, body: Service, options?: RequestOptions): Promise<Operation>;
  listWorkloads(params: Params, options?: RequestOptions): Promise<ListWorkloadsResponse>;
  createWorkload(params: Params, body: Workload, options?: RequestOptions): Promise<Operation>;
  getIamPolicy(params: Params, options?: RequestOptions): Promise<Policy>;
  setIamPolicy(params: Params, body: SetIamPolicyRequest, options?: RequestOptions): Promise<Policy>;
  testIamPermissions(
    params: Params,
    body: TestIamPermissionsRequest,
    options?: RequestOptions,
  ): Promise<TestIamPermissionsResponse>;
}

export interface AppHubClient extends AppHubMethods {}

/** Create an {@link AppHubClient}. */
export function createClient(config: AppHubClientConfig = {}): AppHubClient {
  return new AppHubClient(config);
}
