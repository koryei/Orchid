/**
 * Zero-dependency TypeScript SDK for the Cloud Identity-Aware Proxy API (v1).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  Brand,
  Empty,
  IapSettings,
  IdentityAwareProxyClient,
  ListBrandsResponse,
  ListIdentityAwareProxyClientsResponse,
  ListTunnelDestGroupsResponse,
  Policy,
  ResetIdentityAwareProxyClientSecretRequest,
  TestIamPermissionsResponse,
  TunnelDestGroup,
  ValidateIapAttributeExpressionResponse,
} from "./types";

/** Default API origin for the Cloud Identity-Aware Proxy API. */
export const DEFAULT_BASE_URL = "https://iap.googleapis.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Query parameters shared by every Google API operation. */
export interface GoogleCommonParams {
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. Identifies your project and provides API access and quota. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket, an arbitrary string of at most 40 characters. */
  quotaUser?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  upload_protocol?: string;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions extends GoogleCommonParams {
  /** Abort signal for the request. */
  signal?: AbortSignal;
  /** Extra headers merged into this request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
}

/** Options for updating a TunnelDestGroup. */
export interface UpdateTunnelDestGroupOptions extends RequestOptions {
  /** Field mask specifying which IAP settings to update. */
  updateMask?: string;
}

/** Options for updating IAP settings. */
export interface UpdateIapSettingsOptions extends RequestOptions {
  /** Field mask specifying which IAP settings should be updated. */
  updateMask?: string;
}

/** Options for validating a CEL attribute expression. */
export interface ValidateAttributeExpressionOptions extends RequestOptions {
  /** CEL expression to validate. */
  expression?: string;
}

/** Options for listing tunnel destination groups. */
export interface ListTunnelDestGroupsOptions extends RequestOptions {
  /** Maximum number of groups to return (at most 1000). */
  pageSize?: number;
  /** Page token from a previous list call. */
  pageToken?: string;
}

/** Options for creating a tunnel destination group. */
export interface CreateTunnelDestGroupOptions extends RequestOptions {
  /** The ID to use for the TunnelDestGroup. */
  tunnelDestGroupId?: string;
}

/** Options for listing IAP OAuth clients. */
export interface ListIdentityAwareProxyClientsOptions extends RequestOptions {
  /** Maximum number of clients to return (at most 1000). */
  pageSize?: number;
  /** Page token from a previous list call. */
  pageToken?: string;
}

/** Configuration for {@link IapClient}. */
export interface IapClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth bearer token or a provider function invoked per request. */
  token?: AuthToken;
  /** API key sent as `X-Goog-Api-Key` when no bearer token is configured. */
  apiKey?: string;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const EP_DEST_GROUP: EndpointSpec = {
  method: "DELETE",
  path: "/v1/{name}",
  operationId: "iap.projects.iap_tunnel.locations.destGroups.delete",
};

const EP_DEST_GROUP_GET: EndpointSpec = {
  method: "GET",
  path: "/v1/{name}",
  operationId: "iap.projects.iap_tunnel.locations.destGroups.get",
};

const EP_DEST_GROUP_PATCH: EndpointSpec = {
  method: "PATCH",
  path: "/v1/{name}",
  operationId: "iap.projects.iap_tunnel.locations.destGroups.patch",
};

const EP_IAP_SETTINGS_GET: EndpointSpec = {
  method: "GET",
  path: "/v1/{name}:iapSettings",
  operationId: "iap.getIapSettings",
};

const EP_IAP_SETTINGS_PATCH: EndpointSpec = {
  method: "PATCH",
  path: "/v1/{name}:iapSettings",
  operationId: "iap.updateIapSettings",
};

const EP_RESET_SECRET: EndpointSpec = {
  method: "POST",
  path: "/v1/{name}:resetSecret",
  operationId: "iap.projects.brands.identityAwareProxyClients.resetSecret",
};

const EP_VALIDATE_EXPRESSION: EndpointSpec = {
  method: "POST",
  path: "/v1/{name}:validateAttributeExpression",
  operationId: "iap.validateAttributeExpression",
};

const EP_BRANDS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/brands",
  operationId: "iap.projects.brands.list",
};

const EP_BRANDS_CREATE: EndpointSpec = {
  method: "POST",
  path: "/v1/{parent}/brands",
  operationId: "iap.projects.brands.create",
};

const EP_DEST_GROUPS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/destGroups",
  operationId: "iap.projects.iap_tunnel.locations.destGroups.list",
};

const EP_DEST_GROUPS_CREATE: EndpointSpec = {
  method: "POST",
  path: "/v1/{parent}/destGroups",
  operationId: "iap.projects.iap_tunnel.locations.destGroups.create",
};

const EP_CLIENTS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v1/{parent}/identityAwareProxyClients",
  operationId: "iap.projects.brands.identityAwareProxyClients.list",
};

