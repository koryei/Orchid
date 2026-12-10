/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP addresses API
 * (`apisguru-apis-azure.com-network-publicipaddress-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const PROVIDER_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.Network/publicIPAddresses`;
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}`;
const LIST_ALL_PATH = PROVIDER_PATH;
const LIST_PATH = `${RESOURCE_GROUP_PATH}/providers/Microsoft.Network/publicIPAddresses`;
const ITEM_PATH = `${LIST_PATH}/{publicIpAddressName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_ALL_PATH, operationId: "PublicIPAddresses_ListAll" },
  { method: "GET", path: LIST_PATH, operationId: "PublicIPAddresses_List" },
  { method: "DELETE", path: ITEM_PATH, operationId: "PublicIPAddresses_Delete" },
  { method: "GET", path: ITEM_PATH, operationId: "PublicIPAddresses_Get" },
  { method: "PATCH", path: ITEM_PATH, operationId: "PublicIPAddresses_UpdateTags" },
  { method: "PUT", path: ITEM_PATH, operationId: "PublicIPAddresses_CreateOrUpdate" },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2018-01-01";

/** Server root of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Name of a public IP address SKU. */
export type PublicIPAddressSkuName = "Basic" | "Standard";

/** IP version of a public IP address. */
export type IpVersion = "IPv4" | "IPv6";

/** Allocation method of a public IP address. */
export type IpAllocationMethod = "Static" | "Dynamic";

/** Contains the IP tag associated with the public IP address. */
export interface IpTag {
  /** The IP tag type, for example `FirstPartyUsage`. */
  ipTagType?: string;
  /** Value of the IP tag, for example `SQL` or `Storage`. */
  tag?: string;
}

/** Reference to another Azure resource. */
export interface ResourceId {
  /** Resource ID. */
  id?: string;
}

/** FQDN of the DNS record associated with the public IP address. */
export interface PublicIPAddressDnsSettings {
  /** Domain name label concatenated with the regionalized DNS zone. */
  domainNameLabel?: string;
  /** Fully qualified domain name of the A DNS record. */
  fqdn?: string;
  /** User-visible fully qualified domain name for a PTR DNS record. */
  reverseFqdn?: string;
}

/** Properties of a public IP address. */
export interface PublicIPAddressPropertiesFormat {
  /** DNS settings of the public IP address. */
  dnsSettings?: PublicIPAddressDnsSettings;
  /** Idle timeout of the public IP address. */
  idleTimeoutInMinutes?: number;
  /** IP address associated with the resource. */
  ipAddress?: string;
  /** IP configuration currently bound to the public IP address. */
  ipConfiguration?: ResourceId;
  /** Tags associated with the public IP address. */
  ipTags?: IpTag[];
  /** Provisioning state: `Updating`, `Deleting` or `Failed`. */
  provisioningState?: string;
  /** IP version: `IPv4` or `IPv6`. */
  publicIPAddressVersion?: IpVersion;
  /** Allocation method: `Static` or `Dynamic`. */
  publicIPAllocationMethod?: IpAllocationMethod;
  /** Resource GUID of the public IP resource. */
  resourceGuid?: string;
}

/** SKU of a public IP address. */
export interface PublicIPAddressSku {
  /** Name of the public IP address SKU. */
  name?: PublicIPAddressSkuName;
}

/** Common Azure resource representation. */
export interface ResourceBase {
  /** Resource ID. */
  id?: string;
  /** Resource location. */
  location?: string;
  /** Resource name. */
  name?: string;
  /** Resource tags. */
  tags?: Record<string, string>;
  /** Resource type. */
  type?: string;
}

/** Public IP address resource. */
export interface PublicIPAddress extends ResourceBase {
  /** Unique read-only string changing whenever the resource is updated. */
  etag?: string;
  /** Public IP address properties. */
  properties?: PublicIPAddressPropertiesFormat;
  /** SKU of the public IP address. */
  sku?: PublicIPAddressSku;
  /** Availability zones the IP must be allocated from. */
  zones?: string[];
}

/** Response of the list public IP addresses operations. */
export interface PublicIPAddressListResult {
  /** URL to the next set of results. */
  nextLink?: string;
  /** Public IP addresses on this page. */
  value?: PublicIPAddress[];
}

/** Tags object accepted by patch operations. */
export interface TagsObject {
  /** Resource tags. */
  tags?: Record<string, string>;
}

