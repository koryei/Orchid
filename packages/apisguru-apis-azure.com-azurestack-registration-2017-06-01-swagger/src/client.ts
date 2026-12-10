/**
 * Zero-dependency TypeScript SDK for the Azure Stack Azure Bridge registration
 * API (`apisguru-apis-azure.com-azurestack-registration-2017-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  /** Uppercase HTTP method. */
  readonly method: string;
  /** OpenAPI path template. */
  readonly path: string;
  /** `operationId` from the OpenAPI document. */
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations",
    operationId: "Registrations_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}",
    operationId: "Registrations_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}",
    operationId: "Registrations_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}",
    operationId: "Registrations_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}",
    operationId: "Registrations_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/getactivationkey",
    operationId: "Registrations_GetActivationKey",
  },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2017-06-01";

/** Default API root taken from the `servers` entry of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base resource fields shared by every Azure Resource Manager resource. */
export interface BaseResource {
  /** The entity tag used for optimistic concurrency when modifying the resource. */
  etag?: string;
  /** ID of the resource. */
  id?: string;
  /** Location of the resource. */
  location?: "global";
  /** Name of the resource. */
  name?: string;
  /** Custom tags for the resource. */
  tags?: Record<string, string>;
  /** Type of Resource. */
  type?: string;
}

/** Properties portion of the registration resource. */
export interface RegistrationProperties {
  /** Specifies the billing mode for the Azure Stack registration. */
  billingModel?: string;
  /** The identifier of the registered Azure Stack. */
  cloudId?: string;
  /** The object identifier associated with the Azure Stack connecting to Azure. */
  objectId?: string;
}

/** Registration information. */
export interface Registration extends BaseResource {
  /** Properties of the registration resource. */
  properties?: RegistrationProperties;
}

/** Pageable list of registrations. */
export interface RegistrationList {
  /** URI to the next page. */
  nextLink?: string;
  /** List of Registrations. */
  value?: Registration[];
}

/** Properties of the Azure Stack registration resource sent on create/update. */
export interface RegistrationParameterProperties {
  /** The token identifying registered Azure Stack. */
  registrationToken: string;
}

/** Registration resource sent on create/update/patch. */
export interface RegistrationParameter {
  /** Location of the resource. */
  location?: "global";
  /** Properties of the registration resource. */
  properties?: RegistrationParameterProperties;
}

/** The resource containing the Azure Stack activation key. */
export interface ActivationKeyResult {
  /** Azure Stack activation key. */
  activationKey?: string;
}

/** Path parameters shared by every registration operation. */
export interface RegistrationPathParams {
  /** Subscription credentials that uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** Name of the resource group. */
  resourceGroup: string;
}

/** Path parameters of the single registration operations. */
export interface RegistrationNamePathParams extends RegistrationPathParams {
  /** Name of the Azure Stack registration. */
  registrationName: string;
}

/** Optional query/header overrides shared by every operation. */
export interface CallOptions {
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.registrationsList}. */
export interface RegistrationsListParams extends RegistrationPathParams, CallOptions {}

/** Parameters accepted by {@link OrchidClient.registrationsGet}. */
export interface RegistrationsGetParams extends RegistrationNamePathParams, CallOptions {}

/** Parameters accepted by {@link OrchidClient.registrationsDelete}. */
export interface RegistrationsDeleteParams extends RegistrationNamePathParams, CallOptions {}

/** Parameters accepted by {@link OrchidClient.registrationsUpdate}. */
export interface RegistrationsUpdateParams extends RegistrationNamePathParams, CallOptions {
  /** The registration payload to patch. */
  body: RegistrationParameter;
}

/** Parameters accepted by {@link OrchidClient.registrationsCreateOrUpdate}. */
export interface RegistrationsCreateOrUpdateParams extends RegistrationNamePathParams, CallOptions {
  /** The registration payload to create or update. */
  body: RegistrationParameter;
}

