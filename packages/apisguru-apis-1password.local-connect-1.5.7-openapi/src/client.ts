/**
 * Zero-dependency TypeScript SDK for the 1Password Connect API (v1.5.7).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  ApiRequest,
  ErrorResponse,
  Field,
  File,
  FullItem,
  HealthReport,
  Patch,
  Vault,
} from "./types";

/** Default API origin of a Connect server. */
export const DEFAULT_BASE_URL = "http://localhost:8080";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link ConnectClient}. */
export interface ConnectClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Connect bearer token or a provider function invoked per request. */
  token?: AuthToken;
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

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Raw (non-JSON) response payload. */
export interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly content: ArrayBuffer;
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

const EP_GET_API_ACTIVITY: EndpointSpec = { method: "GET", path: "/activity", operationId: "GetApiActivity" };
const EP_GET_SERVER_HEALTH: EndpointSpec = { method: "GET", path: "/health", operationId: "GetServerHealth" };
const EP_GET_HEARTBEAT: EndpointSpec = { method: "GET", path: "/heartbeat", operationId: "GetHeartbeat" };
const EP_GET_PROMETHEUS_METRICS: EndpointSpec = {
  method: "GET",
  path: "/metrics",
  operationId: "GetPrometheusMetrics",
};
const EP_GET_VAULTS: EndpointSpec = { method: "GET", path: "/vaults", operationId: "GetVaults" };
const EP_GET_VAULT_BY_ID: EndpointSpec = {
  method: "GET",
  path: "/vaults/{vaultUuid}",
  operationId: "GetVaultById",
};
const EP_GET_VAULT_ITEMS: EndpointSpec = {
  method: "GET",
  path: "/vaults/{vaultUuid}/items",
  operationId: "GetVaultItems",
};
const EP_CREATE_VAULT_ITEM: EndpointSpec = {
  method: "POST",
  path: "/vaults/{vaultUuid}/items",
  operationId: "CreateVaultItem",
};
const EP_DELETE_VAULT_ITEM: EndpointSpec = {
  method: "DELETE",
  path: "/vaults/{vaultUuid}/items/{itemUuid}",
  operationId: "DeleteVaultItem",
};
const EP_GET_VAULT_ITEM_BY_ID: EndpointSpec = {
  method: "GET",
  path: "/vaults/{vaultUuid}/items/{itemUuid}",
  operationId: "GetVaultItemById",
};
const EP_PATCH_VAULT_ITEM: EndpointSpec = {
  method: "PATCH",
  path: "/vaults/{vaultUuid}/items/{itemUuid}",
  operationId: "PatchVaultItem",
};
const EP_UPDATE_VAULT_ITEM: EndpointSpec = {
  method: "PUT",
  path: "/vaults/{vaultUuid}/items/{itemUuid}",
  operationId: "UpdateVaultItem",
};
const EP_GET_ITEM_FILES: EndpointSpec = {
  method: "GET",
  path: "/vaults/{vaultUuid}/items/{itemUuid}/files",
  operationId: "GetItemFiles",
};
const EP_GET_DETAILS_OF_FILE_BY_ID: EndpointSpec = {
  method: "GET",
  path: "/vaults/{vaultUuid}/items/{itemUuid}/files/{fileUuid}",
  operationId: "GetDetailsOfFileById",
};
const EP_DOWNLOAD_FILE_BY_ID: EndpointSpec = {
  method: "GET",
  path: "/vaults/{vaultUuid}/items/{itemUuid}/files/{fileUuid}/content",
  operationId: "DownloadFileByID",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_GET_API_ACTIVITY,
  EP_GET_SERVER_HEALTH,
  EP_GET_HEARTBEAT,
  EP_GET_PROMETHEUS_METRICS,
  EP_GET_VAULTS,
  EP_GET_VAULT_BY_ID,
  EP_GET_VAULT_ITEMS,
  EP_CREATE_VAULT_ITEM,
  EP_DELETE_VAULT_ITEM,
  EP_GET_VAULT_ITEM_BY_ID,
  EP_PATCH_VAULT_ITEM,
  EP_UPDATE_VAULT_ITEM,
  EP_GET_ITEM_FILES,
  EP_GET_DETAILS_OF_FILE_BY_ID,
  EP_DOWNLOAD_FILE_BY_ID,
];

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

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

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as ErrorResponse).message;
    if (typeof message === "string" && message.length > 0) return message;
  }
  return undefined;
}

interface RequestInit_ {
  readonly kind: "json" | "text" | "raw";
}

/** Client for the 1Password Connect REST API. */
export class ConnectClient {
  readonly baseUrl: string;
  private readonly config: ConnectClientConfig;

