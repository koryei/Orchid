/**
 * Zero-dependency TypeScript SDK for the Azure SignalR Service management API
 * (`apisguru-apis-azure.com-signalr-2018-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the SignalR OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.SignalRService/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/SignalR",
    operationId: "SignalR_ListBySubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/checkNameAvailability",
    operationId: "SignalR_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/usages",
    operationId: "Usages_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR",
    operationId: "SignalR_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
    operationId: "SignalR_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
    operationId: "SignalR_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
    operationId: "SignalR_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
    operationId: "SignalR_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/listKeys",
    operationId: "SignalR_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}/regenerateKey",
    operationId: "SignalR_RegenerateKey",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The core properties of an ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** An ARM tracked top-level resource. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Billing information of the resource (basic vs. standard). */
export interface ResourceSku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name: string;
  readonly size?: string;
  readonly tier?: "Free" | "Basic" | "Standard" | "Premium";
}

/** Settings used to provision or configure the resource. */
export interface SignalRCreateOrUpdateProperties {
  readonly hostNamePrefix?: string;
}

/** Read-only properties of a SignalR service instance. */
export interface SignalRProperties extends SignalRCreateOrUpdateProperties {
  readonly externalIP?: string;
  readonly hostName?: string;
  readonly provisioningState?: string;
  readonly publicPort?: number;
  readonly serverPort?: number;
  readonly version?: string;
}

/** A SignalR service resource. */
export interface SignalRResource extends TrackedResource {
  readonly properties?: SignalRProperties;
  readonly sku?: ResourceSku;
}

/** A page of SignalR services with an optional continuation link. */
export interface SignalRResourceList {
  readonly nextLink?: string;
  readonly value?: readonly SignalRResource[];
}

