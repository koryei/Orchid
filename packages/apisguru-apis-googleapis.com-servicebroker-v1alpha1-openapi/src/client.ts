/**
 * Zero-dependency TypeScript SDK for the Google Cloud Service Broker API
 * (`apisguru-apis-googleapis.com-servicebroker-v1alpha1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/v1alpha1/{name}",
    operationId: "servicebroker.projects.brokers.v2.service_instances.get",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/service_bindings",
    operationId: "servicebroker.projects.brokers.instances.service_bindings.list",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/service_instances",
    operationId: "servicebroker.projects.brokers.service_instances.list",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/v2/catalog",
    operationId: "servicebroker.projects.brokers.v2.catalog.list",
  },
  {
    method: "DELETE",
    path: "/v1alpha1/{parent}/v2/service_instances/{instanceId}",
    operationId: "servicebroker.projects.brokers.v2.service_instances.delete",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/v2/service_instances/{instanceId}/last_operation",
    operationId: "servicebroker.projects.brokers.v2.service_instances.getLast_operation",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}",
    operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.get",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}/last_operation",
    operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.getLast_operation",
  },
  {
    method: "PUT",
    path: "/v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{binding_id}",
    operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.create",
  },
  {
    method: "PATCH",
    path: "/v1alpha1/{parent}/v2/service_instances/{instance_id}",
    operationId: "servicebroker.projects.brokers.v2.service_instances.patch",
  },
  {
    method: "PUT",
    path: "/v1alpha1/{parent}/v2/service_instances/{instance_id}",
    operationId: "servicebroker.projects.brokers.v2.service_instances.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{resource}:getIamPolicy",
    operationId: "servicebroker.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha1/{resource}:setIamPolicy",
    operationId: "servicebroker.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1alpha1/{resource}:testIamPermissions",
    operationId: "servicebroker.testIamPermissions",
  },
];

/** A decoded JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string>>;

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Caller cancellation signal. */
  signal?: AbortSignal;
  /** Extra query parameters (alt, fields, key, prettyPrint, quotaUser, ...). */
  query?: Readonly<Record<string, QueryValue>>;
}

/** Constructor options for {@link ServiceBrokerClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth bearer token. */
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