const EP_CLIENTS_CREATE: EndpointSpec = {
  method: "POST",
  path: "/v1/{parent}/identityAwareProxyClients",
  operationId: "iap.projects.brands.identityAwareProxyClients.create",
};

const EP_GET_IAM_POLICY: EndpointSpec = {
  method: "POST",
  path: "/v1/{resource}:getIamPolicy",
  operationId: "iap.getIamPolicy",
};

const EP_SET_IAM_POLICY: EndpointSpec = {
  method: "POST",
  path: "/v1/{resource}:setIamPolicy",
  operationId: "iap.setIamPolicy",
};

const EP_TEST_IAM_PERMISSIONS: EndpointSpec = {
  method: "POST",
  path: "/v1/{resource}:testIamPermissions",
  operationId: "iap.testIamPermissions",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_DEST_GROUP,
  EP_DEST_GROUP_GET,
  EP_DEST_GROUP_PATCH,
  EP_IAP_SETTINGS_GET,
  EP_IAP_SETTINGS_PATCH,
  EP_RESET_SECRET,
  EP_VALIDATE_EXPRESSION,
  EP_BRANDS_LIST,
  EP_BRANDS_CREATE,
  EP_DEST_GROUPS_LIST,
  EP_DEST_GROUPS_CREATE,
  EP_CLIENTS_LIST,
  EP_CLIENTS_CREATE,
  EP_GET_IAM_POLICY,
  EP_SET_IAM_POLICY,
  EP_TEST_IAM_PERMISSIONS,
];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

