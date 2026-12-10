/**
 * Zero-dependency TypeScript SDK for Azure API Management ApiVersionSets
 * (api-version 2018-06-01-preview). Uses only Web Standards: fetch, URL,
 * Headers and AbortController.
 */

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export const SDK_ENDPOINTS: SDKEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets",
    operationId: "ApiVersionSet_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}",
    operationId: "ApiVersionSet_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}",
    operationId: "ApiVersionSet_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}",
    operationId: "ApiVersionSet_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}",
    operationId: "ApiVersionSet_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets/{versionSetId}",
    operationId: "ApiVersionSet_Delete",
  },
];

export interface ApiVersionSetContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: {
    displayName?: string;
    versioningScheme?: string;
    description?: string;
    versionHeaderName?: string;
    versionQueryName?: string;
    versionParameterName?: string;
  };
}

export interface ApiVersionSetCollection {
  value?: ApiVersionSetContract[];
  nextLink?: string;
}

export interface ApiVersionSetUpdateParameters {
  properties?: {
    description?: string;
    displayName?: string;
    versioningScheme?: string;
    versionHeaderName?: string;
    versionQueryName?: string;
    versionParameterName?: string;
  };
}

export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
    details?: { code?: string; message?: string; target?: string }[];
  };
}

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export interface OrchidApiManagementOptions {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  baseUrl?: string;
  apiVersion?: string;
  getToken?: () => string | Promise<string>;
  fetchImpl?: typeof fetch;
}

export class ApiVersionSetError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly payload: ErrorResponse | null;

  constructor(status: number, message: string, code?: string, payload?: ErrorResponse | null) {
    super(message);
    this.name = "ApiVersionSetError";
    this.status = status;
    this.code = code;
    this.payload = payload ?? null;
    Object.setPrototypeOf(this, ApiVersionSetError.prototype);
  }
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function appendQuery(url: URL, query: Record<string, string | number | boolean | undefined>): void {
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === "") continue;
    url.searchParams.set(key, String(value));
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function toErrorPayload(body: unknown): ErrorResponse | null {
  if (body && typeof body === "object") {
    return body as ErrorResponse;
  }
  return null;
}

export class ApiVersionSetsClient {
  private readonly subscriptionId: string;
  private readonly resourceGroupName: string;
  private readonly serviceName: string;
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly getToken: (() => string | Promise<string>) | undefined;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OrchidApiManagementOptions) {
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.getToken = options.getToken;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private collectionPath(): string {
    return SERVICE_PATH.replace("{subscriptionId}", encodeSegment(this.subscriptionId))
      .replace("{resourceGroupName}", encodeSegment(this.resourceGroupName))
      .replace("{serviceName}", encodeSegment(this.serviceName));
  }

  private itemPath(versionSetId: string): string {
    return `${this.collectionPath()}/${encodeSegment(versionSetId)}`;
  }

  private async send(
    method: string,
    path: string,
    init: {
      query?: Record<string, string | number | boolean | undefined>;
      body?: unknown;
      options?: RequestOptions;
      headers?: Record<string, string>;
    }
  ): Promise<{ response: Response; body: unknown }> {
    const url = new URL(path, this.baseUrl);
    appendQuery(url, { ...(init.query ?? {}), "api-version": this.apiVersion });

    const headers = new Headers({ Accept: "application/json" });
    headers.set("Content-Type", "application/json");
    if (this.getToken) {
      const token = await this.getToken();
      headers.set("Authorization", `Bearer ${token}`);
    }
    if (init.options?.headers) {
      for (const key of Object.keys(init.options.headers)) {
        const value = init.options.headers[key];
        if (value !== undefined) headers.set(key, value);
      }
    }
    if (init.headers) {
      for (const key of Object.keys(init.headers)) {
        const value = init.headers[key];
        if (value !== undefined) headers.set(key, value);
      }
    }

    const requestInit: RequestInit = { method, headers };
    if (init.options?.signal) requestInit.signal = init.options.signal;
    if (init.body !== undefined) requestInit.body = JSON.stringify(init.body);

    const response = await this.fetchImpl(url.toString(), requestInit);
    const body = method === "HEAD" ? null : await readBody(response);

    if (!response.ok) {
      const payload = toErrorPayload(body);
      const message = payload?.error?.message ?? `Request failed with status ${response.status}`;
      throw new ApiVersionSetError(response.status, message, payload?.error?.code, payload);
    }
    return { response, body };
  }

  listByService(
    params: { filter?: string; top?: number; skip?: number } = {},
    options?: RequestOptions
  ): Promise<ApiVersionSetCollection> {
    return this.send("GET", this.collectionPath(), {
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      options,
    }).then((result) => (result.body ?? {}) as ApiVersionSetCollection);
  }

  getEntityTag(versionSetId: string, options?: RequestOptions): Promise<string | null> {
    return this.send("HEAD", this.itemPath(versionSetId), { options }).then(
      (result) => result.response.headers.get("ETag") ?? result.response.headers.get("etag")
    );
  }

  get(versionSetId: string, options?: RequestOptions): Promise<ApiVersionSetContract> {
    return this.send("GET", this.itemPath(versionSetId), { options }).then(
      (result) => (result.body ?? {}) as ApiVersionSetContract
    );
  }

  createOrUpdate(
    versionSetId: string,
    body: ApiVersionSetContract,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<ApiVersionSetContract> {
    return this.send("PUT", this.itemPath(versionSetId), {
      body,
      options,
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
    }).then((result) => (result.body ?? {}) as ApiVersionSetContract);
  }

  update(
    versionSetId: string,
    body: ApiVersionSetUpdateParameters,
    ifMatch: string,
    options?: RequestOptions
  ): Promise<void> {
    return this.send("PATCH", this.itemPath(versionSetId), {
      body,
      options,
      headers: { "If-Match": ifMatch },
    }).then(() => undefined);
  }

  delete(versionSetId: string, ifMatch: string, options?: RequestOptions): Promise<void> {
    return this.send("DELETE", this.itemPath(versionSetId), {
      options,
      headers: { "If-Match": ifMatch },
    }).then(() => undefined);
  }
}

export function createApiVersionSetsClient(
  options: OrchidApiManagementOptions
): ApiVersionSetsClient {
  return new ApiVersionSetsClient(options);
}
