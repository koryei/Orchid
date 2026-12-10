/**
 * Zero-dependency TypeScript SDK for the Codat Sync for Commerce API
 * (`apisguru-apis-codat.io-sync-for-commerce-1.1-openapi`).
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
    path: "/clients/{clientId}/config/ui/accounts/platform/{platformKey}",
    operationId: "get-visible-accounts",
  },
  { method: "POST", path: "/companies/{companyId}/sync/commerce/latest", operationId: "request-sync" },
  { method: "GET", path: "/config/companies/{companyId}/sync/commerce", operationId: "get-configuration" },
  { method: "POST", path: "/config/companies/{companyId}/sync/commerce", operationId: "set-configuration" },
  { method: "GET", path: "/config/integrations", operationId: "list-integrations" },
  { method: "GET", path: "/config/integrations/{platformKey}/branding", operationId: "get-integration-branding" },
  {
    method: "GET",
    path: "/config/sync/commerce/{commerceKey}/{accountingKey}/start",
    operationId: "get-sync-flow-url",
  },
  { method: "GET", path: "/meta/companies", operationId: "list-companies" },
  { method: "POST", path: "/meta/companies/sync", operationId: "create-company" },
  { method: "GET", path: "/meta/companies/{companyId}/connections", operationId: "list-connections" },
  { method: "POST", path: "/meta/companies/{companyId}/connections", operationId: "create-connection" },
  {
    method: "PATCH",
    path: "/meta/companies/{companyId}/connections/{connectionId}",
    operationId: "update-connection",
  },
  {
    method: "POST",
    path: "/meta/companies/{companyId}/sync/commerce/historic",
    operationId: "request-sync-for-date-range",
  },
  { method: "GET", path: "/meta/companies/{companyId}/sync/commerce/status", operationId: "get-sync-status" },
  {
    method: "PATCH",
    path: "/sync/commerce/config/ui/accounts/platform/{commerceKey}",
    operationId: "update-visible-accounts-sync-flow",
  },
  { method: "GET", path: "/sync/commerce/config/ui/text", operationId: "get-config-text-sync-flow" },
  { method: "PATCH", path: "/sync/commerce/config/ui/text", operationId: "update-config-text-sync-flow" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as `Authorization: Basic <base64(apiKey)>`. */
  apiKey?: string;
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

/** Hypertext reference used by Codat paging links. */
export interface HalRef {
  readonly href?: string;
}

/** Paging links returned alongside list responses. */
export interface Links {
  readonly self: HalRef;
  readonly current: HalRef;
  readonly next?: HalRef;
  readonly previous?: HalRef;
}

/** Standard Codat paging envelope. */
export interface PagingInfo {
  readonly pageNumber: number;
  readonly pageSize: number;
  readonly totalResults: number;
  readonly _links: Links;
}

/** A company in Codat representing an SMB. */
export interface Company {
  readonly id: string;
  readonly name: string;
  readonly redirect: string;
  readonly created?: string;
  readonly createdByUserName?: string;
  readonly description?: string;
  readonly lastSync?: string;
  readonly platform?: string;
  readonly dataConnections?: readonly Connection[];
}

/** A connection between a company and a source of data. */
export interface Connection {
  readonly id: string;
  readonly integrationId: string;
  readonly integrationKey: string;
  readonly sourceId: string;
  readonly platformName: string;
  readonly linkUrl: string;
  readonly status: string;
  readonly created: string;
  readonly sourceType?: string;
  readonly lastSync?: string;
  readonly connectionInfo?: Record<string, string>;
}

/** A datatype feature supported by an integration. */
export interface DataTypeFeature {
  readonly datatype: string;
  readonly supportedFeatures: readonly { readonly featureType: string; readonly featureState: string }[];
}

/** An integration supported by Codat. */
export interface Integration {
  readonly key: string;
  readonly name: string;
  readonly logoUrl: string;
  readonly enabled: boolean;
  readonly isBeta?: boolean;
  readonly isOfflineConnector?: boolean;
  readonly integrationId?: string;
  readonly sourceId?: string;
  readonly sourceType?: string;
  readonly dataProvidedBy?: string;
  readonly datatypeFeatures?: readonly DataTypeFeature[];
}

/** Paged list of integrations. */
export interface Integrations extends PagingInfo {
  readonly results: readonly Integration[];
}

/** Paged list of companies. */
export interface Companies extends PagingInfo {
  readonly results: readonly Company[];
}

/** Paged list of connections. */
export interface Connections extends PagingInfo {
  readonly results: readonly Connection[];
}

/** Branding image reference. */
export interface BrandingImage {
  readonly image?: { readonly alt?: string; readonly src?: string };
}

