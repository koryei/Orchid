/**
 * Zero-dependency TypeScript SDK for the Azure App Service Domains API
 * (`apisguru-apis-azure.com-web-domains-2015-04-01-swagger`).
 *
 * Domain registration, availability checks, recommendations and ownership
 * identifiers over Azure Resource Manager, using only Web Standards:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const DOMAINS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains";
const OWNERSHIP = `${DOMAINS}/{domainName}/domainOwnershipIdentifiers`;

/** 100% of the operations defined in the Domains OpenAPI document. */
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
  { method: "DELETE", path: `${DOMAINS}/{domainName}`, operationId: "Domains_Delete" },
  { method: "GET", path: `${DOMAINS}/{domainName}`, operationId: "Domains_Get" },
  { method: "PATCH", path: `${DOMAINS}/{domainName}`, operationId: "Domains_Update" },
  { method: "PUT", path: `${DOMAINS}/{domainName}`, operationId: "Domains_CreateOrUpdate" },
  { method: "GET", path: OWNERSHIP, operationId: "Domains_ListOwnershipIdentifiers" },
  { method: "DELETE", path: `${OWNERSHIP}/{name}`, operationId: "Domains_DeleteOwnershipIdentifier" },
  { method: "GET", path: `${OWNERSHIP}/{name}`, operationId: "Domains_GetOwnershipIdentifier" },
  { method: "PATCH", path: `${OWNERSHIP}/{name}`, operationId: "Domains_UpdateOwnershipIdentifier" },
  { method: "PUT", path: `${OWNERSHIP}/{name}`, operationId: "Domains_CreateOrUpdateOwnershipIdentifier" },
  { method: "POST", path: `${DOMAINS}/{domainName}/renew`, operationId: "Domains_Renew" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Postal address used for domain contacts. */
export interface Address {
  readonly address1?: string;
  readonly address2?: string;
  readonly city?: string;
  readonly country?: string;
  readonly postalCode?: string;
  readonly state?: string;
}

/** Contact information for domain registration. */
export interface Contact {
  readonly addressMailing?: Address;
  readonly email?: string;
  readonly fax?: string;
  readonly jobTitle?: string;
  readonly nameFirst?: string;
  readonly nameLast?: string;
  readonly nameMiddle?: string;
  readonly organization?: string;
  readonly phone?: string;
}

/** Domain purchase consent, representing the accepted legal agreements. */
export interface DomainPurchaseConsent {
  readonly agreedAt?: string;
  readonly agreedBy?: string;
  readonly agreementKeys?: readonly string[];
}

/** Details of a hostname derived from a domain. */
export interface HostName {
  readonly azureResourceName?: string;
  readonly azureResourceType?: string;
  readonly customHostNameDnsRecordType?: string;
  readonly hostNameType?: string;
  readonly name?: string;
  readonly siteNames?: readonly string[];
}

/** Domain resource specific properties. */
export interface DomainProperties {
  readonly authCode?: string;
  readonly autoRenew?: boolean;
  readonly consent?: DomainPurchaseConsent;
  readonly contactAdmin?: Contact;
  readonly contactBilling?: Contact;
  readonly contactRegistrant?: Contact;
  readonly contactTech?: Contact;
  readonly createdTime?: string;
  readonly dnsType?: string;
  readonly dnsZoneId?: string;
  readonly domainNotRenewableReasons?: readonly string[];
  readonly expirationTime?: string;
  readonly lastRenewedTime?: string;
  readonly managedHostNames?: readonly HostName[];
  readonly nameServers?: readonly string[];
  readonly privacy?: boolean;
  readonly provisioningState?: string;
  readonly readyForDnsRecordManagement?: boolean;
  readonly registrationStatus?: string;
  readonly targetDnsType?: string;
}

/** Information about a domain. */
export interface Domain {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: DomainProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Collection of domains. */
export interface DomainCollection {
  readonly nextLink?: string;
  readonly value: readonly Domain[];
}

/** ARM resource for a domain patch request. */
export interface DomainPatchResource {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly properties?: DomainProperties;
  readonly type?: string;
}

/** Domain availability check result. */
export interface DomainAvailabilityCheckResult {
  readonly available?: boolean;
  readonly domainType?: string;
  readonly name?: string;
}

/** Single sign-on request information for domain management. */
export interface DomainControlCenterSsoRequest {
  readonly postParameterKey?: string;
  readonly postParameterValue?: string;
  readonly url?: string;
}

/** Domain recommendation search parameters. */
export interface DomainRecommendationSearchParameters {
  readonly keywords?: string;
  readonly maxDomainRecommendations?: number;
}

/** Identifies an object by name. */
export interface NameIdentifier {
  readonly name?: string;
}

/** Collection of domain name identifiers. */
export interface NameIdentifierCollection {
  readonly nextLink?: string;
  readonly value: readonly NameIdentifier[];
}

/** Domain ownership identifier. */
export interface DomainOwnershipIdentifier {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly properties?: { readonly ownershipId?: string };
  readonly type?: string;
}

/** Collection of domain ownership identifiers. */
export interface DomainOwnershipIdentifierCollection {
  readonly nextLink?: string;
  readonly value: readonly DomainOwnershipIdentifier[];
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link DomainsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-04-01`. */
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
const DEFAULT_API_VERSION = "2015-04-01";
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
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure App Service Domains API.
 *
 * @example
 * const client = new DomainsClient({ token: process.env.AZURE_TOKEN });
 * const domains = await client.listDomains(subscriptionId);
 */
export class DomainsClient {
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

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/checkDomainAvailability`. */
  async checkAvailability(
    subscriptionId: string,
    body: NameIdentifier,
    options: RequestOptions = {}
  ): Promise<DomainAvailabilityCheckResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/checkDomainAvailability",
      { subscriptionId }
    );
    return this.send<DomainAvailabilityCheckResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/domains`. */
  async listDomains(subscriptionId: string, options: RequestOptions = {}): Promise<DomainCollection> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/domains", {
      subscriptionId,
    });
    return this.send<DomainCollection>("GET", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/generateSsoRequest`. */
  async getControlCenterSsoRequest(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<DomainControlCenterSsoRequest> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/generateSsoRequest",
      { subscriptionId }
    );
    return this.send<DomainControlCenterSsoRequest>("POST", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/listDomainRecommendations`. */
  async listRecommendations(
    subscriptionId: string,
    body: DomainRecommendationSearchParameters,
    options: RequestOptions = {}
  ): Promise<NameIdentifierCollection> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/listDomainRecommendations",
      { subscriptionId }
    );
    return this.send<NameIdentifierCollection>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains`. */
  async listDomainsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<DomainCollection> {
    const path = fillPath(DOMAINS, { subscriptionId, resourceGroupName });
    return this.send<DomainCollection>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../domains/{domainName}` - deletes a domain. */
  async deleteDomain(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    params: { forceHardDeleteDomain?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${DOMAINS}/{domainName}`, { subscriptionId, resourceGroupName, domainName });
    await this.sendRaw("DELETE", path, {
      query: { forceHardDeleteDomain: params.forceHardDeleteDomain },
      signal: options.signal,
    });
  }

  /** `GET .../domains/{domainName}` - gets a domain. */
  async getDomain(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options: RequestOptions = {}
  ): Promise<Domain> {
    const path = fillPath(`${DOMAINS}/{domainName}`, { subscriptionId, resourceGroupName, domainName });
    return this.send<Domain>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../domains/{domainName}` - creates or updates a domain. */
  async updateDomain(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: DomainPatchResource,
    options: RequestOptions = {}
  ): Promise<Domain> {
    const path = fillPath(`${DOMAINS}/{domainName}`, { subscriptionId, resourceGroupName, domainName });
    return this.send<Domain>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../domains/{domainName}` - creates or updates a domain. */
  async createOrUpdateDomain(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    body: Domain,
    options: RequestOptions = {}
  ): Promise<Domain> {
    const path = fillPath(`${DOMAINS}/{domainName}`, { subscriptionId, resourceGroupName, domainName });
    return this.send<Domain>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../domains/{domainName}/domainOwnershipIdentifiers`. */
  async listOwnershipIdentifiers(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifierCollection> {
    const path = fillPath(OWNERSHIP, { subscriptionId, resourceGroupName, domainName });
    return this.send<DomainOwnershipIdentifierCollection>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../domainOwnershipIdentifiers/{name}`. */
  async deleteOwnershipIdentifier(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${OWNERSHIP}/{name}`, { subscriptionId, resourceGroupName, domainName, name });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../domainOwnershipIdentifiers/{name}`. */
  async getOwnershipIdentifier(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifier> {
    const path = fillPath(`${OWNERSHIP}/{name}`, { subscriptionId, resourceGroupName, domainName, name });
    return this.send<DomainOwnershipIdentifier>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../domainOwnershipIdentifiers/{name}`. */
  async updateOwnershipIdentifier(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    name: string,
    body: DomainOwnershipIdentifier,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifier> {
    const path = fillPath(`${OWNERSHIP}/{name}`, { subscriptionId, resourceGroupName, domainName, name });
    return this.send<DomainOwnershipIdentifier>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../domainOwnershipIdentifiers/{name}`. */
  async createOrUpdateOwnershipIdentifier(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    name: string,
    body: DomainOwnershipIdentifier,
    options: RequestOptions = {}
  ): Promise<DomainOwnershipIdentifier> {
    const path = fillPath(`${OWNERSHIP}/{name}`, { subscriptionId, resourceGroupName, domainName, name });
    return this.send<DomainOwnershipIdentifier>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../domains/{domainName}/renew` - renews a domain. */
  async renewDomain(
    subscriptionId: string,
    resourceGroupName: string,
    domainName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${DOMAINS}/{domainName}/renew`, { subscriptionId, resourceGroupName, domainName });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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

/** Convenience factory mirroring `new DomainsClient(options)`. */
export function createClient(options: ClientOptions = {}): DomainsClient {
  return new DomainsClient(options);
}
