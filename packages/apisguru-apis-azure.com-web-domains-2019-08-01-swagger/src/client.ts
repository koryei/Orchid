/**
 * Zero-dependency TypeScript SDK for the Azure Domains API Client
 * (`apisguru-apis-azure.com-web-domains-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/checkDomainAvailability",
    operationId: "Domains_CheckAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/domains",
    operationId: "Domains_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/generateSsoRequest",
    operationId: "Domains_GetControlCenterSsoRequest",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/listDomainRecommendations",
    operationId: "Domains_ListRecommendations",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains",
    operationId: "Domains_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}",
    operationId: "Domains_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}",
    operationId: "Domains_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}",
    operationId: "Domains_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}",
    operationId: "Domains_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers",
    operationId: "Domains_ListOwnershipIdentifiers",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}",
    operationId: "Domains_DeleteOwnershipIdentifier",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}",
    operationId: "Domains_GetOwnershipIdentifier",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}",
    operationId: "Domains_UpdateOwnershipIdentifier",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}",
    operationId: "Domains_CreateOrUpdateOwnershipIdentifier",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/renew",
    operationId: "Domains_Renew",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Address information for domain registration. */
export interface Address {
  address1?: string;
  address2?: string;
  city?: string;
  country?: string;
  postalCode?: string;
  state?: string;
}

/** Contact information for domain registration. */
export interface Contact {
  addressMailing?: Address;
  email?: string;
  fax?: string;
  jobTitle?: string;
  nameFirst?: string;
  nameLast?: string;
  nameMiddle?: string;
  organization?: string;
  phone?: string;
}

/** Domain purchase consent object. */
export interface DomainPurchaseConsent {
  agreedAt?: string;
  agreedBy?: string;
  agreementKeys?: string[];
}

/** Details of a hostname derived from a domain. */
export interface HostName {
  azureResourceName?: string;
  azureResourceType?: "Website" | "TrafficManager";
  customHostNameDnsRecordType?: "CName" | "A";
  hostNameType?: "Verified" | "Managed";
  name?: string;
  siteNames?: string[];
}

/** ARM resource envelope shared by tracked and proxy resources. */
export interface Resource {
  id?: string;
  kind?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** Domain resource specific properties. */
export interface DomainProperties {
  authCode?: string;
  autoRenew?: boolean;
  consent?: DomainPurchaseConsent;
  contactAdmin?: Contact;
  contactBilling?: Contact;
  contactRegistrant?: Contact;
  contactTech?: Contact;
  createdTime?: string;
  dnsType?: "AzureDns" | "DefaultDomainRegistrarDns";
  dnsZoneId?: string;
  domainNotRenewableReasons?: (
    | "RegistrationStatusNotSupportedForRenewal"
    | "ExpirationNotInRenewalTimeRange"
    | "SubscriptionNotActive"
  )[];
  expirationTime?: string;
  lastRenewedTime?: string;
  managedHostNames?: HostName[];
  nameServers?: string[];
  privacy?: boolean;
  provisioningState?: "Succeeded" | "Failed" | "Canceled" | "InProgress" | "Deleting";
  readyForDnsRecordManagement?: boolean;
  registrationStatus?: string;
  targetDnsType?: "AzureDns" | "DefaultDomainRegistrarDns";
}

/** Information about a domain. */
export interface Domain extends Resource {
  properties?: DomainProperties;
}

/** ARM resource for a domain patch request. */
export interface DomainPatchResource extends Resource {
  properties?: DomainProperties;
}

/** Domain availability check result. */
export interface DomainAvailabilityCheckResult {
  available?: boolean;
  domainType?: "Regular" | "SoftDeleted";
  name?: string;
}

/** Collection of domains. */
export interface DomainCollection {
  nextLink?: string;
  value: Domain[];
}

/** Single sign-on request information for domain management. */
export interface DomainControlCenterSsoRequest {
  postParameterKey?: string;
  postParameterValue?: string;
  url?: string;
}

/** Domain ownership identifier. */
export interface DomainOwnershipIdentifier extends Resource {
  properties?: {
    ownershipId?: string;
  };
}

/** Collection of domain ownership identifiers. */
export interface DomainOwnershipIdentifierCollection {
  nextLink?: string;
  value: DomainOwnershipIdentifier[];
}

/** Domain recommendation search parameters. */
export interface DomainRecommendationSearchParameters {
  keywords?: string;
  maxDomainRecommendations?: number;
}

/** Identifies an object by name. */
export interface NameIdentifier {
  name?: string;
}

/** Collection of domain name identifiers. */
export interface NameIdentifierCollection {
  nextLink?: string;
  value: NameIdentifier[];
}

/** Error model returned by App Service. */
export interface ErrorModel {
  code?: string;
  details?: ErrorModel[];
  innererror?: string;
  message?: string;
  target?: string;
}

/** App Service error response. */
export interface ErrorResponse {
  error?: ErrorModel;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  signal?: AbortSignal;
}

/** Options shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options shared by every resource-group-scoped operation. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options for operations addressing one domain. */
export interface DomainParams extends ResourceGroupParams {
  domainName: string;
}

/** Options for operations addressing one domain ownership identifier. */
export interface OwnershipIdentifierParams extends DomainParams {
  name: string;
}

/** Options for `Domains_ListRecommendations`. */
export interface ListRecommendationsParams extends SubscriptionParams {
  body: DomainRecommendationSearchParameters;
}

/** Options for `Domains_CheckAvailability`. */
export interface CheckAvailabilityParams extends SubscriptionParams {
  body: { name?: string };
}

/** Options for `Domains_Delete`. */
export interface DomainDeleteParams extends DomainParams {
  forceHardDeleteDomain?: boolean;
}

/** Options for `Domains_Update`. */
export interface DomainUpdateParams extends DomainParams {
  body: DomainPatchResource;
}

/** Options for `Domains_CreateOrUpdate`. */
export interface DomainCreateOrUpdateParams extends DomainParams {
  body: Domain;
}

/** Options for ownership identifier mutations carrying a request body. */
export interface OwnershipIdentifierBodyParams extends OwnershipIdentifierParams {
  body: DomainOwnershipIdentifier;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the Azure Domains API Client.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const domains = await client.domainsList({ subscriptionId });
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

