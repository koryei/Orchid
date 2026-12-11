/**
 * Zero-dependency TypeScript SDK for the Azure API Management developer portal
 * content types / content items API (2023-03-01-preview).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  ContentItemCollection,
  ContentItemContract,
  ContentTypeCollection,
  ContentTypeContract,
  ErrorResponse,
} from "./types";

/** Default API origin (Azure Resource Manager). */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version sent as the `api-version` query parameter. */
export const API_VERSION = "2023-03-01-preview";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link ApiManagementContentClient}. */
export interface ClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Azure AD bearer token or a provider function invoked per request. */
  token?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Arm template-ish resource path parameters shared by every operation. */
export interface PathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  contentTypeId?: string;
  contentItemId?: string;
}

/** Options for operations that support optimistic concurrency via ETag. */
export interface ConditionalOptions extends RequestOptions {
  /** `If-Match` entity tag; `*` forces the operation regardless of state. */
  ifMatch?: string;
}

/** Metadata of a completed request. */
export interface ResponseMeta {
  status: number;
  etag?: string;
}

/** Result of a request that carries both the payload and the response metadata. */
export interface EntityTag {
  etag?: string;
  status: number;
}

/** Error thrown for non-2xx responses and malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const EP_CONTENT_TYPE_LIST: EndpointSpec = {
  method: "GET",
  path: `${BASE}/contentTypes`,
  operationId: "ContentType_ListByService",
};

const EP_CONTENT_TYPE_GET: EndpointSpec = {
  method: "GET",
  path: `${BASE}/contentTypes/{contentTypeId}`,
  operationId: "ContentType_Get",
};

const EP_CONTENT_TYPE_PUT: EndpointSpec = {
  method: "PUT",
  path: `${BASE}/contentTypes/{contentTypeId}`,
  operationId: "ContentType_CreateOrUpdate",
};

const EP_CONTENT_TYPE_DELETE: EndpointSpec = {
  method: "DELETE",
  path: `${BASE}/contentTypes/{contentTypeId}`,
  operationId: "ContentType_Delete",
};

const EP_CONTENT_ITEM_LIST: EndpointSpec = {
  method: "GET",
  path: `${BASE}/contentTypes/{contentTypeId}/contentItems`,
  operationId: "ContentItem_ListByService",
};

const EP_CONTENT_ITEM_HEAD: EndpointSpec = {
  method: "HEAD",
  path: `${BASE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
  operationId: "ContentItem_GetEntityTag",
};

const EP_CONTENT_ITEM_GET: EndpointSpec = {
  method: "GET",
  path: `${BASE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
  operationId: "ContentItem_Get",
};

const EP_CONTENT_ITEM_PUT: EndpointSpec = {
  method: "PUT",
  path: `${BASE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
  operationId: "ContentItem_CreateOrUpdate",
};

const EP_CONTENT_ITEM_DELETE: EndpointSpec = {
  method: "DELETE",
  path: `${BASE}/contentTypes/{contentTypeId}/contentItems/{contentItemId}`,
  operationId: "ContentItem_Delete",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_CONTENT_TYPE_LIST,
  EP_CONTENT_TYPE_GET,
  EP_CONTENT_TYPE_PUT,
  EP_CONTENT_TYPE_DELETE,
  EP_CONTENT_ITEM_LIST,
  EP_CONTENT_ITEM_HEAD,
  EP_CONTENT_ITEM_GET,
  EP_CONTENT_ITEM_PUT,
  EP_CONTENT_ITEM_DELETE,
];

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function extractError(body: unknown): { message?: string; code?: string } {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as ErrorResponse).error;
    if (error && typeof error === "object") {
      const out: { message?: string; code?: string } = {};
      if (typeof error.message === "string" && error.message.length > 0) out.message = error.message;
      if (typeof error.code === "string" && error.code.length > 0) out.code = error.code;
      return out;
    }
  }
  return {};
}

/** Client for the Azure API Management developer portal content APIs. */
export class ApiManagementContentClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly config: ClientConfig;

  constructor(config: ClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = API_VERSION;
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(endpoint: EndpointSpec, params: PathParams): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const lookup: Record<string, string | undefined> = {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      contentTypeId: params.contentTypeId,
      contentItemId: params.contentItemId,
    };
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = lookup[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async send<T>(
    endpoint: EndpointSpec,
    params: PathParams,
    options: ConditionalOptions & { body?: unknown } = {},
  ): Promise<{ data: T | undefined; meta: ResponseMeta }> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 100;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 30_000;
    const url = this.buildUrl(endpoint, params);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (options.ifMatch !== undefined) {
        headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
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
        const meta: ResponseMeta = { status: response.status };
        const etag = response.headers.get("ETag");
        if (etag !== null) meta.etag = etag;
        if (response.ok) {
          return { data: parsed as T | undefined, meta };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 5_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const info = extractError(parsed);
        const message = info.message ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed, info.code);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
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

  /** Lists the developer portal's content types. */
  async listContentTypes(
    params: Omit<PathParams, "contentTypeId" | "contentItemId">,
    options?: RequestOptions,
  ): Promise<ContentTypeCollection> {
    const { data } = await this.send<ContentTypeCollection>(EP_CONTENT_TYPE_LIST, params, options);
    return data ?? {};
  }

  /** Gets the details of the developer portal's content type. */
  async getContentType(
    params: PathParams & { contentTypeId: string },
    options?: RequestOptions,
  ): Promise<ContentTypeContract> {
    const { data } = await this.send<ContentTypeContract>(EP_CONTENT_TYPE_GET, params, options);
    return data ?? {};
  }

  /** Creates or updates the developer portal's content type. */
  async createOrUpdateContentType(
    params: PathParams & { contentTypeId: string },
    body: ContentTypeContract,
    options?: ConditionalOptions,
  ): Promise<ContentTypeContract> {
    const { data } = await this.send<ContentTypeContract>(EP_CONTENT_TYPE_PUT, params, { ...options, body });
    return data ?? {};
  }

  /** Removes the specified developer portal's content type. */
  async deleteContentType(
    params: PathParams & { contentTypeId: string },
    options?: ConditionalOptions,
  ): Promise<void> {
    await this.send<never>(EP_CONTENT_TYPE_DELETE, params, options);
  }

  /** Lists developer portal's content items of the provided content type. */
  async listContentItems(
    params: PathParams & { contentTypeId: string },
    options?: RequestOptions,
  ): Promise<ContentItemCollection> {
    const { data } = await this.send<ContentItemCollection>(EP_CONTENT_ITEM_LIST, params, options);
    return data ?? {};
  }

  /** Returns the entity state (ETag) of the developer portal's content item. */
  async getContentItemEntityTag(
    params: PathParams & { contentTypeId: string; contentItemId: string },
    options?: RequestOptions,
  ): Promise<EntityTag> {
    const { meta } = await this.send<never>(EP_CONTENT_ITEM_HEAD, params, options);
    const out: EntityTag = { status: meta.status };
    if (meta.etag !== undefined) out.etag = meta.etag;
    return out;
  }

  /** Returns the developer portal's content item specified by its identifier. */
  async getContentItem(
    params: PathParams & { contentTypeId: string; contentItemId: string },
    options?: RequestOptions,
  ): Promise<ContentItemContract> {
    const { data } = await this.send<ContentItemContract>(EP_CONTENT_ITEM_GET, params, options);
    return data ?? {};
  }

  /** Creates a new developer portal's content item of the provided content type. */
  async createOrUpdateContentItem(
    params: PathParams & { contentTypeId: string; contentItemId: string },
    body: ContentItemContract,
    options?: ConditionalOptions,
  ): Promise<ContentItemContract> {
    const { data } = await this.send<ContentItemContract>(EP_CONTENT_ITEM_PUT, params, { ...options, body });
    return data ?? {};
  }

  /** Removes the specified developer portal's content item. */
  async deleteContentItem(
    params: PathParams & { contentTypeId: string; contentItemId: string },
    options?: ConditionalOptions,
  ): Promise<void> {
    await this.send<never>(EP_CONTENT_ITEM_DELETE, params, options);
  }
}

/** Create an {@link ApiManagementContentClient}. */
export function createClient(config: ClientConfig = {}): ApiManagementContentClient {
  return new ApiManagementContentClient(config);
}
