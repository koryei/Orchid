/**
 * Zero-dependency TypeScript SDK for the App Engine Admin API
 * (`apisguru-apis-googleapis.com-appengine-v1-openapi`).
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
  { method: "POST", path: "/v1/apps", operationId: "appengine.apps.create" },
  { method: "GET", path: "/v1/apps/{appsId}", operationId: "appengine.apps.get" },
  { method: "PATCH", path: "/v1/apps/{appsId}", operationId: "appengine.apps.patch" },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/authorizedCertificates",
    operationId: "appengine.apps.authorizedCertificates.list",
  },
  {
    method: "POST",
    path: "/v1/apps/{appsId}/authorizedCertificates",
    operationId: "appengine.apps.authorizedCertificates.create",
  },
  {
    method: "DELETE",
    path: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
    operationId: "appengine.apps.authorizedCertificates.delete",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
    operationId: "appengine.apps.authorizedCertificates.get",
  },
  {
    method: "PATCH",
    path: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
    operationId: "appengine.apps.authorizedCertificates.patch",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/authorizedDomains",
    operationId: "appengine.apps.authorizedDomains.list",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/domainMappings",
    operationId: "appengine.apps.domainMappings.list",
  },
  {
    method: "POST",
    path: "/v1/apps/{appsId}/domainMappings",
    operationId: "appengine.apps.domainMappings.create",
  },
  {
    method: "DELETE",
    path: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
    operationId: "appengine.apps.domainMappings.delete",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
    operationId: "appengine.apps.domainMappings.get",
  },
  {
    method: "PATCH",
    path: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
    operationId: "appengine.apps.domainMappings.patch",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/firewall/ingressRules",
    operationId: "appengine.apps.firewall.ingressRules.list",
  },
  {
    method: "POST",
    path: "/v1/apps/{appsId}/firewall/ingressRules",
    operationId: "appengine.apps.firewall.ingressRules.create",
  },
  {
    method: "DELETE",
    path: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
    operationId: "appengine.apps.firewall.ingressRules.delete",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
    operationId: "appengine.apps.firewall.ingressRules.get",
  },
  {
    method: "PATCH",
    path: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
    operationId: "appengine.apps.firewall.ingressRules.patch",
  },
  {
    method: "POST",
    path: "/v1/apps/{appsId}/firewall/ingressRules:batchUpdate",
    operationId: "appengine.apps.firewall.ingressRules.batchUpdate",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/locations",
    operationId: "appengine.apps.locations.list",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/locations/{locationsId}",
    operationId: "appengine.apps.locations.get",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/operations",
    operationId: "appengine.apps.operations.list",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/operations/{operationsId}",
    operationId: "appengine.apps.operations.get",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/services",
    operationId: "appengine.apps.services.list",
  },
  {
    method: "DELETE",
    path: "/v1/apps/{appsId}/services/{servicesId}",
    operationId: "appengine.apps.services.delete",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/services/{servicesId}",
    operationId: "appengine.apps.services.get",
  },
  {
    method: "PATCH",
    path: "/v1/apps/{appsId}/services/{servicesId}",
    operationId: "appengine.apps.services.patch",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/services/{servicesId}/versions",
    operationId: "appengine.apps.services.versions.list",
  },
  {
    method: "POST",
    path: "/v1/apps/{appsId}/services/{servicesId}/versions",
    operationId: "appengine.apps.services.versions.create",
  },
  {
    method: "DELETE",
    path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
    operationId: "appengine.apps.services.versions.delete",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
    operationId: "appengine.apps.services.versions.get",
  },
  {
    method: "PATCH",
    path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
    operationId: "appengine.apps.services.versions.patch",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances",
    operationId: "appengine.apps.services.versions.instances.list",
  },
  {
    method: "DELETE",
    path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
    operationId: "appengine.apps.services.versions.instances.delete",
  },
  {
    method: "GET",
    path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
    operationId: "appengine.apps.services.versions.instances.get",
  },
  {
    method: "POST",
    path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}:debug",
    operationId: "appengine.apps.services.versions.instances.debug",
  },
  { method: "GET", path: "/v1/apps/{appsId}:listRuntimes", operationId: "appengine.apps.listRuntimes" },
  { method: "POST", path: "/v1/apps/{appsId}:repair", operationId: "appengine.apps.repair" },
  {
    method: "GET",
    path: "/v1/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains",
    operationId: "appengine.projects.locations.applications.authorizedDomains.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a JSON request body. */
