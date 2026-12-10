/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Subscriptions
 * Management manifest resource
 * (`apisguru-apis-azure.com-azsadmin-manifest-2015-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Collection path of the manifests of one subscription. */
export const MANIFESTS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/manifests";

/** Item path of a single manifest. */
export const MANIFEST_PATH = `${MANIFESTS_PATH}/{manifestName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: MANIFESTS_PATH, operationId: "Manifests_List" },
  { method: "GET", path: MANIFEST_PATH, operationId: "Manifests_Get" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource manager type of a subscription. */
export type ResourceManagerType = "Default" | "Admin";

/** Provisioning state of a manifest. */
export type ManifestProvisioningState =
  | "Accepted"
  | "Creating"
  | "Deleting"
  | "Moving"
  | "Failed"
  | "Succeeded";

/** Type of the resource provider behind a manifest. */
export type ResourceProviderType =
  | "NotSpecified"
  | "Internal"
  | "External"
  | "RegistrationFree"
  | "TenantOnly"
  | "AlwaysRoutable";

/** Routing behaviour of a resource type. */
export type RoutingType =
  | "Default"
  | "ProxyOnly"
  | "HostBased"
  | "Extension"
  | "Tenant"
  | "Fanout"
  | "LocationBased";

/** Resource deletion policy. */
export type ResourceDeletionPolicy = "NotSpecified" | "Cascade";

/** Marketplace behaviour of a resource type. */
export type MarketplaceType = "NotSpecified" | "AddOn";

/** API profile of a resource type endpoint. */
export interface ApiProfile {
  readonly apiVersion?: string;
  readonly profileVersion?: string;
}

/** List of API profiles. */
export interface ApiProfileList {
  readonly nextLink?: string;
  readonly value?: readonly ApiProfile[];
}

/** Extension client access section. */
export interface ResourceAccess {
  readonly name?: string;
  readonly resource?: string;
}

/** List of the resource access entries. */
export interface ResourceAccessList {
  readonly nextLink?: string;
  readonly value?: readonly ResourceAccess[];
}

/** Extension properties definition. */
export interface ExtensionPropertiesDefinition {
  readonly quotaCreateBladeName?: string;
  readonly resourceProviderDashboardBladeName?: string;
}

/** Extension registered in a manifest. */
export interface ExtensionDefinition {
  readonly name?: string;
  readonly obsoleteBundlesBitmask?: number;
  readonly properties?: ExtensionPropertiesDefinition;
  readonly resourceAccess?: ResourceAccessList;
  readonly uri?: string;
}

/** List of extensions. */
export interface ExtensionList {
  readonly nextLink?: string;
  readonly value?: readonly ExtensionDefinition[];
}

/** Manifest extension collection definition. */
export interface ExtensionCollectionDefinition {
  readonly extensions?: ExtensionList;
  readonly version?: string;
}

/** Endpoint exposed by a resource provider. */
export interface ResourceProviderEndpoint {
  readonly apiVersions?: readonly string[];
  readonly enabled?: boolean;
  readonly endpointUri?: string;
  readonly timeout?: string;
}

/** List of resource provider endpoints. */
export interface ResourceProviderEndpointList {
  readonly nextLink?: string;
  readonly value?: readonly ResourceProviderEndpoint[];
}

/** Linked resource access check. */
export interface LinkedAccessCheck {
  readonly actionName?: string;
  readonly linkedAction?: string;
  readonly linkedActionVerb?: string;
  readonly linkedProperty?: string;
  readonly linkedType?: string;
}

/** Linked notification rule. */
export interface LinkedNotificationRule {
  readonly actions?: readonly string[];
}

/** List of linked notification rules. */
export interface LinkedNotificationRuleList {
  readonly nextLink?: string;
  readonly value?: readonly LinkedNotificationRule[];
}

/** Fan-out linked notification rule. */
export interface FanoutLinkedNotificationRule {
  readonly actions?: readonly string[];
  readonly endpoints?: ResourceProviderEndpointList;
}

/** List of fan-out linked notification rules. */
export interface FanoutLinkedNotificationRuleList {
  readonly nextLink?: string;
  readonly value?: readonly FanoutLinkedNotificationRule[];
}

/** Resource type definition of a manifest. */
export interface ResourceType {
  readonly allowedUnauthorizedActions?: readonly string[];
  readonly apiProfiles?: ApiProfileList;
  readonly endpoints?: ResourceProviderEndpointList;
  readonly inGlobalLocation?: boolean;
  readonly linkedAccessChecks?: { readonly nextLink?: string; readonly value?: readonly LinkedAccessCheck[] };
  readonly linkedNotificationRules?: LinkedNotificationRuleList;
  readonly marketplaceType?: MarketplaceType;
  readonly meteredResourceIds?: readonly string[];
  readonly name?: string;
  readonly resourceDeletionPolicy?: ResourceDeletionPolicy;
  readonly routingType?: RoutingType;
}

/** List of resource types. */
export interface ResourceTypeList {
  readonly nextLink?: string;
  readonly value?: readonly ResourceType[];
}

/** Resource provider authorization information. */
export interface ResourceProviderAuthorization {
  readonly applicationId?: string;
  readonly roleDefinitionId?: string;
}

/** Resource hydration account. */
export interface AzureResourceHydrationAccount {
  readonly accountName?: string;
  readonly encryptedKey?: string;
  readonly maxChildResourceConsistencyJobLimit?: number;
  readonly subscriptionId?: string;
}

/** List of resource hydration accounts. */
export interface AzureResourceHydrationAccountList {
  readonly nextLink?: string;
  readonly value?: readonly AzureResourceHydrationAccount[];
}

/** The manifest. */
export interface Manifest {
  readonly alwaysRoutable?: boolean;
  readonly displayName?: string;
  readonly enabled?: boolean;
  readonly extensionCollection?: ExtensionCollectionDefinition;
  readonly linkedNotificationRules?: FanoutLinkedNotificationRuleList;
  readonly metadata?: Record<string, unknown>;
  readonly name?: string;
  readonly namespace?: string;
  readonly providerAuthorization?: ResourceProviderAuthorization;
  readonly providerLocation?: string;
  readonly providerType?: ResourceProviderType;
  readonly provisioningState?: ManifestProvisioningState;
  readonly resourceGroupName?: string;
  readonly resourceHydrationAccounts?: AzureResourceHydrationAccountList;
  readonly resourceLocation?: string;
  readonly resourceTags?: Record<string, unknown>;
  readonly resourceTypes?: ResourceTypeList;
  readonly routingResourceManagerType?: ResourceManagerType;
  readonly subscriptionId?: string;
}

/** List of manifests. */
export interface ManifestList {
  readonly nextLink?: string;
  readonly value?: readonly Manifest[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Parameters shared by every manifest operation. */
export interface ManifestParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** Client Api Version. */
  readonly apiVersion?: string;
}

/** Parameters identifying a single manifest. */
export interface ManifestGetParams extends ManifestParams {
  /** The manifest name. */
  readonly manifestName: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2015-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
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

interface ApiResponse<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Stack Admin Subscriptions Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const manifests = await client.manifestsList({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/manifests`
   * (Manifests_List) — returns all manifests of a subscription.
   */
  async manifestsList(
    params: ManifestParams,
    options: RequestOptions = {}
  ): Promise<ManifestList> {
    const response = await this.request<ManifestList>("GET", MANIFESTS_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/manifests/{manifestName}`
   * (Manifests_Get) — returns the specified manifest.
   */
  async manifestsGet(
    params: ManifestGetParams,
    options: RequestOptions = {}
  ): Promise<Manifest> {
    const response = await this.request<Manifest>("GET", MANIFEST_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        manifestName: params.manifestName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  private prepareHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec
  ): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders(spec.headers);
    let bodyStr: string | undefined;
    if (spec.body !== undefined) {
      preparedHeaders.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(spec.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(preparedHeaders);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyStr !== undefined) {
          init.body = bodyStr;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
