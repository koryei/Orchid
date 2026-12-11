/**
 * Zero-dependency TypeScript SDK for the Azure NotificationHubs management API
 * (`apisguru-apis-azure.com-notificationhubs-2017-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of a compact table; typed methods are bound from
 * that table, so there is no per-endpoint boilerplate at runtime.
 */

import {
  SecurityError,
  TokenCache,
  encodePathSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  type TokenProvider,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P = "/providers/Microsoft.NotificationHubs";
const S = "/subscriptions/{subscriptionId}";
const N = `${S}/resourceGroups/{resourceGroupName}${P}/namespaces`;
const N1 = `${N}/{namespaceName}`;
const R = "/AuthorizationRules";
const NR = `${N1}${R}/{authorizationRuleName}`;
const H = `${N1}/notificationHubs`;
const H1 = `${H}/{notificationHubName}`;
const HR = `${H1}${R}/{authorizationRuleName}`;

/** Row layout: `[method, path, operationId]`. */
type Row = readonly [string, string, string];

const TABLE: readonly Row[] = [
  ["GET", `${P}/operations`, "Operations_List"],
  ["POST", `${S}${P}/checkNamespaceAvailability`, "Namespaces_CheckAvailability"],
  ["GET", `${S}${P}/namespaces`, "Namespaces_ListAll"],
  ["GET", N, "Namespaces_List"],
  ["DELETE", N1, "Namespaces_Delete"],
  ["GET", N1, "Namespaces_Get"],
  ["PATCH", N1, "Namespaces_Patch"],
  ["PUT", N1, "Namespaces_CreateOrUpdate"],
  ["GET", `${N1}${R}`, "Namespaces_ListAuthorizationRules"],
  ["DELETE", NR, "Namespaces_DeleteAuthorizationRule"],
  ["GET", NR, "Namespaces_GetAuthorizationRule"],
  ["PUT", NR, "Namespaces_CreateOrUpdateAuthorizationRule"],
  ["POST", `${NR}/listKeys`, "Namespaces_ListKeys"],
  ["POST", `${NR}/regenerateKeys`, "Namespaces_RegenerateKeys"],
  ["POST", `${N1}/checkNotificationHubAvailability`, "NotificationHubs_CheckNotificationHubAvailability"],
  ["GET", H, "NotificationHubs_List"],
  ["DELETE", H1, "NotificationHubs_Delete"],
  ["GET", H1, "NotificationHubs_Get"],
  ["PATCH", H1, "NotificationHubs_Patch"],
  ["PUT", H1, "NotificationHubs_CreateOrUpdate"],
  ["GET", `${H1}${R}`, "NotificationHubs_ListAuthorizationRules"],
  ["DELETE", HR, "NotificationHubs_DeleteAuthorizationRule"],
  ["GET", HR, "NotificationHubs_GetAuthorizationRule"],
  ["PUT", HR, "NotificationHubs_CreateOrUpdateAuthorizationRule"],
  ["POST", `${HR}/listKeys`, "NotificationHubs_ListKeys"],
  ["POST", `${HR}/regenerateKeys`, "NotificationHubs_RegenerateKeys"],
  ["POST", `${H1}/debugsend`, "NotificationHubs_DebugSend"],
  ["POST", `${H1}/pnsCredentials`, "NotificationHubs_GetPnsCredentials"],
];

/** Indices of the operations that carry a JSON request body. */
const BODY_OPS: ReadonlySet<number> = new Set([1, 6, 7, 11, 13, 14, 18, 19, 23, 25, 26]);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** The `{ id, name, type }` shape shared by Azure resources. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The Sku description for a namespace. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name: "Free" | "Basic" | "Standard";
  readonly size?: string;
  readonly tier?: string;
}

/** Namespace properties. */
export interface NamespaceProperties {
  readonly createdAt?: string;
  readonly critical?: boolean;
  readonly dataCenter?: string;
  readonly enabled?: boolean;
  readonly metricId?: string;
  readonly name?: string;
  readonly namespaceType?: "Messaging" | "NotificationHub";
  readonly provisioningState?: string;
  readonly region?: string;
  readonly scaleUnit?: string;
  readonly serviceBusEndpoint?: string;
  readonly status?: string;
  readonly subscriptionId?: string;
  readonly updatedAt?: string;
}

