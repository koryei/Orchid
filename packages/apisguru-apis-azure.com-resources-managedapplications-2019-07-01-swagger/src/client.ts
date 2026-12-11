/*
 * Hardened, table-driven SDK for the Azure Managed Applications resource
 * provider. One compact string per OpenAPI operation drives both the exported
 * endpoint manifest and the lazily built prototype methods, so the bundle
 * carries a single shared request path instead of one method per route.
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
  ApplicationListResult,
  CallArgs,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JitRequestDefinition,
  JitRequestDefinitionListResult,
  OperationListResult,
  QueryValue,
  RequestOptions,
} from "./types";

export * from "./types";

const P = "/providers/Microsoft.Solutions";
const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}`;
const A = `${G}${P}/applications/{applicationName}`;
const D = `${G}${P}/applicationDefinitions/{applicationDefinitionName}`;
const J = `${G}${P}/jitRequests/{jitRequestName}`;
const I = "/{applicationId}";

/** `"METHOD path"` for each operation; pair with `IDS` for the operation id. */
const ROUTES: readonly string[] = [
  `GET ${P}/operations`,
  `GET ${S}${P}/applications`,
  `GET ${S}${P}/jitRequests`,
  `GET ${G}${P}/applicationDefinitions`,
  `DELETE ${D}`,
  `GET ${D}`,
  `PUT ${D}`,
  `GET ${G}${P}/applications`,
  `DELETE ${A}`,
  `GET ${A}`,
  `PATCH ${A}`,
  `PUT ${A}`,
  `POST ${A}/refreshPermissions`,
  `GET ${G}${P}/jitRequests`,
  `DELETE ${J}`,
  `GET ${J}`,
  `PATCH ${J}`,
  `PUT ${J}`,
  `DELETE ${I}`,
  `GET ${I}`,
  `PATCH ${I}`,
  `PUT ${I}`,
];

/** OpenAPI `operationId` of each route, in `ROUTES` order. */
const IDS: readonly string[] = [
  "ListOperations",
  "Applications_ListBySubscription",
  "jitRequests_ListBySubscription",
  "ApplicationDefinitions_ListByResourceGroup",
  "ApplicationDefinitions_Delete",
  "ApplicationDefinitions_Get",
  "ApplicationDefinitions_CreateOrUpdate",
  "Applications_ListByResourceGroup",
  "Applications_Delete",
  "Applications_Get",
  "Applications_Update",
  "Applications_CreateOrUpdate",
  "Applications_RefreshPermissions",
  "jitRequests_ListByResourceGroup",
  "jitRequests_Delete",
  "JitRequests_Get",
  "JitRequests_Update",
  "jitRequests_CreateOrUpdate",
  "Applications_DeleteById",
  "Applications_GetById",
  "Applications_UpdateById",
  "Applications_CreateOrUpdateById",
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route, index) => {
  const [method = "", path = ""] = route.split(" ");
  return { method, path, operationId: IDS[index] ?? "" };
});

/** Java-style operation id to the camelCase SDK method name. */
function methodName(operationId: string): string {
  return operationId
    .replace(/^[A-Z]/, (letter) => letter.toLowerCase())
    .replace(/_([A-Za-z])/g, (_all, letter: string) => letter.toUpperCase());
}

/** Fill one path template from the call arguments, encoding every segment. */
function fillPath(template: string, args: CallArgs): string {
  if (template === I) {
    return normalizeResourceId(args.applicationId ?? "");
  }
  const bag = args as Record<string, unknown>;
  return template.replace(/\{(\w+)\}/g, (_all, key: string) => encodePathSegment(String(bag[key] ?? ""), key));
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(message);
  }
}

