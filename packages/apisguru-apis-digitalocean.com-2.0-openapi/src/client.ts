/**
 * Zero-dependency TypeScript SDK for the DigitalOcean API (`apisguru-apis-digitalocean.com-2.0-openapi`).
 *
 * Built on Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, findEndpoint, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS, findEndpoint, type EndpointSpec };

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

/** Arguments shared by every generated operation method. */
export interface CallArgs {
  /** Values for `{placeholder}` segments of the operation path. */
  readonly path?: Readonly<Record<string, string | number>>;
  /** Query-string parameters. */
  readonly query?: Readonly<Record<string, QueryValue>>;
  /** Extra request headers. */
  readonly headers?: Readonly<Record<string, string | number | boolean>>;
  /** JSON request body. */
  readonly body?: unknown;
  /** Caller abort signal forwarded to the request. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.digitalocean.com`. */
  readonly baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  readonly token?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://api.digitalocean.com";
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
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

/** Substitute `{placeholder}` segments with URL-encoded values. */
export function expandPath(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the DigitalOcean API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.DIGITALOCEAN_TOKEN });
 * const account = await client.account_get();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** The manifest entry for a method and path pair, if documented. */
  endpoint(method: string, routePath: string): EndpointSpec | undefined {
    return findEndpoint(method, routePath);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(routePath: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = routePath.startsWith("/") ? routePath : `/${routePath}`;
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

  /** Execute any documented operation by HTTP method and path template. */
  async call<T = unknown>(method: string, routePath: string, args: CallArgs = {}): Promise<T> {
    const url = this.buildUrl(expandPath(routePath, args.path ?? {}), args.query);
    const headers = new Headers();
    headers.set("Accept", "application/json");
    if (this.token) headers.set("Authorization", `Bearer ${this.token}`);
    for (const [key, value] of Object.entries(this.headers)) headers.set(key, sanitizeHeaderValue(value));
    for (const [key, value] of Object.entries(args.headers ?? {})) headers.set(key, sanitizeHeaderValue(String(value)));
    const init: RequestInit = { method: method.toUpperCase(), headers };
    if (args.body !== undefined) {
      headers.set("Content-Type", "application/json");
      init.body = JSON.stringify(args.body);
    }
    return this.send<T>(url, init, args.signal);
  }

  private async send<T>(url: URL, init: RequestInit, signal?: AbortSignal): Promise<T> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, { ...init, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${init.method ?? "GET"} ${url.pathname}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
    if (lastError instanceof Error) throw lastError;
    throw new Error(`Request failed: ${init.method ?? "GET"} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1000, 2_000);
    return this.baseDelayMs * (attempt + 1);
  }

  /** List 1-Click Applications (`GET /v2/1-clicks`). */
  oneClicks_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/1-clicks", args);
  }
  /** Install Kubernetes 1-Click Applications (`POST /v2/1-clicks/kubernetes`). */
  oneClicks_install_kubernetes<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/1-clicks/kubernetes", args);
  }
  /** Get User Information (`GET /v2/account`). */
  account_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/account", args);
  }
  /** List All SSH Keys (`GET /v2/account/keys`). */
  sshKeys_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/account/keys", args);
  }
  /** Create a New SSH Key (`POST /v2/account/keys`). */
  sshKeys_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/account/keys", args);
  }
  /** Retrieve an Existing SSH Key (`GET /v2/account/keys/{ssh_key_identifier}`). */
  sshKeys_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/account/keys/{ssh_key_identifier}", args);
  }
  /** Update an SSH Key's Name (`PUT /v2/account/keys/{ssh_key_identifier}`). */
  sshKeys_update<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/account/keys/{ssh_key_identifier}", args);
  }
  /** Delete an SSH Key (`DELETE /v2/account/keys/{ssh_key_identifier}`). */
  sshKeys_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/account/keys/{ssh_key_identifier}", args);
  }
  /** List All Actions (`GET /v2/actions`). */
  actions_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/actions", args);
  }
  /** Retrieve an Existing Action (`GET /v2/actions/{action_id}`). */
  actions_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/actions/{action_id}", args);
  }
  /** List All Apps (`GET /v2/apps`). */
  apps_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps", args);
  }
  /** Create a New App (`POST /v2/apps`). */
  apps_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/apps", args);
  }
  /** Retrieve Multiple Apps' Daily Bandwidth Metrics (`POST /v2/apps/metrics/bandwidth_daily`). */
  apps_list_metrics_bandwidth_daily<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/apps/metrics/bandwidth_daily", args);
  }
  /** Propose an App Spec (`POST /v2/apps/propose`). */
  apps_validate_appSpec<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/apps/propose", args);
  }
  /** List App Regions (`GET /v2/apps/regions`). */
  apps_list_regions<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/regions", args);
  }
  /** List App Tiers (`GET /v2/apps/tiers`). */
  apps_list_tiers<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/tiers", args);
  }
  /** List Instance Sizes (`GET /v2/apps/tiers/instance_sizes`). */
  apps_list_instanceSizes<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/tiers/instance_sizes", args);
  }
  /** Retrieve an Instance Size (`GET /v2/apps/tiers/instance_sizes/{slug}`). */
  apps_get_instanceSize<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/tiers/instance_sizes/{slug}", args);
  }
  /** Retrieve an App Tier (`GET /v2/apps/tiers/{slug}`). */
  apps_get_tier<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/tiers/{slug}", args);
  }
  /** List all app alerts (`GET /v2/apps/{app_id}/alerts`). */
  apps_list_alerts<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/{app_id}/alerts", args);
  }
  /** Update destinations for alerts (`POST /v2/apps/{app_id}/alerts/{alert_id}/destinations`). */
  apps_assign_alertDestinations<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/apps/{app_id}/alerts/{alert_id}/destinations", args);
  }
  /** Retrieve Active Deployment Logs (`GET /v2/apps/{app_id}/components/{component_name}/logs`). */
  apps_get_logs_active_deployment<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/{app_id}/components/{component_name}/logs", args);
  }
  /** List App Deployments (`GET /v2/apps/{app_id}/deployments`). */
  apps_list_deployments<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/{app_id}/deployments", args);
  }
  /** Create an App Deployment (`POST /v2/apps/{app_id}/deployments`). */
  apps_create_deployment<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/apps/{app_id}/deployments", args);
  }
  /** Retrieve an App Deployment (`GET /v2/apps/{app_id}/deployments/{deployment_id}`). */
  apps_get_deployment<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/{app_id}/deployments/{deployment_id}", args);
  }
  /** Cancel a Deployment (`POST /v2/apps/{app_id}/deployments/{deployment_id}/cancel`). */
  apps_cancel_deployment<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/apps/{app_id}/deployments/{deployment_id}/cancel", args);
  }
  /** Retrieve Deployment Logs (`GET /v2/apps/{app_id}/deployments/{deployment_id}/components/{component_name}/logs`). */
  apps_get_logs<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/{app_id}/deployments/{deployment_id}/components/{component_name}/logs", args);
  }
  /** Retrieve Aggregate Deployment Logs (`GET /v2/apps/{app_id}/deployments/{deployment_id}/logs`). */
  apps_get_logs_aggregate<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/{app_id}/deployments/{deployment_id}/logs", args);
  }
  /** Retrieve Active Deployment Aggregate Logs (`GET /v2/apps/{app_id}/logs`). */
  apps_get_logs_active_deployment_aggregate<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/{app_id}/logs", args);
  }
  /** Retrieve App Daily Bandwidth Metrics (`GET /v2/apps/{app_id}/metrics/bandwidth_daily`). */
  apps_get_metrics_bandwidth_daily<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/{app_id}/metrics/bandwidth_daily", args);
  }
  /** Rollback App (`POST /v2/apps/{app_id}/rollback`). */
  apps_create_rollback<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/apps/{app_id}/rollback", args);
  }
  /** Commit App Rollback (`POST /v2/apps/{app_id}/rollback/commit`). */
  apps_commit_rollback<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/apps/{app_id}/rollback/commit", args);
  }
  /** Revert App Rollback (`POST /v2/apps/{app_id}/rollback/revert`). */
  apps_revert_rollback<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/apps/{app_id}/rollback/revert", args);
  }
  /** Validate App Rollback (`POST /v2/apps/{app_id}/rollback/validate`). */
  apps_validate_rollback<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/apps/{app_id}/rollback/validate", args);
  }
  /** Retrieve an Existing App (`GET /v2/apps/{id}`). */
  apps_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/apps/{id}", args);
  }
  /** Update an App (`PUT /v2/apps/{id}`). */
  apps_update<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/apps/{id}", args);
  }
  /** Delete an App (`DELETE /v2/apps/{id}`). */
  apps_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/apps/{id}", args);
  }
  /** List All CDN Endpoints (`GET /v2/cdn/endpoints`). */
  cdn_list_endpoints<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/cdn/endpoints", args);
  }
  /** Create a New CDN Endpoint (`POST /v2/cdn/endpoints`). */
  cdn_create_endpoint<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/cdn/endpoints", args);
  }
  /** Retrieve an Existing CDN Endpoint (`GET /v2/cdn/endpoints/{cdn_id}`). */
  cdn_get_endpoint<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/cdn/endpoints/{cdn_id}", args);
  }
  /** Update a CDN Endpoint (`PUT /v2/cdn/endpoints/{cdn_id}`). */
  cdn_update_endpoints<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/cdn/endpoints/{cdn_id}", args);
  }
  /** Delete a CDN Endpoint (`DELETE /v2/cdn/endpoints/{cdn_id}`). */
  cdn_delete_endpoint<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/cdn/endpoints/{cdn_id}", args);
  }
  /** Purge the Cache for an Existing CDN Endpoint (`DELETE /v2/cdn/endpoints/{cdn_id}/cache`). */
  cdn_purge_cache<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/cdn/endpoints/{cdn_id}/cache", args);
  }
  /** List All Certificates (`GET /v2/certificates`). */
  certificates_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/certificates", args);
  }
  /** Create a New Certificate (`POST /v2/certificates`). */
  certificates_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/certificates", args);
  }
  /** Retrieve an Existing Certificate (`GET /v2/certificates/{certificate_id}`). */
  certificates_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/certificates/{certificate_id}", args);
  }
  /** Delete a Certificate (`DELETE /v2/certificates/{certificate_id}`). */
  certificates_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/certificates/{certificate_id}", args);
  }
  /** Get Customer Balance (`GET /v2/customers/my/balance`). */
  balance_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/customers/my/balance", args);
  }
  /** List Billing History (`GET /v2/customers/my/billing_history`). */
  billingHistory_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/customers/my/billing_history", args);
  }
  /** List All Invoices (`GET /v2/customers/my/invoices`). */
  invoices_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/customers/my/invoices", args);
  }
  /** Retrieve an Invoice by UUID (`GET /v2/customers/my/invoices/{invoice_uuid}`). */
  invoices_get_byUUID<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/customers/my/invoices/{invoice_uuid}", args);
  }
  /** Retrieve an Invoice CSV by UUID (`GET /v2/customers/my/invoices/{invoice_uuid}/csv`). */
  invoices_get_csvByUUID<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/customers/my/invoices/{invoice_uuid}/csv", args);
  }
  /** Retrieve an Invoice PDF by UUID (`GET /v2/customers/my/invoices/{invoice_uuid}/pdf`). */
  invoices_get_pdfByUUID<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/customers/my/invoices/{invoice_uuid}/pdf", args);
  }
  /** Retrieve an Invoice Summary by UUID (`GET /v2/customers/my/invoices/{invoice_uuid}/summary`). */
  invoices_get_summaryByUUID<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/customers/my/invoices/{invoice_uuid}/summary", args);
  }
  /** List All Database Clusters (`GET /v2/databases`). */
  databases_list_clusters<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases", args);
  }
  /** Create a New Database Cluster (`POST /v2/databases`). */
  databases_create_cluster<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/databases", args);
  }
  /** List Database Options (`GET /v2/databases/options`). */
  databases_list_options<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/options", args);
  }
  /** Retrieve an Existing Database Cluster (`GET /v2/databases/{database_cluster_uuid}`). */
  databases_get_cluster<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}", args);
  }
  /** Destroy a Database Cluster (`DELETE /v2/databases/{database_cluster_uuid}`). */
  databases_destroy_cluster<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/databases/{database_cluster_uuid}", args);
  }
  /** List Backups for a Database Cluster (`GET /v2/databases/{database_cluster_uuid}/backups`). */
  databases_list_backups<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/backups", args);
  }
  /** Retrieve the Public Certificate (`GET /v2/databases/{database_cluster_uuid}/ca`). */
  databases_get_ca<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/ca", args);
  }
  /** Retrieve an Existing Database Cluster Configuration (`GET /v2/databases/{database_cluster_uuid}/config`). */
  databases_get_config<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/config", args);
  }
  /** Update the Database Configuration for an Existing Database (`PATCH /v2/databases/{database_cluster_uuid}/config`). */
  databases_patch_config<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PATCH", "/v2/databases/{database_cluster_uuid}/config", args);
  }
  /** List All Databases (`GET /v2/databases/{database_cluster_uuid}/dbs`). */
  databases_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/dbs", args);
  }
  /** Add a New Database (`POST /v2/databases/{database_cluster_uuid}/dbs`). */
  databases_add<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/databases/{database_cluster_uuid}/dbs", args);
  }
  /** Retrieve an Existing Database (`GET /v2/databases/{database_cluster_uuid}/dbs/{database_name}`). */
  databases_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/dbs/{database_name}", args);
  }
  /** Delete a Database (`DELETE /v2/databases/{database_cluster_uuid}/dbs/{database_name}`). */
  databases_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/databases/{database_cluster_uuid}/dbs/{database_name}", args);
  }
  /** Retrieve the Eviction Policy for a Redis Cluster (`GET /v2/databases/{database_cluster_uuid}/eviction_policy`). */
  databases_get_evictionPolicy<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/eviction_policy", args);
  }
  /** Configure the Eviction Policy for a Redis Cluster (`PUT /v2/databases/{database_cluster_uuid}/eviction_policy`). */
  databases_update_evictionPolicy<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/databases/{database_cluster_uuid}/eviction_policy", args);
  }
  /** List Firewall Rules (Trusted Sources) for a Database Cluster (`GET /v2/databases/{database_cluster_uuid}/firewall`). */
  databases_list_firewall_rules<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/firewall", args);
  }
  /** Update Firewall Rules (Trusted Sources) for a Database (`PUT /v2/databases/{database_cluster_uuid}/firewall`). */
  databases_update_firewall_rules<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/databases/{database_cluster_uuid}/firewall", args);
  }
  /** Configure a Database Cluster's Maintenance Window (`PUT /v2/databases/{database_cluster_uuid}/maintenance`). */
  databases_update_maintenanceWindow<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/databases/{database_cluster_uuid}/maintenance", args);
  }
  /** Migrate a Database Cluster to a New Region (`PUT /v2/databases/{database_cluster_uuid}/migrate`). */
  databases_update_region<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/databases/{database_cluster_uuid}/migrate", args);
  }
  /** Retrieve the Status of an Online Migration (`GET /v2/databases/{database_cluster_uuid}/online-migration`). */
  databases_get_migrationStatus<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/online-migration", args);
  }
  /** Start an Online Migration (`PUT /v2/databases/{database_cluster_uuid}/online-migration`). */
  databases_update_onlineMigration<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/databases/{database_cluster_uuid}/online-migration", args);
  }
  /** Stop an Online Migration (`DELETE /v2/databases/{database_cluster_uuid}/online-migration/{migration_id}`). */
  databases_delete_onlineMigration<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/databases/{database_cluster_uuid}/online-migration/{migration_id}", args);
  }
  /** List Connection Pools (PostgreSQL) (`GET /v2/databases/{database_cluster_uuid}/pools`). */
  databases_list_connectionPools<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/pools", args);
  }
  /** Add a New Connection Pool (PostgreSQL) (`POST /v2/databases/{database_cluster_uuid}/pools`). */
  databases_add_connectionPool<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/databases/{database_cluster_uuid}/pools", args);
  }
  /** Retrieve Existing Connection Pool (PostgreSQL) (`GET /v2/databases/{database_cluster_uuid}/pools/{pool_name}`). */
  databases_get_connectionPool<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/pools/{pool_name}", args);
  }
  /** Update Connection Pools (PostgreSQL) (`PUT /v2/databases/{database_cluster_uuid}/pools/{pool_name}`). */
  databases_update_connectionPool<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/databases/{database_cluster_uuid}/pools/{pool_name}", args);
  }
  /** Delete a Connection Pool (PostgreSQL) (`DELETE /v2/databases/{database_cluster_uuid}/pools/{pool_name}`). */
  databases_delete_connectionPool<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/databases/{database_cluster_uuid}/pools/{pool_name}", args);
  }
  /** List All Read-only Replicas (`GET /v2/databases/{database_cluster_uuid}/replicas`). */
  databases_list_replicas<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/replicas", args);
  }
  /** Create a Read-only Replica (`POST /v2/databases/{database_cluster_uuid}/replicas`). */
  databases_create_replica<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/databases/{database_cluster_uuid}/replicas", args);
  }
  /** Retrieve an Existing Read-only Replica (`GET /v2/databases/{database_cluster_uuid}/replicas/{replica_name}`). */
  databases_get_replica<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/replicas/{replica_name}", args);
  }
  /** Destroy a Read-only Replica (`DELETE /v2/databases/{database_cluster_uuid}/replicas/{replica_name}`). */
  databases_destroy_replica<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/databases/{database_cluster_uuid}/replicas/{replica_name}", args);
  }
  /** Promote a Read-only Replica to become a Primary Cluster (`PUT /v2/databases/{database_cluster_uuid}/replicas/{replica_name}/promote`). */
  databases_promote_replica<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/databases/{database_cluster_uuid}/replicas/{replica_name}/promote", args);
  }
  /** Resize a Database Cluster (`PUT /v2/databases/{database_cluster_uuid}/resize`). */
  databases_update_clusterSize<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/databases/{database_cluster_uuid}/resize", args);
  }
  /** Retrieve the SQL Modes for a MySQL Cluster (`GET /v2/databases/{database_cluster_uuid}/sql_mode`). */
  databases_get_sql_mode<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/sql_mode", args);
  }
  /** Update SQL Mode for a Cluster (`PUT /v2/databases/{database_cluster_uuid}/sql_mode`). */
  databases_update_sql_mode<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/databases/{database_cluster_uuid}/sql_mode", args);
  }
  /** Upgrade Major Version for a Database (`PUT /v2/databases/{database_cluster_uuid}/upgrade`). */
  databases_update_major_version<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/databases/{database_cluster_uuid}/upgrade", args);
  }
  /** List all Database Users (`GET /v2/databases/{database_cluster_uuid}/users`). */
  databases_list_users<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/users", args);
  }
  /** Add a Database User (`POST /v2/databases/{database_cluster_uuid}/users`). */
  databases_add_user<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/databases/{database_cluster_uuid}/users", args);
  }
  /** Retrieve an Existing Database User (`GET /v2/databases/{database_cluster_uuid}/users/{username}`). */
  databases_get_user<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/databases/{database_cluster_uuid}/users/{username}", args);
  }
  /** Remove a Database User (`DELETE /v2/databases/{database_cluster_uuid}/users/{username}`). */
  databases_delete_user<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/databases/{database_cluster_uuid}/users/{username}", args);
  }
  /** Reset a Database User's Password or Authentication Method (`POST /v2/databases/{database_cluster_uuid}/users/{username}/reset_auth`). */
  databases_reset_auth<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/databases/{database_cluster_uuid}/users/{username}/reset_auth", args);
  }
  /** List All Domains (`GET /v2/domains`). */
  domains_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/domains", args);
  }
  /** Create a New Domain (`POST /v2/domains`). */
  domains_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/domains", args);
  }
  /** Retrieve an Existing Domain (`GET /v2/domains/{domain_name}`). */
  domains_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/domains/{domain_name}", args);
  }
  /** Delete a Domain (`DELETE /v2/domains/{domain_name}`). */
  domains_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/domains/{domain_name}", args);
  }
  /** List All Domain Records (`GET /v2/domains/{domain_name}/records`). */
  domains_list_records<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/domains/{domain_name}/records", args);
  }
  /** Create a New Domain Record (`POST /v2/domains/{domain_name}/records`). */
  domains_create_record<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/domains/{domain_name}/records", args);
  }
  /** Retrieve an Existing Domain Record (`GET /v2/domains/{domain_name}/records/{domain_record_id}`). */
  domains_get_record<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/domains/{domain_name}/records/{domain_record_id}", args);
  }
  /** Update a Domain Record (`PUT /v2/domains/{domain_name}/records/{domain_record_id}`). */
  domains_update_record<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/domains/{domain_name}/records/{domain_record_id}", args);
  }
  /** Update a Domain Record (`PATCH /v2/domains/{domain_name}/records/{domain_record_id}`). */
  domains_patch_record<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PATCH", "/v2/domains/{domain_name}/records/{domain_record_id}", args);
  }
  /** Delete a Domain Record (`DELETE /v2/domains/{domain_name}/records/{domain_record_id}`). */
  domains_delete_record<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/domains/{domain_name}/records/{domain_record_id}", args);
  }
  /** List All Droplets (`GET /v2/droplets`). */
  droplets_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets", args);
  }
  /** Create a New Droplet (`POST /v2/droplets`). */
  droplets_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/droplets", args);
  }
  /** Deleting Droplets by Tag (`DELETE /v2/droplets`). */
  droplets_destroy_byTag<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/droplets", args);
  }
  /** Acting on Tagged Droplets (`POST /v2/droplets/actions`). */
  dropletActions_post_byTag<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/droplets/actions", args);
  }
  /** Retrieve an Existing Droplet (`GET /v2/droplets/{droplet_id}`). */
  droplets_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets/{droplet_id}", args);
  }
  /** Delete an Existing Droplet (`DELETE /v2/droplets/{droplet_id}`). */
  droplets_destroy<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/droplets/{droplet_id}", args);
  }
  /** List Actions for a Droplet (`GET /v2/droplets/{droplet_id}/actions`). */
  dropletActions_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets/{droplet_id}/actions", args);
  }
  /** Initiate a Droplet Action (`POST /v2/droplets/{droplet_id}/actions`). */
  dropletActions_post<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/droplets/{droplet_id}/actions", args);
  }
  /** Retrieve a Droplet Action (`GET /v2/droplets/{droplet_id}/actions/{action_id}`). */
  dropletActions_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets/{droplet_id}/actions/{action_id}", args);
  }
  /** List Backups for a Droplet (`GET /v2/droplets/{droplet_id}/backups`). */
  droplets_list_backups<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets/{droplet_id}/backups", args);
  }
  /** List Associated Resources for a Droplet (`GET /v2/droplets/{droplet_id}/destroy_with_associated_resources`). */
  droplets_list_associatedResources<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets/{droplet_id}/destroy_with_associated_resources", args);
  }
  /** Destroy a Droplet and All of its Associated Resources (Dangerous) (`DELETE /v2/droplets/{droplet_id}/destroy_with_associated_resources/dangerous`). */
  droplets_destroy_withAssociatedResourcesDangerous<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/droplets/{droplet_id}/destroy_with_associated_resources/dangerous", args);
  }
  /** Retry a Droplet Destroy with Associated Resources Request (`POST /v2/droplets/{droplet_id}/destroy_with_associated_resources/retry`). */
  droplets_destroy_retryWithAssociatedResources<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/droplets/{droplet_id}/destroy_with_associated_resources/retry", args);
  }
  /** Selectively Destroy a Droplet and its Associated Resources (`DELETE /v2/droplets/{droplet_id}/destroy_with_associated_resources/selective`). */
  droplets_destroy_withAssociatedResourcesSelective<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/droplets/{droplet_id}/destroy_with_associated_resources/selective", args);
  }
  /** Check Status of a Droplet Destroy with Associated Resources Request (`GET /v2/droplets/{droplet_id}/destroy_with_associated_resources/status`). */
  droplets_get_DestroyAssociatedResourcesStatus<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets/{droplet_id}/destroy_with_associated_resources/status", args);
  }
  /** List all Firewalls Applied to a Droplet (`GET /v2/droplets/{droplet_id}/firewalls`). */
  droplets_list_firewalls<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets/{droplet_id}/firewalls", args);
  }
  /** List All Available Kernels for a Droplet (`GET /v2/droplets/{droplet_id}/kernels`). */
  droplets_list_kernels<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets/{droplet_id}/kernels", args);
  }
  /** List Neighbors for a Droplet (`GET /v2/droplets/{droplet_id}/neighbors`). */
  droplets_list_neighbors<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets/{droplet_id}/neighbors", args);
  }
  /** List Snapshots for a Droplet (`GET /v2/droplets/{droplet_id}/snapshots`). */
  droplets_list_snapshots<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/droplets/{droplet_id}/snapshots", args);
  }
  /** List All Firewalls (`GET /v2/firewalls`). */
  firewalls_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/firewalls", args);
  }
  /** Create a New Firewall (`POST /v2/firewalls`). */
  firewalls_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/firewalls", args);
  }
  /** Retrieve an Existing Firewall (`GET /v2/firewalls/{firewall_id}`). */
  firewalls_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/firewalls/{firewall_id}", args);
  }
  /** Update a Firewall (`PUT /v2/firewalls/{firewall_id}`). */
  firewalls_update<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/firewalls/{firewall_id}", args);
  }
  /** Delete a Firewall (`DELETE /v2/firewalls/{firewall_id}`). */
  firewalls_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/firewalls/{firewall_id}", args);
  }
  /** Add Droplets to a Firewall (`POST /v2/firewalls/{firewall_id}/droplets`). */
  firewalls_assign_droplets<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/firewalls/{firewall_id}/droplets", args);
  }
  /** Remove Droplets from a Firewall (`DELETE /v2/firewalls/{firewall_id}/droplets`). */
  firewalls_delete_droplets<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/firewalls/{firewall_id}/droplets", args);
  }
  /** Add Rules to a Firewall (`POST /v2/firewalls/{firewall_id}/rules`). */
  firewalls_add_rules<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/firewalls/{firewall_id}/rules", args);
  }
  /** Remove Rules from a Firewall (`DELETE /v2/firewalls/{firewall_id}/rules`). */
  firewalls_delete_rules<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/firewalls/{firewall_id}/rules", args);
  }
  /** Add Tags to a Firewall (`POST /v2/firewalls/{firewall_id}/tags`). */
  firewalls_add_tags<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/firewalls/{firewall_id}/tags", args);
  }
  /** Remove Tags from a Firewall (`DELETE /v2/firewalls/{firewall_id}/tags`). */
  firewalls_delete_tags<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/firewalls/{firewall_id}/tags", args);
  }
  /** List All Floating IPs (`GET /v2/floating_ips`). */
  floatingIPs_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/floating_ips", args);
  }
  /** Create a New Floating IP (`POST /v2/floating_ips`). */
  floatingIPs_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/floating_ips", args);
  }
  /** Retrieve an Existing Floating IP (`GET /v2/floating_ips/{floating_ip}`). */
  floatingIPs_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/floating_ips/{floating_ip}", args);
  }
  /** Delete a Floating IP (`DELETE /v2/floating_ips/{floating_ip}`). */
  floatingIPs_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/floating_ips/{floating_ip}", args);
  }
  /** List All Actions for a Floating IP (`GET /v2/floating_ips/{floating_ip}/actions`). */
  floatingIPsAction_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/floating_ips/{floating_ip}/actions", args);
  }
  /** Initiate a Floating IP Action (`POST /v2/floating_ips/{floating_ip}/actions`). */
  floatingIPsAction_post<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/floating_ips/{floating_ip}/actions", args);
  }
  /** Retrieve an Existing Floating IP Action (`GET /v2/floating_ips/{floating_ip}/actions/{action_id}`). */
  floatingIPsAction_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/floating_ips/{floating_ip}/actions/{action_id}", args);
  }
  /** List Namespaces (`GET /v2/functions/namespaces`). */
  functions_list_namespaces<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/functions/namespaces", args);
  }
  /** Create Namespace (`POST /v2/functions/namespaces`). */
  functions_create_namespace<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/functions/namespaces", args);
  }
  /** Get Namespace (`GET /v2/functions/namespaces/{namespace_id}`). */
  functions_get_namespace<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/functions/namespaces/{namespace_id}", args);
  }
  /** Delete Namespace (`DELETE /v2/functions/namespaces/{namespace_id}`). */
  functions_delete_namespace<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/functions/namespaces/{namespace_id}", args);
  }
  /** List Triggers (`GET /v2/functions/namespaces/{namespace_id}/triggers`). */
  functions_list_triggers<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/functions/namespaces/{namespace_id}/triggers", args);
  }
  /** Create Trigger (`POST /v2/functions/namespaces/{namespace_id}/triggers`). */
  functions_create_trigger<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/functions/namespaces/{namespace_id}/triggers", args);
  }
  /** Get Trigger (`GET /v2/functions/namespaces/{namespace_id}/triggers/{trigger_name}`). */
  functions_get_trigger<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/functions/namespaces/{namespace_id}/triggers/{trigger_name}", args);
  }
  /** Update Trigger (`PUT /v2/functions/namespaces/{namespace_id}/triggers/{trigger_name}`). */
  functions_update_trigger<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/functions/namespaces/{namespace_id}/triggers/{trigger_name}", args);
  }
  /** Delete Trigger (`DELETE /v2/functions/namespaces/{namespace_id}/triggers/{trigger_name}`). */
  functions_delete_trigger<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/functions/namespaces/{namespace_id}/triggers/{trigger_name}", args);
  }
  /** List All Images (`GET /v2/images`). */
  images_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/images", args);
  }
  /** Create a Custom Image (`POST /v2/images`). */
  images_create_custom<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/images", args);
  }
  /** Retrieve an Existing Image (`GET /v2/images/{image_id}`). */
  images_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/images/{image_id}", args);
  }
  /** Update an Image (`PUT /v2/images/{image_id}`). */
  images_update<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/images/{image_id}", args);
  }
  /** Delete an Image (`DELETE /v2/images/{image_id}`). */
  images_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/images/{image_id}", args);
  }
  /** List All Actions for an Image (`GET /v2/images/{image_id}/actions`). */
  imageActions_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/images/{image_id}/actions", args);
  }
  /** Initiate an Image Action (`POST /v2/images/{image_id}/actions`). */
  imageActions_post<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/images/{image_id}/actions", args);
  }
  /** Retrieve an Existing Action (`GET /v2/images/{image_id}/actions/{action_id}`). */
  imageActions_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/images/{image_id}/actions/{action_id}", args);
  }
  /** List All Kubernetes Clusters (`GET /v2/kubernetes/clusters`). */
  kubernetes_list_clusters<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/clusters", args);
  }
  /** Create a New Kubernetes Cluster (`POST /v2/kubernetes/clusters`). */
  kubernetes_create_cluster<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/kubernetes/clusters", args);
  }
  /** Retrieve an Existing Kubernetes Cluster (`GET /v2/kubernetes/clusters/{cluster_id}`). */
  kubernetes_get_cluster<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/clusters/{cluster_id}", args);
  }
  /** Update a Kubernetes Cluster (`PUT /v2/kubernetes/clusters/{cluster_id}`). */
  kubernetes_update_cluster<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/kubernetes/clusters/{cluster_id}", args);
  }
  /** Delete a Kubernetes Cluster (`DELETE /v2/kubernetes/clusters/{cluster_id}`). */
  kubernetes_delete_cluster<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/kubernetes/clusters/{cluster_id}", args);
  }
  /** Fetch Clusterlint Diagnostics for a Kubernetes Cluster (`GET /v2/kubernetes/clusters/{cluster_id}/clusterlint`). */
  kubernetes_get_clusterLintResults<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/clusters/{cluster_id}/clusterlint", args);
  }
  /** Run Clusterlint Checks on a Kubernetes Cluster (`POST /v2/kubernetes/clusters/{cluster_id}/clusterlint`). */
  kubernetes_run_clusterLint<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/kubernetes/clusters/{cluster_id}/clusterlint", args);
  }
  /** Retrieve Credentials for a Kubernetes Cluster (`GET /v2/kubernetes/clusters/{cluster_id}/credentials`). */
  kubernetes_get_credentials<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/clusters/{cluster_id}/credentials", args);
  }
  /** List Associated Resources for Cluster Deletion (`GET /v2/kubernetes/clusters/{cluster_id}/destroy_with_associated_resources`). */
  kubernetes_list_associatedResources<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/clusters/{cluster_id}/destroy_with_associated_resources", args);
  }
  /** Delete a Cluster and All of its Associated Resources (Dangerous) (`DELETE /v2/kubernetes/clusters/{cluster_id}/destroy_with_associated_resources/dangerous`). */
  kubernetes_destroy_associatedResourcesDangerous<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/kubernetes/clusters/{cluster_id}/destroy_with_associated_resources/dangerous", args);
  }
  /** Selectively Delete a Cluster and its Associated Resources (`DELETE /v2/kubernetes/clusters/{cluster_id}/destroy_with_associated_resources/selective`). */
  kubernetes_destroy_associatedResourcesSelective<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/kubernetes/clusters/{cluster_id}/destroy_with_associated_resources/selective", args);
  }
  /** Retrieve the kubeconfig for a Kubernetes Cluster (`GET /v2/kubernetes/clusters/{cluster_id}/kubeconfig`). */
  kubernetes_get_kubeconfig<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/clusters/{cluster_id}/kubeconfig", args);
  }
  /** List All Node Pools in a Kubernetes Clusters (`GET /v2/kubernetes/clusters/{cluster_id}/node_pools`). */
  kubernetes_list_nodePools<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/clusters/{cluster_id}/node_pools", args);
  }
  /** Add a Node Pool to a Kubernetes Cluster (`POST /v2/kubernetes/clusters/{cluster_id}/node_pools`). */
  kubernetes_add_nodePool<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/kubernetes/clusters/{cluster_id}/node_pools", args);
  }
  /** Retrieve a Node Pool for a Kubernetes Cluster (`GET /v2/kubernetes/clusters/{cluster_id}/node_pools/{node_pool_id}`). */
  kubernetes_get_nodePool<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/clusters/{cluster_id}/node_pools/{node_pool_id}", args);
  }
  /** Update a Node Pool in a Kubernetes Cluster (`PUT /v2/kubernetes/clusters/{cluster_id}/node_pools/{node_pool_id}`). */
  kubernetes_update_nodePool<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/kubernetes/clusters/{cluster_id}/node_pools/{node_pool_id}", args);
  }
  /** Delete a Node Pool in a Kubernetes Cluster (`DELETE /v2/kubernetes/clusters/{cluster_id}/node_pools/{node_pool_id}`). */
  kubernetes_delete_nodePool<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/kubernetes/clusters/{cluster_id}/node_pools/{node_pool_id}", args);
  }
  /** Delete a Node in a Kubernetes Cluster (`DELETE /v2/kubernetes/clusters/{cluster_id}/node_pools/{node_pool_id}/nodes/{node_id}`). */
  kubernetes_delete_node<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/kubernetes/clusters/{cluster_id}/node_pools/{node_pool_id}/nodes/{node_id}", args);
  }
  /** Recycle a Kubernetes Node Pool (`POST /v2/kubernetes/clusters/{cluster_id}/node_pools/{node_pool_id}/recycle`). */
  kubernetes_recycle_node_pool<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/kubernetes/clusters/{cluster_id}/node_pools/{node_pool_id}/recycle", args);
  }
  /** Upgrade a Kubernetes Cluster (`POST /v2/kubernetes/clusters/{cluster_id}/upgrade`). */
  kubernetes_upgrade_cluster<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/kubernetes/clusters/{cluster_id}/upgrade", args);
  }
  /** Retrieve Available Upgrades for an Existing Kubernetes Cluster (`GET /v2/kubernetes/clusters/{cluster_id}/upgrades`). */
  kubernetes_get_availableUpgrades<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/clusters/{cluster_id}/upgrades", args);
  }
  /** Retrieve User Information for a Kubernetes Cluster (`GET /v2/kubernetes/clusters/{cluster_id}/user`). */
  kubernetes_get_clusterUser<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/clusters/{cluster_id}/user", args);
  }
  /** List Available Regions, Node Sizes, and Versions of Kubernetes (`GET /v2/kubernetes/options`). */
  kubernetes_list_options<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/kubernetes/options", args);
  }
  /** Add Container Registry to Kubernetes Clusters (`POST /v2/kubernetes/registry`). */
  kubernetes_add_registry<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/kubernetes/registry", args);
  }
  /** Remove Container Registry from Kubernetes Clusters (`DELETE /v2/kubernetes/registry`). */
  kubernetes_remove_registry<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/kubernetes/registry", args);
  }
  /** List All Load Balancers (`GET /v2/load_balancers`). */
  loadBalancers_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/load_balancers", args);
  }
  /** Create a New Load Balancer (`POST /v2/load_balancers`). */
  loadBalancers_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/load_balancers", args);
  }
  /** Retrieve an Existing Load Balancer (`GET /v2/load_balancers/{lb_id}`). */
  loadBalancers_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/load_balancers/{lb_id}", args);
  }
  /** Update a Load Balancer (`PUT /v2/load_balancers/{lb_id}`). */
  loadBalancers_update<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/load_balancers/{lb_id}", args);
  }
  /** Delete a Load Balancer (`DELETE /v2/load_balancers/{lb_id}`). */
  loadBalancers_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/load_balancers/{lb_id}", args);
  }
  /** Add Droplets to a Load Balancer (`POST /v2/load_balancers/{lb_id}/droplets`). */
  loadBalancers_add_droplets<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/load_balancers/{lb_id}/droplets", args);
  }
  /** Remove Droplets from a Load Balancer (`DELETE /v2/load_balancers/{lb_id}/droplets`). */
  loadBalancers_remove_droplets<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/load_balancers/{lb_id}/droplets", args);
  }
  /** Add Forwarding Rules to a Load Balancer (`POST /v2/load_balancers/{lb_id}/forwarding_rules`). */
  loadBalancers_add_forwardingRules<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/load_balancers/{lb_id}/forwarding_rules", args);
  }
  /** Remove Forwarding Rules from a Load Balancer (`DELETE /v2/load_balancers/{lb_id}/forwarding_rules`). */
  loadBalancers_remove_forwardingRules<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/load_balancers/{lb_id}/forwarding_rules", args);
  }
  /** List Alert Policies (`GET /v2/monitoring/alerts`). */
  monitoring_list_alertPolicy<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/alerts", args);
  }
  /** Create Alert Policy (`POST /v2/monitoring/alerts`). */
  monitoring_create_alertPolicy<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/monitoring/alerts", args);
  }
  /** Retrieve an Existing Alert Policy (`GET /v2/monitoring/alerts/{alert_uuid}`). */
  monitoring_get_alertPolicy<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/alerts/{alert_uuid}", args);
  }
  /** Update an Alert Policy (`PUT /v2/monitoring/alerts/{alert_uuid}`). */
  monitoring_update_alertPolicy<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/monitoring/alerts/{alert_uuid}", args);
  }
  /** Delete an Alert Policy (`DELETE /v2/monitoring/alerts/{alert_uuid}`). */
  monitoring_delete_alertPolicy<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/monitoring/alerts/{alert_uuid}", args);
  }
  /** Get Droplet Bandwidth Metrics (`GET /v2/monitoring/metrics/droplet/bandwidth`). */
  monitoring_get_dropletBandwidthMetrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/bandwidth", args);
  }
  /** Get Droplet CPU Metrics (`GET /v2/monitoring/metrics/droplet/cpu`). */
  monitoring_get_DropletCpuMetrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/cpu", args);
  }
  /** Get Droplet Filesystem Free Metrics (`GET /v2/monitoring/metrics/droplet/filesystem_free`). */
  monitoring_get_dropletFilesystemFreeMetrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/filesystem_free", args);
  }
  /** Get Droplet Filesystem Size Metrics (`GET /v2/monitoring/metrics/droplet/filesystem_size`). */
  monitoring_get_dropletFilesystemSizeMetrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/filesystem_size", args);
  }
  /** Get Droplet Load1 Metrics (`GET /v2/monitoring/metrics/droplet/load_1`). */
  monitoring_get_dropletLoad1Metrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/load_1", args);
  }
  /** Get Droplet Load15 Metrics (`GET /v2/monitoring/metrics/droplet/load_15`). */
  monitoring_get_dropletLoad15Metrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/load_15", args);
  }
  /** Get Droplet Load5 Metrics (`GET /v2/monitoring/metrics/droplet/load_5`). */
  monitoring_get_dropletLoad5Metrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/load_5", args);
  }
  /** Get Droplet Available Memory Metrics (`GET /v2/monitoring/metrics/droplet/memory_available`). */
  monitoring_get_dropletMemoryAvailableMetrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/memory_available", args);
  }
  /** Get Droplet Cached Memory Metrics (`GET /v2/monitoring/metrics/droplet/memory_cached`). */
  monitoring_get_dropletMemoryCachedMetrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/memory_cached", args);
  }
  /** Get Droplet Free Memory Metrics (`GET /v2/monitoring/metrics/droplet/memory_free`). */
  monitoring_get_dropletMemoryFreeMetrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/memory_free", args);
  }
  /** Get Droplet Total Memory Metrics (`GET /v2/monitoring/metrics/droplet/memory_total`). */
  monitoring_get_dropletMemoryTotalMetrics<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/monitoring/metrics/droplet/memory_total", args);
  }
  /** List All Projects (`GET /v2/projects`). */
  projects_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/projects", args);
  }
  /** Create a Project (`POST /v2/projects`). */
  projects_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/projects", args);
  }
  /** Retrieve the Default Project (`GET /v2/projects/default`). */
  projects_get_default<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/projects/default", args);
  }
  /** Update the Default Project (`PUT /v2/projects/default`). */
  projects_update_default<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/projects/default", args);
  }
  /** Patch the Default Project (`PATCH /v2/projects/default`). */
  projects_patch_default<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PATCH", "/v2/projects/default", args);
  }
  /** List Default Project Resources (`GET /v2/projects/default/resources`). */
  projects_list_resources_default<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/projects/default/resources", args);
  }
  /** Assign Resources to Default Project (`POST /v2/projects/default/resources`). */
  projects_assign_resources_default<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/projects/default/resources", args);
  }
  /** Retrieve an Existing Project (`GET /v2/projects/{project_id}`). */
  projects_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/projects/{project_id}", args);
  }
  /** Update a Project (`PUT /v2/projects/{project_id}`). */
  projects_update<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/projects/{project_id}", args);
  }
  /** Patch a Project (`PATCH /v2/projects/{project_id}`). */
  projects_patch<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PATCH", "/v2/projects/{project_id}", args);
  }
  /** Delete an Existing Project (`DELETE /v2/projects/{project_id}`). */
  projects_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/projects/{project_id}", args);
  }
  /** List Project Resources (`GET /v2/projects/{project_id}/resources`). */
  projects_list_resources<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/projects/{project_id}/resources", args);
  }
  /** Assign Resources to a Project (`POST /v2/projects/{project_id}/resources`). */
  projects_assign_resources<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/projects/{project_id}/resources", args);
  }
  /** List All Data Center Regions (`GET /v2/regions`). */
  regions_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/regions", args);
  }
  /** Get Container Registry Information (`GET /v2/registry`). */
  registry_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/registry", args);
  }
  /** Create Container Registry (`POST /v2/registry`). */
  registry_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/registry", args);
  }
  /** Delete Container Registry (`DELETE /v2/registry`). */
  registry_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/registry", args);
  }
  /** Get Docker Credentials for Container Registry (`GET /v2/registry/docker-credentials`). */
  registry_get_dockerCredentials<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/registry/docker-credentials", args);
  }
  /** List Registry Options (Subscription Tiers and Available Regions) (`GET /v2/registry/options`). */
  registry_get_options<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/registry/options", args);
  }
  /** Get Subscription Information (`GET /v2/registry/subscription`). */
  registry_get_subscription<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/registry/subscription", args);
  }
  /** Update Subscription Tier (`POST /v2/registry/subscription`). */
  registry_update_subscription<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/registry/subscription", args);
  }
  /** Validate a Container Registry Name (`POST /v2/registry/validate-name`). */
  registry_validate_name<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/registry/validate-name", args);
  }
  /** Get Active Garbage Collection (`GET /v2/registry/{registry_name}/garbage-collection`). */
  registry_get_garbageCollection<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/registry/{registry_name}/garbage-collection", args);
  }
  /** Start Garbage Collection (`POST /v2/registry/{registry_name}/garbage-collection`). */
  registry_run_garbageCollection<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/registry/{registry_name}/garbage-collection", args);
  }
  /** Update Garbage Collection (`PUT /v2/registry/{registry_name}/garbage-collection/{garbage_collection_uuid}`). */
  registry_update_garbageCollection<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/registry/{registry_name}/garbage-collection/{garbage_collection_uuid}", args);
  }
  /** List Garbage Collections (`GET /v2/registry/{registry_name}/garbage-collections`). */
  registry_list_garbageCollections<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/registry/{registry_name}/garbage-collections", args);
  }
  /** List All Container Registry Repositories (`GET /v2/registry/{registry_name}/repositories`). */
  registry_list_repositories<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/registry/{registry_name}/repositories", args);
  }
  /** List All Container Registry Repositories (V2) (`GET /v2/registry/{registry_name}/repositoriesV2`). */
  registry_list_repositoriesV2<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/registry/{registry_name}/repositoriesV2", args);
  }
  /** List All Container Registry Repository Manifests (`GET /v2/registry/{registry_name}/{repository_name}/digests`). */
  registry_list_repositoryManifests<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/registry/{registry_name}/{repository_name}/digests", args);
  }
  /** Delete Container Registry Repository Manifest (`DELETE /v2/registry/{registry_name}/{repository_name}/digests/{manifest_digest}`). */
  registry_delete_repositoryManifest<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/registry/{registry_name}/{repository_name}/digests/{manifest_digest}", args);
  }
  /** List All Container Registry Repository Tags (`GET /v2/registry/{registry_name}/{repository_name}/tags`). */
  registry_list_repositoryTags<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/registry/{registry_name}/{repository_name}/tags", args);
  }
  /** Delete Container Registry Repository Tag (`DELETE /v2/registry/{registry_name}/{repository_name}/tags/{repository_tag}`). */
  registry_delete_repositoryTag<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/registry/{registry_name}/{repository_name}/tags/{repository_tag}", args);
  }
  /** List All Droplet Neighbors (`GET /v2/reports/droplet_neighbors_ids`). */
  droplets_list_neighborsIds<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/reports/droplet_neighbors_ids", args);
  }
  /** List All Reserved IPs (`GET /v2/reserved_ips`). */
  reservedIPs_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/reserved_ips", args);
  }
  /** Create a New Reserved IP (`POST /v2/reserved_ips`). */
  reservedIPs_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/reserved_ips", args);
  }
  /** Retrieve an Existing Reserved IP (`GET /v2/reserved_ips/{reserved_ip}`). */
  reservedIPs_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/reserved_ips/{reserved_ip}", args);
  }
  /** Delete a Reserved IP (`DELETE /v2/reserved_ips/{reserved_ip}`). */
  reservedIPs_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/reserved_ips/{reserved_ip}", args);
  }
  /** List All Actions for a Reserved IP (`GET /v2/reserved_ips/{reserved_ip}/actions`). */
  reservedIPsActions_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/reserved_ips/{reserved_ip}/actions", args);
  }
  /** Initiate a Reserved IP Action (`POST /v2/reserved_ips/{reserved_ip}/actions`). */
  reservedIPsActions_post<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/reserved_ips/{reserved_ip}/actions", args);
  }
  /** Retrieve an Existing Reserved IP Action (`GET /v2/reserved_ips/{reserved_ip}/actions/{action_id}`). */
  reservedIPsActions_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/reserved_ips/{reserved_ip}/actions/{action_id}", args);
  }
  /** List All Droplet Sizes (`GET /v2/sizes`). */
  sizes_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/sizes", args);
  }
  /** List All Snapshots (`GET /v2/snapshots`). */
  snapshots_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/snapshots", args);
  }
  /** Retrieve an Existing Snapshot (`GET /v2/snapshots/{snapshot_id}`). */
  snapshots_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/snapshots/{snapshot_id}", args);
  }
  /** Delete a Snapshot (`DELETE /v2/snapshots/{snapshot_id}`). */
  snapshots_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/snapshots/{snapshot_id}", args);
  }
  /** List All Tags (`GET /v2/tags`). */
  tags_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/tags", args);
  }
  /** Create a New Tag (`POST /v2/tags`). */
  tags_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/tags", args);
  }
  /** Retrieve a Tag (`GET /v2/tags/{tag_id}`). */
  tags_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/tags/{tag_id}", args);
  }
  /** Delete a Tag (`DELETE /v2/tags/{tag_id}`). */
  tags_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/tags/{tag_id}", args);
  }
  /** Tag a Resource (`POST /v2/tags/{tag_id}/resources`). */
  tags_assign_resources<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/tags/{tag_id}/resources", args);
  }
  /** Untag a Resource (`DELETE /v2/tags/{tag_id}/resources`). */
  tags_unassign_resources<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/tags/{tag_id}/resources", args);
  }
  /** List All Checks (`GET /v2/uptime/checks`). */
  uptime_checks_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/uptime/checks", args);
  }
  /** Create a New Check (`POST /v2/uptime/checks`). */
  uptime_check_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/uptime/checks", args);
  }
  /** Retrieve an Existing Check (`GET /v2/uptime/checks/{check_id}`). */
  uptime_check_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/uptime/checks/{check_id}", args);
  }
  /** Update a Check (`PUT /v2/uptime/checks/{check_id}`). */
  uptime_check_update<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/uptime/checks/{check_id}", args);
  }
  /** Delete a Check (`DELETE /v2/uptime/checks/{check_id}`). */
  uptime_check_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/uptime/checks/{check_id}", args);
  }
  /** List All Alerts (`GET /v2/uptime/checks/{check_id}/alerts`). */
  uptime_check_alerts_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/uptime/checks/{check_id}/alerts", args);
  }
  /** Create a New Alert (`POST /v2/uptime/checks/{check_id}/alerts`). */
  uptime_alert_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/uptime/checks/{check_id}/alerts", args);
  }
  /** Retrieve an Existing Alert (`GET /v2/uptime/checks/{check_id}/alerts/{alert_id}`). */
  uptime_alert_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/uptime/checks/{check_id}/alerts/{alert_id}", args);
  }
  /** Update an Alert (`PUT /v2/uptime/checks/{check_id}/alerts/{alert_id}`). */
  uptime_alert_update<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/uptime/checks/{check_id}/alerts/{alert_id}", args);
  }
  /** Delete an Alert (`DELETE /v2/uptime/checks/{check_id}/alerts/{alert_id}`). */
  uptime_alert_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/uptime/checks/{check_id}/alerts/{alert_id}", args);
  }
  /** Retrieve Check State (`GET /v2/uptime/checks/{check_id}/state`). */
  uptime_check_state_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/uptime/checks/{check_id}/state", args);
  }
  /** List All Block Storage Volumes (`GET /v2/volumes`). */
  volumes_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/volumes", args);
  }
  /** Create a New Block Storage Volume (`POST /v2/volumes`). */
  volumes_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/volumes", args);
  }
  /** Delete a Block Storage Volume by Name (`DELETE /v2/volumes`). */
  volumes_delete_byName<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/volumes", args);
  }
  /** Initiate A Block Storage Action By Volume Name (`POST /v2/volumes/actions`). */
  volumeActions_post<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/volumes/actions", args);
  }
  /** Retrieve an Existing Volume Snapshot (`GET /v2/volumes/snapshots/{snapshot_id}`). */
  volumeSnapshots_get_byId<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/volumes/snapshots/{snapshot_id}", args);
  }
  /** Delete a Volume Snapshot (`DELETE /v2/volumes/snapshots/{snapshot_id}`). */
  volumeSnapshots_delete_byId<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/volumes/snapshots/{snapshot_id}", args);
  }
  /** Retrieve an Existing Block Storage Volume (`GET /v2/volumes/{volume_id}`). */
  volumes_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/volumes/{volume_id}", args);
  }
  /** Delete a Block Storage Volume (`DELETE /v2/volumes/{volume_id}`). */
  volumes_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/volumes/{volume_id}", args);
  }
  /** List All Actions for a Volume (`GET /v2/volumes/{volume_id}/actions`). */
  volumeActions_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/volumes/{volume_id}/actions", args);
  }
  /** Initiate A Block Storage Action By Volume Id (`POST /v2/volumes/{volume_id}/actions`). */
  volumeActions_post_byId<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/volumes/{volume_id}/actions", args);
  }
  /** Retrieve an Existing Volume Action (`GET /v2/volumes/{volume_id}/actions/{action_id}`). */
  volumeActions_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/volumes/{volume_id}/actions/{action_id}", args);
  }
  /** List Snapshots for a Volume (`GET /v2/volumes/{volume_id}/snapshots`). */
  volumeSnapshots_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/volumes/{volume_id}/snapshots", args);
  }
  /** Create Snapshot from a Volume (`POST /v2/volumes/{volume_id}/snapshots`). */
  volumeSnapshots_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/volumes/{volume_id}/snapshots", args);
  }
  /** List All VPCs (`GET /v2/vpcs`). */
  vpcs_list<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/vpcs", args);
  }
  /** Create a New VPC (`POST /v2/vpcs`). */
  vpcs_create<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("POST", "/v2/vpcs", args);
  }
  /** Retrieve an Existing VPC (`GET /v2/vpcs/{vpc_id}`). */
  vpcs_get<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/vpcs/{vpc_id}", args);
  }
  /** Update a VPC (`PUT /v2/vpcs/{vpc_id}`). */
  vpcs_update<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PUT", "/v2/vpcs/{vpc_id}", args);
  }
  /** Partially Update a VPC (`PATCH /v2/vpcs/{vpc_id}`). */
  vpcs_patch<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("PATCH", "/v2/vpcs/{vpc_id}", args);
  }
  /** Delete a VPC (`DELETE /v2/vpcs/{vpc_id}`). */
  vpcs_delete<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("DELETE", "/v2/vpcs/{vpc_id}", args);
  }
  /** List the Member Resources of a VPC (`GET /v2/vpcs/{vpc_id}/members`). */
  vpcs_list_members<T = unknown>(args: CallArgs = {}): Promise<T> {
    return this.call<T>("GET", "/v2/vpcs/{vpc_id}/members", args);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