/** Parameters for a SignalR service update operation. */
export interface SignalRUpdateParameters {
  readonly properties?: SignalRCreateOrUpdateProperties;
  readonly sku?: ResourceSku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Parameters for a SignalR service create or update operation. */
export interface SignalRCreateParameters extends SignalRUpdateParameters {
  readonly location: string;
}

/** Access keys of a SignalR service. */
export interface SignalRKeys {
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Parameters describing an access-key regeneration request. */
export interface RegenerateKeyParameters {
  readonly keyType?: "Primary" | "Secondary";
}

/** Result of a name-availability check. */
export interface NameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Payload posted to the nameAvailability action. */
export interface NameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** Localizable string with a name and a localized value. */
export interface SignalRUsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** A specific usage of SignalR resources. */
export interface SignalRUsage {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly name?: SignalRUsageName;
  readonly unit?: string;
}

/** A page of SignalR usages with an optional continuation link. */
export interface SignalRUsageList {
  readonly nextLink?: string;
  readonly value?: readonly SignalRUsage[];
}

/** Display metadata of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Metric dimension specification. */
export interface Dimension {
  readonly displayName?: string;
  readonly internalName?: string;
  readonly name?: string;
  readonly toBeExportedForShoebox?: boolean;
}

/** Metric specification for Azure Monitoring. */
export interface MetricSpecification {
  readonly aggregationType?: string;
  readonly category?: string;
  readonly dimensions?: readonly Dimension[];
  readonly displayDescription?: string;
  readonly displayName?: string;
  readonly fillGapWithZero?: string;
  readonly name?: string;
  readonly unit?: string;
}

/** An object describing a service specification. */
export interface ServiceSpecification {
  readonly metricSpecifications?: readonly MetricSpecification[];
}

/** Extra operation properties. */
export interface OperationProperties {
  readonly serviceSpecification?: ServiceSpecification;
}

/** A REST API operation supported by the SignalR resource provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: OperationProperties;
}

/** The list of supported REST API operations. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/**
 * Outcome of a long-running operation call. `value` is present when the
 * service answered synchronously with a resource body.
 */
export interface OperationOutcome<T> {
  readonly status: number;
  readonly value?: T;
  readonly location?: string;
  readonly retryAfter?: string;
}

/** Constructor options for {@link SignalRClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-03-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-03-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template
    .replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(key, value);
    })
    .replace(/\/{2,}/g, "/");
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

function toOutcome<T>(result: RawResult): OperationOutcome<T> {
  const location = result.headers.get("Location");
  const retryAfter = result.headers.get("Retry-After");
  return {
    status: result.status,
    ...(result.data === undefined ? {} : { value: result.data as T }),
    ...(location === null ? {} : { location }),
    ...(retryAfter === null ? {} : { retryAfter }),
  };
}

/**
 * Typed client for the Azure SignalR management API.
 *
 * @example
 * const client = new SignalRClient({ token: process.env.AZURE_TOKEN });
 * const services = await client.listBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class SignalRClient {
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

  /** `GET /providers/Microsoft.SignalRService/operations` - list every provider operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationList> {
    return this.send<OperationList>("GET", "/providers/Microsoft.SignalRService/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/SignalR`. */
  async listBySubscription(subscriptionId: string, options: RequestOptions = {}): Promise<SignalRResourceList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/SignalR", {
      subscriptionId,
    });
    return this.send<SignalRResourceList>("GET", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/checkNameAvailability`. */
  async checkNameAvailability(
    subscriptionId: string,
    location: string,
    body: NameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/checkNameAvailability",
      { subscriptionId, location }
    );
    return this.send<NameAvailability>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/usages`. */
  async listUsages(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<SignalRUsageList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.SignalRService/locations/{location}/usages",
      { subscriptionId, location }
    );
    return this.send<SignalRUsageList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR`. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<SignalRResourceList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR",
      { subscriptionId, resourceGroupName }
    );
    return this.send<SignalRResourceList>("GET", path, { signal: options.signal });
  }

  /** `GET .../SignalR/{resourceName}` - get a SignalR service and its properties. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<SignalRResource> {
    const path = this.resourcePath(subscriptionId, resourceGroupName, resourceName);
    return this.send<SignalRResource>("GET", path, { signal: options.signal });
  }

  /** `PUT .../SignalR/{resourceName}` - create or update a SignalR service. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: SignalRCreateParameters,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<SignalRResource>> {
    const path = this.resourcePath(subscriptionId, resourceGroupName, resourceName);
    const result = await this.sendRaw("PUT", path, { body, signal: options.signal });
    return toOutcome<SignalRResource>(result);
  }

  /** `PATCH .../SignalR/{resourceName}` - update an existing SignalR service. */
  async update(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: SignalRUpdateParameters,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<SignalRResource>> {
    const path = this.resourcePath(subscriptionId, resourceGroupName, resourceName);
    const result = await this.sendRaw("PATCH", path, { body, signal: options.signal });
    return toOutcome<SignalRResource>(result);
  }

  /** `DELETE .../SignalR/{resourceName}` - delete a SignalR service. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<OperationOutcome<void>> {
    const path = this.resourcePath(subscriptionId, resourceGroupName, resourceName);
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return toOutcome<void>(result);
  }

  /** `POST .../SignalR/{resourceName}/listKeys` - get the access keys of the resource. */
  async listKeys(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<SignalRKeys> {
    const path = `${this.resourcePath(subscriptionId, resourceGroupName, resourceName)}/listKeys`;
    return this.send<SignalRKeys>("POST", path, { signal: options.signal });
  }

  /** `POST .../SignalR/{resourceName}/regenerateKey` - regenerate an access key. */
  async regenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: RegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<SignalRKeys> {
    const path = `${this.resourcePath(subscriptionId, resourceGroupName, resourceName)}/regenerateKey`;
    return this.send<SignalRKeys>("POST", path, { body, signal: options.signal });
  }

  private resourcePath(subscriptionId: string, resourceGroupName: string, resourceName: string): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.SignalRService/SignalR/{resourceName}",
      { subscriptionId, resourceGroupName, resourceName }
    );
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);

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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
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

    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SignalRClient(options)`. */
export function createClient(options: ClientOptions = {}): SignalRClient {
  return new SignalRClient(options);
}
