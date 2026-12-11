/**
 * Zero-dependency TypeScript SDK for the Azure API Management Subscription
 * preview API (`azure-apimanagement-resource-manager-...-2023-09-24`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  ApiError,
  execute,
  type ExecuteConfig,
  type FetchLike,
  type QueryValue,
  type RequestOptions,
} from "./http";
import { expandPath } from "./paths";

export { ApiError } from "./http";
export type { FetchLike, QueryValue, RequestOptions } from "./http";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const ENTITY_PATH = `${SERVICE_PREFIX}/{sid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PREFIX, operationId: "Subscription_List" },
  { method: "HEAD", path: ENTITY_PATH, operationId: "Subscription_GetEntityTag" },
  { method: "GET", path: ENTITY_PATH, operationId: "Subscription_Get" },
  { method: "PUT", path: ENTITY_PATH, operationId: "Subscription_CreateOrUpdate" },
  { method: "PATCH", path: ENTITY_PATH, operationId: "Subscription_Update" },
  { method: "DELETE", path: ENTITY_PATH, operationId: "Subscription_Delete" },
  { method: "POST", path: `${ENTITY_PATH}/regeneratePrimaryKey`, operationId: "Subscription_RegeneratePrimaryKey" },
  { method: "POST", path: `${ENTITY_PATH}/regenerateSecondaryKey`, operationId: "Subscription_RegenerateSecondaryKey" },
  { method: "POST", path: `${ENTITY_PATH}/listSecrets`, operationId: "Subscription_ListSecrets" },
];

/** Subscription entity returned by the API. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Key pair of a subscription. */
export interface SubscriptionKeysContract {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Identifies the API Management service instance and its Azure scope. */
export type ServiceScope = {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
};

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query parameter (defaults to `2023-09-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  bearerToken?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-09-01-preview";

/**
 * Typed client for the Azure API Management Subscription API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.TOKEN });
 * const list = await client.subscriptionList({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly config: ExecuteConfig;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.config = {
      fetchFn: options.fetch ?? globalThis.fetch,
      baseHeaders: options.headers ?? {},
      bearerToken: options.bearerToken,
      timeoutMs: options.timeoutMs ?? 15_000,
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 50,
    };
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

  /** `GET .../subscriptions` — list all subscriptions of the service instance. */
  async subscriptionList(
    params: ServiceScope & { filter?: string; top?: number; skip?: number },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("GET", SERVICE_PREFIX, params, options, {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
    });
  }

  /** `HEAD .../subscriptions/{sid}` — entity tag of a subscription. */
  async subscriptionGetEntityTag(
    params: ServiceScope & { sid: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("HEAD", ENTITY_PATH, params, options);
  }

  /** `GET .../subscriptions/{sid}` — get one subscription entity. */
  async subscriptionGet(
    params: ServiceScope & { sid: string },
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    return this.call<SubscriptionContract>("GET", ENTITY_PATH, params, options);
  }

  /** `PUT .../subscriptions/{sid}` — create or update a subscription. */
  async subscriptionCreateOrUpdate(
    params: ServiceScope & {
      sid: string;
      notify?: boolean;
      ifMatch?: string;
      appType?: string;
      body: Record<string, unknown>;
    },
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    return this.call<SubscriptionContract>(
      "PUT",
      ENTITY_PATH,
      params,
      options,
      { notify: params.notify, appType: params.appType },
      params.body,
      { "If-Match": params.ifMatch ?? "" }
    );
  }

  /** `PATCH .../subscriptions/{sid}` — update a subscription. */
  async subscriptionUpdate(
    params: ServiceScope & {
      sid: string;
      notify?: boolean;
      ifMatch: string;
      appType?: string;
      body: Record<string, unknown>;
    },
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    return this.call<SubscriptionContract>(
      "PATCH",
      ENTITY_PATH,
      params,
      options,
      { notify: params.notify, appType: params.appType },
      params.body,
      { "If-Match": params.ifMatch }
    );
  }

  /** `DELETE .../subscriptions/{sid}` — delete a subscription. */
  async subscriptionDelete(
    params: ServiceScope & { sid: string; ifMatch: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("DELETE", ENTITY_PATH, params, options, undefined, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `POST .../subscriptions/{sid}/regeneratePrimaryKey` — regenerate primary key. */
  async subscriptionRegeneratePrimaryKey(
    params: ServiceScope & { sid: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("POST", `${ENTITY_PATH}/regeneratePrimaryKey`, params, options);
  }

  /** `POST .../subscriptions/{sid}/regenerateSecondaryKey` — regenerate secondary key. */
  async subscriptionRegenerateSecondaryKey(
    params: ServiceScope & { sid: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("POST", `${ENTITY_PATH}/regenerateSecondaryKey`, params, options);
  }

  /** `POST .../subscriptions/{sid}/listSecrets` — get subscription keys. */
  async subscriptionListSecrets(
    params: ServiceScope & { sid: string },
    options: RequestOptions = {}
  ): Promise<SubscriptionKeysContract> {
    return this.call<SubscriptionKeysContract>("POST", `${ENTITY_PATH}/listSecrets`, params, options);
  }

  private call<T = unknown>(
    method: string,
    template: string,
    params: ServiceScope & { sid?: string },
    options: RequestOptions,
    query?: Record<string, QueryValue>,
    body?: unknown,
    headers?: Record<string, string>
  ): Promise<T> {
    const path = expandPath(template, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      sid: params.sid,
    });
    return execute<T>(this.config, {
      method,
      url: this.buildUrl(path, { ...query, "api-version": this.apiVersion }),
      label: `${method} ${template}`,
      body,
      headers,
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
