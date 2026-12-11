/**
 * Zero-dependency TypeScript SDK for the Azure Peering Management client
 * (`apisguru-apis-azure.com-peering-2019-07-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All untrusted input (path parameters, query values, headers, JSON bodies)
 * passes through the hardening helpers at the bottom of this file.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Peering/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability",
    operationId: "CheckServiceProviderAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings",
    operationId: "LegacyPeerings_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns",
    operationId: "PeerAsns_ListBySubscription",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
    operationId: "PeerAsns_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
    operationId: "PeerAsns_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
    operationId: "PeerAsns_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations",
    operationId: "PeeringLocations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceLocations",
    operationId: "PeeringServiceLocations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServiceProviders",
    operationId: "PeeringServiceProviders_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringServices",
    operationId: "PeeringServices_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
    operationId: "Peerings_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices",
    operationId: "PeeringServices_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
    operationId: "PeeringServices_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
    operationId: "PeeringServices_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
    operationId: "PeeringServices_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}",
    operationId: "PeeringServices_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes",
    operationId: "Prefixes_ListByPeeringService",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
    operationId: "PeeringServicePrefixes_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
    operationId: "PeeringServicePrefixes_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peeringServices/{peeringServiceName}/prefixes/{prefixName}",
    operationId: "PeeringServicePrefixes_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
    operationId: "Peerings_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "Peerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "Peerings_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "Peerings_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "Peerings_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** A paginated ARM list envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** The kind of a peering. */
export type PeeringKind = "Direct" | "Exchange";

/** The kind of peering supported at a peering location. */
export type PeeringLocationKind = "Direct" | "Exchange";

/** The ARM resource base shape. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Contact information of the peer. */
export interface ContactInfo {
  readonly emails?: readonly string[];
  readonly phone?: readonly string[];
}

/** Properties that define a peer's ASN. */
export interface PeerAsnProperties {
  readonly peerAsn?: number;
  readonly peerContactInfo?: ContactInfo;
  readonly peerName?: string;
  readonly validationState?: "None" | "Pending" | "Approved" | "Failed";
}

/** The essential information related to the peer's ASN. */
export interface PeerAsn extends Resource {
  readonly properties?: PeerAsnProperties;
}

/** The resource tags request body. */
export interface ResourceTags {
  readonly tags?: Record<string, string>;
}

/** The SKU that defines the tier and kind of the peering. */
export interface PeeringSku {
  readonly family?: "Direct" | "Exchange";
  readonly name?: "Basic_Exchange_Free" | "Basic_Direct_Free" | "Premium_Direct_Free" | "Premium_Exchange_Metered";
  readonly size?: "Free" | "Metered" | "Unlimited";
  readonly tier?: "Basic" | "Premium";
}

/** Peering is a logical representation of connections to the Microsoft Cloud Edge. */
export interface Peering extends Resource {
  readonly kind?: PeeringKind;
  readonly location?: string;
  readonly properties?: JsonObject;
  readonly sku?: PeeringSku;
  readonly tags?: Record<string, string>;
}

/** Peering Service resource. */
export interface PeeringService extends Resource {
  readonly location?: string;
  readonly properties?: JsonObject;
  readonly tags?: Record<string, string>;
}

/** Peering service prefix resource. */
export interface PeeringServicePrefix extends Resource {
  readonly properties?: JsonObject;
}

/** Input for the service-provider availability check. */
export interface CheckServiceProviderAvailabilityInput {
  readonly peeringServiceLocation?: string;
  readonly peeringServiceProvider?: string;
}

/** Result of the service-provider availability check. */
export type CheckServiceProviderAvailabilityResult = "Available" | "UnAvailable";

/** The error response that indicates why an operation has failed. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link PeeringClient}. */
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
  readonly signal?: AbortSignal;
}

/** Path parameters identifying an ARM subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Path parameters identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Path parameters identifying a peer ASN. */
export interface PeerAsnParams extends SubscriptionParams {
  readonly peerAsnName: string;
}

/** Path parameters identifying a peering service. */
export interface PeeringServiceParams extends ResourceGroupParams {
  readonly peeringServiceName: string;
}

