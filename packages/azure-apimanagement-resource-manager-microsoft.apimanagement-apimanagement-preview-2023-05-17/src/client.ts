/**
 * Zero-dependency TypeScript SDK for the Azure API Management Documentation
 * resource (Microsoft.ApiManagement, api-version 2023-05-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** A single Documentation entity as returned by the service. */
export interface DocumentationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: DocumentationContractProperties;
}

/** Mutable properties of a Documentation entity. */
export interface DocumentationContractProperties {
  readonly title?: string;
  readonly content?: string;
}

/** Paged result of Documentation entities. */
export interface DocumentationCollection {
  readonly value?: readonly DocumentationContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Body used to patch an existing Documentation entity. */
export interface DocumentationUpdateContract {
  readonly properties?: DocumentationContractProperties;
}

/** Error payload returned by the management service. */
export interface ApiManagementErrorBody {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Error thrown for non-successful HTTP responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: string;

  constructor(status: number, code: string, message: string, body: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Options shared by every SDK call. */
export interface ClientOptions {
  /** Base URL of the management endpoint. Defaults to https://management.azure.com */
  readonly baseUrl?: string;
  /** api-version query value. Defaults to 2023-05-01-preview. */
  readonly apiVersion?: string;
  /** Default subscription id used when a call omits it. */
  readonly subscriptionId?: string;
  /** Bearer token attached to every request. */
  readonly token?: string;
  /** Abort a request after this many milliseconds. Defaults to 30000. */
  readonly timeoutMs?: number;
  /** Custom fetch implementation (tests inject their own). */
  readonly fetch?: typeof fetch;
}

/** Per-call path parameters for the Documentation resource group. */
export interface ServiceScope {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Path parameters addressing one Documentation entity. */
export interface DocumentationScope extends ServiceScope {
  readonly documentationId: string;
}

/** Optional OData style query parameters of the list operation. */
export interface ListDocumentationsOptions extends ServiceScope {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** One entry of the exported endpoint manifest. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/documentations";
const ITEM_PATH = `${BASE_PATH}/{documentationId}`;
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-05-01-preview";

/** 100% of the operations declared by the OpenAPI specification. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: BASE_PATH, operationId: "Documentation_ListByService" },
  { method: "HEAD", path: ITEM_PATH, operationId: "Documentation_GetEntityTag" },
  { method: "GET", path: ITEM_PATH, operationId: "Documentation_Get" },
  { method: "PUT", path: ITEM_PATH, operationId: "Documentation_CreateOrUpdate" },
  { method: "PATCH", path: ITEM_PATH, operationId: "Documentation_Update" },
  { method: "DELETE", path: ITEM_PATH, operationId: "Documentation_Delete" },
];

/** Response wrapper carrying decoded payload plus response metadata. */
export interface SdkResponse<T> {
  readonly status: number;
  readonly etag: string | undefined;
  readonly data: T | undefined;
}

function encode(value: string): string {
  return encodeURIComponent(value);
}

function itemPath(scope: DocumentationScope, subscriptionId: string): string {
  return ITEM_PATH.replace("{subscriptionId}", encode(subscriptionId))
    .replace("{resourceGroupName}", encode(scope.resourceGroupName))
    .replace("{serviceName}", encode(scope.serviceName))
    .replace("{documentationId}", encode(scope.documentationId));
}

/** Azure API Management Documentation client (zero runtime dependencies). */
export class OrchidClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly subscriptionId: string;
  private readonly token: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId ?? "";
    this.token = options.token ?? "";
    this.timeoutMs = options.timeoutMs ?? 30000;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
  }

  private subscription(override: string | undefined): string {
    const value = override ?? this.subscriptionId;
    if (!value) throw new Error("subscriptionId is required");
    return value;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown,
    ifMatch?: string
  ): Promise<SdkResponse<T>> {
    const url = new URL(`${this.baseUrl}${path}`);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
    }
    const headers = new Headers({ accept: "application/json" });
    if (this.token) headers.set("authorization", `Bearer ${this.token}`);
    if (body !== undefined) headers.set("content-type", "application/json");
    if (ifMatch) headers.set("if-match", ifMatch);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (body !== undefined) init.body = JSON.stringify(body);
      const response = await this.fetchImpl(url.toString(), init);
      if (!response.ok) {
        const text = await response.text();
        let code = String(response.status);
        let message = text || response.statusText;
        try {
          const parsed = JSON.parse(text) as ApiManagementErrorBody;
          if (parsed.error) {
            code = parsed.error.code ?? code;
            message = parsed.error.message ?? message;
          }
        } catch {
          // non-JSON error body: keep the raw text
        }
        throw new ApiError(response.status, code, message, text);
      }
      const etag = response.headers.get("etag") ?? undefined;
      const text = await response.text();
      const data = text ? (JSON.parse(text) as T) : undefined;
      return { status: response.status, etag, data };
    } finally {
      clearTimeout(timer);
    }
  }

  /** Lists all Documentations of an API Management service instance. */
  listDocumentations(options: ListDocumentationsOptions): Promise<SdkResponse<DocumentationCollection>> {
    const subscriptionId = this.subscription(options.subscriptionId);
    const path = BASE_PATH.replace("{subscriptionId}", encode(subscriptionId))
      .replace("{resourceGroupName}", encode(options.resourceGroupName))
      .replace("{serviceName}", encode(options.serviceName));
    return this.request<DocumentationCollection>("GET", path, {
      "$filter": options.filter,
      "$top": options.top,
      "$skip": options.skip,
    });
  }

  /** Gets the entity state (ETag) version of a Documentation entity. */
  getDocumentationEntityTag(scope: DocumentationScope): Promise<SdkResponse<undefined>> {
    return this.request<undefined>("HEAD", itemPath(scope, this.subscription(scope.subscriptionId)), {});
  }

  /** Gets the details of one Documentation entity. */
  getDocumentation(scope: DocumentationScope): Promise<SdkResponse<DocumentationContract>> {
    return this.request<DocumentationContract>(
      "GET",
      itemPath(scope, this.subscription(scope.subscriptionId)),
      {}
    );
  }

  /** Creates a new Documentation or updates an existing one. */
  createOrUpdateDocumentation(
    scope: DocumentationScope,
    body: DocumentationContract,
    ifMatch?: string
  ): Promise<SdkResponse<DocumentationContract>> {
    return this.request<DocumentationContract>(
      "PUT",
      itemPath(scope, this.subscription(scope.subscriptionId)),
      {},
      body,
      ifMatch
    );
  }

  /** Updates the details of an existing Documentation entity. */
  updateDocumentation(
    scope: DocumentationScope,
    body: DocumentationUpdateContract,
    ifMatch: string
  ): Promise<SdkResponse<DocumentationContract>> {
    return this.request<DocumentationContract>(
      "PATCH",
      itemPath(scope, this.subscription(scope.subscriptionId)),
      {},
      body,
      ifMatch
    );
  }

  /** Deletes the specified Documentation entity. */
  deleteDocumentation(scope: DocumentationScope, ifMatch: string): Promise<SdkResponse<undefined>> {
    return this.request<undefined>(
      "DELETE",
      itemPath(scope, this.subscription(scope.subscriptionId)),
      {},
      undefined,
      ifMatch
    );
  }
}
