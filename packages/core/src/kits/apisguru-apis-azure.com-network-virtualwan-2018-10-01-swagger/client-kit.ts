/**
 * Shared client engine of the Azure VirtualWAN SDK: the retrying ARM request
 * loop, the origin-locked URL builder and one generated operation method per
 * endpoint-table row. Uses only Web Standards (fetch, URL, Headers,
 * AbortController) through the shared consumption kit.
 */
import {
  ArmApiError,
  buildUrl as buildRequestUrl,
  expandPath,
  sendRequest,
  type KitFetch,
  type RequestEngineConfig,
} from "../../consumption-kit";
import { ROUTES, type EndpointSpec } from "./routes";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = KitFetch;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the ARM endpoint of the OpenAPI document. */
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

/** Default ARM endpoint of the VirtualWAN management API. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2018-10-01";

const WRITE_METHODS: ReadonlySet<string> = new Set(["PUT", "PATCH", "POST"]);

/** True when the verb carries a JSON request body. */
export function carriesBody(method: string): boolean {
  return WRITE_METHODS.has(method);
}

function routePart(route: string, index: number): string {
  return route.split("|")[index] ?? "";
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => ({
  method: routePart(route, 0),
  path: routePart(route, 1),
  operationId: routePart(route, 2),
}));

/** `P2sVpnGateways_List` becomes `p2sVpnGatewaysList`, the SDK method name. */
export function methodName(operationId: string): string {
  return `${operationId.slice(0, 1).toLowerCase()}${operationId.slice(1).replace(/_/g, "")}`;
}

/** One generated operation method: `(params, body?, options?)`. */
export type OperationMethod = (
  params: Record<string, unknown>,
  first?: unknown,
  second?: RequestOptions
) => Promise<unknown>;

/** Bag of generated operation methods. */
export type OperationSurface = Record<string, OperationMethod>;

function stringValues(params: Record<string, unknown>): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    values[key] =
      typeof value === "string"
        ? value
        : typeof value === "number" || typeof value === "boolean"
          ? String(value)
          : "";
  }
  return values;
}

/**
 * Builds the whole operation surface from the route table: body-carrying verbs
 * take `(params, body, options)`, the rest take `(params, options)`.
 */
export function createOperations(
  send: (
    method: string,
    path: string,
    params: Record<string, unknown>,
    body: unknown,
    options: RequestOptions
  ) => Promise<unknown>
): OperationSurface {
  const surface: OperationSurface = {};
  for (const route of ROUTES) {
    const method = routePart(route, 0);
    const template = routePart(route, 1);
    const operationId = routePart(route, 2);
    const sendsBody = carriesBody(method);
    surface[methodName(operationId)] = (
      params: Record<string, unknown>,
      first?: unknown,
      second?: RequestOptions
    ): Promise<unknown> => {
      const options = (sendsBody ? second : (first as RequestOptions | undefined)) ?? {};
      return send(
        method,
        expandPath(template, stringValues(params)),
        params,
        sendsBody ? first : undefined,
        options
      );
    };
  }
  return surface;
}

/** Typed client for the Azure VirtualWAN management API. */
export class OrchidClientCore {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly engine: RequestEngineConfig;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.engine = {
      baseUrl: this.baseUrl,
      headers: options.headers ?? {},
      accessToken: options.accessToken,
      timeoutMs: options.timeoutMs ?? 15_000,
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 50,
      fetchFn: options.fetch ?? globalThis.fetch,
    };
    Object.assign(
      this,
      createOperations((method, path, params, body, callOptions) =>
        this.send(method, path, params, body, callOptions)
      )
    );
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return buildRequestUrl(this.baseUrl, path, query);
  }

  /** Runs one operation through the shared ARM request engine. */
  send<T>(
    method: string,
    path: string,
    params: Record<string, unknown>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const version = typeof params.apiVersion === "string" ? params.apiVersion : this.apiVersion;
    return sendRequest<T>(this.engine, method, path, { "api-version": version }, body, options.signal);
  }
}

/** One generated method per OpenAPI operation, named after its operationId. */
export interface OperationMethods {
  p2sVpnGatewaysList: OperationMethod;
  virtualHubsList: OperationMethod;
  virtualWansList: OperationMethod;
  vpnGatewaysList: OperationMethod;
  vpnSitesList: OperationMethod;
  p2sVpnGatewaysListByResourceGroup: OperationMethod;
  p2sVpnGatewaysDelete: OperationMethod;
  p2sVpnGatewaysGet: OperationMethod;
  p2sVpnGatewaysUpdateTags: OperationMethod;
  p2sVpnGatewaysCreateOrUpdate: OperationMethod;
  p2sVpnGatewaysGenerateVpnProfile: OperationMethod;
  virtualHubsListByResourceGroup: OperationMethod;
  virtualHubsDelete: OperationMethod;
  virtualHubsGet: OperationMethod;
  virtualHubsUpdateTags: OperationMethod;
  virtualHubsCreateOrUpdate: OperationMethod;
  hubVirtualNetworkConnectionsList: OperationMethod;
  hubVirtualNetworkConnectionsGet: OperationMethod;
  virtualWansListByResourceGroup: OperationMethod;
  virtualWansDelete: OperationMethod;
  virtualWansGet: OperationMethod;
  virtualWansUpdateTags: OperationMethod;
  virtualWansCreateOrUpdate: OperationMethod;
  supportedSecurityProviders: OperationMethod;
  vpnSitesConfigurationDownload: OperationMethod;
  p2sVpnServerConfigurationsListByVirtualWan: OperationMethod;
  p2sVpnServerConfigurationsDelete: OperationMethod;
  p2sVpnServerConfigurationsGet: OperationMethod;
  p2sVpnServerConfigurationsCreateOrUpdate: OperationMethod;
  vpnGatewaysListByResourceGroup: OperationMethod;
  vpnGatewaysDelete: OperationMethod;
  vpnGatewaysGet: OperationMethod;
  vpnGatewaysUpdateTags: OperationMethod;
  vpnGatewaysCreateOrUpdate: OperationMethod;
  vpnConnectionsListByVpnGateway: OperationMethod;
  vpnConnectionsDelete: OperationMethod;
  vpnConnectionsGet: OperationMethod;
  vpnConnectionsCreateOrUpdate: OperationMethod;
  vpnSitesListByResourceGroup: OperationMethod;
  vpnSitesDelete: OperationMethod;
  vpnSitesGet: OperationMethod;
  vpnSitesUpdateTags: OperationMethod;
  vpnSitesCreateOrUpdate: OperationMethod;
}

/** Client type: the engine plus every generated operation method. */
export type OrchidClient = OrchidClientCore & OperationMethods;

/** Client constructor, typed with the generated operation surface. */
export const OrchidClient: new (options?: ClientOptions) => OrchidClient =
  OrchidClientCore as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export { ArmApiError as ApiError };

export type { EndpointSpec } from "./routes";
