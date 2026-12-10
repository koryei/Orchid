/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Security
 * Groups API (api-version 2018-12-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export const API_VERSION = "2018-12-01";
export const DEFAULT_BASE_URL = "https://management.azure.com";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export interface ClientOptions extends RequestOptions {
  subscriptionId: string;
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string | (() => string | Promise<string>);
  fetch?: FetchLike;
}

export interface ApplicationSecurityGroupPropertiesFormat {
  provisioningState?: string;
  resourceGuid?: string;
}

export interface ApplicationSecurityGroup {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  etag?: string;
  properties?: ApplicationSecurityGroupPropertiesFormat;
}

export interface ApplicationSecurityGroupListResult {
  value?: ApplicationSecurityGroup[];
  nextLink?: string;
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

const SUBSCRIPTION_ALL =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups";
const RESOURCE_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups";
const RESOURCE_ITEM = `${RESOURCE_COLLECTION}/{applicationSecurityGroupName}`;

export const SDK_ENDPOINTS: EndpointDescriptor[] = [
  { method: "GET", path: SUBSCRIPTION_ALL, operationId: "ApplicationSecurityGroups_ListAll" },
  { method: "GET", path: RESOURCE_COLLECTION, operationId: "ApplicationSecurityGroups_List" },
  { method: "GET", path: RESOURCE_ITEM, operationId: "ApplicationSecurityGroups_Get" },
  { method: "PUT", path: RESOURCE_ITEM, operationId: "ApplicationSecurityGroups_CreateOrUpdate" },
  { method: "PATCH", path: RESOURCE_ITEM, operationId: "ApplicationSecurityGroups_UpdateTags" },
  { method: "DELETE", path: RESOURCE_ITEM, operationId: "ApplicationSecurityGroups_Delete" },
];

export class ApiError extends Error {
  readonly status: number;
  readonly body: string;
  readonly requestId: string | undefined;

  constructor(status: number, body: string, requestId?: string) {
    super(
      `Azure Network API request failed with status ${status}` +
        `${requestId ? ` (request-id ${requestId})` : ""}: ${body}`
    );
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.requestId = requestId;
  }
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

async function readJson<T>(response: Response): Promise<T> {
  const requestId = response.headers.get("x-ms-request-id") ?? undefined;
  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(response.status, body, requestId);
  }
  if (response.status === 204 || response.status === 205) {
    return undefined as unknown as T;
  }
  const text = await response.text();
  if (!text) {
    return undefined as unknown as T;
  }
  return JSON.parse(text) as T;
}

interface SendOptions extends RequestOptions {
  query?: Record<string, string | undefined>;
  body?: unknown;
}

export class ApplicationSecurityGroupClient {
  readonly subscriptionId: string;
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | (() => string | Promise<string>) | undefined;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: Record<string, string>;
  private readonly defaultSignal: AbortSignal | undefined;

  constructor(options: ClientOptions) {
    if (!options.subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    this.subscriptionId = options.subscriptionId;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.fetchImpl =
      options.fetch ?? ((input: string, init?: RequestInit): Promise<Response> => fetch(input, init));
    this.defaultHeaders = options.headers ?? {};
    this.defaultSignal = options.signal;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken === undefined) {
      return undefined;
    }
    return typeof this.accessToken === "string" ? this.accessToken : this.accessToken();
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    params: Record<string, string>,
    options: SendOptions = {}
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${fillPath(pathTemplate, params)}`);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, value);
      }
    }

    const headers: Record<string, string> = {
      accept: "application/json",
      ...this.defaultHeaders,
      ...options.headers,
    };
    if (options.body !== undefined) {
      headers["content-type"] = "application/json";
    }
    const token = await this.resolveToken();
    if (token) {
      headers["authorization"] = `Bearer ${token}`;
    }

    const init: RequestInit = { method, headers };
    if (options.body !== undefined) {
      init.body = JSON.stringify(options.body);
    }
    const signal = options.signal ?? this.defaultSignal;
    if (signal) {
      init.signal = signal;
    }

    const response = await this.fetchImpl(url.toString(), init);
    return readJson<T>(response);
  }

  listAll(options: RequestOptions = {}): Promise<ApplicationSecurityGroupListResult> {
    return this.send<ApplicationSecurityGroupListResult>(
      "GET",
      SUBSCRIPTION_ALL,
      { subscriptionId: this.subscriptionId },
      options
    );
  }

  list(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroupListResult> {
    return this.send<ApplicationSecurityGroupListResult>(
      "GET",
      RESOURCE_COLLECTION,
      { subscriptionId: this.subscriptionId, resourceGroupName },
      options
    );
  }

  get(
    resourceGroupName: string,
    applicationSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    return this.send<ApplicationSecurityGroup>("GET", RESOURCE_ITEM, {
      subscriptionId: this.subscriptionId,
      resourceGroupName,
      applicationSecurityGroupName,
    }, options);
  }

  createOrUpdate(
    resourceGroupName: string,
    applicationSecurityGroupName: string,
    body: ApplicationSecurityGroup,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    return this.send<ApplicationSecurityGroup>("PUT", RESOURCE_ITEM, {
      subscriptionId: this.subscriptionId,
      resourceGroupName,
      applicationSecurityGroupName,
    }, { ...options, body });
  }

  updateTags(
    resourceGroupName: string,
    applicationSecurityGroupName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    return this.send<ApplicationSecurityGroup>("PATCH", RESOURCE_ITEM, {
      subscriptionId: this.subscriptionId,
      resourceGroupName,
      applicationSecurityGroupName,
    }, { ...options, body });
  }

  async delete(
    resourceGroupName: string,
    applicationSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<void>("DELETE", RESOURCE_ITEM, {
      subscriptionId: this.subscriptionId,
      resourceGroupName,
      applicationSecurityGroupName,
    }, options);
  }
}