export type BodyValue = Record<string, unknown> | readonly unknown[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Query parameters shared by every App Engine operation. */
export interface GlobalParams {
  /** V1 error format (`1` or `2`). */
  dollarXgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response (`json`, `media`, `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota quotaUser. */
  quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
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

const DEFAULT_BASE_URL = "https://appengine.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function pathSegment(value: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\]/.test(value)) {
    throw new Error(`Invalid path segment: ${value}`);
  }
  return encodeURIComponent(value);
}

function mergeQuery(
  global: GlobalParams | undefined,
  query: Record<string, QueryValue> | undefined
): Record<string, QueryValue> {
  return {
    "$.xgafv": global?.dollarXgafv,
    access_token: global?.accessToken,
    alt: global?.alt,
    callback: global?.callback,
    fields: global?.fields,
    key: global?.key,
    oauth_token: global?.oauthToken,
    prettyPrint: global?.prettyPrint,
    quotaUser: global?.quotaUser,
    upload_protocol: global?.uploadProtocol,
    uploadType: global?.uploadType,
    ...(query ?? {}),
  };
}

/**
 * Typed client for the App Engine Admin API.
 *
 * @example
 * const client = new OrchidClient();
 * const app = await client.appsGet({ appsId: "myapp" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a template path plus query parameters. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(template) || template.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const resolved = template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return pathSegment(value);
    });
    if (resolved.includes("{") || resolved.includes("}")) {
      throw new Error(`Unresolved path template: ${template}`);
    }
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private async send(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: BodyValue | undefined,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(template, pathParams, query);
    const hasBody = body !== undefined;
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `POST /v1/apps` — creates an App Engine application. */
  appsCreate(
    body?: BodyValue,
    global: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send("POST", "/v1/apps", {}, mergeQuery(global, undefined), body, options);
  }

  /** `GET /v1/apps/{appsId}` — gets information about an application. */
  appsGet(
    params: { appsId: string; includeExtraData?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}",
      { appsId: params.appsId },
      mergeQuery(params, { includeExtraData: params.includeExtraData }),
      undefined,
      options
    );
  }

  /** `PATCH /v1/apps/{appsId}` — updates the specified application resource. */
  appsPatch(
    params: { appsId: string; updateMask?: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "PATCH",
      "/v1/apps/{appsId}",
      { appsId: params.appsId },
      mergeQuery(params, { updateMask: params.updateMask }),
      body,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/authorizedCertificates` — lists SSL certificates. */
  authorizedCertificatesList(
    params: { appsId: string; pageSize?: number; pageToken?: string; view?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/authorizedCertificates",
      { appsId: params.appsId },
      mergeQuery(params, {
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        view: params.view,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/apps/{appsId}/authorizedCertificates` — uploads an SSL certificate. */
  authorizedCertificatesCreate(
    params: { appsId: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "POST",
      "/v1/apps/{appsId}/authorizedCertificates",
      { appsId: params.appsId },
      mergeQuery(params, undefined),
      body,
      options
    );
  }

  /** `DELETE /v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}`. */
  authorizedCertificatesDelete(
    params: { appsId: string; authorizedCertificatesId: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "DELETE",
      "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
      { appsId: params.appsId, authorizedCertificatesId: params.authorizedCertificatesId },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}`. */
  authorizedCertificatesGet(
    params: { appsId: string; authorizedCertificatesId: string; view?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
      { appsId: params.appsId, authorizedCertificatesId: params.authorizedCertificatesId },
      mergeQuery(params, { view: params.view }),
      undefined,
      options
    );
  }

  /** `PATCH /v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}`. */
  authorizedCertificatesPatch(
    params: { appsId: string; authorizedCertificatesId: string; updateMask?: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "PATCH",
      "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
      { appsId: params.appsId, authorizedCertificatesId: params.authorizedCertificatesId },
      mergeQuery(params, { updateMask: params.updateMask }),
      body,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/authorizedDomains` — lists authorized domains. */
  authorizedDomainsList(
    params: { appsId: string; pageSize?: number; pageToken?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/authorizedDomains",
      { appsId: params.appsId },
      mergeQuery(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/domainMappings` — lists domain mappings. */
  domainMappingsList(
    params: { appsId: string; pageSize?: number; pageToken?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/domainMappings",
      { appsId: params.appsId },
      mergeQuery(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      undefined,
      options
    );
  }

  /** `POST /v1/apps/{appsId}/domainMappings` — maps a domain to an application. */
  domainMappingsCreate(
    params: { appsId: string; overrideStrategy?: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "POST",
      "/v1/apps/{appsId}/domainMappings",
      { appsId: params.appsId },
      mergeQuery(params, { overrideStrategy: params.overrideStrategy }),
      body,
      options
    );
  }

  /** `DELETE /v1/apps/{appsId}/domainMappings/{domainMappingsId}`. */
  domainMappingsDelete(
    params: { appsId: string; domainMappingsId: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "DELETE",
      "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
      { appsId: params.appsId, domainMappingsId: params.domainMappingsId },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/domainMappings/{domainMappingsId}`. */
  domainMappingsGet(
    params: { appsId: string; domainMappingsId: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
      { appsId: params.appsId, domainMappingsId: params.domainMappingsId },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `PATCH /v1/apps/{appsId}/domainMappings/{domainMappingsId}`. */
  domainMappingsPatch(
    params: { appsId: string; domainMappingsId: string; updateMask?: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "PATCH",
      "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
      { appsId: params.appsId, domainMappingsId: params.domainMappingsId },
      mergeQuery(params, { updateMask: params.updateMask }),
      body,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/firewall/ingressRules` — lists firewall rules. */
  ingressRulesList(
    params: { appsId: string; matchingAddress?: string; pageSize?: number; pageToken?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/firewall/ingressRules",
      { appsId: params.appsId },
      mergeQuery(params, {
        matchingAddress: params.matchingAddress,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/apps/{appsId}/firewall/ingressRules` — creates a firewall rule. */
  ingressRulesCreate(
    params: { appsId: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "POST",
      "/v1/apps/{appsId}/firewall/ingressRules",
      { appsId: params.appsId },
      mergeQuery(params, undefined),
      body,
      options
    );
  }

  /** `DELETE /v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}`. */
  ingressRulesDelete(
    params: { appsId: string; ingressRulesId: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "DELETE",
      "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
      { appsId: params.appsId, ingressRulesId: params.ingressRulesId },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}`. */
  ingressRulesGet(
    params: { appsId: string; ingressRulesId: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
      { appsId: params.appsId, ingressRulesId: params.ingressRulesId },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `PATCH /v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}`. */
  ingressRulesPatch(
    params: { appsId: string; ingressRulesId: string; updateMask?: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "PATCH",
      "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
      { appsId: params.appsId, ingressRulesId: params.ingressRulesId },
      mergeQuery(params, { updateMask: params.updateMask }),
      body,
      options
    );
  }

  /** `POST /v1/apps/{appsId}/firewall/ingressRules:batchUpdate`. */
  ingressRulesBatchUpdate(
    params: { appsId: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "POST",
      "/v1/apps/{appsId}/firewall/ingressRules:batchUpdate",
      { appsId: params.appsId },
      mergeQuery(params, undefined),
      body,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/locations` — lists supported locations. */
  locationsList(
    params: { appsId: string; filter?: string; pageSize?: number; pageToken?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/locations",
      { appsId: params.appsId },
      mergeQuery(params, {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/locations/{locationsId}` — gets a location. */
  locationsGet(
    params: { appsId: string; locationsId: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/locations/{locationsId}",
      { appsId: params.appsId, locationsId: params.locationsId },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/operations` — lists long-running operations. */
  operationsList(
    params: { appsId: string; filter?: string; pageSize?: number; pageToken?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/operations",
      { appsId: params.appsId },
      mergeQuery(params, {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/operations/{operationsId}` — gets an operation. */
  operationsGet(
    params: { appsId: string; operationsId: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/operations/{operationsId}",
      { appsId: params.appsId, operationsId: params.operationsId },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/services` — lists the services of an application. */
  servicesList(
    params: { appsId: string; pageSize?: number; pageToken?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/services",
      { appsId: params.appsId },
      mergeQuery(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      undefined,
      options
    );
  }

  /** `DELETE /v1/apps/{appsId}/services/{servicesId}`. */
  servicesDelete(
    params: { appsId: string; servicesId: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "DELETE",
      "/v1/apps/{appsId}/services/{servicesId}",
      { appsId: params.appsId, servicesId: params.servicesId },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/services/{servicesId}`. */
  servicesGet(
    params: { appsId: string; servicesId: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/services/{servicesId}",
      { appsId: params.appsId, servicesId: params.servicesId },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `PATCH /v1/apps/{appsId}/services/{servicesId}`. */
  servicesPatch(
    params: { appsId: string; servicesId: string; migrateTraffic?: boolean; updateMask?: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "PATCH",
      "/v1/apps/{appsId}/services/{servicesId}",
      { appsId: params.appsId, servicesId: params.servicesId },
      mergeQuery(params, { migrateTraffic: params.migrateTraffic, updateMask: params.updateMask }),
      body,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/services/{servicesId}/versions` — lists versions. */
  versionsList(
    params: {
      appsId: string;
      servicesId: string;
      pageSize?: number;
      pageToken?: string;
      view?: string;
    } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/services/{servicesId}/versions",
      { appsId: params.appsId, servicesId: params.servicesId },
      mergeQuery(params, {
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        view: params.view,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/apps/{appsId}/services/{servicesId}/versions` — deploys a version. */
  versionsCreate(
    params: { appsId: string; servicesId: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "POST",
      "/v1/apps/{appsId}/services/{servicesId}/versions",
      { appsId: params.appsId, servicesId: params.servicesId },
      mergeQuery(params, undefined),
      body,
      options
    );
  }

  /** `DELETE /v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}`. */
  versionsDelete(
    params: { appsId: string; servicesId: string; versionsId: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "DELETE",
      "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
      { appsId: params.appsId, servicesId: params.servicesId, versionsId: params.versionsId },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}`. */
  versionsGet(
    params: { appsId: string; servicesId: string; versionsId: string; view?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
      { appsId: params.appsId, servicesId: params.servicesId, versionsId: params.versionsId },
      mergeQuery(params, { view: params.view }),
      undefined,
      options
    );
  }

  /** `PATCH /v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}`. */
  versionsPatch(
    params: { appsId: string; servicesId: string; versionsId: string; updateMask?: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "PATCH",
      "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
      { appsId: params.appsId, servicesId: params.servicesId, versionsId: params.versionsId },
      mergeQuery(params, { updateMask: params.updateMask }),
      body,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances`. */
  instancesList(
    params: { appsId: string; servicesId: string; versionsId: string; pageSize?: number; pageToken?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances",
      { appsId: params.appsId, servicesId: params.servicesId, versionsId: params.versionsId },
      mergeQuery(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      undefined,
      options
    );
  }

  /** `DELETE /v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}`. */
  instancesDelete(
    params: {
      appsId: string;
      servicesId: string;
      versionsId: string;
      instancesId: string;
    } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "DELETE",
      "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
      {
        appsId: params.appsId,
        servicesId: params.servicesId,
        versionsId: params.versionsId,
        instancesId: params.instancesId,
      },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `GET /v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}`. */
  instancesGet(
    params: {
      appsId: string;
      servicesId: string;
      versionsId: string;
      instancesId: string;
    } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
      {
        appsId: params.appsId,
        servicesId: params.servicesId,
        versionsId: params.versionsId,
        instancesId: params.instancesId,
      },
      mergeQuery(params, undefined),
      undefined,
      options
    );
  }

  /** `POST /v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}:debug`. */
  instancesDebug(
    params: {
      appsId: string;
      servicesId: string;
      versionsId: string;
      instancesId: string;
    } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "POST",
      "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}:debug",
      {
        appsId: params.appsId,
        servicesId: params.servicesId,
        versionsId: params.versionsId,
        instancesId: params.instancesId,
      },
      mergeQuery(params, undefined),
      body,
      options
    );
  }

  /** `GET /v1/apps/{appsId}:listRuntimes` — lists available runtimes. */
  appsListRuntimes(
    params: { appsId: string; environment?: string } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/apps/{appsId}:listRuntimes",
      { appsId: params.appsId },
      mergeQuery(params, { environment: params.environment }),
      undefined,
      options
    );
  }

  /** `POST /v1/apps/{appsId}:repair` — recreates required App Engine features. */
  appsRepair(
    params: { appsId: string } & GlobalParams,
    body?: BodyValue,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "POST",
      "/v1/apps/{appsId}:repair",
      { appsId: params.appsId },
      mergeQuery(params, undefined),
      body,
      options
    );
  }

  /** `GET /v1/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains`. */
  projectsLocationsApplicationsAuthorizedDomainsList(
    params: {
      projectsId: string;
      locationsId: string;
      applicationsId: string;
      pageSize?: number;
      pageToken?: string;
    } & GlobalParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(
      "GET",
      "/v1/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains",
      {
        projectsId: params.projectsId,
        locationsId: params.locationsId,
        applicationsId: params.applicationsId,
      },
      mergeQuery(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      undefined,
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