const CONTROL_KEYS = new Set(["signal", "headers", "timeoutMs"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a Google resource name (`projects/1/brands/2`) into a URL path.
 * Splits on `/`, percent-encodes every segment, and rejects traversal.
 */
function encodeResourceName(value: string): string {
  if (value.length === 0) {
    throw new Error("Missing required path parameter value");
  }
  const segments = value.split("/");
  return segments
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === ".." || segment.includes("\\")) {
        throw new Error(`Unsafe path parameter: ${value}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Extract the shared Google query parameters from a request options bag. */
function commonQuery(options: RequestOptions = {}): Record<string, unknown> {
  return {
    "$.xgafv": options["$.xgafv"],
    access_token: options.access_token,
    alt: options.alt,
    callback: options.callback,
    fields: options.fields,
    key: options.key,
    oauth_token: options.oauth_token,
    prettyPrint: options.prettyPrint,
    quotaUser: options.quotaUser,
    uploadType: options.uploadType,
    upload_protocol: options.upload_protocol,
  };
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: unknown }).error;
    if (error && typeof error === "object" && "message" in error) {
      const message = (error as { message?: unknown }).message;
      if (typeof message === "string" && message.length > 0) return message;
    }
    if (typeof error === "string" && error.length > 0) return error;
  }
  return undefined;
}

interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string>;
  body?: unknown;
  extraQuery?: Record<string, unknown>;
}

/** Client for the Cloud Identity-Aware Proxy API. */
export class IapClient {
  readonly baseUrl: string;
  private readonly config: IapClientConfig;

  constructor(config: IapClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeaders(headers: Headers, query: Record<string, unknown>): Promise<void> {
    const token = this.config.token;
    if (token) {
      const value = typeof token === "function" ? await token() : token;
      if (value.length > 0) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${value}`));
        return;
      }
    }
    if (this.config.apiKey && query.key === undefined) {
      headers.set("X-Goog-Api-Key", sanitizeHeaderValue(this.config.apiKey));
    }
  }

  private buildUrl(endpoint: EndpointSpec, options: CallOptions): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = options.pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeResourceName(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const query: Record<string, unknown> = { ...commonQuery(options), ...options.extraQuery };
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(endpoint: EndpointSpec, options: CallOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(endpoint, options);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      await this.authHeaders(headers, commonQuery(options));
      if (payload !== undefined) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Deletes a TunnelDestGroup. */
  deleteTunnelDestGroup(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>(EP_DEST_GROUP, { ...options, pathParams: { name } });
  }

  /** Retrieves an existing TunnelDestGroup. */
  getTunnelDestGroup(name: string, options: RequestOptions = {}): Promise<TunnelDestGroup> {
    return this.request<TunnelDestGroup>(EP_DEST_GROUP_GET, { ...options, pathParams: { name } });
  }

  /** Updates a TunnelDestGroup. */
  updateTunnelDestGroup(
    name: string,
    body: TunnelDestGroup,
    options: UpdateTunnelDestGroupOptions = {},
  ): Promise<TunnelDestGroup> {
    return this.request<TunnelDestGroup>(EP_DEST_GROUP_PATCH, {
      ...options,
      pathParams: { name },
      body,
      extraQuery: { updateMask: options.updateMask },
    });
  }

  /** Gets the IAP settings on a particular IAP protected resource. */
  getIapSettings(name: string, options: RequestOptions = {}): Promise<IapSettings> {
    return this.request<IapSettings>(EP_IAP_SETTINGS_GET, { ...options, pathParams: { name } });
  }

  /** Updates the IAP settings on a particular IAP protected resource. */
  updateIapSettings(
    name: string,
    body: IapSettings,
    options: UpdateIapSettingsOptions = {},
  ): Promise<IapSettings> {
    return this.request<IapSettings>(EP_IAP_SETTINGS_PATCH, {
      ...options,
      pathParams: { name },
      body,
      extraQuery: { updateMask: options.updateMask },
    });
  }

  /** Resets an IAP OAuth client secret. */
  resetIdentityAwareProxyClientSecret(
    name: string,
    body: ResetIdentityAwareProxyClientSecretRequest = {},
    options: RequestOptions = {},
  ): Promise<IdentityAwareProxyClient> {
    return this.request<IdentityAwareProxyClient>(EP_RESET_SECRET, {
      ...options,
      pathParams: { name },
      body,
    });
  }

  /** Validates a given CEL expression conforms to IAP restrictions. */
  validateAttributeExpression(
    name: string,
    options: ValidateAttributeExpressionOptions = {},
  ): Promise<ValidateIapAttributeExpressionResponse> {
    return this.request<ValidateIapAttributeExpressionResponse>(EP_VALIDATE_EXPRESSION, {
      ...options,
      pathParams: { name },
      extraQuery: { expression: options.expression },
    });
  }

  /** Lists the existing brands for the project. */
  listBrands(parent: string, options: RequestOptions = {}): Promise<ListBrandsResponse> {
    return this.request<ListBrandsResponse>(EP_BRANDS_LIST, { ...options, pathParams: { parent } });
  }

  /** Constructs a new OAuth brand for the project if one does not exist. */
  createBrand(parent: string, body: Brand, options: RequestOptions = {}): Promise<Brand> {
    return this.request<Brand>(EP_BRANDS_CREATE, { ...options, pathParams: { parent }, body });
  }

  /** Lists the existing TunnelDestGroups. */
  listTunnelDestGroups(
    parent: string,
    options: ListTunnelDestGroupsOptions = {},
  ): Promise<ListTunnelDestGroupsResponse> {
    return this.request<ListTunnelDestGroupsResponse>(EP_DEST_GROUPS_LIST, {
      ...options,
      pathParams: { parent },
      extraQuery: { pageSize: options.pageSize, pageToken: options.pageToken },
    });
  }

  /** Creates a new TunnelDestGroup. */
  createTunnelDestGroup(
    parent: string,
    body: TunnelDestGroup,
    options: CreateTunnelDestGroupOptions = {},
  ): Promise<TunnelDestGroup> {
    return this.request<TunnelDestGroup>(EP_DEST_GROUPS_CREATE, {
      ...options,
      pathParams: { parent },
      body,
      extraQuery: { tunnelDestGroupId: options.tunnelDestGroupId },
    });
  }

  /** Lists the existing clients for the brand. */
  listIdentityAwareProxyClients(
    parent: string,
    options: ListIdentityAwareProxyClientsOptions = {},
  ): Promise<ListIdentityAwareProxyClientsResponse> {
    return this.request<ListIdentityAwareProxyClientsResponse>(EP_CLIENTS_LIST, {
      ...options,
      pathParams: { parent },
      extraQuery: { pageSize: options.pageSize, pageToken: options.pageToken },
    });
  }

  /** Creates an IAP OAuth client owned by IAP. */
  createIdentityAwareProxyClient(
    parent: string,
    body: IdentityAwareProxyClient,
    options: RequestOptions = {},
  ): Promise<IdentityAwareProxyClient> {
    return this.request<IdentityAwareProxyClient>(EP_CLIENTS_CREATE, {
      ...options,
      pathParams: { parent },
      body,
    });
  }

  /** Gets the access control policy for an IAP protected resource. */
  getIamPolicy(resource: string, body: unknown, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>(EP_GET_IAM_POLICY, { ...options, pathParams: { resource }, body });
  }

  /** Sets the access control policy for an IAP protected resource. */
  setIamPolicy(resource: string, body: unknown, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>(EP_SET_IAM_POLICY, { ...options, pathParams: { resource }, body });
  }

  /** Returns permissions that a caller has on an IAP protected resource. */
  testIamPermissions(
    resource: string,
    body: unknown,
    options: RequestOptions = {},
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(EP_TEST_IAM_PERMISSIONS, {
      ...options,
      pathParams: { resource },
      body,
    });
  }
}

/** Create an {@link IapClient}. */
export function createClient(config: IapClientConfig = {}): IapClient {
  return new IapClient(config);
}