/** Path parameters identifying a peering service prefix. */
export interface PrefixParams extends PeeringServiceParams {
  readonly prefixName: string;
}

/** Path parameters identifying a peering. */
export interface PeeringParams extends ResourceGroupParams {
  readonly peeringName: string;
}

/** Request body wrapper used by create/update operations. */
export interface BodyParams<T> {
  readonly body: T;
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

/** Maximum length accepted for a path parameter, query value or auth token. */
const MAX_TOKEN_LENGTH = 8_192;

/** Maximum nesting depth accepted in a JSON request body. */
const MAX_JSON_DEPTH = 8;

/** Maximum number of nodes accepted in a JSON request body. */
const MAX_JSON_NODES = 5_000;

/** Maximum serialized request body size in bytes. */
const MAX_BODY_BYTES = 1_000_000;

/** Placeholder used when a secret is scrubbed from a diagnostic message. */
const REDACTED = "[REDACTED]";

/** Object keys that would pollute prototypes when merged or parsed. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Path parameter shapes that enable traversal, encoding tricks or redirection. */
const FORBIDDEN_SEGMENT: readonly RegExp[] = [
  /\.\./,
  /%2e/i,
  /%2f/i,
  /%5c/i,
  /%00/i,
  /[\u0000-\u001f\u007f]/,
  /^~/,
  /[?#]/,
];

/** Header/query values must never carry control characters (CRLF injection). */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Remove credentials from a diagnostic string so tokens never reach logs,
 * error messages or MCP tool results.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[^\s,;"']+/gi, `Bearer ${REDACTED}`)
    .replace(/eyJ[A-Za-z0-9._-]{8,}/g, REDACTED)
    .replace(/((?:access_token|refresh_token|id_token|sig|signature|token|code|key|secret|password)=)[^&\s"']+/gi, `$1${REDACTED}`);
}

/** Throw when a JSON value is too deep, too large or carries a polluting key. */
export function assertSafeJson(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("Request body rejected: too many JSON nodes");
    }
    if (current.depth > MAX_JSON_DEPTH) {
      throw new Error("Request body rejected: JSON nesting too deep");
    }
    const node = current.node;
    if (typeof node === "string" && node.length > MAX_TOKEN_LENGTH) {
      throw new Error("Request body rejected: oversized string value");
    }
    if (Array.isArray(node)) {
      for (const entry of node) {
        stack.push({ node: entry, depth: current.depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const key of Object.keys(node as JsonObject)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Request body rejected: forbidden key ${key}`);
        }
        stack.push({ node: (node as JsonObject)[key], depth: current.depth + 1 });
      }
    }
  }
  const size = JSON.stringify(value)?.length ?? 0;
  if (size > MAX_BODY_BYTES) {
    throw new Error("Request body rejected: payload too large");
  }
}

/** Validate a header value against CRLF and control-character injection. */
export function sanitizeHeaderValue(value: string): string {
  if (value.length > MAX_TOKEN_LENGTH) {
    throw new Error("Invalid header value: too long");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate a query-string value against control-character injection. */
export function sanitizeQueryValue(value: string): string {
  if (value.length > MAX_TOKEN_LENGTH) {
    throw new Error("Invalid query value: too long");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid query value: control characters are not allowed");
  }
  return value;
}

/** Validate and percent-encode one path parameter. */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_TOKEN_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (FORBIDDEN_SEGMENT.some((pattern) => pattern.test(value))) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01-preview";
const RP = "/providers/Microsoft.Peering";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function subscriptionPath(subscriptionId: string): string {
  return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
}

function resourceGroupPath(subscriptionId: string, resourceGroupName: string): string {
  return `${subscriptionPath(subscriptionId)}/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}`;
}

function peeringServicePath(params: PeeringServiceParams): string {
  return `${resourceGroupPath(params.subscriptionId, params.resourceGroupName)}${RP}/peeringServices/${encodeSegment(
    params.peeringServiceName,
    "peeringServiceName"
  )}`;
}

/**
 * Typed client for the Azure Peering Management API.
 *
 * @example
 * const client = new PeeringClient({ accessToken: token });
 * const operations = await client.operationsList();
 */
export class PeeringClient {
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

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The path is always treated as a relative reference: an absolute URL,
   * a protocol-relative `//host` path or a backslash variant can never
   * change the origin of the request (SSRF/origin-override defence).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(path) || path.startsWith("//") || path.includes("\\")) {
      throw new Error("Invalid endpoint path: absolute URLs are not allowed");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeQueryValue(key), sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Peering/operations` — list available peering operations. */
  async operationsList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request<ListResult<JsonObject>>(
      "GET",
      `${RP}/operations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `POST /subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability`
   * — checks if the peering service provider is present near the customer's location.
   */
  async checkServiceProviderAvailability(
    params: SubscriptionParams & BodyParams<CheckServiceProviderAvailabilityInput>,
    options: RequestOptions = {}
  ): Promise<CheckServiceProviderAvailabilityResult> {
    return this.request<CheckServiceProviderAvailabilityResult>(
      "POST",
      `${subscriptionPath(params.subscriptionId)}${RP}/CheckServiceProviderAvailability`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../legacyPeerings` — list legacy peerings matching the kind and location. */
  async legacyPeeringsList(
    params: SubscriptionParams & { peeringLocation: string; kind: PeeringKind },
    options: RequestOptions = {}
  ): Promise<ListResult<Peering>> {
    return this.request<ListResult<Peering>>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}${RP}/legacyPeerings`,
      {
        peeringLocation: params.peeringLocation,
        kind: params.kind,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  /** `GET .../peerAsns` — list all peer ASNs under the subscription. */
  async peerAsnsListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<PeerAsn>> {
    return this.request<ListResult<PeerAsn>>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}${RP}/peerAsns`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../peerAsns/{peerAsnName}` — delete a peer ASN. */
  async peerAsnsDelete(params: PeerAsnParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      `${subscriptionPath(params.subscriptionId)}${RP}/peerAsns/${encodeSegment(params.peerAsnName, "peerAsnName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peerAsns/{peerAsnName}` — get a peer ASN. */
  async peerAsnsGet(params: PeerAsnParams, options: RequestOptions = {}): Promise<PeerAsn> {
    return this.request<PeerAsn>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}${RP}/peerAsns/${encodeSegment(params.peerAsnName, "peerAsnName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../peerAsns/{peerAsnName}` — create or update a peer ASN. */
  async peerAsnsCreateOrUpdate(
    params: PeerAsnParams & BodyParams<PeerAsn>,
    options: RequestOptions = {}
  ): Promise<PeerAsn> {
    return this.request<PeerAsn>(
      "PUT",
      `${subscriptionPath(params.subscriptionId)}${RP}/peerAsns/${encodeSegment(params.peerAsnName, "peerAsnName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../peeringLocations` — list peering locations for the kind of peering. */
  async peeringLocationsList(
    params: SubscriptionParams & { kind: PeeringLocationKind },
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request<ListResult<JsonObject>>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}${RP}/peeringLocations`,
      { kind: params.kind, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peeringServiceLocations` — list peering service locations. */
  async peeringServiceLocationsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request<ListResult<JsonObject>>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}${RP}/peeringServiceLocations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peeringServiceProviders` — list peering service providers. */
  async peeringServiceProvidersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.request<ListResult<JsonObject>>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}${RP}/peeringServiceProviders`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peeringServices` — list peering services under the subscription. */
  async peeringServicesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<PeeringService>> {
    return this.request<ListResult<PeeringService>>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}${RP}/peeringServices`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peerings` — list peerings under the subscription. */
  async peeringsListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Peering>> {
    return this.request<ListResult<Peering>>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}${RP}/peerings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../peeringServices` — list by resource group. */
  async peeringServicesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListResult<PeeringService>> {
    return this.request<ListResult<PeeringService>>(
      "GET",
      `${resourceGroupPath(params.subscriptionId, params.resourceGroupName)}${RP}/peeringServices`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../peeringServices/{peeringServiceName}` — delete a peering service. */
  async peeringServicesDelete(params: PeeringServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      peeringServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peeringServices/{peeringServiceName}` — get a peering service. */
  async peeringServicesGet(params: PeeringServiceParams, options: RequestOptions = {}): Promise<PeeringService> {
    return this.request<PeeringService>(
      "GET",
      peeringServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../peeringServices/{peeringServiceName}` — update peering service tags. */
  async peeringServicesUpdate(
    params: PeeringServiceParams & BodyParams<ResourceTags>,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    return this.request<PeeringService>(
      "PATCH",
      peeringServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../peeringServices/{peeringServiceName}` — create or update a peering service. */
  async peeringServicesCreateOrUpdate(
    params: PeeringServiceParams & BodyParams<PeeringService>,
    options: RequestOptions = {}
  ): Promise<PeeringService> {
    return this.request<PeeringService>(
      "PUT",
      peeringServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../peeringServices/{peeringServiceName}/prefixes` — list prefixes of a peering service. */
  async prefixesListByPeeringService(
    params: PeeringServiceParams,
    options: RequestOptions = {}
  ): Promise<ListResult<PeeringServicePrefix>> {
    return this.request<ListResult<PeeringServicePrefix>>(
      "GET",
      `${peeringServicePath(params)}/prefixes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../prefixes/{prefixName}` — delete a peering service prefix. */
  async peeringServicePrefixesDelete(params: PrefixParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      `${peeringServicePath(params)}/prefixes/${encodeSegment(params.prefixName, "prefixName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../prefixes/{prefixName}` — get a peering service prefix. */
  async peeringServicePrefixesGet(
    params: PrefixParams,
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefix> {
    return this.request<PeeringServicePrefix>(
      "GET",
      `${peeringServicePath(params)}/prefixes/${encodeSegment(params.prefixName, "prefixName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../prefixes/{prefixName}` — create or update a peering service prefix. */
  async peeringServicePrefixesCreateOrUpdate(
    params: PrefixParams & BodyParams<PeeringServicePrefix>,
    options: RequestOptions = {}
  ): Promise<PeeringServicePrefix> {
    return this.request<PeeringServicePrefix>(
      "PUT",
      `${peeringServicePath(params)}/prefixes/${encodeSegment(params.prefixName, "prefixName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../peerings` — list peerings in a resource group. */
  async peeringsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ListResult<Peering>> {
    return this.request<ListResult<Peering>>(
      "GET",
      `${resourceGroupPath(params.subscriptionId, params.resourceGroupName)}${RP}/peerings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../peerings/{peeringName}` — delete a peering. */
  async peeringsDelete(params: PeeringParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      `${resourceGroupPath(params.subscriptionId, params.resourceGroupName)}${RP}/peerings/${encodeSegment(
        params.peeringName,
        "peeringName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../peerings/{peeringName}` — get a peering. */
  async peeringsGet(params: PeeringParams, options: RequestOptions = {}): Promise<Peering> {
    return this.request<Peering>(
      "GET",
      `${resourceGroupPath(params.subscriptionId, params.resourceGroupName)}${RP}/peerings/${encodeSegment(
        params.peeringName,
        "peeringName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../peerings/{peeringName}` — update peering tags. */
  async peeringsUpdate(
    params: PeeringParams & BodyParams<ResourceTags>,
    options: RequestOptions = {}
  ): Promise<Peering> {
    return this.request<Peering>(
      "PATCH",
      `${resourceGroupPath(params.subscriptionId, params.resourceGroupName)}${RP}/peerings/${encodeSegment(
        params.peeringName,
        "peeringName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../peerings/{peeringName}` — create or update a peering. */
  async peeringsCreateOrUpdate(
    params: PeeringParams & BodyParams<Peering>,
    options: RequestOptions = {}
  ): Promise<Peering> {
    return this.request<Peering>(
      "PUT",
      `${resourceGroupPath(params.subscriptionId, params.resourceGroupName)}${RP}/peerings/${encodeSegment(
        params.peeringName,
        "peeringName"
      )}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafeJson(body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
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
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`),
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
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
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

/** Convenience factory mirroring `new PeeringClient(options)`. */
export function createClient(options: ClientOptions = {}): PeeringClient {
  return new PeeringClient(options);
}