  /** `POST .../checkDomainAvailability` — check whether a domain can be registered. */
  async checkAvailability(
    params: CheckAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<DomainAvailabilityCheckResult> {
    return this.request<DomainAvailabilityCheckResult>(
      "POST",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.DomainRegistration/checkDomainAvailability`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../domains` — list every domain in a subscription. */
  async domainsList(params: SubscriptionParams, options: RequestOptions = {}): Promise<DomainCollection> {
    return this.request<DomainCollection>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.DomainRegistration/domains`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../generateSsoRequest` — single sign-on request for the domain portal. */
  async getControlCenterSsoRequest(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<DomainControlCenterSsoRequest> {
    return this.request<DomainControlCenterSsoRequest>(
      "POST",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.DomainRegistration/generateSsoRequest`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../listDomainRecommendations` — domain name recommendations by keyword. */
  async listRecommendations(
    params: ListRecommendationsParams,
    options: RequestOptions = {}
  ): Promise<NameIdentifierCollection> {
    return this.request<NameIdentifierCollection>(
      "POST",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.DomainRegistration/listDomainRecommendations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../domains` — domains in a resource group. */
  async domainsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<DomainCollection> {
    return this.request<DomainCollection>(
      "GET",
      this.domainsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../domains/{domainName}` — delete a domain. */
  async domainsDelete(params: DomainDeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.domainPath(params),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        forceHardDeleteDomain: params.forceHardDeleteDomain,
      },
      undefined,
      options
    );
  }

  /** `GET .../domains/{domainName}` — get a domain. */
  async domainsGet(params: DomainParams, options: RequestOptions = {}): Promise<Domain> {
    return this.request<Domain>(
      "GET",
      this.domainPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../domains/{domainName}` — create or update a domain. */
  async domainsUpdate(params: DomainUpdateParams, options: RequestOptions = {}): Promise<Domain> {
    return this.request<Domain>(
      "PATCH",
      this.domainPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../domains/{domainName}` — create or update a domain. */
  async domainsCreateOrUpdate(
    params: DomainCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Domain> {
    return this.request<Domain>(
      "PUT",
      this.domainPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../domains/{domainName}/domainOwnershipIdentifiers` — list ownership identifiers. */
  async listOwnershipIdentifiers(
    params: DomainParams,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifierCollection> {
    return this.request<DomainOwnershipIdentifierCollection>(
      "GET",
      `${this.domainPath(params)}/domainOwnershipIdentifiers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../domainOwnershipIdentifiers/{name}` — delete an ownership identifier. */
  async deleteOwnershipIdentifier(params: OwnershipIdentifierParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.ownershipPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../domainOwnershipIdentifiers/{name}` — get an ownership identifier. */
  async getOwnershipIdentifier(
    params: OwnershipIdentifierParams,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifier> {
    return this.request<DomainOwnershipIdentifier>(
      "GET",
      this.ownershipPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../domainOwnershipIdentifiers/{name}` — update an ownership identifier. */
  async updateOwnershipIdentifier(
    params: OwnershipIdentifierBodyParams,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifier> {
    return this.request<DomainOwnershipIdentifier>(
      "PATCH",
      this.ownershipPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../domainOwnershipIdentifiers/{name}` — create or update an ownership identifier. */
  async createOrUpdateOwnershipIdentifier(
    params: OwnershipIdentifierBodyParams,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifier> {
    return this.request<DomainOwnershipIdentifier>(
      "PUT",
      this.ownershipPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../domains/{domainName}/renew` — renew a domain. */
  async domainsRenew(params: DomainParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.domainPath(params)}/renew`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private domainsPath(params: ResourceGroupParams): string {
    return (
      `${this.subscriptionPath(params.subscriptionId)}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.DomainRegistration/domains"
    );
  }

  private domainPath(params: DomainParams): string {
    return `${this.domainsPath(params)}/${encodeSegment(params.domainName, "domainName")}`;
  }

  private ownershipPath(params: OwnershipIdentifierParams): string {
    return `${this.domainPath(params)}/domainOwnershipIdentifiers/${encodeSegment(params.name, "name")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