/** Common request options forwarded to the transport. */
export interface RequestOptions {
  /** Client API version, defaults to {@link DEFAULT_API_VERSION}. */
  apiVersion?: string;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Parameters of subscription-wide operations. */
export interface SubscriptionParams extends RequestOptions {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
}

/** Parameters of resource-group scoped collection operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters of operations addressing a single public IP address. */
export interface PublicIpAddressParams extends ResourceGroupParams {
  /** The name of the public IP address. */
  publicIpAddressName: string;
}

/** Parameters of the get operation. */
export interface GetParams extends PublicIpAddressParams {
  /** Expands referenced resources. */
  $expand?: string;
}

/** Parameters of operations carrying a JSON request body. */
export interface BodyParams<TBody> extends PublicIpAddressParams {
  /** Request payload. */
  body: TBody;
}

/** Outcome of a long-running delete operation. */
export interface OperationOutcome {
  /** Final HTTP status returned by the service. */
  status: number;
  /** Terminal URL polled while the operation was in progress, when reported. */
  operationUrl?: string;
}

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
  /** Delay between long-running operation polls in milliseconds (default 1000). */
  pollIntervalMs?: number;
  /** Maximum long-running operation polls (default 20). */
  maxPollAttempts?: number;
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

interface HttpOutcome {
  readonly status: number;
  readonly body: unknown;
  readonly headers: Headers;
}

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_UNSAFE = /[/\\?#\s\u0000-\u001f\u007f]/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0 || PATH_UNSAFE.test(value) || value === "." || value === "..") {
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isListResult(value: unknown): value is PublicIPAddressListResult {
  if (!isRecord(value)) {
    return false;
  }
  if (value.value !== undefined && !Array.isArray(value.value)) {
    return false;
  }
  return value.nextLink === undefined || typeof value.nextLink === "string";
}

function asListResult(body: unknown): PublicIPAddressListResult {
  if (!isListResult(body)) {
    throw new ApiError("Malformed PublicIPAddressListResult response", 200, body);
  }
  return body;
}

function asPublicIpAddress(body: unknown): PublicIPAddress {
  if (!isRecord(body)) {
    throw new ApiError("Malformed PublicIPAddress response", 200, body);
  }
  return body as PublicIPAddress;
}

/**
 * Typed client for the Azure Network public IP addresses API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.publicIPAddressesListAll({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly pollIntervalMs: number;
  private readonly maxPollAttempts: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.pollIntervalMs = options.pollIntervalMs ?? 1_000;
    this.maxPollAttempts = options.maxPollAttempts ?? 20;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    let path = template;
    for (const [key, value] of Object.entries(pathParams)) {
      path = path.split(`{${key}}`).join(segment(value, key));
    }
    if (path.includes("{")) {
      throw new Error(`Unresolved path parameter in ${template}`);
    }
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` publicIPAddresses (ListAll) — all public IP addresses in a subscription. */
  async publicIPAddressesListAll(params: SubscriptionParams): Promise<PublicIPAddressListResult> {
    const url = this.buildUrl(LIST_ALL_PATH, { subscriptionId: params.subscriptionId }, this.query(params));
    const outcome = await this.request("GET", url, undefined, params.signal);
    return asListResult(outcome.body);
  }

  /** `GET` publicIPAddresses (List) — all public IP addresses in a resource group. */
  async publicIPAddressesList(params: ResourceGroupParams): Promise<PublicIPAddressListResult> {
    const url = this.buildUrl(
      LIST_PATH,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      this.query(params)
    );
    const outcome = await this.request("GET", url, undefined, params.signal);
    return asListResult(outcome.body);
  }

  /** `GET` publicIPAddresses/{name} — one public IP address. */
  async publicIPAddressesGet(params: GetParams): Promise<PublicIPAddress> {
    const url = this.buildUrl(ITEM_PATH, this.itemPath(params), {
      ...this.query(params),
      $expand: params.$expand,
    });
    const outcome = await this.request("GET", url, undefined, params.signal);
    return asPublicIpAddress(outcome.body);
  }

  /** `PUT` publicIPAddresses/{name} — create or update a public IP address. */
  async publicIPAddressesCreateOrUpdate(params: BodyParams<PublicIPAddress>): Promise<PublicIPAddress> {
    const url = this.buildUrl(ITEM_PATH, this.itemPath(params), this.query(params));
    const outcome = await this.request("PUT", url, params.body, params.signal);
    const final = await this.pollOperation(outcome, params.signal);
    return asPublicIpAddress(final.body);
  }

  /** `PATCH` publicIPAddresses/{name} — update public IP address tags. */
  async publicIPAddressesUpdateTags(params: BodyParams<TagsObject>): Promise<PublicIPAddress> {
    const url = this.buildUrl(ITEM_PATH, this.itemPath(params), this.query(params));
    const outcome = await this.request("PATCH", url, params.body, params.signal);
    const final = await this.pollOperation(outcome, params.signal);
    return asPublicIpAddress(final.body);
  }

  /** `DELETE` publicIPAddresses/{name} — delete a public IP address. */
  async publicIPAddressesDelete(params: PublicIpAddressParams): Promise<OperationOutcome> {
    const url = this.buildUrl(ITEM_PATH, this.itemPath(params), this.query(params));
    const outcome = await this.request("DELETE", url, undefined, params.signal);
    const final = await this.pollOperation(outcome, params.signal);
    return { status: final.status, operationUrl: final.headers.get("Location") ?? undefined };
  }

  private itemPath(params: PublicIpAddressParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      publicIpAddressName: params.publicIpAddressName,
    };
  }

  private query(params: RequestOptions): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? DEFAULT_API_VERSION };
  }

  private async request(
    method: string,
    url: URL,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<HttpOutcome> {
    for (let attempt = 0; ; attempt += 1) {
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
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        const outcome: HttpOutcome = { status: response.status, body: parsed, headers: response.headers };
        if (response.ok) {
          return outcome;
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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private async pollOperation(initial: HttpOutcome, signal: AbortSignal | undefined): Promise<HttpOutcome> {
    let outcome = initial;
    let location = outcome.headers.get("Azure-AsyncOperation") ?? outcome.headers.get("Location");
    let attempts = 0;
    while (outcome.status === 202 && location !== null && attempts < this.maxPollAttempts) {
      await sleep(this.pollIntervalMs);
      const nextUrl = this.sameOriginUrl(location);
      outcome = await this.request("GET", nextUrl, undefined, signal);
      location = outcome.headers.get("Azure-AsyncOperation") ?? outcome.headers.get("Location");
      attempts += 1;
    }
    return outcome;
  }

  private sameOriginUrl(location: string): URL {
    const next = new URL(location, this.baseUrl);
    const origin = new URL(this.baseUrl).origin;
    if (next.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (next.protocol !== "https:" && next.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${next.protocol}`);
    }
    return next;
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