/** Paging parameters accepted by list methods. */
export interface ListOptions {
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters for service instance deletion. */
export interface DeleteServiceInstanceParams {
  acceptsIncomplete?: boolean;
  planId?: string;
  serviceId?: string;
}

/** Query parameters for last-operation polling. */
export interface LastOperationParams {
  operation?: string;
  planId?: string;
  serviceId?: string;
}

/** Query parameters for binding retrieval. */
export interface BindingLookupParams {
  planId?: string;
  serviceId?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://servicebroker.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function encodePathValue(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  const segments = value.split("/");
  return segments
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new Error(`Invalid path parameter value for ${key}`);
      }
      if (/[\r\n?#\u0000]/.test(segment)) {
        throw new Error(`Invalid path parameter value for ${key}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: PathParams): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(key, value);
  });
  if (filled.includes("{") || filled.includes("}")) {
    throw new Error(`Unresolved path template: ${template}`);
  }
  return filled;
}

/**
 * Typed client for the Google Cloud Service Broker API.
 *
 * @example
 * const client = new ServiceBrokerClient({ accessToken: process.env.TOKEN });
 * const catalog = await client.listCatalog("projects/p/brokers/b");
 */
export class ServiceBrokerClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** `GET /v1alpha1/{name}` — reads one service instance. */
  async getServiceInstance(name: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/v1alpha1/{name}", { name }), options);
  }

  /** `GET /v1alpha1/{parent}/service_bindings` — lists bindings of an instance. */
  async listServiceBindings(
    parent: string,
    params: ListOptions = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", fillPath("/v1alpha1/{parent}/service_bindings", { parent }), options, {
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    });
  }

  /** `GET /v1alpha1/{parent}/service_instances` — lists instances of a broker. */
  async listServiceInstances(
    parent: string,
    params: ListOptions = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", fillPath("/v1alpha1/{parent}/service_instances", { parent }), options, {
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    });
  }

  /** `GET /v1alpha1/{parent}/v2/catalog` — lists services registered with a broker. */
  async listCatalog(parent: string, params: ListOptions = {}, options: CallOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/v1alpha1/{parent}/v2/catalog", { parent }), options, {
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    });
  }

  /** `DELETE /v1alpha1/{parent}/v2/service_instances/{instanceId}` — deprovisions an instance. */
  async deleteServiceInstance(
    parent: string,
    instanceId: string,
    params: DeleteServiceInstanceParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "DELETE",
      fillPath("/v1alpha1/{parent}/v2/service_instances/{instanceId}", { parent, instanceId }),
      options,
      {
        acceptsIncomplete: params.acceptsIncomplete,
        planId: params.planId,
        serviceId: params.serviceId,
      }
    );
  }

  /** `GET /v1alpha1/{parent}/v2/service_instances/{instanceId}/last_operation`. */
  async getServiceInstanceLastOperation(
    parent: string,
    instanceId: string,
    params: LastOperationParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath("/v1alpha1/{parent}/v2/service_instances/{instanceId}/last_operation", { parent, instanceId }),
      options,
      { operation: params.operation, planId: params.planId, serviceId: params.serviceId }
    );
  }

  /** `GET /v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}`. */
  async getServiceBinding(
    parent: string,
    instanceId: string,
    bindingId: string,
    params: BindingLookupParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath("/v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}", {
        parent,
        instanceId,
        bindingId,
      }),
      options,
      { planId: params.planId, serviceId: params.serviceId }
    );
  }

  /** `GET /v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}/last_operation`. */
  async getServiceBindingLastOperation(
    parent: string,
    instanceId: string,
    bindingId: string,
    params: LastOperationParams = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath(
        "/v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}/last_operation",
        { parent, instanceId, bindingId }
      ),
      options,
      { operation: params.operation, planId: params.planId, serviceId: params.serviceId }
    );
  }

  /** `PUT /v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{binding_id}`. */
  async createServiceBinding(
    parent: string,
    instanceId: string,
    bindingId: string,
    body: JsonObject = {},
    params: { acceptsIncomplete?: boolean } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath("/v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{binding_id}", {
        parent,
        instanceId,
        binding_id: bindingId,
      }),
      options,
      { acceptsIncomplete: params.acceptsIncomplete },
      body
    );
  }

  /** `PATCH /v1alpha1/{parent}/v2/service_instances/{instance_id}` — updates an instance. */
  async patchServiceInstance(
    parent: string,
    instanceId: string,
    body: JsonObject = {},
    params: { acceptsIncomplete?: boolean } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PATCH",
      fillPath("/v1alpha1/{parent}/v2/service_instances/{instance_id}", { parent, instance_id: instanceId }),
      options,
      { acceptsIncomplete: params.acceptsIncomplete },
      body
    );
  }

  /** `PUT /v1alpha1/{parent}/v2/service_instances/{instance_id}` — provisions an instance. */
  async createServiceInstance(
    parent: string,
    instanceId: string,
    body: JsonObject = {},
    params: { acceptsIncomplete?: boolean } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request(
      "PUT",
      fillPath("/v1alpha1/{parent}/v2/service_instances/{instance_id}", { parent, instance_id: instanceId }),
      options,
      { acceptsIncomplete: params.acceptsIncomplete },
      body
    );
  }

  /** `GET /v1alpha1/{resource}:getIamPolicy` — reads an IAM policy. */
  async getIamPolicy(
    resource: string,
    params: { requestedPolicyVersion?: number } = {},
    options: CallOptions = {}
  ): Promise<JsonObject> {
    return this.request("GET", fillPath("/v1alpha1/{resource}:getIamPolicy", { resource }), options, {
      "options.requestedPolicyVersion": params.requestedPolicyVersion,
    });
  }

  /** `POST /v1alpha1/{resource}:setIamPolicy` — replaces an IAM policy. */
  async setIamPolicy(resource: string, body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.request("POST", fillPath("/v1alpha1/{resource}:setIamPolicy", { resource }), options, {}, body);
  }

  /** `POST /v1alpha1/{resource}:testIamPermissions` — checks caller permissions. */
  async testIamPermissions(resource: string, body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.request(
      "POST",
      fillPath("/v1alpha1/{resource}:testIamPermissions", { resource }),
      options,
      {},
      body
    );
  }

  private async request(
    method: string,
    path: string,
    options: CallOptions,
    query: Readonly<Record<string, QueryValue>> = {},
    body?: JsonObject
  ): Promise<JsonObject> {
    const url = this.buildUrl(path, { ...query, ...(options.query ?? {}) });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          if (parsed === undefined) {
            return {};
          }
          if (typeof parsed === "string") {
            throw new ApiError("Malformed JSON response", response.status, parsed);
          }
          return parsed as JsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ServiceBrokerClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceBrokerClient {
  return new ServiceBrokerClient(options);
}
