/**
 * Zero-dependency TypeScript SDK for the ETSI GS MEC 010-2 Part 2 application
 * package management API (`apisguru-apis-etsi.local-mec010-2_apppkgmgmt-2.1.1-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/app_packages", operationId: "app_packagesGET" },
  { method: "POST", path: "/app_packages", operationId: "app_packagesPOST" },
  { method: "GET", path: "/app_packages/{appPkgId}", operationId: "app_packageGET" },
  { method: "PATCH", path: "/app_packages/{appPkgId}", operationId: "app_packagePATCH" },
  { method: "DELETE", path: "/app_packages/{appPkgId}", operationId: "app_packageDELETE" },
  { method: "GET", path: "/app_packages/{appPkgId}/appd", operationId: "appPkgIdGET" },
  { method: "GET", path: "/app_packages/{appPkgId}/package_content", operationId: "appPkgGET" },
  { method: "PUT", path: "/app_packages/{appPkgId}/package_content", operationId: "appPkgPUT" },
  { method: "GET", path: "/onboarded_app_packages/{appDId}/appd", operationId: "appDGET" },
  { method: "GET", path: "/onboarded_app_packages/{appDId}/package_content", operationId: "appDIdGET" },
  { method: "PUT", path: "/onboarded_app_packages/{appDId}/package_content", operationId: "appDIdPUT" },
  { method: "GET", path: "/subscriptions", operationId: "subscriptionsGET" },
  { method: "POST", path: "/subscriptions", operationId: "subscriptionsPOST" },
  { method: "GET", path: "/subscriptions/{subscriptionId}", operationId: "individualSubscriptionGET" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}", operationId: "individualSubscriptionDELETE" },
  { method: "POST", path: "/user_defined_notification", operationId: "app_pkg_notificationPOST" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Link to a related resource. */
export interface LinkType {
  readonly href: string;
}

/** Checksum of an application package artifact. */
export interface Checksum {
  readonly algorithm: string;
  readonly hash: string;
}

/** Key/value bag carrying vendor specific data. */
export type KeyValuePairs = Readonly<Record<string, unknown>>;

/** Onboarding state of an application package. */
export type OnboardingState = "CREATED" | "UPLOADING" | "PROCESSING" | "ONBOARDED";

/** Operational state of an onboarded application package. */
export type OperationalState = "ENABLED" | "DISABLED";

/** Usage state of an onboarded application package instance. */
export type UsageState = "IN_USE" | "NOT_IN_USE";

/** Links related to an {@link AppPkgInfo} resource. */
export interface AppPkgInfoLinks {
  readonly self: LinkType;
  readonly appD: LinkType;
  readonly appPkgContent: LinkType;
}

/** Representation of an application package resource. */
export interface AppPkgInfo {
  readonly id: string;
  readonly appDId: string;
  readonly appName: string;
  readonly appProvider?: string;
  readonly appSoftwareVersion: string;
  readonly appDVersion: string;
  readonly checksum: Checksum;
  readonly softwareImages?: unknown;
  readonly additionalArtifacts?: unknown;
  readonly onboardingState: OnboardingState;
  readonly operationalState: OperationalState;
  readonly usageState: UsageState;
  readonly userDefinedData?: KeyValuePairs;
  readonly _links: AppPkgInfoLinks;
}

/** Payload used to onboard a new application package. */
export interface CreateAppPkg {
  readonly appPkgName: string;
  readonly appPkgVersion: string;
  readonly appPkgPath: string;
  readonly appProvider?: string;
  readonly checksum: Checksum;
  readonly userDefinedData?: KeyValuePairs;
}

/** Operational state change for an application package. */
export interface AppPkgInfoModifications {
  readonly operationState: OperationalState;
}

/** Subscribed notification type. */
export type SubscriptionType = "AppPackageOnBoarding" | "AppPacakgeOperationChange" | "AppPackageDeletion";

/** Input parameters for creating a subscription. */
export interface AppPkgSubscription {
  readonly callbackUri: string;
  readonly subsctiptionType: SubscriptionType;
  readonly appPkgFilter?: readonly string[];
}

/** Links related to an {@link AppPkgSubscriptionInfo} resource. */
export interface AppPkgSubscriptionInfoLinks {
  readonly self: LinkType;
}