/** Error thrown when a single attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  constructor(readonly timeoutMs: number) {
    super(`timed out after ${timeoutMs}ms`);
  }
}

/** Error thrown when the caller's AbortSignal cancels a request. */
export class AbortedError extends Error {
  constructor() {
    super("aborted");
  }
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isAborted(signal)) {
      reject(new AbortedError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new AbortedError());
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
  const seconds = Number(trimmed);
  if (trimmed.length > 0 && Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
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
  declare readonly baseUrl: string;
  private declare readonly apiVersion: string;
  private declare readonly accessToken: string | undefined;
  private declare readonly refreshToken: (() => Promise<string>) | undefined;
  private declare readonly headers: Readonly<Record<string, string>>;
  private declare readonly timeoutMs: number;
  private declare readonly maxRetries: number;
  private declare readonly baseDelayMs: number;
  private declare readonly fetchFn: FetchLike;
  private declare readonly origin: string;

  constructor(options: ClientOptions = {}) {
    const parsed = assertSafeBaseUrl(options.baseUrl ?? "https://management.azure.com");
    this.baseUrl = parsed.toString().replace(/\/$/, "");
    this.origin = parsed.origin;
    this.apiVersion = options.apiVersion ?? "2019-07-01";
    this.accessToken = options.accessToken;
    const getter = options.getAccessToken;
    this.refreshToken = getter === undefined ? undefined : createSingleFlight(getter);
    const headers = options.headers ?? {};
    for (const [name, value] of Object.entries(headers)) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15e3;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value != null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one OpenAPI operation by route index (shared by every method). */
  async call<T = unknown>(index: number, args: CallArgs = {}, options: RequestOptions = {}): Promise<T> {
    const route = ROUTES[index];
    if (route === undefined) {
      throw new Error(`Unknown route: ${index}`);
    }
    const [method = "", path = ""] = route.split(" ");
    return this.request<T>(method, fillPath(path, args), args, options);
  }

  private async request<T>(
    method: string,
    path: string,
    args: CallArgs,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": args.apiVersion ?? this.apiVersion });
    const body = args.body;
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const caller = options.signal;
    if (isAborted(caller)) {
      throw new AbortedError();
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const signal = caller === undefined ? controller.signal : AbortSignal.any([caller, controller.signal]);
      let token: string | undefined;
      try {
        token = this.accessToken ?? (this.refreshToken === undefined ? undefined : await this.refreshToken());
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal };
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
          await sleep(retryAfter === null ? this.baseDelayMs * (attempt + 1) : Math.min(retryAfter, 2e3), caller);
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status}`, token), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAborted(caller)) {
          throw new AbortedError();
        }
        if (controller.signal.aborted && attempt === this.maxRetries) {
          throw new TimeoutError(this.timeoutMs);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), caller);
          continue;
        }
        throw redactError(error, token);
      } finally {
        clearTimeout(timer);
      }
    }

    throw new Error("Request failed");
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

ROUTES.forEach((_route, index) => {
  const operationId = IDS[index];
  if (operationId === undefined) {
    return;
  }
  Object.defineProperty(OrchidClient.prototype, methodName(operationId), {
    value(this: OrchidClient, args: CallArgs = {}, options: RequestOptions = {}): Promise<unknown> {
      return this.call(index, args, options);
    },
  });
});

/** Every operation method generated from the route table. */
export interface OrchidClient {
  listOperations(params?: CallArgs, options?: RequestOptions): Promise<OperationListResult>;
  applicationsListBySubscription(params: CallArgs, options?: RequestOptions): Promise<ApplicationListResult>;
  jitRequestsListBySubscription(params: CallArgs, options?: RequestOptions): Promise<JitRequestDefinitionListResult>;
  applicationDefinitionsListByResourceGroup(
    params: CallArgs,
    options?: RequestOptions
  ): Promise<ApplicationDefinitionListResult>;
  applicationDefinitionsDelete(params: CallArgs, options?: RequestOptions): Promise<unknown>;
  applicationDefinitionsGet(params: CallArgs, options?: RequestOptions): Promise<ApplicationDefinition>;
  applicationDefinitionsCreateOrUpdate(params: CallArgs, options?: RequestOptions): Promise<ApplicationDefinition>;
  applicationsListByResourceGroup(params: CallArgs, options?: RequestOptions): Promise<ApplicationListResult>;
  applicationsDelete(params: CallArgs, options?: RequestOptions): Promise<unknown>;
  applicationsGet(params: CallArgs, options?: RequestOptions): Promise<Application>;
  applicationsUpdate(params: CallArgs, options?: RequestOptions): Promise<Application>;
  applicationsCreateOrUpdate(params: CallArgs, options?: RequestOptions): Promise<Application>;
  applicationsRefreshPermissions(params: CallArgs, options?: RequestOptions): Promise<unknown>;
  jitRequestsListByResourceGroup(params: CallArgs, options?: RequestOptions): Promise<JitRequestDefinitionListResult>;
  jitRequestsDelete(params: CallArgs, options?: RequestOptions): Promise<unknown>;
  jitRequestsGet(params: CallArgs, options?: RequestOptions): Promise<JitRequestDefinition>;
  jitRequestsUpdate(params: CallArgs, options?: RequestOptions): Promise<JitRequestDefinition>;
  jitRequestsCreateOrUpdate(params: CallArgs, options?: RequestOptions): Promise<JitRequestDefinition>;
  applicationsDeleteById(params: CallArgs, options?: RequestOptions): Promise<unknown>;
  applicationsGetById(params: CallArgs, options?: RequestOptions): Promise<Application>;
  applicationsUpdateById(params: CallArgs, options?: RequestOptions): Promise<Application>;
  applicationsCreateOrUpdateById(params: CallArgs, options?: RequestOptions): Promise<Application>;
}
