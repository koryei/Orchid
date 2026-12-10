/**
 * Zero-dependency TypeScript SDK for the Azure Network service tags API
 * (Microsoft.Network, api-version 2019-08-01).
 *
 * Uses only Web Standards available in Node 18+/Bun/browsers:
 * fetch, URL, Headers and AbortController.
 */

export const DEFAULT_BASE_URL = "https://management.azure.com";

export const API_VERSION = "2019-08-01";

export interface ServiceTagInformationPropertiesFormat {
  addressPrefixes?: string[];
  changeNumber?: string;
  region?: string;
  systemService?: string;
}

export interface ServiceTagInformation {
  id?: string;
  name?: string;
  properties?: ServiceTagInformationPropertiesFormat;
}

export interface ServiceTagsListResult {
  changeNumber?: string;
  cloud?: string;
  id?: string;
  name?: string;
  type?: string;
  values?: ServiceTagInformation[];
}

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export const SDK_ENDPOINTS: SDKEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/serviceTags",
    operationId: "ServiceTags_List",
  },
];

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  fetch?: FetchLike;
  abortSignal?: AbortSignal;
}

export interface ListServiceTagsParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
  abortSignal?: AbortSignal;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string, message?: string) {
    super(message ?? `HTTP ${status}: ${body.slice(0, 200)}`);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

function encodeSegment(value: string, field: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError(`${field} must be a non-empty string`);
  }
  return encodeURIComponent(value);
}

export class ServiceTagsClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken?: string;
  private readonly fetchImpl: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
  }

  static listServiceTagsPath(subscriptionId: string, location: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.Network/locations/${encodeSegment(location, "location")}/serviceTags`;
  }

  private headers(): Headers {
    const headers = new Headers({ accept: "application/json" });
    if (this.accessToken) {
      headers.set("authorization", `Bearer ${this.accessToken}`);
    }
    return headers;
  }

  private async request(path: string, query: Record<string, string>, signal?: AbortSignal): Promise<Response> {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
    const init: RequestInit = { method: "GET", headers: this.headers() };
    if (signal) init.signal = signal;
    return this.fetchImpl(url.toString(), init);
  }

  private async readJson<T>(response: Response): Promise<T> {
    const text = await response.text();
    if (!response.ok) {
      throw new OrchidApiError(response.status, text);
    }
    return text.length === 0 ? ({} as T) : (JSON.parse(text) as T);
  }

  /** ServiceTags_List: gets a list of service tag information resources. */
  async listServiceTags(params: ListServiceTagsParams): Promise<ServiceTagsListResult> {
    const path = ServiceTagsClient.listServiceTagsPath(params.subscriptionId, params.location);
    const response = await this.request(path, { "api-version": params.apiVersion ?? this.apiVersion }, params.abortSignal);
    return this.readJson<ServiceTagsListResult>(response);
  }
}

export function createClient(options: ClientOptions = {}): ServiceTagsClient {
  return new ServiceTagsClient(options);
}
