/**
 * Zero-dependency TypeScript SDK for Azure API Management connectivity checks
 * (Microsoft.ApiManagement/preview-2023-03-13). Uses only Web Standards:
 * fetch, URL, Headers and AbortController.
 */

export interface OrchidRequestOptions {
  /** Per-request abort signal (composed with an internal timeout controller). */
  signal?: AbortSignal;
  /** Request timeout in milliseconds. Defaults to 30000. */
  timeoutMs?: number;
  /** Additional headers merged into the request. */
  headers?: Record<string, string>;
}

export interface ConnectivityCheckRequest {
  source?: {
    region?: string;
    resourceId?: string;
    serviceTag?: string;
  };
  destination?: {
    address?: string;
    port?: number;
  };
  protocol?: "tcp" | "http" | "https";
  protocolConfiguration?: {
    httpConfiguration?: {
      method?: string;
      path?: string;
      headers?: Record<string, string>;
      body?: string;
      validStatusCodes?: number[];
    };
  };
  preferredIpVersion?: "IPv4" | "IPv6";
}

export interface ConnectivityHop {
  type?: string;
  id?: string;
  address?: string;
  resourceId?: string;
  nextHopIds?: string[];
  issues?: ConnectivityIssue[];
}

export interface ConnectivityIssue {
  origin?: string;
  severity?: string;
  type?: string;
  context?: Array<Record<string, string>>;
}

export interface ConnectivityCheckResponse {
  hops?: ConnectivityHop[];
  connectionStatus?: string;
  avgLatencyInMs?: number;
  minLatencyInMs?: number;
  maxLatencyInMs?: number;
  probesSent?: number;
  probesFailed?: number;
}

/** Minimal fetch surface used by the SDK (Web Standard signature). */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface ApiManagementConfig {
  /** Azure management endpoint, e.g. https://management.azure.com */
  baseUrl?: string;
  /** OAuth2 bearer token (user_impersonation scope). */
  accessToken?: string;
  /** Management API version query value. */
  apiVersion?: string;
  /** Custom fetch implementation (defaults to the global fetch). */
  fetch?: FetchLike;
}

export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface RequestParams {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
}

export interface SdkResponse {
  status: number;
  headers: Headers;
  data: unknown;
}

const API_VERSION = "2023-03-01-preview";

const defaultFetch: FetchLike = (input, init) => fetch(input, init);

/** 100% of the operations declared by the OpenAPI document. */
export const SDK_ENDPOINTS: SdkEndpoint[] = [
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck",
    operationId: "PerformConnectivityCheckAsync",
  },
];

export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

function fillPath(template: string, params: Record<string, string> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params?.[name];
    if (value === undefined || value === "") {
      throw new Error(`missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly accessToken: string | undefined;
  private readonly fetchImpl: FetchLike;

  constructor(config: ApiManagementConfig = {}) {
    this.baseUrl = (config.baseUrl ?? "https://management.azure.com").replace(/\/+$/, "");
    this.accessToken = config.accessToken;
    this.apiVersion = config.apiVersion ?? API_VERSION;
    this.fetchImpl = config.fetch ?? defaultFetch;
  }

  /** Builds the absolute URL for an endpoint template. */
  buildUrl(template: string, params: RequestParams = {}): URL {
    const url = new URL(this.baseUrl + fillPath(template, params.pathParams));
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(params.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Low-level request executor shared by every generated method. */
  async request(
    method: string,
    template: string,
    params: RequestParams = {},
    options: OrchidRequestOptions = {}
  ): Promise<SdkResponse> {
    const url = this.buildUrl(template, params);
    const headers = new Headers({ accept: "application/json" });
    if (params.body !== undefined) headers.set("content-type", "application/json");
    if (this.accessToken) headers.set("authorization", `Bearer ${this.accessToken}`);
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 30000);
    const onAbort = () => controller.abort();
    if (options.signal?.aborted) controller.abort();
    else options.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const init: RequestInit = {
        method,
        headers,
        signal: controller.signal,
      };
      if (params.body !== undefined) init.body = JSON.stringify(params.body);
      const response = await this.fetchImpl(url.toString(), init);
      const text = await response.text();
      let data: unknown = undefined;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }
      if (!response.ok) {
        throw new ApiManagementError(`request failed with status ${response.status}`, response.status, data);
      }
      return { status: response.status, headers: response.headers, data };
    } finally {
      clearTimeout(timeout);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }

  /**
   * PerformConnectivityCheckAsync
   * POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck
   */
  async performConnectivityCheck(
    args: {
      subscriptionId: string;
      resourceGroupName: string;
      serviceName: string;
      body: ConnectivityCheckRequest;
    },
    options: OrchidRequestOptions = {}
  ): Promise<SdkResponse> {
    return this.request(
      "POST",
      SDK_ENDPOINTS[0]!.path,
      {
        pathParams: {
          subscriptionId: args.subscriptionId,
          resourceGroupName: args.resourceGroupName,
          serviceName: args.serviceName,
        },
        body: args.body,
      },
      options
    );
  }
}

export function createClient(config: ApiManagementConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