/** Representation of an individual subscription. */
export interface AppPkgSubscriptionInfo {
  readonly id: string;
  readonly subscriptionType: SubscriptionType;
  readonly callbackUri: string;
  readonly _links: AppPkgSubscriptionInfoLinks;
}

/** Plain subscription reference carried inside link lists. */
export interface SubscriptionRef {
  readonly href: string;
  readonly subsctiptionType: SubscriptionType;
}

/** Links of an {@link AppPkgSubscriptionLinkList}. */
export interface AppPkgSubscriptionLinkListLinks {
  readonly self: LinkType;
  readonly subscriptions?: readonly SubscriptionRef[];
}

/** Subscription link list of notification on application package management. */
export interface AppPkgSubscriptionLinkList {
  readonly _links: AppPkgSubscriptionLinkListLinks;
}

/** Notification type discriminator. */
export type NotificationType =
  | "AppPackageOnBoarded"
  | "AppPacakgeEnabled"
  | "AppPacakgeDisabled"
  | "AppPackageDeleted";

/** Time stamp with nanosecond precision. */
export interface TimeStamp {
  readonly seconds: number;
  readonly nanoSeconds: number;
}

/** Notification payload sent to subscribed endpoints. */
export interface AppPkgNotification {
  readonly id: string;
  readonly notificationType: NotificationType;
  readonly subscriptionId: string;
  readonly timeStamp: TimeStamp;
  readonly appPkgId: string;
  readonly appDId: string;
  readonly operationalState: OperationalState;
  readonly _links: { readonly subscription: LinkType };
}

/** RFC 7807 problem details returned for error responses. */
export interface ProblemDetails {
  readonly type?: string;
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
  readonly instance?: string;
}

/** Query parameters shared by the list/representation operations. */
export interface FilterParams {
  filter?: string;
  all_fields?: string;
  fields?: string;
  exclude_fields?: string;
  exclude_default?: string;
}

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

