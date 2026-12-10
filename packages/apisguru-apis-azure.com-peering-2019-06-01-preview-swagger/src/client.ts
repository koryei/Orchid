/**
 * Zero-dependency TypeScript SDK for the Azure Peering Management API
 * (`apisguru-apis-azure.com-peering-2019-06-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Peering/operations", operationId: "operationsList" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings",
    operationId: "legacyPeeringsList",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns",
    operationId: "peerAsnsListBySubscription",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
    operationId: "peerAsnsDelete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
    operationId: "peerAsnsGet",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
    operationId: "peerAsnsCreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations",
    operationId: "peeringLocationsList",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
    operationId: "peeringsListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
    operationId: "peeringsListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "peeringsDelete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "peeringsGet",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "peeringsUpdate",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    operationId: "peeringsCreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload accepted by write operations. */
export type JsonObject = Record<string, unknown>;

/** The ARM resource class shared by every peering resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Contact information of a peer. */
export interface ContactInfo {
  readonly emails?: readonly string[];
  readonly phone?: readonly string[];
}

/** Properties that define a peer's ASN. */
export interface PeerAsnProperties {
  readonly peerAsn?: number;
  readonly peerContactInfo?: ContactInfo;
  readonly peerName?: string;
  readonly validationState?: string;
}

/** The essential information related to the peer's ASN. */
export interface PeerAsn extends Resource {
  readonly properties?: PeerAsnProperties;
}

/** Paginated list of peer ASNs. */
export interface PeerAsnListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeerAsn[];
}

/** The SKU that defines the tier and kind of a peering. */
export interface PeeringSku {
  readonly family?: string;
  readonly name?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Peering is a logical representation of connections to the Microsoft Cloud Edge. */
export interface Peering extends Resource {
  readonly kind?: string;
  readonly location?: string;
  readonly properties?: JsonObject;
  readonly sku?: PeeringSku;
  readonly tags?: Record<string, string>;
}

/** Paginated list of peerings. */
export interface PeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly Peering[];
}

/** Peering location where connectivity can be established. */
export interface PeeringLocation extends Resource {
  readonly kind?: string;
  readonly properties?: JsonObject;
}

/** Paginated list of peering locations. */
export interface PeeringLocationListResult {
  readonly nextLink?: string;
  readonly value?: readonly PeeringLocation[];
}

/** The peering API operation. */
export interface Operation {
  readonly display?: JsonObject;
  readonly isDataAction?: boolean;
  readonly name?: string;
}

/** Paginated list of peering API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The resource tags payload used by `PATCH` peering updates. */
export interface ResourceTags {
  readonly tags?: Record<string, string>;
}

/** The error response that indicates why an operation has failed. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription ID used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** ARM API version query value (default `2019-06-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2019-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value === "." || value === "..") {
    throw new Error(`Path traversal rejected: ${value}`);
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

/**
 * Typed client for the Azure Peering Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const locations = await client.peeringLocationsList({ kind: "Direct" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve `{subscriptionId}` from the argument or the client option. */
  private subscription(value: string | undefined): string {
    const resolved = value ?? this.subscriptionId;
    if (resolved === undefined || resolved.length === 0) {
      throw new Error("subscriptionId is required (pass it to the client or the call)");
    }
    return encodeSegment(resolved);
  }

  /** `GET /providers/Microsoft.Peering/operations` — list available peering operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Peering/operations", {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings` — list legacy peerings. */
  async legacyPeeringsList(
    params: { peeringLocation: string; kind: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/providers/Microsoft.Peering/legacyPeerings`;
    return this.request<PeeringListResult>(
      "GET",
      path,
      { peeringLocation: params.peeringLocation, kind: params.kind },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns` — list peer ASNs. */
  async peerAsnsListBySubscription(
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<PeerAsnListResult> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/providers/Microsoft.Peering/peerAsns`;
    return this.request<PeerAsnListResult>("GET", path, {}, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`. */
  async peerAsnsDelete(
    params: { peerAsnName: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/providers/Microsoft.Peering/peerAsns/${encodeSegment(params.peerAsnName)}`;
    await this.request<undefined>("DELETE", path, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`. */
  async peerAsnsGet(
    params: { peerAsnName: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<PeerAsn> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/providers/Microsoft.Peering/peerAsns/${encodeSegment(params.peerAsnName)}`;
    return this.request<PeerAsn>("GET", path, {}, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}`. */
  async peerAsnsCreateOrUpdate(
    params: { peerAsnName: string; body: PeerAsn; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<PeerAsn> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/providers/Microsoft.Peering/peerAsns/${encodeSegment(params.peerAsnName)}`;
    return this.request<PeerAsn>("PUT", path, {}, options, params.body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations` — list peering locations. */
  async peeringLocationsList(
    params: { kind: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<PeeringLocationListResult> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/providers/Microsoft.Peering/peeringLocations`;
    return this.request<PeeringLocationListResult>("GET", path, { kind: params.kind }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings` — list peerings in a subscription. */
  async peeringsListBySubscription(
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/providers/Microsoft.Peering/peerings`;
    return this.request<PeeringListResult>("GET", path, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings`. */
  async peeringsListByResourceGroup(
    params: { resourceGroupName: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<PeeringListResult> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/resourceGroups/${encodeSegment(params.resourceGroupName)}/providers/Microsoft.Peering/peerings`;
    return this.request<PeeringListResult>("GET", path, {}, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  async peeringsDelete(
    params: { resourceGroupName: string; peeringName: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/resourceGroups/${encodeSegment(params.resourceGroupName)}/providers/Microsoft.Peering/peerings/${encodeSegment(params.peeringName)}`;
    await this.request<undefined>("DELETE", path, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  async peeringsGet(
    params: { resourceGroupName: string; peeringName: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<Peering> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/resourceGroups/${encodeSegment(params.resourceGroupName)}/providers/Microsoft.Peering/peerings/${encodeSegment(params.peeringName)}`;
    return this.request<Peering>("GET", path, {}, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  async peeringsUpdate(
    params: { resourceGroupName: string; peeringName: string; body: ResourceTags; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<Peering> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/resourceGroups/${encodeSegment(params.resourceGroupName)}/providers/Microsoft.Peering/peerings/${encodeSegment(params.peeringName)}`;
    return this.request<Peering>("PATCH", path, {}, options, params.body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}`. */
  async peeringsCreateOrUpdate(
    params: { resourceGroupName: string; peeringName: string; body: Peering; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<Peering> {
    const path = `/subscriptions/${this.subscription(params.subscriptionId)}/resourceGroups/${encodeSegment(params.resourceGroupName)}/providers/Microsoft.Peering/peerings/${encodeSegment(params.peeringName)}`;
    return this.request<Peering>("PUT", path, {}, options, params.body);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