/** Parameters accepted by {@link OrchidClient.registrationsGetActivationKey}. */
export interface RegistrationsGetActivationKeyParams extends RegistrationNamePathParams, CallOptions {}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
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

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations";
const ITEM_PATH = `${COLLECTION_PATH}/{registrationName}`;
const ACTIVATION_KEY_SUFFIX = "/getactivationkey";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0 || /[/\\?#\s]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

function parseTags(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const tags: Record<string, string> = {};
  for (const [key, tagValue] of Object.entries(value)) {
    if (typeof tagValue === "string") {
      tags[key] = tagValue;
    }
  }
  return tags;
}

function parseRegistrationProperties(value: unknown): RegistrationProperties | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  return {
    billingModel: str(value.billingModel),
    cloudId: str(value.cloudId),
    objectId: str(value.objectId),
  };
}

/** Decode an untrusted payload into a {@link Registration} read model. */
export function parseRegistration(value: unknown): Registration {
  const record = isRecord(value) ? value : {};
  return {
    etag: str(record.etag),
    id: str(record.id),
    location: record.location === "global" ? "global" : undefined,
    name: str(record.name),
    tags: parseTags(record.tags),
    type: str(record.type),
    properties: parseRegistrationProperties(record.properties),
  };
}

/** Decode an untrusted payload into a {@link RegistrationList} read model. */
export function parseRegistrationList(value: unknown): RegistrationList {
  const record = isRecord(value) ? value : {};
  const rawItems = Array.isArray(record.value) ? record.value : [];
  return {
    nextLink: str(record.nextLink),
    value: rawItems.map((item) => parseRegistration(item)),
  };
}

/** Decode an untrusted payload into an {@link ActivationKeyResult} read model. */
export function parseActivationKeyResult(value: unknown): ActivationKeyResult {
  const record = isRecord(value) ? value : {};
  return { activationKey: str(record.activationKey) };
}

/**
 * Typed client for the Azure Stack registration API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const registrations = await client.registrationsList({
 *   subscriptionId: "dd8597b4-8739-4467-8b10-f8679f62bfbf",
 *   resourceGroup: "azurestack",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private collectionUrl(params: RegistrationPathParams, apiVersion: string): URL {
    const path = COLLECTION_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId")).replace(
      "{resourceGroup}",
      segment(params.resourceGroup, "resourceGroup")
    );
    return this.buildUrl(path, { "api-version": apiVersion });
  }

  private itemUrl(params: RegistrationNamePathParams, apiVersion: string, suffix = ""): URL {
    const path =
      ITEM_PATH.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
        .replace("{resourceGroup}", segment(params.resourceGroup, "resourceGroup"))
        .replace("{registrationName}", segment(params.registrationName, "registrationName")) + suffix;
    return this.buildUrl(path, { "api-version": apiVersion });
  }

  /** `GET` registrations — returns a list of all registrations. */
  async registrationsList(params: RegistrationsListParams): Promise<RegistrationList> {
    const url = this.collectionUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("GET", url, undefined, params.signal);
    return parseRegistrationList(body);
  }

  /** `GET` registrations/{registrationName} — returns the properties of a registration. */
  async registrationsGet(params: RegistrationsGetParams): Promise<Registration> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("GET", url, undefined, params.signal);
    return parseRegistration(body);
  }

  /** `DELETE` registrations/{registrationName} — deletes the registration. */
  async registrationsDelete(params: RegistrationsDeleteParams): Promise<void> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    await this.request("DELETE", url, undefined, params.signal);
  }

  /** `PATCH` registrations/{registrationName} — patches a registration. */
  async registrationsUpdate(params: RegistrationsUpdateParams): Promise<Registration> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("PATCH", url, params.body, params.signal);
    return parseRegistration(body);
  }

  /** `PUT` registrations/{registrationName} — creates or updates a registration. */
  async registrationsCreateOrUpdate(params: RegistrationsCreateOrUpdateParams): Promise<Registration> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION);
    const body = await this.request("PUT", url, params.body, params.signal);
    return parseRegistration(body);
  }

  /** `POST` registrations/{registrationName}/getactivationkey — returns the activation key. */
  async registrationsGetActivationKey(params: RegistrationsGetActivationKeyParams): Promise<ActivationKeyResult> {
    const url = this.itemUrl(params, params.apiVersion ?? DEFAULT_API_VERSION, ACTIVATION_KEY_SUFFIX);
    const body = await this.request("POST", url, undefined, params.signal);
    return parseActivationKeyResult(body);
  }

  private async request(method: string, url: URL, body: unknown, signal: AbortSignal | undefined): Promise<unknown> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