/** Description of a Namespace resource. */
export interface NamespaceResource extends Resource {
  readonly properties?: NamespaceProperties;
}

/** The response of the List Namespace operation. */
export interface NamespaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly NamespaceResource[];
}

/** Parameters supplied to the Check Name Availability operation. */
export interface CheckAvailabilityParameters {
  readonly id?: string;
  readonly isAvailiable?: boolean;
  readonly location?: string;
  readonly name: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the Check Name Availability operation. */
export interface CheckAvailabilityResult extends Resource {
  readonly isAvailiable?: boolean;
}

/** Parameters supplied to the CreateOrUpdate Namespace operation. */
export interface NamespaceCreateOrUpdateParameters extends Resource {
  readonly properties?: NamespaceProperties;
}

/** Parameters supplied to the Patch Namespace operation. */
export interface NamespacePatchParameters {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** SharedAccessAuthorizationRule properties. */
export interface SharedAccessAuthorizationRuleProperties {
  readonly claimType?: string;
  readonly claimValue?: string;
  readonly createdTime?: string;
  readonly keyName?: string;
  readonly modifiedTime?: string;
  readonly primaryKey?: string;
  readonly revision?: number;
  readonly rights?: readonly ("Manage" | "Send" | "Listen")[];
  readonly secondaryKey?: string;
}

/** Description of a Namespace AuthorizationRule. */
export interface SharedAccessAuthorizationRuleResource extends Resource {
  readonly properties?: SharedAccessAuthorizationRuleProperties;
}

/** The response of the List AuthorizationRules operation. */
export interface SharedAccessAuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SharedAccessAuthorizationRuleResource[];
}

/** Parameters supplied to the CreateOrUpdate AuthorizationRules operation. */
export interface SharedAccessAuthorizationRuleCreateOrUpdateParameters {
  readonly properties: SharedAccessAuthorizationRuleProperties;
}

/** Namespace/NotificationHub connection string bundle. */
export interface ResourceListKeys {
  readonly keyName?: string;
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Namespace/NotificationHub regenerate-keys payload. */
export interface PolicykeyResource {
  readonly policyKey?: string;
}

/** NotificationHub properties. */
export interface NotificationHubProperties {
  readonly admCredential?: JsonObject;
  readonly apnsCredential?: JsonObject;
  readonly authorizationRules?: readonly SharedAccessAuthorizationRuleProperties[];
  readonly baiduCredential?: JsonObject;
  readonly gcmCredential?: JsonObject;
  readonly mpnsCredential?: JsonObject;
  readonly name?: string;
  readonly registrationTtl?: string;
  readonly wnsCredential?: JsonObject;
}

/** Description of a NotificationHub resource. */
export interface NotificationHubResource extends Resource {
  readonly properties?: NotificationHubProperties;
}

/** The response of the List NotificationHub operation. */
export interface NotificationHubListResult {
  readonly nextLink?: string;
  readonly value?: readonly NotificationHubResource[];
}

/** Parameters supplied to the CreateOrUpdate NotificationHub operation. */
export interface NotificationHubCreateOrUpdateParameters extends Resource {
  readonly properties: NotificationHubProperties;
}

/** Parameters supplied to the Patch NotificationHub operation. */
export interface NotificationHubPatchParameters extends Resource {
  readonly properties?: NotificationHubProperties;
}

/** Debug send payload. */
export interface DebugSendParameters {
  readonly [key: string]: JsonValue;
}

/** Debug send result. */
export interface DebugSendResult {
  readonly failure?: number;
  readonly results?: JsonObject;
  readonly success?: number;
}

/** Debug send response. */
export interface DebugSendResponse extends Resource {
  readonly properties?: DebugSendResult;
}

/** NotificationHub PNS credential descriptions. */
export interface PnsCredentialsProperties {
  readonly admCredential?: JsonObject;
  readonly apnsCredential?: JsonObject;
  readonly baiduCredential?: JsonObject;
  readonly gcmCredential?: JsonObject;
  readonly mpnsCredential?: JsonObject;
  readonly wnsCredential?: JsonObject;
}

/** Description of a NotificationHub PNS Credentials resource. */
export interface PnsCredentialsResource extends Resource {
  readonly properties?: PnsCredentialsProperties;
}

/** A NotificationHubs REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of the request to list NotificationHubs operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Error response returned by the NotificationHubs service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Default `api-version` query parameter (default `2017-04-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Single-flight token source; concurrent refreshes are collapsed into one. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum serialised JSON request body size in characters (default 1000000). */
  maxPayloadChars?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters shared by most operations. */
export interface SubscriptionOptions {
  subscriptionId?: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupOptions extends SubscriptionOptions {
  resourceGroupName: string;
}

/** Path parameters for namespace scoped operations. */
export interface NamespaceOptions extends ResourceGroupOptions {
  namespaceName: string;
}

/** Path parameters for namespace authorization-rule operations. */
export interface NamespaceRuleOptions extends NamespaceOptions {
  authorizationRuleName: string;
}

/** Path parameters for notification-hub scoped operations. */
export interface NotificationHubOptions extends NamespaceOptions {
  notificationHubName: string;
}

/** Path parameters for notification-hub authorization-rule operations. */
export interface NotificationHubRuleOptions extends NotificationHubOptions {
  authorizationRuleName: string;
}

/** Path parameters of any operation, resolved against the endpoint table. */
export type PathParams = SubscriptionOptions &
  Partial<Omit<NotificationHubRuleOptions, keyof SubscriptionOptions>>;

/** Typed operation surface of {@link OrchidClient} (100% OpenAPI parity). */
export interface OrchidClient {
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  namespacesCheckAvailability(
    body: CheckAvailabilityParameters,
    params?: SubscriptionOptions,
    options?: RequestOptions
  ): Promise<CheckAvailabilityResult>;
  namespacesListAll(
    params?: SubscriptionOptions,
    options?: RequestOptions
  ): Promise<NamespaceListResult>;
  namespacesList(
    params: ResourceGroupOptions,
    options?: RequestOptions
  ): Promise<NamespaceListResult>;
  namespacesDelete(params: NamespaceOptions, options?: RequestOptions): Promise<void>;
  namespacesGet(params: NamespaceOptions, options?: RequestOptions): Promise<NamespaceResource>;
  namespacesPatch(
    body: NamespacePatchParameters,
    params: NamespaceOptions,
    options?: RequestOptions
  ): Promise<NamespaceResource>;
  namespacesCreateOrUpdate(
    body: NamespaceCreateOrUpdateParameters,
    params: NamespaceOptions,
    options?: RequestOptions
  ): Promise<NamespaceResource>;
  namespacesListAuthorizationRules(
    params: NamespaceOptions,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleListResult>;
  namespacesDeleteAuthorizationRule(
    params: NamespaceRuleOptions,
    options?: RequestOptions
  ): Promise<void>;
  namespacesGetAuthorizationRule(
    params: NamespaceRuleOptions,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  namespacesCreateOrUpdateAuthorizationRule(
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    params: NamespaceRuleOptions,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  namespacesListKeys(
    params: NamespaceRuleOptions,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleListResult>;
  namespacesRegenerateKeys(
    body: PolicykeyResource,
    params: NamespaceRuleOptions,
    options?: RequestOptions
  ): Promise<ResourceListKeys>;
  notificationHubsCheckNotificationHubAvailability(
    body: CheckAvailabilityParameters,
    params: NamespaceOptions,
    options?: RequestOptions
  ): Promise<CheckAvailabilityResult>;
  notificationHubsList(
    params: NamespaceOptions,
    options?: RequestOptions
  ): Promise<NotificationHubListResult>;
  notificationHubsDelete(
    params: NotificationHubOptions,
    options?: RequestOptions
  ): Promise<void>;
  notificationHubsGet(
    params: NotificationHubOptions,
    options?: RequestOptions
  ): Promise<NotificationHubResource>;
  notificationHubsPatch(
    body: NotificationHubPatchParameters,
    params: NotificationHubOptions,
    options?: RequestOptions
  ): Promise<NotificationHubResource>;
  notificationHubsCreateOrUpdate(
    body: NotificationHubCreateOrUpdateParameters,
    params: NotificationHubOptions,
    options?: RequestOptions
  ): Promise<NotificationHubResource>;
  notificationHubsListAuthorizationRules(
    params: NotificationHubOptions,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleListResult>;
  notificationHubsDeleteAuthorizationRule(
    params: NotificationHubRuleOptions,
    options?: RequestOptions
  ): Promise<void>;
  notificationHubsGetAuthorizationRule(
    params: NotificationHubRuleOptions,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  notificationHubsCreateOrUpdateAuthorizationRule(
    body: SharedAccessAuthorizationRuleCreateOrUpdateParameters,
    params: NotificationHubRuleOptions,
    options?: RequestOptions
  ): Promise<SharedAccessAuthorizationRuleResource>;
  notificationHubsListKeys(
    params: NotificationHubRuleOptions,
    options?: RequestOptions
  ): Promise<ResourceListKeys>;
  notificationHubsRegenerateKeys(
    body: PolicykeyResource,
    params: NotificationHubRuleOptions,
    options?: RequestOptions
  ): Promise<ResourceListKeys>;
  notificationHubsDebugSend(
    body: DebugSendParameters,
    params: NotificationHubOptions,
    options?: RequestOptions
  ): Promise<DebugSendResponse>;
  notificationHubsGetPnsCredentials(
    params: NotificationHubOptions,
    options?: RequestOptions
  ): Promise<PnsCredentialsResource>;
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

const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const DETAIL_KEYS = ["code", "message", "error"] as const;
const MAX_DETAIL = 240;

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const aborted = (signal: AbortSignal | undefined): boolean =>
  signal !== undefined && signal.aborted;

const abortErr = (): Error => new DOMException("The operation was aborted.", "AbortError");

/** Collapse a token (and anything that looks like a credential) out of a message. */
function redact(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/(SharedAccessKey=)[^;\s"']+/gi, "$1[REDACTED]");
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Summarise an error payload for an exception message. */
function describe(body: unknown): string {
  if (body === null || body === undefined) {
    return "";
  }
  if (typeof body !== "object") {
    return String(body).slice(0, MAX_DETAIL);
  }
  const record = body as Record<string, unknown>;
  const parts: string[] = [];
  for (const key of DETAIL_KEYS) {
    const value = record[key];
    if (typeof value === "string" && value.length > 0) {
      parts.push(`${key}: ${value}`);
    } else if (value !== undefined && value !== null && typeof value === "object") {
      parts.push(`${key}: ${JSON.stringify(value)}`);
    }
  }
  return parts.join(" | ").slice(0, MAX_DETAIL);
}

/**
 * Typed client for the Azure NotificationHubs management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000", accessToken: token });
 * const namespaces = await client.namespacesListAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly sub: string | undefined;
  private readonly tok: string | undefined;
  private readonly cache: TokenCache | null;
  private readonly hdrs: Readonly<Record<string, string>>;
  private readonly opts: readonly [number, number, number, number];

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.sub = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? "2017-04-01";
    this.tok = options.accessToken;
    this.cache = options.tokenProvider ? new TokenCache(options.tokenProvider) : null;
    this.hdrs = options.headers ?? {};
    this.opts = [
      options.timeoutMs ?? 15_000,
      options.maxRetries ?? 2,
      options.baseDelayMs ?? 50,
      options.maxPayloadChars ?? 1_000_000,
    ];
    this.fx = options.fetch ?? globalThis.fetch;
  }

  private readonly fx: FetchLike;

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects authority-style paths, non-HTTP(S) schemes, embedded credentials
   * and any `.`/`..` path segment (`..`, `%2e%2e`, …) so a hostile path
   * parameter can never escape the configured API origin.
   */
  buildUrl(path: string, search?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new SecurityError("URL origin mismatch");
    }
    for (const segment of relative.split("/")) {
      let decoded: string;
      try {
        decoded = decodeURIComponent(segment);
      } catch {
        throw new SecurityError("Malformed percent-encoding in request path");
      }
      if (decoded === "." || decoded === "..") {
        throw new SecurityError("Path traversal is not allowed");
      }
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new SecurityError("Credentials in the URL are not allowed");
    }
    if (url.origin !== new URL(base).origin) {
      throw new SecurityError("URL origin mismatch");
    }
    for (const [key, value] of Object.entries(search ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Fill every `{placeholder}` of a table path from the call parameters. */
  private resolve(template: string, params: PathParams): string {
    return template.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
      const value = params[name as keyof PathParams];
      if (name === "subscriptionId") {
        const sub = value ?? this.sub;
        if (!sub) {
          throw new Error("subscriptionId is required");
        }
        return encodePathSegment(name, sub);
      }
      if (typeof value !== "string" || value.length === 0) {
        throw new Error(`Missing path parameter "${name}"`);
      }
      return encodePathSegment(name, value);
    });
  }

  /** Dispatch one table row by index (see {@link TABLE}). */
  private op<T>(
    index: number,
    params: PathParams,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const [method, template] = TABLE[index]!;
    return this.request<T>(
      method,
      this.resolve(template, params),
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  static {
    // Bind one typed method per table row, named after its operationId.
    for (let index = 0; index < TABLE.length; index += 1) {
      const row = TABLE[index]!;
      const hasPath = row[1].includes("{");
      const takesBody = BODY_OPS.has(index);
      const name = row[2]
        .split("_")
        .map((part, position) =>
          position === 0 ? part.charAt(0).toLowerCase() + part.slice(1) : part
        )
        .join("");
      (OrchidClient.prototype as unknown as Record<string, unknown>)[name] = async function (
        this: OrchidClient,
        first?: unknown,
        second?: unknown,
        third?: unknown
      ): Promise<unknown> {
        const params = (hasPath ? (takesBody ? second : first) : undefined) as
          | PathParams
          | undefined;
        const options = (hasPath ? (takesBody ? third : second) : first) as
          | RequestOptions
          | undefined;
        return this.op(index, params ?? {}, options ?? {}, takesBody ? first : undefined);
      };
    }
  }

  private async request<T>(
    method: string,
    path: string,
    search: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, search);
    const [timeoutMs, tries, delay, budget] = this.opts;
    let payload: string | undefined;
    if (body !== undefined) {
      payload = JSON.stringify(sanitizeJson(body));
      if (payload.length > budget) {
        throw new SecurityError(`JSON payload exceeds ${budget} characters`);
      }
    }
    let last: unknown = null;

    for (let attempt = 0; attempt <= tries; attempt += 1) {
      // A caller abort is final: never start (or restart) a request for it.
      if (aborted(options.signal)) {
        throw abortErr();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.hdrs)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = this.cache !== null ? await this.cache.get() : this.tok;
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fx(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.cache?.invalidate();
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        if (RETRYABLE.has(response.status) && attempt < tries) {
          await wait(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : delay * (attempt + 1)
          );
          continue;
        }
        const detail = describe(parsed);
        const secrets: string[] = [];
        if (this.tok) {
          secrets.push(this.tok);
        }
        if (this.cache?.current) {
          secrets.push(this.cache.current);
        }
        const suffix = detail.length > 0 ? `: ${detail}` : "";
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}${suffix}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError) {
          throw error;
        }
        // Only timeouts and network faults are retried; a caller abort is not.
        if (aborted(options.signal)) {
          throw error instanceof Error ? error : abortErr();
        }
        last = error;
        if (attempt < tries) {
          await wait(delay * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }

    if (last instanceof Error) {
      throw last;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
