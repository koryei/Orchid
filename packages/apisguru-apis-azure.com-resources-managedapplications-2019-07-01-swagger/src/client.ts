/*
 * Hardened SDK entry point: every untrusted value (path parameters, headers,
 * request bodies, tokens) passes through the guards in ./guards before it can
 * reach the network, and every error message is redacted before it escapes.
 *
 * Dispatch is table driven: one short row per OpenAPI operation feeds both the
 * exported endpoint manifest and the generated prototype methods, so the
 * bundle carries a single shared request path instead of one method per route.
 */
import {
  assertSafeBaseUrl,
  assertSafePayload,
  createSingleFlight,
  encodePathSegment,
  normalizeResourceId,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./guards";
import type {
  Application,
  ApplicationDefinition,
  ApplicationDefinitionListResult,
  ApplicationDefinitionParams,
  ApplicationIdParams,
  ApplicationListResult,
  ApplicationParams,
  ApplicationPatchable,
  CallArgs,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JitRequestDefinition,
  JitRequestDefinitionListResult,
  JitRequestParams,
  JitRequestPatchable,
  ListOperationsParams,
  OperationListResult,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  SubscriptionParams,
} from "./types";

export * from "./types";

const P = "/providers/Microsoft.Solutions";
const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}`;
const A = `${G}${P}/applications`;
const D = `${G}${P}/applicationDefinitions`;
const J = `${G}${P}/jitRequests`;
const O = `${P}/operations`;
const I = "/{applicationId}";

/** `[HTTP method, path template, operationId]` for every OpenAPI operation. */
type Route = readonly [method: string, path: string, operationId: string];

const ROUTES: readonly Route[] = [
  ["GET", O, "ListOperations"],
  ["GET", `${S}${P}/applications`, "Applications_ListBySubscription"],
  ["GET", `${S}${P}/jitRequests`, "jitRequests_ListBySubscription"],
  ["GET", D, "ApplicationDefinitions_ListByResourceGroup"],
  ["DELETE", `${D}/{applicationDefinitionName}`, "ApplicationDefinitions_Delete"],
  ["GET", `${D}/{applicationDefinitionName}`, "ApplicationDefinitions_Get"],
  ["PUT", `${D}/{applicationDefinitionName}`, "ApplicationDefinitions_CreateOrUpdate"],
  ["GET", A, "Applications_ListByResourceGroup"],
  ["DELETE", `${A}/{applicationName}`, "Applications_Delete"],
  ["GET", `${A}/{applicationName}`, "Applications_Get"],
  ["PATCH", `${A}/{applicationName}`, "Applications_Update"],
  ["PUT", `${A}/{applicationName}`, "Applications_CreateOrUpdate"],
  ["POST", `${A}/{applicationName}/refreshPermissions`, "Applications_RefreshPermissions"],
  ["GET", J, "jitRequests_ListByResourceGroup"],
  ["DELETE", `${J}/{jitRequestName}`, "jitRequests_Delete"],
  ["GET", `${J}/{jitRequestName}`, "JitRequests_Get"],
  ["PATCH", `${J}/{jitRequestName}`, "JitRequests_Update"],
  ["PUT", `${J}/{jitRequestName}`, "jitRequests_CreateOrUpdate"],
  ["DELETE", I, "Applications_DeleteById"],
  ["GET", I, "Applications_GetById"],
  ["PATCH", I, "Applications_UpdateById"],
  ["PUT", I, "Applications_CreateOrUpdateById"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Java-style operation id to the camelCase SDK method name. */
function methodName(operationId: string): string {
  return (operationId.charAt(0).toLowerCase() + operationId.slice(1)).replace(/_([A-Za-z])/g, (_all, letter: string) =>
    letter.toUpperCase()
  );
}

/** Fill one path template from the call arguments, encoding every segment. */
function fillPath(template: string, args: CallArgs): string {
  if (template === I) {
    return normalizeResourceId(args.applicationId ?? "");
  }
  return template.replace(/\{(\w+)\}/g, (_all, key: string) =>
    encodePathSegment(String((args as Record<string, unknown>)[key] ?? ""), key)
  );
}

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

/** Error thrown when a single attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  readonly method: string;
  readonly path: string;
  readonly timeoutMs: number;

  constructor(method: string, path: string, timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms for ${method} ${path}`);
    this.name = "TimeoutError";
    this.method = method;
    this.path = path;
    this.timeoutMs = timeoutMs;
  }
}

