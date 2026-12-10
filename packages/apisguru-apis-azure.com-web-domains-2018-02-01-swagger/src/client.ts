/**
 * Zero-dependency TypeScript SDK for the Azure Domains API
 * (`apisguru-apis-azure.com-web-domains-2018-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const PROVIDER = "/providers/Microsoft.DomainRegistration";
const RG = "/resourceGroups/{resourceGroupName}";
const DOMAINS = `${SUB}${RG}${PROVIDER}/domains`;
const DOMAIN = `${DOMAINS}/{domainName}`;
const OWNERSHIP = `${DOMAIN}/domainOwnershipIdentifiers/{name}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: `${SUB}${PROVIDER}/checkDomainAvailability`, operationId: "Domains_CheckAvailability" },
  { method: "GET", path: `${SUB}${PROVIDER}/domains`, operationId: "Domains_List" },
  { method: "POST", path: `${SUB}${PROVIDER}/generateSsoRequest`, operationId: "Domains_GetControlCenterSsoRequest" },
  { method: "POST", path: `${SUB}${PROVIDER}/listDomainRecommendations`, operationId: "Domains_ListRecommendations" },
  { method: "GET", path: DOMAINS, operationId: "Domains_ListByResourceGroup" },
  { method: "DELETE", path: DOMAIN, operationId: "Domains_Delete" },
  { method: "GET", path: DOMAIN, operationId: "Domains_Get" },
  { method: "PATCH", path: DOMAIN, operationId: "Domains_Update" },
  { method: "PUT", path: DOMAIN, operationId: "Domains_CreateOrUpdate" },
  { method: "GET", path: `${DOMAIN}/domainOwnershipIdentifiers`, operationId: "Domains_ListOwnershipIdentifiers" },
  { method: "DELETE", path: OWNERSHIP, operationId: "Domains_DeleteOwnershipIdentifier" },
  { method: "GET", path: OWNERSHIP, operationId: "Domains_GetOwnershipIdentifier" },
  { method: "PATCH", path: OWNERSHIP, operationId: "Domains_UpdateOwnershipIdentifier" },
  { method: "PUT", path: OWNERSHIP, operationId: "Domains_CreateOrUpdateOwnershipIdentifier" },
  { method: "POST", path: `${DOMAIN}/renew`, operationId: "Domains_Renew" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Address information for domain registration. */
export interface Address {
  address1: string;
  address2?: string;
  city: string;
  country: string;
  postalCode: string;
  state: string;
}

/** Contact information for domain registration. */
export interface Contact {
  addressMailing?: Address;
  email: string;
  fax?: string;
  jobTitle?: string;
  nameFirst: string;
  nameLast: string;
  nameMiddle?: string;
  organization?: string;
  phone: string;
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

/** Azure resource envelope shared by tracked resources. */
export interface AzureResource {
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
export interface Domain extends AzureResource {
  properties?: DomainProperties;
}

/** ARM resource for a domain update. */
export interface DomainPatchResource extends AzureResource {
  properties?: DomainProperties;
}

/** Collection of domains. */
export interface DomainCollection {
  value: Domain[];
  nextLink?: string;
}

/** Domain availability check result. */
export interface DomainAvailabilityCheckResult {
  available?: boolean;
  domainType?: "Regular" | "SoftDeleted";
  name?: string;
}

/** Single sign-on request information for domain management. */
export interface DomainControlCenterSsoRequest {
  postParameterKey?: string;
  postParameterValue?: string;
  url?: string;
}

/** Domain ownership identifier. */
export interface DomainOwnershipIdentifier extends AzureResource {
  properties?: {
    ownershipId?: string;
  };
}

/** Collection of domain ownership identifiers. */
export interface DomainOwnershipIdentifierCollection {
  value: DomainOwnershipIdentifier[];
  nextLink?: string;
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
  value: NameIdentifier[];
  nextLink?: string;
}

/** Client constructor options. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default Azure subscription id used by path parameters. */
  subscriptionId?: string;
  /** Default `api-version` query value (default `2018-02-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  signal?: AbortSignal;
  subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2018-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (/[\/\\?#]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${key}`);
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

interface CallSpec {
  method: string;
  path: string;
  pathParams?: Record<string, string | undefined>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

/**
 * Typed client for the Azure Domains API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const domains = await client.listDomains();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId ?? "";
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve the subscription id for a call (per-call override wins). */
  resolveSubscriptionId(options: RequestOptions = {}): string {
    const id = options.subscriptionId ?? this.subscriptionId;
    if (id.length === 0) {
      throw new Error("Missing subscriptionId (pass it to the constructor or the call)");
    }
    return id;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const raw = pathParams[key];
      if (raw === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return sanitizePathParam(key, raw);
    });
    if (/\{[^}]+\}/.test(filled)) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const url = new URL(`${base}${filled.startsWith("/") ? filled : `/${filled}`}`);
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

  /** `POST .../checkDomainAvailability` - check if a domain is available. */
  async checkDomainAvailability(
    body: NameIdentifier,
    options: RequestOptions = {}
  ): Promise<DomainAvailabilityCheckResult> {
    return this.request<DomainAvailabilityCheckResult>({
      method: "POST",
      path: `${SUB}${PROVIDER}/checkDomainAvailability`,
      pathParams: { subscriptionId: this.resolveSubscriptionId(options) },
      body,
      options,
    });
  }

