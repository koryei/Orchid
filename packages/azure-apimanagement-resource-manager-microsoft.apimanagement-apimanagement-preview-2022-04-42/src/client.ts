/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * PortalSettings resource provider
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-42`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API base URL taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version taken from the OpenAPI `info.version` contract. */
export const DEFAULT_API_VERSION = "2022-04-01-preview";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const PORTAL_SETTINGS = `${SERVICE_ROOT}/portalsettings`;

/** Canonical path templates for every operation in the OpenAPI document. */
export const PATHS = {
  portalSettings: PORTAL_SETTINGS,
  signIn: `${PORTAL_SETTINGS}/signin`,
  signUp: `${PORTAL_SETTINGS}/signup`,
  delegation: `${PORTAL_SETTINGS}/delegation`,
  delegationSecrets: `${PORTAL_SETTINGS}/delegation/listSecrets`,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: PATHS.portalSettings,
    operationId: "PortalSettings_ListByService",
  },
  {
    method: "HEAD",
    path: PATHS.signIn,
    operationId: "SignInSettings_GetEntityTag",
  },
  {
    method: "GET",
    path: PATHS.signIn,
    operationId: "SignInSettings_Get",
  },
  {
    method: "PATCH",
    path: PATHS.signIn,
    operationId: "SignInSettings_Update",
  },
  {
    method: "PUT",
    path: PATHS.signIn,
    operationId: "SignInSettings_CreateOrUpdate",
  },
  {
    method: "HEAD",
    path: PATHS.signUp,
    operationId: "SignUpSettings_GetEntityTag",
  },
  {
    method: "GET",
    path: PATHS.signUp,
    operationId: "SignUpSettings_Get",
  },
  {
    method: "PATCH",
    path: PATHS.signUp,
    operationId: "SignUpSettings_Update",
  },
  {
    method: "PUT",
    path: PATHS.signUp,
    operationId: "SignUpSettings_CreateOrUpdate",
  },
  {
    method: "HEAD",
    path: PATHS.delegation,
    operationId: "DelegationSettings_GetEntityTag",
  },
  {
    method: "GET",
    path: PATHS.delegation,
    operationId: "DelegationSettings_Get",
  },
  {
    method: "PATCH",
    path: PATHS.delegation,
    operationId: "DelegationSettings_Update",
  },
  {
    method: "PUT",
    path: PATHS.delegation,
    operationId: "DelegationSettings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: PATHS.delegationSecrets,
    operationId: "DelegationSettings_ListSecrets",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value returned by the Azure Resource Manager API. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Portal settings entity shared by the sign-in, sign-up and delegation contracts. */
export interface PortalSettingsEntity {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, JsonValue>>;
}

/** Collection returned by `PortalSettings_ListByService`. */
export interface PortalSettingsCollection {
  readonly value?: readonly PortalSettingsEntity[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Contract returned by `DelegationSettings_ListSecrets`. */
export interface PortalSettingValidationKeyContract {
  readonly validationKey?: string;
}

/** Request body accepted by the create/update operations. */
export type SettingsBody = Readonly<Record<string, unknown>>;

/** Path parameters shared by every operation. */
export interface ServiceParams {
  /** Azure subscription id; falls back to the client-level value. */
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** `If-Match` entity tag required by the update operations. */
  readonly ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2022-04-01-preview`). */
  apiVersion?: string;
  /** Default subscription id applied to every call. */
  subscriptionId?: string;
  /** Bearer token sent as `Authorization`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure API Management PortalSettings resource provider.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const settings = await client.signInSettingsGet({ resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    params: Readonly<Record<string, string | undefined>> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const resolved = pathTemplate.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (typeof value !== "string" || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /portalsettings` — list every portal setting of the service. */
  async portalSettingsListByService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingsCollection> {
    return this.requestJson<PortalSettingsCollection>("GET", PATHS.portalSettings, params, undefined, options);
  }

  /** `HEAD /portalsettings/signin` — entity tag of the sign-in settings. */
  async signInSettingsGetEntityTag(params: ServiceParams, options: RequestOptions = {}): Promise<string | undefined> {
    return this.requestEntityTag("HEAD", PATHS.signIn, params, options);
  }

  /** `GET /portalsettings/signin` — sign-in settings of the portal. */
  async signInSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalSettingsEntity> {
    return this.requestJson<PortalSettingsEntity>("GET", PATHS.signIn, params, undefined, options);
  }

  /** `PATCH /portalsettings/signin` — update the sign-in settings. */
  async signInSettingsUpdate(
    params: ServiceParams,
    body: SettingsBody,
    options: RequestOptions = {}
  ): Promise<PortalSettingsEntity | undefined> {
    return this.requestJson<PortalSettingsEntity | undefined>("PATCH", PATHS.signIn, params, body, options);
  }

  /** `PUT /portalsettings/signin` — create or update the sign-in settings. */
  async signInSettingsCreateOrUpdate(
    params: ServiceParams,
    body: SettingsBody,
    options: RequestOptions = {}
  ): Promise<PortalSettingsEntity> {
    return this.requestJson<PortalSettingsEntity>("PUT", PATHS.signIn, params, body, options);
  }

  /** `HEAD /portalsettings/signup` — entity tag of the sign-up settings. */
  async signUpSettingsGetEntityTag(params: ServiceParams, options: RequestOptions = {}): Promise<string | undefined> {
    return this.requestEntityTag("HEAD", PATHS.signUp, params, options);
  }

  /** `GET /portalsettings/signup` — sign-up settings of the portal. */
  async signUpSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalSettingsEntity> {
    return this.requestJson<PortalSettingsEntity>("GET", PATHS.signUp, params, undefined, options);
  }

  /** `PATCH /portalsettings/signup` — update the sign-up settings. */
  async signUpSettingsUpdate(
    params: ServiceParams,
    body: SettingsBody,
    options: RequestOptions = {}
  ): Promise<PortalSettingsEntity | undefined> {
    return this.requestJson<PortalSettingsEntity | undefined>("PATCH", PATHS.signUp, params, body, options);
  }

  /** `PUT /portalsettings/signup` — create or update the sign-up settings. */
  async signUpSettingsCreateOrUpdate(
    params: ServiceParams,
    body: SettingsBody,
    options: RequestOptions = {}
  ): Promise<PortalSettingsEntity> {
    return this.requestJson<PortalSettingsEntity>("PUT", PATHS.signUp, params, body, options);
  }

  /** `HEAD /portalsettings/delegation` — entity tag of the delegation settings. */
  async delegationSettingsGetEntityTag(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    return this.requestEntityTag("HEAD", PATHS.delegation, params, options);
  }

  /** `GET /portalsettings/delegation` — delegation settings of the portal. */
  async delegationSettingsGet(params: ServiceParams, options: RequestOptions = {}): Promise<PortalSettingsEntity> {
    return this.requestJson<PortalSettingsEntity>("GET", PATHS.delegation, params, undefined, options);
  }

  /** `PATCH /portalsettings/delegation` — update the delegation settings. */
  async delegationSettingsUpdate(
    params: ServiceParams,
    body: SettingsBody,
    options: RequestOptions = {}
  ): Promise<PortalSettingsEntity | undefined> {
    return this.requestJson<PortalSettingsEntity | undefined>("PATCH", PATHS.delegation, params, body, options);
  }

  /** `PUT /portalsettings/delegation` — create or update the delegation settings. */
  async delegationSettingsCreateOrUpdate(
    params: ServiceParams,
    body: SettingsBody,
    options: RequestOptions = {}
  ): Promise<PortalSettingsEntity> {
    return this.requestJson<PortalSettingsEntity>("PUT", PATHS.delegation, params, body, options);
  }

  /** `POST /portalsettings/delegation/listSecrets` — validation key of the delegation settings. */
  async delegationSettingsListSecrets(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingValidationKeyContract> {
    return this.requestJson<PortalSettingValidationKeyContract>(
      "POST",
      PATHS.delegationSecrets,
      params,
      undefined,
      options
    );
  }

  private pathValues(params: ServiceParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing subscriptionId (pass it per call or to the client)");
    }
    return {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private async requestJson<T>(
    method: string,
    path: string,
    params: ServiceParams,
    body: SettingsBody | undefined,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, params, body, options);
    const text = await response.text();
    const parsed = parseBody(text);
    if (parsed === undefined) {
      return undefined as T;
    }
    if (typeof parsed === "string") {
      throw new ApiError("Malformed JSON response", response.status, parsed);
    }
    return parsed as T;
  }

  private async requestEntityTag(
    method: string,
    path: string,
    params: ServiceParams,
    options: RequestOptions
  ): Promise<string | undefined> {
    const response = await this.send(method, path, params, undefined, options);
    await response.text();
    return response.headers.get("ETag") ?? undefined;
  }

  private async send(
    method: string,
    path: string,
    params: ServiceParams,
    body: SettingsBody | undefined,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, this.pathValues(params), { "api-version": this.apiVersion });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }

        const text = await response.text();
        const parsed = parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