/** Integration branding assets. */
export interface Branding {
  readonly sourceId?: string;
  readonly logo?: { readonly full?: BrandingImage; readonly square?: BrandingImage };
  readonly button?: { readonly default?: BrandingImage; readonly hover?: BrandingImage };
}

/** Account option usable in a configuration section. */
export interface AccountOption {
  readonly id: string;
  readonly name?: string | null;
  readonly nominalCode?: string | null;
  readonly classification?: string | null;
}

/** G/L account configuration. */
export interface ConfigAccount {
  readonly accountOptions?: readonly AccountOption[] | null;
  readonly descriptionText?: string | null;
  readonly labelText?: string | null;
  readonly required?: boolean;
  readonly selectedAccountId?: string | null;
}

/** Option exposed by the accounting software. */
export interface Option {
  readonly id: string;
  readonly name?: string | null;
}

/** Sync configuration for a company. */
export interface Configuration {
  readonly fees?: Record<string, unknown>;
  readonly newPayments?: Record<string, unknown>;
  readonly payments?: Record<string, unknown>;
  readonly sales?: Record<string, unknown>;
}

/** Summary of a commerce sync. */
export interface SyncSummary {
  readonly commerceSyncId?: string;
  readonly companyId?: string;
  readonly dataConnections?: readonly Connection[] | null;
  readonly dataPushed?: boolean;
  readonly errorMessage?: string | null;
  readonly syncDateRangeUtc?: DateRange;
  readonly syncExceptionMessage?: string | null;
  readonly syncStatus?: string | null;
  readonly syncStatusCode?: number;
  readonly syncUtc?: string | null;
}

/** Date range accepted by historic sync requests. */
export interface DateRange {
  readonly start?: string;
  readonly finish?: string;
}

/** Arguments for syncing up to the latest (or a given) date. */
export interface SyncToLatestArgs {
  readonly syncTo?: string | null;
}

/** Visible accounts on Sync Flow. */
export interface VisibleAccounts {
  readonly visibleAccounts?: readonly string[] | null;
}

/** Localization entry for a Sync Flow text field. */
export interface Localization {
  readonly required?: boolean;
  readonly text?: string | null;
}

/** Preferences for Sync Flow text fields, keyed by field name. */
export type LocalizationInfo = Record<string, Localization>;

/** Sync Flow URL payload. */
export interface SyncFlowUrl {
  readonly url?: string;
}

/** Payload used to create a sync-for-commerce company. */
export interface CreateCompany {
  readonly name: string;
}

/** Payload used to update a data connection. */
export interface UpdateConnection {
  readonly status?: string | null;
}

/** Paging and filtering parameters accepted by Codat list endpoints. */
export interface ListParams {
  page?: number;
  pageSize?: number;
  query?: string;
  orderBy?: string;
}

const DEFAULT_BASE_URL = "https://www.codat.io";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function pagingQuery(params: ListParams): Record<string, QueryValue> {
  return {
    page: params.page ?? 1,
    pageSize: params.pageSize,
    query: params.query,
    orderBy: params.orderBy,
  };
}

