/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Router API
 * (`apisguru-apis-azure.com-network-virtualrouter-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { peeringParams, routerParams } from "./methods.part";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROUTERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters";
const RG_ROUTERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters";
const ROUTER = `${RG_ROUTERS}/{virtualRouterName}`;
const PEERINGS = `${ROUTER}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ROUTERS, operationId: "VirtualRouters_List" },
  { method: "GET", path: RG_ROUTERS, operationId: "VirtualRouters_ListByResourceGroup" },
  { method: "DELETE", path: ROUTER, operationId: "VirtualRouters_Delete" },
  { method: "GET", path: ROUTER, operationId: "VirtualRouters_Get" },
  { method: "PATCH", path: ROUTER, operationId: "VirtualRouters_Update" },
  { method: "PUT", path: ROUTER, operationId: "VirtualRouters_CreateOrUpdate" },
  { method: "GET", path: PEERINGS, operationId: "VirtualRouterPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "VirtualRouterPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "VirtualRouterPeerings_Get" },
  { method: "PATCH", path: PEERING, operationId: "VirtualRouterPeerings_Update" },
  { method: "PUT", path: PEERING, operationId: "VirtualRouterPeerings_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to another Azure subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Tags object used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Current provisioning state of an Azure resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Virtual Router peering properties. */
export interface VirtualRouterPeeringProperties {
  readonly peerAsn?: number;
  readonly peerIp?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Virtual Router definition properties. */
export interface VirtualRouterPropertiesFormat {
  readonly hostedGateway?: SubResource;
  readonly hostedSubnet?: SubResource;
  readonly peerings?: readonly SubResource[];
  readonly provisioningState?: ProvisioningState;
  readonly virtualRouterAsn?: number;
  readonly virtualRouterIps?: readonly string[];
}

/** Common Azure resource envelope fields. */
export interface ResourceFields {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** VirtualRouter resource. */
export interface VirtualRouter extends ResourceFields {
  readonly etag?: string;
  readonly properties?: VirtualRouterPropertiesFormat;
}

/** Response for the ListVirtualRouters API call. */
export interface VirtualRouterListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualRouter[];
}

/** Virtual Router Peering resource. */
export interface VirtualRouterPeering extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VirtualRouterPeeringProperties;
  readonly type?: string;
}

/** Response for the ListVirtualRouterPeerings API call. */
export interface VirtualRouterPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualRouterPeering[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Azure API version, defaults to `2019-07-01`. */
  apiVersion?: string;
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

/** Per-call options accepted by every SDK method. */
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
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Network Virtual Router API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const routers = await client.virtualRoutersList({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** Expands `{param}` placeholders in an OpenAPI path template. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters` */
  virtualRoutersList(args: { subscriptionId: string } & RequestOptions): Promise<VirtualRouterListResult> {
    return this.send("GET", ROUTERS, { subscriptionId: args.subscriptionId }, {}, undefined, args);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters` */
  virtualRoutersListByResourceGroup(args: {
    subscriptionId: string;
    resourceGroupName: string;
  } & RequestOptions): Promise<VirtualRouterListResult> {
    return this.send(
      "GET",
      RG_ROUTERS,
      { subscriptionId: args.subscriptionId, resourceGroupName: args.resourceGroupName },
      {},
      undefined,
      args
    );
  }

  /** `DELETE .../virtualRouters/{virtualRouterName}` */
  virtualRoutersDelete(args: {
    subscriptionId: string;
    resourceGroupName: string;
    virtualRouterName: string;
  } & RequestOptions): Promise<void> {
    return this.send("DELETE", ROUTER, routerParams(args), {}, undefined, args);
  }

  /** `GET .../virtualRouters/{virtualRouterName}` */
  virtualRoutersGet(args: {
    subscriptionId: string;
    resourceGroupName: string;
    virtualRouterName: string;
    expand?: string;
  } & RequestOptions): Promise<VirtualRouter> {
    return this.send("GET", ROUTER, routerParams(args), { $expand: args.expand }, undefined, args);
  }

  /** `PATCH .../virtualRouters/{virtualRouterName}` */
  virtualRoutersUpdate(args: {
    subscriptionId: string;
    resourceGroupName: string;
    virtualRouterName: string;
    body: TagsObject;
  } & RequestOptions): Promise<VirtualRouter> {
    return this.send("PATCH", ROUTER, routerParams(args), {}, args.body, args);
  }

  /** `PUT .../virtualRouters/{virtualRouterName}` */
  virtualRoutersCreateOrUpdate(args: {
    subscriptionId: string;
    resourceGroupName: string;
    virtualRouterName: string;
    body: VirtualRouter;
  } & RequestOptions): Promise<VirtualRouter> {
    return this.send("PUT", ROUTER, routerParams(args), {}, args.body, args);
  }

  /** `GET .../virtualRouters/{virtualRouterName}/peerings` */
  virtualRouterPeeringsList(args: {
    subscriptionId: string;
    resourceGroupName: string;
    virtualRouterName: string;
  } & RequestOptions): Promise<VirtualRouterPeeringListResult> {
    return this.send("GET", PEERINGS, routerParams(args), {}, undefined, args);
  }

  /** `DELETE .../peerings/{peeringName}` */
  virtualRouterPeeringsDelete(args: {
    subscriptionId: string;
    resourceGroupName: string;
    virtualRouterName: string;
    peeringName: string;
  } & RequestOptions): Promise<void> {
    return this.send("DELETE", PEERING, peeringParams(args), {}, undefined, args);
  }

  /** `GET .../peerings/{peeringName}` */
  virtualRouterPeeringsGet(args: {
    subscriptionId: string;
    resourceGroupName: string;
    virtualRouterName: string;
    peeringName: string;
  } & RequestOptions): Promise<VirtualRouterPeering> {
    return this.send("GET", PEERING, peeringParams(args), {}, undefined, args);
  }

  /** `PATCH .../peerings/{peeringName}` */
  virtualRouterPeeringsUpdate(args: {
    subscriptionId: string;
    resourceGroupName: string;
    virtualRouterName: string;
    peeringName: string;
    body: VirtualRouterPeering;
  } & RequestOptions): Promise<VirtualRouterPeering> {
    return this.send("PATCH", PEERING, peeringParams(args), {}, args.body, args);
  }

  /** `PUT .../peerings/{peeringName}` */
  virtualRouterPeeringsCreateOrUpdate(args: {
    subscriptionId: string;
    resourceGroupName: string;
    virtualRouterName: string;
    peeringName: string;
    body: VirtualRouterPeering;
  } & RequestOptions): Promise<VirtualRouterPeering> {
    return this.send("PUT", PEERING, peeringParams(args), {}, args.body, args);
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (this.accessToken) {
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