const DEFAULT_BASE_URL = "http://etsi.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestInitExt {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly rawBody?: BodyInit;
  readonly contentType?: string;
  readonly accept?: string;
  readonly options?: RequestOptions;
}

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

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("..")) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string, ok: boolean, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.includes("json")) {
    return text;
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

/**
 * Typed client for the ETSI MEC application package management API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://etsi.local" });
 * const packages = await client.listAppPackages();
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

  /** Expand a templated path and attach query parameters. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const expanded = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeSegment(value);
    });
    const url = new URL(`${base}${expanded.startsWith("/") ? expanded : `/${expanded}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /app_packages` — query the on-boarded application packages. */
  async listAppPackages(params: FilterParams = {}, options: RequestOptions = {}): Promise<AppPkgInfo[]> {
    return this.request<AppPkgInfo[]>("GET", "/app_packages", { query: toQuery(params), options });
  }

  /** `POST /app_packages` — on-board a new application package. */
  async createAppPackage(body: CreateAppPkg, options: RequestOptions = {}): Promise<AppPkgInfo[]> {
    return this.request<AppPkgInfo[]>("POST", "/app_packages", { body, options });
  }

  /** `GET /app_packages/{appPkgId}` — query one application package. */
  async getAppPackage(appPkgId: string, options: RequestOptions = {}): Promise<AppPkgInfo> {
    return this.request<AppPkgInfo>("GET", "/app_packages/{appPkgId}", {
      pathParams: { appPkgId },
      options,
    });
  }

  /** `PATCH /app_packages/{appPkgId}` — update the operational state. */
  async updateAppPackage(
    appPkgId: string,
    body: AppPkgInfoModifications,
    options: RequestOptions = {}
  ): Promise<AppPkgInfoModifications> {
    return this.request<AppPkgInfoModifications>("PATCH", "/app_packages/{appPkgId}", {
      pathParams: { appPkgId },
      body,
      options,
    });
  }

  /** `DELETE /app_packages/{appPkgId}` — delete one application package. */
  async deleteAppPackage(appPkgId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/app_packages/{appPkgId}", {
      pathParams: { appPkgId },
      options,
    });
  }

  /** `GET /app_packages/{appPkgId}/appd` — read the AppD content. */
  async getAppDescriptor(
    appPkgId: string,
    params: FilterParams = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("GET", "/app_packages/{appPkgId}/appd", {
      pathParams: { appPkgId },
      query: toQuery(params),
      accept: "application/zip, text/plain",
      options,
    });
  }

  /** `GET /app_packages/{appPkgId}/package_content` — fetch package content. */
  async getPackageContent(appPkgId: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/app_packages/{appPkgId}/package_content", {
      pathParams: { appPkgId },
      accept: "application/zip",
      options,
    });
  }

  /** `PUT /app_packages/{appPkgId}/package_content` — upload package content. */
  async uploadPackageContent(appPkgId: string, content: BodyInit, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("PUT", "/app_packages/{appPkgId}/package_content", {
      pathParams: { appPkgId },
      rawBody: content,
      contentType: "application/zip",
      options,
    });
  }

  /** `GET /onboarded_app_packages/{appDId}/appd` — read the AppD content by AppD id. */
  async getAppDescriptorByAppD(
    appDId: string,
    params: FilterParams = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("GET", "/onboarded_app_packages/{appDId}/appd", {
      pathParams: { appDId },
      query: toQuery(params),
      accept: "application/zip, text/plain",
      options,
    });
  }

  /** `GET /onboarded_app_packages/{appDId}/package_content` — fetch package content by AppD id. */
  async getPackageContentByAppD(appDId: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/onboarded_app_packages/{appDId}/package_content", {
      pathParams: { appDId },
      accept: "application/zip",
      options,
    });
  }

  /** `PUT /onboarded_app_packages/{appDId}/package_content` — upload package content by AppD id. */
  async uploadPackageContentByAppD(appDId: string, content: BodyInit, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("PUT", "/onboarded_app_packages/{appDId}/package_content", {
      pathParams: { appDId },
      rawBody: content,
      contentType: "application/zip",
      options,
    });
  }

  /** `GET /subscriptions` — retrieve subscription information. */
  async listSubscriptions(options: RequestOptions = {}): Promise<AppPkgSubscriptionLinkList> {
    return this.request<AppPkgSubscriptionLinkList>("GET", "/subscriptions", { options });
  }

  /** `POST /subscriptions` — subscribe to application package notifications. */
  async createSubscription(body: AppPkgSubscription, options: RequestOptions = {}): Promise<AppPkgSubscriptionInfo> {
    return this.request<AppPkgSubscriptionInfo>("POST", "/subscriptions", { body, options });
  }

  /** `GET /subscriptions/{subscriptionId}` — read one subscription. */
  async getSubscription(subscriptionId: string, options: RequestOptions = {}): Promise<AppPkgSubscriptionInfo> {
    return this.request<AppPkgSubscriptionInfo>("GET", "/subscriptions/{subscriptionId}", {
      pathParams: { subscriptionId },
      options,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}` — delete one subscription. */
  async deleteSubscription(subscriptionId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/subscriptions/{subscriptionId}", {
      pathParams: { subscriptionId },
      options,
    });
  }

  /** `POST /user_defined_notification` — register a notification endpoint. */
  async sendNotification(body: AppPkgNotification, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("POST", "/user_defined_notification", { body, options });
  }

  private async request<T>(
    method: string,
    path: string,
    init: RequestInitExt & { pathParams?: Record<string, string> } = {}
  ): Promise<T> {
    const url = this.buildUrl(path, init.pathParams ?? {}, init.query ?? {});
    const options = init.options ?? {};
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
        headers.set("Accept", init.accept ?? "application/json");

        let payload: BodyInit | undefined;
        if (init.rawBody !== undefined) {
          payload = init.rawBody;
          headers.set("Content-Type", init.contentType ?? "application/octet-stream");
        } else if (init.body !== undefined) {
          payload = JSON.stringify(init.body);
          headers.set("Content-Type", "application/json");
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          requestInit.body = payload;
        }

        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.headers.get("Content-Type") ?? "");

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, this.baseDelayMs, attempt));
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
}

function toQuery(params: FilterParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      query[key] = value;
    }
  }
  return query;
}

function retryDelay(response: Response, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
