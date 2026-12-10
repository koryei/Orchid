/**
 * Zero-dependency TypeScript SDK for the Azure API Management Portal Settings API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-28`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Free-form JSON document accepted as a request body. */
export type JsonObject = { [key: string]: unknown };

/** Portal settings surfaces exposed by the API. */
export type PortalSetting = "signin" | "signup" | "delegation";

/** HTTP verbs used by the Portal Settings operations. */
export type PortalSettingMethod = "HEAD" | "GET" | "PATCH" | "PUT";

/** Path parameters shared by every operation. */
export interface EndpointParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for the mutating operations (PATCH and PUT). */
export interface WriteParams extends EndpointParams {
  /** ETag sent as the `If-Match` header. */
  ifMatch?: string;
  /** Portal settings document. */
  body: JsonObject;
}

/** Normalised response returned by every SDK method. */
export interface OperationResponse {
  readonly status: number;
  readonly etag?: string;
  readonly data?: JsonValue;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01-preview`. */
  apiVersion?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Write payload accepted by {@link ApiManagementClient.call}. */
export interface WriteOptions {
  body: JsonObject;
  ifMatch?: string;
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

const PATH_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface SettingDescriptor {
  readonly segment: PortalSetting;
  readonly group: string;
}

interface OperationDescriptor {
  readonly method: PortalSettingMethod;
  readonly label: string;
}

const SETTINGS: readonly SettingDescriptor[] = [
  { segment: "signin", group: "SignInSettings" },
  { segment: "signup", group: "SignUpSettings" },
  { segment: "delegation", group: "DelegationSettings" },
];

const OPERATIONS: readonly OperationDescriptor[] = [
  { method: "HEAD", label: "GetEntityTag" },
  { method: "GET", label: "Get" },
  { method: "PATCH", label: "Update" },
  { method: "PUT", label: "CreateOrUpdate" },
];

/** Concrete OpenAPI path of one portal settings surface. */
export function portalSettingPath(setting: PortalSetting): string {
  return `${PATH_PREFIX}/${setting}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = SETTINGS.flatMap((setting) =>
  OPERATIONS.map((operation) => ({
    method: operation.method,
    path: portalSettingPath(setting.segment),
    operationId: `${setting.group}_${operation.label}`,
  }))
);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (/[\\/\u0000-\u001f\u007f]/.test(value) || value === "." || value === "..") {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathSegment(name, value);
  });
}

function parseBody(text: string, ok: boolean): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function retryDelay(response: Response, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure API Management Portal Settings API.
 *
 * @example
 * const client = new ApiManagementClient({ token: process.env.AZURE_TOKEN });
 * const settings = await client.signInSettingsGet({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, params: EndpointParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const path = fillPath(pathTemplate, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url;
  }

  /** Execute any Portal Settings operation by HTTP method and setting surface. */
  call(
    method: PortalSettingMethod,
    setting: PortalSetting,
    params: EndpointParams,
    options: RequestOptions = {},
    write?: WriteOptions
  ): Promise<OperationResponse> {
    return this.send(method, portalSettingPath(setting), params, options, write);
  }

  /** `HEAD .../portalsettings/signin` - entity tag of the Sign-In settings. */
  signInSettingsGetEntityTag(params: EndpointParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("HEAD", "signin", params, options);
  }

  /** `GET .../portalsettings/signin` - read the Sign-In settings. */
  signInSettingsGet(params: EndpointParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GET", "signin", params, options);
  }

  /** `PATCH .../portalsettings/signin` - update the Sign-In settings. */
  signInSettingsUpdate(params: WriteParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("PATCH", "signin", params, options, { body: params.body, ifMatch: params.ifMatch });
  }

  /** `PUT .../portalsettings/signin` - create or update the Sign-In settings. */
  signInSettingsCreateOrUpdate(params: WriteParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("PUT", "signin", params, options, { body: params.body, ifMatch: params.ifMatch });
  }

  /** `HEAD .../portalsettings/signup` - entity tag of the Sign-Up settings. */
  signUpSettingsGetEntityTag(params: EndpointParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("HEAD", "signup", params, options);
  }

  /** `GET .../portalsettings/signup` - read the Sign-Up settings. */
  signUpSettingsGet(params: EndpointParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GET", "signup", params, options);
  }

  /** `PATCH .../portalsettings/signup` - update the Sign-Up settings. */
  signUpSettingsUpdate(params: WriteParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("PATCH", "signup", params, options, { body: params.body, ifMatch: params.ifMatch });
  }

  /** `PUT .../portalsettings/signup` - create or update the Sign-Up settings. */
  signUpSettingsCreateOrUpdate(params: WriteParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("PUT", "signup", params, options, { body: params.body, ifMatch: params.ifMatch });
  }

  /** `HEAD .../portalsettings/delegation` - entity tag of the Delegation settings. */
  delegationSettingsGetEntityTag(params: EndpointParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("HEAD", "delegation", params, options);
  }

  /** `GET .../portalsettings/delegation` - read the Delegation settings. */
  delegationSettingsGet(params: EndpointParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GET", "delegation", params, options);
  }

  /** `PATCH .../portalsettings/delegation` - update the Delegation settings. */
  delegationSettingsUpdate(params: WriteParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("PATCH", "delegation", params, options, { body: params.body, ifMatch: params.ifMatch });
  }

  /** `PUT .../portalsettings/delegation` - create or update the Delegation settings. */
  delegationSettingsCreateOrUpdate(params: WriteParams, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("PUT", "delegation", params, options, { body: params.body, ifMatch: params.ifMatch });
  }

  private async send(
    method: PortalSettingMethod,
    pathTemplate: string,
    params: EndpointParams,
    options: RequestOptions,
    write?: WriteOptions
  ): Promise<OperationResponse> {
    const url = this.buildUrl(pathTemplate, params);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (write?.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(write.ifMatch));
        }
        let body: string | undefined;
        if (write !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(write.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          const etag = response.headers.get("ETag");
          return etag === null ? { status: response.status, data: parsed } : { status: response.status, etag, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, this.baseDelayMs, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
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

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }
}

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