  constructor(config: ConnectClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(
    endpoint: EndpointSpec,
    pathParams?: Record<string, string | number | boolean>,
    query?: Record<string, string | number | boolean | undefined>,
  ): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  private async execute(
    endpoint: EndpointSpec,
    init: RequestInit_,
    options: RequestOptions & {
      body?: unknown;
      pathParams?: Record<string, string | number | boolean>;
      query?: Record<string, string | number | boolean | undefined>;
    } = {},
  ): Promise<unknown> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(endpoint, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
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

        if (init.kind === "raw") {
          if (!response.ok) {
            const errorText = await response.text();
            throw new ApiError(`HTTP ${response.status}`, response.status, errorText);
          }
          return {
            status: response.status,
            headers: response.headers,
            content: await response.arrayBuffer(),
          } satisfies RawResponse;
        }

        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok && init.kind === "json") {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          if (init.kind === "text") {
            return typeof parsed === "string" ? parsed : text;
          }
          return parsed;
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

  /** Retrieve a list of API Requests that have been made. */
  getApiActivity(params: { limit?: number; offset?: number } = {}, options?: RequestOptions): Promise<ApiRequest[]> {
    return this.execute(EP_GET_API_ACTIVITY, { kind: "json" }, {
      ...options,
      query: { limit: params.limit, offset: params.offset },
    }) as Promise<ApiRequest[]>;
  }

  /** Get state of the server and its dependencies. */
  getServerHealth(options?: RequestOptions): Promise<HealthReport> {
    return this.execute(EP_GET_SERVER_HEALTH, { kind: "json" }, options) as Promise<HealthReport>;
  }

  /** Ping the server for liveness. */
  getHeartbeat(options?: RequestOptions): Promise<string> {
    return this.execute(EP_GET_HEARTBEAT, { kind: "text" }, options) as Promise<string>;
  }

  /** Query server for exposed Prometheus metrics. */
  getPrometheusMetrics(options?: RequestOptions): Promise<string> {
    return this.execute(EP_GET_PROMETHEUS_METRICS, { kind: "text" }, options) as Promise<string>;
  }

  /** Get all Vaults. */
  getVaults(params: { filter?: string } = {}, options?: RequestOptions): Promise<Vault[]> {
    return this.execute(EP_GET_VAULTS, { kind: "json" }, {
      ...options,
      query: { filter: params.filter },
    }) as Promise<Vault[]>;
  }

  /** Get Vault details and metadata. */
  getVaultById(vaultUuid: string, options?: RequestOptions): Promise<Vault> {
    return this.execute(EP_GET_VAULT_BY_ID, { kind: "json" }, {
      ...options,
      pathParams: { vaultUuid },
    }) as Promise<Vault>;
  }

  /** Get all items for inside a Vault. */
  getVaultItems(vaultUuid: string, params: { filter?: string } = {}, options?: RequestOptions): Promise<FullItem[]> {
    return this.execute(EP_GET_VAULT_ITEMS, { kind: "json" }, {
      ...options,
      pathParams: { vaultUuid },
      query: { filter: params.filter },
    }) as Promise<FullItem[]>;
  }

  /** Create a new Item. */
  createVaultItem(vaultUuid: string, item: FullItem, options?: RequestOptions): Promise<FullItem> {
    return this.execute(EP_CREATE_VAULT_ITEM, { kind: "json" }, {
      ...options,
      pathParams: { vaultUuid },
      body: item,
    }) as Promise<FullItem>;
  }

  /** Delete an Item. */
  deleteVaultItem(vaultUuid: string, itemUuid: string, options?: RequestOptions): Promise<void> {
    return this.execute(EP_DELETE_VAULT_ITEM, { kind: "json" }, {
      ...options,
      pathParams: { vaultUuid, itemUuid },
    }).then(() => undefined);
  }

  /** Get the details of an Item. */
  getVaultItemById(vaultUuid: string, itemUuid: string, options?: RequestOptions): Promise<FullItem> {
    return this.execute(EP_GET_VAULT_ITEM_BY_ID, { kind: "json" }, {
      ...options,
      pathParams: { vaultUuid, itemUuid },
    }) as Promise<FullItem>;
  }

  /** Update a subset of Item attributes. */
  patchVaultItem(vaultUuid: string, itemUuid: string, patch: Patch, options?: RequestOptions): Promise<FullItem> {
    return this.execute(EP_PATCH_VAULT_ITEM, { kind: "json" }, {
      ...options,
      pathParams: { vaultUuid, itemUuid },
      body: patch,
    }) as Promise<FullItem>;
  }

  /** Update an Item. */
  updateVaultItem(vaultUuid: string, itemUuid: string, item: FullItem, options?: RequestOptions): Promise<FullItem> {
    return this.execute(EP_UPDATE_VAULT_ITEM, { kind: "json" }, {
      ...options,
      pathParams: { vaultUuid, itemUuid },
      body: item,
    }) as Promise<FullItem>;
  }

  /** Get all the files inside an Item. */
  getItemFiles(
    vaultUuid: string,
    itemUuid: string,
    params: { inline_files?: boolean } = {},
    options?: RequestOptions,
  ): Promise<File[]> {
    return this.execute(EP_GET_ITEM_FILES, { kind: "json" }, {
      ...options,
      pathParams: { vaultUuid, itemUuid },
      query: { inline_files: params.inline_files },
    }) as Promise<File[]>;
  }

  /** Get the details of a File. */
  getDetailsOfFileById(
    vaultUuid: string,
    itemUuid: string,
    fileUuid: string,
    params: { inline_files?: boolean } = {},
    options?: RequestOptions,
  ): Promise<File> {
    return this.execute(EP_GET_DETAILS_OF_FILE_BY_ID, { kind: "json" }, {
      ...options,
      pathParams: { vaultUuid, itemUuid, fileUuid },
      query: { inline_files: params.inline_files },
    }) as Promise<File>;
  }

  /** Get the content of a File. */
  downloadFileById(vaultUuid: string, itemUuid: string, fileUuid: string, options?: RequestOptions): Promise<RawResponse> {
    return this.execute(EP_DOWNLOAD_FILE_BY_ID, { kind: "raw" }, {
      ...options,
      pathParams: { vaultUuid, itemUuid, fileUuid },
    }) as Promise<RawResponse>;
  }
}

/** Create a {@link ConnectClient}. */
export function createClient(config: ConnectClientConfig = {}): ConnectClient {
  return new ConnectClient(config);
}

export type { Field };