/** Error thrown when the caller's AbortSignal cancels a request. */
export class AbortedError extends Error {
  constructor(method: string, path: string) {
    super(`Request aborted for ${method} ${path}`);
    this.name = "AbortError";
  }
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-07-01";
const MAX_RETRY_DELAY_MS = 2_000;

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isAborted(signal)) {
      reject(new AbortedError("sleep", "backoff"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new AbortedError("sleep", "backoff"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function redactError(error: unknown, token: string | undefined): unknown {
  if (error instanceof Error) {
    const message = redactSecrets(error.message, token);
    if (message !== error.message) {
      const redacted = new Error(message);
      redacted.name = error.name;
      return redacted;
    }
  }
  return error;
}

/** Parse a `Retry-After` header expressed either in seconds or as an HTTP date. */
function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) ? Math.max(0, seconds * 1000) : null;
  }
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

/**
 * Typed client for the Azure Managed Applications Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.listOperations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly refreshToken: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly origin: string;

  constructor(options: ClientOptions = {}) {
    const parsed = assertSafeBaseUrl(options.baseUrl ?? BASE_URL);
    const root = parsed.toString();
    this.baseUrl = root.endsWith("/") ? root.slice(0, -1) : root;
    this.origin = parsed.origin;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    const getter = options.getAccessToken;
    this.refreshToken = getter === undefined ? undefined : createSingleFlight(getter);
    const headers = options.headers ?? {};
    for (const [name, value] of Object.entries(headers)) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one OpenAPI operation by route index (shared by every method). */
  async call<T = unknown>(index: number, args: CallArgs = {}, options: RequestOptions = {}): Promise<T> {
    const route = ROUTES[index];
    if (route === undefined) {
      throw new Error(`Unknown route index: ${index}`);
    }
    return this.request<T>(
      route[0],
      fillPath(route[1], args),
      { "api-version": args.apiVersion ?? this.apiVersion },
      args.body,
      options
    );
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one call. */
  private async token(): Promise<string | undefined> {
    return this.accessToken ?? (this.refreshToken === undefined ? undefined : this.refreshToken());
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const caller = options.signal;
    if (isAborted(caller)) {
      throw new AbortedError(method, path);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      caller?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        token = await this.token();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.status, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if ((response.status === 429 || response.status >= 502) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          clearTimeout(timer);
          await sleep(
            retryAfter === null ? this.baseDelayMs * (attempt + 1) : Math.min(retryAfter, MAX_RETRY_DELAY_MS),
            caller
          );
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(caller)) {
          throw new AbortedError(method, path);
        }
        if (timedOut && attempt === this.maxRetries) {
          throw new TimeoutError(method, path, this.timeoutMs);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), caller);
          continue;
        }
        throw redactError(error, token);
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forwardAbort);
      }
    }

    throw redactError(lastError ?? new Error(`Request failed: ${method} ${path}`), undefined);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

for (let index = 0; index < ROUTES.length; index += 1) {
  const route = ROUTES[index];
  if (route === undefined) {
    continue;
  }
  Object.defineProperty(OrchidClient.prototype, methodName(route[2]), {
    value(this: OrchidClient, args: CallArgs = {}, options: RequestOptions = {}): Promise<unknown> {
      return this.call(index, args, options);
    },
    writable: true,
    configurable: true,
  });
}

/** Every operation method generated from the route table. */
export interface OrchidClient {
  listOperations(params?: ListOperationsParams, options?: RequestOptions): Promise<OperationListResult>;
  applicationsListBySubscription(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<ApplicationListResult>;
  jitRequestsListBySubscription(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<JitRequestDefinitionListResult>;
  applicationDefinitionsListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ApplicationDefinitionListResult>;
  applicationDefinitionsDelete(params: ApplicationDefinitionParams, options?: RequestOptions): Promise<unknown>;
  applicationDefinitionsGet(
    params: ApplicationDefinitionParams,
    options?: RequestOptions
  ): Promise<ApplicationDefinition>;
  applicationDefinitionsCreateOrUpdate(
    params: ApplicationDefinitionParams & { body: ApplicationDefinition },
    options?: RequestOptions
  ): Promise<ApplicationDefinition>;
  applicationsListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ApplicationListResult>;
  applicationsDelete(params: ApplicationParams, options?: RequestOptions): Promise<unknown>;
  applicationsGet(params: ApplicationParams, options?: RequestOptions): Promise<Application>;
  applicationsUpdate(
    params: ApplicationParams & { body?: ApplicationPatchable },
    options?: RequestOptions
  ): Promise<Application>;
  applicationsCreateOrUpdate(
    params: ApplicationParams & { body: Application },
    options?: RequestOptions
  ): Promise<Application>;
  applicationsRefreshPermissions(params: ApplicationParams, options?: RequestOptions): Promise<unknown>;
  jitRequestsListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<JitRequestDefinitionListResult>;
  jitRequestsDelete(params: JitRequestParams, options?: RequestOptions): Promise<unknown>;
  jitRequestsGet(params: JitRequestParams, options?: RequestOptions): Promise<JitRequestDefinition>;
  jitRequestsUpdate(
    params: JitRequestParams & { body: JitRequestPatchable },
    options?: RequestOptions
  ): Promise<JitRequestDefinition>;
  jitRequestsCreateOrUpdate(
    params: JitRequestParams & { body: JitRequestDefinition },
    options?: RequestOptions
  ): Promise<JitRequestDefinition>;
  applicationsDeleteById(params: ApplicationIdParams, options?: RequestOptions): Promise<unknown>;
  applicationsGetById(params: ApplicationIdParams, options?: RequestOptions): Promise<Application>;
  applicationsUpdateById(
    params: ApplicationIdParams & { body?: ApplicationPatchable },
    options?: RequestOptions
  ): Promise<Application>;
  applicationsCreateOrUpdateById(
    params: ApplicationIdParams & { body: Application },
    options?: RequestOptions
  ): Promise<Application>;
}