  /** `GET .../domains` - get all domains in a subscription. */
  async listDomains(options: RequestOptions = {}): Promise<DomainCollection> {
    return this.request<DomainCollection>({
      method: "GET",
      path: `${SUB}${PROVIDER}/domains`,
      pathParams: { subscriptionId: this.resolveSubscriptionId(options) },
      options,
    });
  }

  /** `POST .../generateSsoRequest` - single sign-on request for the domain portal. */
  async generateSsoRequest(options: RequestOptions = {}): Promise<DomainControlCenterSsoRequest> {
    return this.request<DomainControlCenterSsoRequest>({
      method: "POST",
      path: `${SUB}${PROVIDER}/generateSsoRequest`,
      pathParams: { subscriptionId: this.resolveSubscriptionId(options) },
      options,
    });
  }

  /** `POST .../listDomainRecommendations` - domain name recommendations. */
  async listRecommendations(
    body: DomainRecommendationSearchParameters,
    options: RequestOptions = {}
  ): Promise<NameIdentifierCollection> {
    return this.request<NameIdentifierCollection>({
      method: "POST",
      path: `${SUB}${PROVIDER}/listDomainRecommendations`,
      pathParams: { subscriptionId: this.resolveSubscriptionId(options) },
      body,
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/domains` - domains in a resource group. */
  async listDomainsByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<DomainCollection> {
    return this.request<DomainCollection>({
      method: "GET",
      path: DOMAINS,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
      },
      options,
    });
  }

  /** `DELETE .../domains/{domainName}` - delete a domain. */
  async deleteDomain(
    resourceGroupName: string,
    domainName: string,
    params: { forceHardDeleteDomain?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      path: DOMAIN,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
        domainName,
      },
      query: { forceHardDeleteDomain: params.forceHardDeleteDomain },
      options,
    });
  }

  /** `GET .../domains/{domainName}` - get a domain. */
  async getDomain(
    resourceGroupName: string,
    domainName: string,
    options: RequestOptions = {}
  ): Promise<Domain> {
    return this.request<Domain>({
      method: "GET",
      path: DOMAIN,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
        domainName,
      },
      options,
    });
  }

  /** `PATCH .../domains/{domainName}` - create or update a domain. */
  async updateDomain(
    resourceGroupName: string,
    domainName: string,
    body: DomainPatchResource,
    options: RequestOptions = {}
  ): Promise<Domain> {
    return this.request<Domain>({
      method: "PATCH",
      path: DOMAIN,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
        domainName,
      },
      body,
      options,
    });
  }

  /** `PUT .../domains/{domainName}` - create or update a domain. */
  async createOrUpdateDomain(
    resourceGroupName: string,
    domainName: string,
    body: Domain,
    options: RequestOptions = {}
  ): Promise<Domain> {
    return this.request<Domain>({
      method: "PUT",
      path: DOMAIN,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
        domainName,
      },
      body,
      options,
    });
  }

  /** `GET .../domains/{domainName}/domainOwnershipIdentifiers` - list ownership identifiers. */
  async listOwnershipIdentifiers(
    resourceGroupName: string,
    domainName: string,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifierCollection> {
    return this.request<DomainOwnershipIdentifierCollection>({
      method: "GET",
      path: `${DOMAIN}/domainOwnershipIdentifiers`,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
        domainName,
      },
      options,
    });
  }

  /** `DELETE .../domainOwnershipIdentifiers/{name}` - delete an ownership identifier. */
  async deleteOwnershipIdentifier(
    resourceGroupName: string,
    domainName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      path: OWNERSHIP,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
        domainName,
        name,
      },
      options,
    });
  }

  /** `GET .../domainOwnershipIdentifiers/{name}` - get an ownership identifier. */
  async getOwnershipIdentifier(
    resourceGroupName: string,
    domainName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifier> {
    return this.request<DomainOwnershipIdentifier>({
      method: "GET",
      path: OWNERSHIP,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
        domainName,
        name,
      },
      options,
    });
  }

  /** `PATCH .../domainOwnershipIdentifiers/{name}` - update an ownership identifier. */
  async updateOwnershipIdentifier(
    resourceGroupName: string,
    domainName: string,
    name: string,
    body: DomainOwnershipIdentifier,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifier> {
    return this.request<DomainOwnershipIdentifier>({
      method: "PATCH",
      path: OWNERSHIP,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
        domainName,
        name,
      },
      body,
      options,
    });
  }

  /** `PUT .../domainOwnershipIdentifiers/{name}` - create or update an ownership identifier. */
  async createOrUpdateOwnershipIdentifier(
    resourceGroupName: string,
    domainName: string,
    name: string,
    body: DomainOwnershipIdentifier,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifier> {
    return this.request<DomainOwnershipIdentifier>({
      method: "PUT",
      path: OWNERSHIP,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
        domainName,
        name,
      },
      body,
      options,
    });
  }

  /** `POST .../domains/{domainName}/renew` - renew a domain. */
  async renewDomain(
    resourceGroupName: string,
    domainName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>({
      method: "POST",
      path: `${DOMAIN}/renew`,
      pathParams: {
        subscriptionId: this.resolveSubscriptionId(options),
        resourceGroupName,
        domainName,
      },
      options,
    });
  }

  private async request<T>(spec: CallSpec): Promise<T> {
    const options = spec.options ?? {};
    const url = this.buildUrl(spec.path, spec.pathParams ?? {}, {
      "api-version": this.apiVersion,
      ...spec.query,
    });
    const hasBody = spec.body !== undefined;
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(spec.body);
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
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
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
