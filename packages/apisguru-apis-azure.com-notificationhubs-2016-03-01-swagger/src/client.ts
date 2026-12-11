/**
 * Zero-dependency TypeScript SDK for the Azure Notification Hubs Management API
 * (`apisguru-apis-azure.com-notificationhubs-2016-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The Azure resource model types live in `./types` and are re-exported here.
 */

export type * from "./types";

import type { ClientOptions, EndpointSpec, FetchLike, PathValue, QueryValue, RequestOptions } from "./types";

const R = "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs";
const N = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces";
const P = `${N}/{namespaceName}`;
const H = `${P}/notificationHubs/{notificationHubName}`;
const A = "/AuthorizationRules/{authorizationRuleName}";
const NA = `${P}${A}`;
const HA = `${H}${A}`;

/** Operation-id namespaces (0 = namespace scope, 1 = notification hub scope). */
const G = ["Namespaces", "NotificationHubs"];

/**
 * Single source of truth for the SDK surface:
 * `[methodName, httpMethod, pathTemplate, operationIdSuffix, groupIndex, paramsArgIndex, bodyArgIndex]`.
 * The `-1` sentinels mean "no path parameter object" and "no request body".
 */
type OpRow = readonly [string, string, string, string, number, number, number];

const OPS: readonly OpRow[] = [
  ["checkNamespaceAvailability", "POST", `${R}/checkNamespaceAvailability`, "CheckAvailability", 0, -1, 0],
  ["listAllNamespaces", "GET", `${R}/namespaces`, "ListAll", 0, -1, -1],
  ["listNamespaces", "GET", N, "List", 0, 0, -1],
  ["deleteNamespace", "DELETE", P, "Delete", 0, 0, -1],
  ["getNamespace", "GET", P, "Get", 0, 0, -1],
  ["patchNamespace", "PATCH", P, "Patch", 0, 0, 1],
  ["createOrUpdateNamespace", "PUT", P, "CreateOrUpdate", 0, 0, 1],
  ["listNamespaceAuthorizationRules", "GET", `${P}/AuthorizationRules`, "ListAuthorizationRules", 0, 0, -1],
  ["deleteNamespaceAuthorizationRule", "DELETE", NA, "DeleteAuthorizationRule", 0, 0, -1],
  ["getNamespaceAuthorizationRule", "GET", NA, "GetAuthorizationRule", 0, 0, -1],
  ["createOrUpdateNamespaceAuthorizationRule", "PUT", NA, "CreateOrUpdateAuthorizationRule", 0, 0, 1],
  ["listNamespaceKeys", "POST", `${NA}/listKeys`, "ListKeys", 0, 0, -1],
  ["regenerateNamespaceKeys", "POST", `${NA}/regenerateKeys`, "RegenerateKeys", 0, 0, 1],
  ["checkNotificationHubAvailability", "POST", `${P}/checkNotificationHubAvailability`, "CheckAvailability", 1, 0, 1],
  ["listNotificationHubs", "GET", `${P}/notificationHubs`, "List", 1, 0, -1],
  ["deleteNotificationHub", "DELETE", H, "Delete", 1, 0, -1],
  ["getNotificationHub", "GET", H, "Get", 1, 0, -1],
  ["createOrUpdateNotificationHub", "PUT", H, "CreateOrUpdate", 1, 0, 1],
  ["listNotificationHubAuthorizationRules", "GET", `${H}/AuthorizationRules`, "ListAuthorizationRules", 1, 0, -1],
  ["deleteNotificationHubAuthorizationRule", "DELETE", HA, "DeleteAuthorizationRule", 1, 0, -1],
  ["getNotificationHubAuthorizationRule", "GET", HA, "GetAuthorizationRule", 1, 0, -1],
  ["createOrUpdateNotificationHubAuthorizationRule", "PUT", HA, "CreateOrUpdateAuthorizationRule", 1, 0, 1],
  ["listNotificationHubKeys", "POST", `${HA}/listKeys`, "ListKeys", 1, 0, -1],
  ["regenerateNotificationHubKeys", "POST", `${HA}/regenerateKeys`, "RegenerateKeys", 1, 0, 1],
  ["getPnsCredentials", "POST", `${H}/pnsCredentials`, "GetPnsCredentials", 1, 0, -1],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((o) => ({
  method: o[1],
  path: o[2],
  operationId: `${G[o[4]]}_${o[3]}`,
}));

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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2016-03-01";
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_RETRY_DELAY_MS = 2_000;
const RETRYABLE = [429, 502, 503, 504];
const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;
const TOKEN_PATTERN = /bearer\s+[^\s"',;]+/gi;
const CRLF = /[\r\n]/;

function headerValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function unsafePathText(text: string): boolean {
  return (
    text.includes("..") || text.includes("/") || text.includes("\\") || CONTROL_CHARS.test(text) || ENCODED_TRAVERSAL.test(text)
  );
}

function pathParam(value: PathValue): string {
  const raw = String(value);
  if (unsafePathText(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  let layer = raw;
  for (let round = 0; round < 3; round += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(layer);
    } catch {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    if (decoded === layer) {
      break;
    }
    if (unsafePathText(decoded)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    layer = decoded;
  }
  return encodeURIComponent(raw);
}

/** Deeply copy a JSON-ish value dropping prototype-polluting keys. */
function cleanPayload(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(cleanPayload);
  }
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (!UNSAFE_KEYS.includes(key)) {
        clean[key] = cleanPayload(source[key]);
      }
    }
    return clean;
  }
  return value;
}

function redact(text: string): string {
  return text.replace(TOKEN_PATTERN, "Bearer [redacted]");
}

import type {
  CheckAvailabilityParameters,
  CheckAvailabilityResult,
  NamespaceAuthorizationRuleParams,
  NamespaceCreateOrUpdateParameters,
  NamespaceListResult,
  NamespaceParams,
  NamespacePatchParameters,
  NamespaceResource,
  NotificationHubAuthorizationRuleParams,
  NotificationHubCreateOrUpdateParameters,
  NotificationHubListResult,
  NotificationHubParams,
  NotificationHubResource,
  PnsCredentialsResource,
  PolicykeyResource,
  ResourceListKeys,
  SharedAccessAuthorizationRuleCreateOrUpdateParameters,
  SharedAccessAuthorizationRuleListResult,
  SharedAccessAuthorizationRuleResource,
} from "./types";

/** Typed surface of every table-driven operation method. */
export interface OrchidClient {
  checkNamespaceAvailability(body: CheckAvailabilityParameters, options?: RequestOptions): Promise<CheckAvailabilityResult>;
  listAllNamespaces(options?: RequestOptions): Promise<NamespaceListResult>;
  listNamespaces(resourceGroupName: string, options?: RequestOptions): Promise<NamespaceListResult>;
  deleteNamespace(params: NamespaceParams, options?: RequestOptions): Promise<void>;
  getNamespace(params: NamespaceParams, options?: RequestOptions): Promise<NamespaceResource>;
  patchNamespace(params: NamespaceParams, body: NamespacePatchParameters, options?: RequestOptions): Promise<NamespaceResource>;
  createOrUpdateNamespace(
    params: NamespaceParams,
    body: NamespaceCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<NamespaceResource>;
  listNamespaceAuthorizationRules(
    params: NamespaceParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleListResult>;
  deleteNamespaceAuthorizationRule(params: NamespaceAuthorizationRuleParams, options?: RequestOptions): Promise<void>;
  getNamespaceAuthorizationRule(
    params: NamespaceAuthorizationRuleParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  createOrUpdateNamespaceAuthorizationRule(
    params: NamespaceAuthorizationRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  listNamespaceKeys(params: NamespaceAuthorizationRuleParams, options?: RequestOptions): Promise<ResourceListKeys>;
  regenerateNamespaceKeys(
    params: NamespaceAuthorizationRuleParams,
    body: PolicykeyResource,
    options?: RequestOptions
  ): Promise<ResourceListKeys>;
  checkNotificationHubAvailability(
    params: NamespaceParams,
    body: CheckAvailabilityParameters,
    options?: RequestOptions
  ): Promise<CheckAvailabilityResult>;
  listNotificationHubs(params: NamespaceParams, options?: RequestOptions): Promise<NotificationHubListResult>;
  deleteNotificationHub(params: NotificationHubParams, options?: RequestOptions): Promise<void>;
  getNotificationHub(params: NotificationHubParams, options?: RequestOptions): Promise<NotificationHubResource>;
  createOrUpdateNotificationHub(
    params: NotificationHubParams,
    body: NotificationHubCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<NotificationHubResource>;
  listNotificationHubAuthorizationRules(
    params: NotificationHubParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleListResult>;
  deleteNotificationHubAuthorizationRule(
    params: NotificationHubAuthorizationRuleParams,
    options?: RequestOptions
  ): Promise<void>;
  getNotificationHubAuthorizationRule(
    params: NotificationHubAuthorizationRuleParams,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  createOrUpdateNotificationHubAuthorizationRule(
    params: NotificationHubAuthorizationRuleParams,
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  listNotificationHubKeys(
    params: NotificationHubAuthorizationRuleParams,
    options?: RequestOptions
  ): Promise<ResourceListKeys>;
  regenerateNotificationHubKeys(
    params: NotificationHubAuthorizationRuleParams,
    body: PolicykeyResource,
    options?: RequestOptions
  ): Promise<ResourceListKeys>;
  getPnsCredentials(params: NotificationHubParams, options?: RequestOptions): Promise<PnsCredentialsResource>;
}

/** Settle with `promise`, or reject as soon as `signal` aborts. */
function abortable<T>(promise: Promise<T>, signal: AbortSignal, onAbort: () => Error): Promise<T> {
  if (signal.aborted) {
    promise.then(
      () => undefined,
      () => undefined
    );
    return Promise.reject(onAbort());
  }
  return new Promise<T>((resolve, reject) => {
    const listener = (): void => reject(onAbort());
    signal.addEventListener("abort", listener, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", listener);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", listener);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    );
  });
}

/** Parse `Retry-After` (delta-seconds or HTTP-date) into milliseconds. */
function retryAfterMs(value: string | null): number {
  if (value === null || value.trim() === "") {
    return 0;
  }
  const seconds = Number(value.trim());
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? Math.min(seconds * 1000, MAX_RETRY_DELAY_MS) : 0;
  }
  const at = Date.parse(value);
  if (Number.isNaN(at)) {
    return 0;
  }
  const delta = at - Date.now();
  return delta > 0 ? Math.min(delta, MAX_RETRY_DELAY_MS) : 0;
}

/**
 * Typed client for the Azure Notification Hubs Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const namespaces = await client.listAllNamespaces();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    const rawBase = options.baseUrl ?? BASE_URL;
    let parsedBase: URL | null = null;
    try {
      parsedBase = new URL(rawBase);
    } catch {
      parsedBase = null;
    }
    if (parsedBase && (parsedBase.username || parsedBase.password)) {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.baseUrl = rawBase;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? MAX_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key] ?? (key === "subscriptionId" ? this.subscriptionId : undefined);
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch");
    }
    for (const [key, value] of Object.entries(query)) {
      if (UNSAFE_KEYS.includes(key)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Low-level request dispatcher shared by every generated operation method. */
  async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(
      pathTemplate,
      { subscriptionId: options.subscriptionId, ...pathParams },
      { "api-version": options.apiVersion ?? this.apiVersion }
    );
    const payload = body === undefined ? undefined : JSON.stringify(cleanPayload(body));
    const caller = options.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (caller?.aborted) {
        throw new Error("Request aborted by caller");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      caller?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(key)) {
            throw new Error("Invalid header name");
          }
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", headerValue(`Bearer ${token}`));
        }

        const response = await abortable(
          this.fetchFn(url, { method, headers, body: payload, signal: controller.signal }),
          controller.signal,
          () => new Error(`${caller?.aborted ? "Request aborted by caller" : "Request timed out"} after ${method} ${pathTemplate}`)
        );
        const declared = Number(response.headers.get("Content-Length") ?? "0");
        const text = await abortable(response.text(), controller.signal, () => new Error("Request timed out while reading body"));
        if ((Number.isFinite(declared) && declared > this.maxResponseBytes) || text.length > this.maxResponseBytes) {
          throw new ApiError("Response body too large", response.status, undefined);
        }
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", response.status, text);
            }
            parsed = text;
          }
        }

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await this.backoff(response, attempt);
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${pathTemplate}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (caller?.aborted) {
          throw new Error("Request aborted by caller");
        }
        if (attempt < this.maxRetries) {
          await this.backoff(undefined, attempt);
          continue;
        }
        throw new Error(error instanceof Error ? redact(error.message) : "Request failed");
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one call. */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (typeof source !== "function") {
      return source;
    }
    if (this.pendingToken === null) {
      this.pendingToken = (async (): Promise<string | undefined> => {
        try {
          return await source();
        } finally {
          this.pendingToken = null;
        }
      })();
    }
    return this.pendingToken;
  }

  private async backoff(response: Response | undefined, attempt: number): Promise<void> {
    const hinted = response ? retryAfterMs(response.headers.get("Retry-After")) : 0;
    const delay = hinted > 0 ? hinted : this.baseDelayMs * (attempt + 1);
    await new Promise((resolve) => {
      setTimeout(resolve, delay);
    });
  }
}

type OperationMethod = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

for (const o of OPS) {
  const paramsIndex = o[5];
  const bodyIndex = o[6];
  const optionsIndex = Math.max(paramsIndex, bodyIndex) + 1;
  (OrchidClient.prototype as unknown as Record<string, OperationMethod>)[o[0]] = function (
    this: OrchidClient,
    ...args: unknown[]
  ): Promise<unknown> {
    const rawParams = args[paramsIndex];
    const params =
      typeof rawParams === "string"
        ? { resourceGroupName: rawParams }
        : (rawParams as Record<string, PathValue | undefined> | undefined);
    return this.send(
      o[1],
      o[2],
      params ?? {},
      bodyIndex < 0 ? undefined : args[bodyIndex],
      (args[optionsIndex] ?? {}) as RequestOptions
    );
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