/**
 * Typed client for the Codat Sync for Commerce API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CODAT_API_KEY });
 * const companies = await client.listCompanies({ page: 1 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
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

  /** `GET /clients/{clientId}/config/ui/accounts/platform/{platformKey}` */
  getVisibleAccounts(clientId: string, platformKey: string, options: RequestOptions = {}): Promise<VisibleAccounts> {
    return this.request<VisibleAccounts>(
      "GET",
      "/clients/{clientId}/config/ui/accounts/platform/{platformKey}",
      { clientId, platformKey },
      {},
      undefined,
      options
    );
  }

  /** `POST /companies/{companyId}/sync/commerce/latest` */
  requestSync(companyId: string, args: SyncToLatestArgs = {}, options: RequestOptions = {}): Promise<SyncSummary> {
    return this.request<SyncSummary>(
      "POST",
      "/companies/{companyId}/sync/commerce/latest",
      { companyId },
      {},
      args,
      options
    );
  }

  /** `GET /config/companies/{companyId}/sync/commerce` */
  getConfiguration(companyId: string, options: RequestOptions = {}): Promise<Configuration> {
    return this.request<Configuration>(
      "GET",
      "/config/companies/{companyId}/sync/commerce",
      { companyId },
      {},
      undefined,
      options
    );
  }

  /** `POST /config/companies/{companyId}/sync/commerce` */
  setConfiguration(companyId: string, options: RequestOptions = {}): Promise<Configuration> {
    return this.request<Configuration>(
      "POST",
      "/config/companies/{companyId}/sync/commerce",
      { companyId },
      {},
      undefined,
      options
    );
  }

  /** `GET /config/integrations` */
  listIntegrations(params: ListParams = {}, options: RequestOptions = {}): Promise<Integrations> {
    return this.request<Integrations>("GET", "/config/integrations", {}, pagingQuery(params), undefined, options);
  }

  /** `GET /config/integrations/{platformKey}/branding` */
  getIntegrationBranding(platformKey: string, options: RequestOptions = {}): Promise<Branding> {
    return this.request<Branding>(
      "GET",
      "/config/integrations/{platformKey}/branding",
      { platformKey },
      {},
      undefined,
      options
    );
  }

  /** `GET /config/sync/commerce/{commerceKey}/{accountingKey}/start` */
  getSyncFlowUrl(
    commerceKey: string,
    accountingKey: string,
    merchantIdentifier?: string,
    options: RequestOptions = {}
  ): Promise<SyncFlowUrl> {
    return this.request<SyncFlowUrl>(
      "GET",
      "/config/sync/commerce/{commerceKey}/{accountingKey}/start",
      { commerceKey, accountingKey },
      { merchantIdentifier },
      undefined,
      options
    );
  }

  /** `GET /meta/companies` */
  listCompanies(params: ListParams = {}, options: RequestOptions = {}): Promise<Companies> {
    return this.request<Companies>("GET", "/meta/companies", {}, pagingQuery(params), undefined, options);
  }

  /** `POST /meta/companies/sync` */
  createCompany(body: CreateCompany, options: RequestOptions = {}): Promise<Company> {
    return this.request<Company>("POST", "/meta/companies/sync", {}, {}, body, options);
  }

  /** `GET /meta/companies/{companyId}/connections` */
  listConnections(companyId: string, params: ListParams = {}, options: RequestOptions = {}): Promise<Connections> {
    return this.request<Connections>(
      "GET",
      "/meta/companies/{companyId}/connections",
      { companyId },
      pagingQuery(params),
      undefined,
      options
    );
  }

  /** `POST /meta/companies/{companyId}/connections` */
  createConnection(companyId: string, body?: string, options: RequestOptions = {}): Promise<Connection> {
    return this.request<Connection>(
      "POST",
      "/meta/companies/{companyId}/connections",
      { companyId },
      {},
      body,
      options
    );
  }

  /** `PATCH /meta/companies/{companyId}/connections/{connectionId}` */
  updateConnection(
    companyId: string,
    connectionId: string,
    body: UpdateConnection,
    options: RequestOptions = {}
  ): Promise<Connection> {
    return this.request<Connection>(
      "PATCH",
      "/meta/companies/{companyId}/connections/{connectionId}",
      { companyId, connectionId },
      {},
      body,
      options
    );
  }

  /** `POST /meta/companies/{companyId}/sync/commerce/historic` */
  requestSyncForDateRange(companyId: string, body: DateRange, options: RequestOptions = {}): Promise<SyncSummary> {
    return this.request<SyncSummary>(
      "POST",
      "/meta/companies/{companyId}/sync/commerce/historic",
      { companyId },
      {},
      body,
      options
    );
  }

  /** `GET /meta/companies/{companyId}/sync/commerce/status` */
  async getSyncStatus(companyId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "GET",
      "/meta/companies/{companyId}/sync/commerce/status",
      { companyId },
      {},
      undefined,
      options
    );
  }

  /** `PATCH /sync/commerce/config/ui/accounts/platform/{commerceKey}` */
  updateVisibleAccountsSyncFlow(
    commerceKey: string,
    body: VisibleAccounts,
    options: RequestOptions = {}
  ): Promise<VisibleAccounts> {
    return this.request<VisibleAccounts>(
      "PATCH",
      "/sync/commerce/config/ui/accounts/platform/{commerceKey}",
      { commerceKey },
      {},
      body,
      options
    );
  }

  /** `GET /sync/commerce/config/ui/text` */
  getConfigTextSyncFlow(options: RequestOptions = {}): Promise<LocalizationInfo> {
    return this.request<LocalizationInfo>("GET", "/sync/commerce/config/ui/text", {}, {}, undefined, options);
  }

  /** `PATCH /sync/commerce/config/ui/text` */
  updateConfigTextSyncFlow(body: LocalizationInfo, options: RequestOptions = {}): Promise<LocalizationInfo> {
    return this.request<LocalizationInfo>("PATCH", "/sync/commerce/config/ui/text", {}, {}, body, options);
  }

  /** Execute any operation by its manifest entry. */
  async call(
    endpoint: EndpointSpec,
    pathParams: Record<string, string> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(endpoint.method, endpoint.path, pathParams, {}, undefined, options);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, query);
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
        if (this.apiKey !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Basic ${btoa(this.apiKey)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = typeof body === "string" ? body : JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
