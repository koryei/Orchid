/**
 * Zero-dependency TypeScript SDK for the DigitalOcean API (`apisguru-apis-digitalocean.com-2.0-openapi`).
 *
 * Built on Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Operation methods are bound from the compact route table at construction time,
 * so the bundle ships one route table instead of 290 method bodies.
 *
 * Hostile input is neutralised before a single byte leaves the process:
 * SSRF origin pinning, path-traversal refusal, prototype-pollution safe copies,
 * CRLF/header validation, bounded payloads and token redaction in errors.
 */
import { SDK_ENDPOINTS, findEndpoint, type EndpointSpec } from "./endpoints";
import {
  assertBounded,
  assertSameOrigin,
  headerName,
  headerValue,
  redact,
  safeBody,
  safePathValue,
  safeRecord,
} from "./security";

export { SDK_ENDPOINTS, findEndpoint, type EndpointSpec };
export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_LENGTH,
  REDACTED,
  assertBounded,
  assertSameOrigin,
  headerName,
  headerValue,
  redact,
  safeBody,
  safePathValue,
  safeRecord,
} from "./security";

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
  /** Single-flight async token source used when no static token is set. */
  readonly tokenProvider?: () => Promise<string>;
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
    if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
    return encodeURIComponent(String(value));
  });
}

/** Substitute path segments after refusing traversal and control characters. */
function expandSafePath(template: string, values: Readonly<Record<string, string | number>>): string {
  const checked: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(values)) checked[name] = safePathValue(name, value);
  return expandPath(template, checked);
}

/** Typed surface of every documented operation, keyed by operation id. */
export interface Api {
  oneClicks_list<T = unknown>(args?: CallArgs): Promise<T>;
  oneClicks_install_kubernetes<T = unknown>(args?: CallArgs): Promise<T>;
  account_get<T = unknown>(args?: CallArgs): Promise<T>;
  sshKeys_list<T = unknown>(args?: CallArgs): Promise<T>;
  sshKeys_create<T = unknown>(args?: CallArgs): Promise<T>;
  sshKeys_get<T = unknown>(args?: CallArgs): Promise<T>;
  sshKeys_update<T = unknown>(args?: CallArgs): Promise<T>;
  sshKeys_delete<T = unknown>(args?: CallArgs): Promise<T>;
  actions_list<T = unknown>(args?: CallArgs): Promise<T>;
  actions_get<T = unknown>(args?: CallArgs): Promise<T>;
  apps_list<T = unknown>(args?: CallArgs): Promise<T>;
  apps_create<T = unknown>(args?: CallArgs): Promise<T>;
  apps_list_metrics_bandwidth_daily<T = unknown>(args?: CallArgs): Promise<T>;
  apps_validate_appSpec<T = unknown>(args?: CallArgs): Promise<T>;
  apps_list_regions<T = unknown>(args?: CallArgs): Promise<T>;
  apps_list_tiers<T = unknown>(args?: CallArgs): Promise<T>;
  apps_list_instanceSizes<T = unknown>(args?: CallArgs): Promise<T>;
  apps_get_instanceSize<T = unknown>(args?: CallArgs): Promise<T>;
  apps_get_tier<T = unknown>(args?: CallArgs): Promise<T>;
  apps_list_alerts<T = unknown>(args?: CallArgs): Promise<T>;
  apps_assign_alertDestinations<T = unknown>(args?: CallArgs): Promise<T>;
  apps_get_logs_active_deployment<T = unknown>(args?: CallArgs): Promise<T>;
  apps_list_deployments<T = unknown>(args?: CallArgs): Promise<T>;
  apps_create_deployment<T = unknown>(args?: CallArgs): Promise<T>;
  apps_get_deployment<T = unknown>(args?: CallArgs): Promise<T>;
  apps_cancel_deployment<T = unknown>(args?: CallArgs): Promise<T>;
  apps_get_logs<T = unknown>(args?: CallArgs): Promise<T>;
  apps_get_logs_aggregate<T = unknown>(args?: CallArgs): Promise<T>;
  apps_get_logs_active_deployment_aggregate<T = unknown>(args?: CallArgs): Promise<T>;
  apps_get_metrics_bandwidth_daily<T = unknown>(args?: CallArgs): Promise<T>;
  apps_create_rollback<T = unknown>(args?: CallArgs): Promise<T>;
  apps_commit_rollback<T = unknown>(args?: CallArgs): Promise<T>;
  apps_revert_rollback<T = unknown>(args?: CallArgs): Promise<T>;
  apps_validate_rollback<T = unknown>(args?: CallArgs): Promise<T>;
  apps_get<T = unknown>(args?: CallArgs): Promise<T>;
  apps_update<T = unknown>(args?: CallArgs): Promise<T>;
  apps_delete<T = unknown>(args?: CallArgs): Promise<T>;
  cdn_list_endpoints<T = unknown>(args?: CallArgs): Promise<T>;
  cdn_create_endpoint<T = unknown>(args?: CallArgs): Promise<T>;
  cdn_get_endpoint<T = unknown>(args?: CallArgs): Promise<T>;
  cdn_update_endpoints<T = unknown>(args?: CallArgs): Promise<T>;
  cdn_delete_endpoint<T = unknown>(args?: CallArgs): Promise<T>;
  cdn_purge_cache<T = unknown>(args?: CallArgs): Promise<T>;
  certificates_list<T = unknown>(args?: CallArgs): Promise<T>;
  certificates_create<T = unknown>(args?: CallArgs): Promise<T>;
  certificates_get<T = unknown>(args?: CallArgs): Promise<T>;
  certificates_delete<T = unknown>(args?: CallArgs): Promise<T>;
  balance_get<T = unknown>(args?: CallArgs): Promise<T>;
  billingHistory_list<T = unknown>(args?: CallArgs): Promise<T>;
  invoices_list<T = unknown>(args?: CallArgs): Promise<T>;
  invoices_get_byUUID<T = unknown>(args?: CallArgs): Promise<T>;
  invoices_get_csvByUUID<T = unknown>(args?: CallArgs): Promise<T>;
  invoices_get_pdfByUUID<T = unknown>(args?: CallArgs): Promise<T>;
  invoices_get_summaryByUUID<T = unknown>(args?: CallArgs): Promise<T>;
  databases_list_clusters<T = unknown>(args?: CallArgs): Promise<T>;
  databases_create_cluster<T = unknown>(args?: CallArgs): Promise<T>;
  databases_list_options<T = unknown>(args?: CallArgs): Promise<T>;
  databases_get_cluster<T = unknown>(args?: CallArgs): Promise<T>;
  databases_destroy_cluster<T = unknown>(args?: CallArgs): Promise<T>;
  databases_list_backups<T = unknown>(args?: CallArgs): Promise<T>;
  databases_get_ca<T = unknown>(args?: CallArgs): Promise<T>;
  databases_get_config<T = unknown>(args?: CallArgs): Promise<T>;
  databases_patch_config<T = unknown>(args?: CallArgs): Promise<T>;
  databases_list<T = unknown>(args?: CallArgs): Promise<T>;
  databases_add<T = unknown>(args?: CallArgs): Promise<T>;
  databases_get<T = unknown>(args?: CallArgs): Promise<T>;
  databases_delete<T = unknown>(args?: CallArgs): Promise<T>;
  databases_get_evictionPolicy<T = unknown>(args?: CallArgs): Promise<T>;
  databases_update_evictionPolicy<T = unknown>(args?: CallArgs): Promise<T>;
  databases_list_firewall_rules<T = unknown>(args?: CallArgs): Promise<T>;
  databases_update_firewall_rules<T = unknown>(args?: CallArgs): Promise<T>;
  databases_update_maintenanceWindow<T = unknown>(args?: CallArgs): Promise<T>;
  databases_update_region<T = unknown>(args?: CallArgs): Promise<T>;
  databases_get_migrationStatus<T = unknown>(args?: CallArgs): Promise<T>;
  databases_update_onlineMigration<T = unknown>(args?: CallArgs): Promise<T>;
  databases_delete_onlineMigration<T = unknown>(args?: CallArgs): Promise<T>;
  databases_list_connectionPools<T = unknown>(args?: CallArgs): Promise<T>;
  databases_add_connectionPool<T = unknown>(args?: CallArgs): Promise<T>;
  databases_get_connectionPool<T = unknown>(args?: CallArgs): Promise<T>;
  databases_update_connectionPool<T = unknown>(args?: CallArgs): Promise<T>;
  databases_delete_connectionPool<T = unknown>(args?: CallArgs): Promise<T>;
  databases_list_replicas<T = unknown>(args?: CallArgs): Promise<T>;
  databases_create_replica<T = unknown>(args?: CallArgs): Promise<T>;
  databases_get_replica<T = unknown>(args?: CallArgs): Promise<T>;
  databases_destroy_replica<T = unknown>(args?: CallArgs): Promise<T>;
  databases_promote_replica<T = unknown>(args?: CallArgs): Promise<T>;
  databases_update_clusterSize<T = unknown>(args?: CallArgs): Promise<T>;
  databases_get_sql_mode<T = unknown>(args?: CallArgs): Promise<T>;
  databases_update_sql_mode<T = unknown>(args?: CallArgs): Promise<T>;
  databases_update_major_version<T = unknown>(args?: CallArgs): Promise<T>;
  databases_list_users<T = unknown>(args?: CallArgs): Promise<T>;
  databases_add_user<T = unknown>(args?: CallArgs): Promise<T>;
  databases_get_user<T = unknown>(args?: CallArgs): Promise<T>;
  databases_delete_user<T = unknown>(args?: CallArgs): Promise<T>;
  databases_reset_auth<T = unknown>(args?: CallArgs): Promise<T>;
  domains_list<T = unknown>(args?: CallArgs): Promise<T>;
  domains_create<T = unknown>(args?: CallArgs): Promise<T>;
  domains_get<T = unknown>(args?: CallArgs): Promise<T>;
  domains_delete<T = unknown>(args?: CallArgs): Promise<T>;
  domains_list_records<T = unknown>(args?: CallArgs): Promise<T>;
  domains_create_record<T = unknown>(args?: CallArgs): Promise<T>;
  domains_get_record<T = unknown>(args?: CallArgs): Promise<T>;
  domains_update_record<T = unknown>(args?: CallArgs): Promise<T>;
  domains_patch_record<T = unknown>(args?: CallArgs): Promise<T>;
  domains_delete_record<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_list<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_create<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_destroy_byTag<T = unknown>(args?: CallArgs): Promise<T>;
  dropletActions_post_byTag<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_get<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_destroy<T = unknown>(args?: CallArgs): Promise<T>;
  dropletActions_list<T = unknown>(args?: CallArgs): Promise<T>;
  dropletActions_post<T = unknown>(args?: CallArgs): Promise<T>;
  dropletActions_get<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_list_backups<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_list_associatedResources<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_destroy_withAssociatedResourcesDangerous<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_destroy_retryWithAssociatedResources<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_destroy_withAssociatedResourcesSelective<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_get_DestroyAssociatedResourcesStatus<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_list_firewalls<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_list_kernels<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_list_neighbors<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_list_snapshots<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_list<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_create<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_get<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_update<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_delete<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_assign_droplets<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_delete_droplets<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_add_rules<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_delete_rules<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_add_tags<T = unknown>(args?: CallArgs): Promise<T>;
  firewalls_delete_tags<T = unknown>(args?: CallArgs): Promise<T>;
  floatingIPs_list<T = unknown>(args?: CallArgs): Promise<T>;
  floatingIPs_create<T = unknown>(args?: CallArgs): Promise<T>;
  floatingIPs_get<T = unknown>(args?: CallArgs): Promise<T>;
  floatingIPs_delete<T = unknown>(args?: CallArgs): Promise<T>;
  floatingIPsAction_list<T = unknown>(args?: CallArgs): Promise<T>;
  floatingIPsAction_post<T = unknown>(args?: CallArgs): Promise<T>;
  floatingIPsAction_get<T = unknown>(args?: CallArgs): Promise<T>;
  functions_list_namespaces<T = unknown>(args?: CallArgs): Promise<T>;
  functions_create_namespace<T = unknown>(args?: CallArgs): Promise<T>;
  functions_get_namespace<T = unknown>(args?: CallArgs): Promise<T>;
  functions_delete_namespace<T = unknown>(args?: CallArgs): Promise<T>;
  functions_list_triggers<T = unknown>(args?: CallArgs): Promise<T>;
  functions_create_trigger<T = unknown>(args?: CallArgs): Promise<T>;
  functions_get_trigger<T = unknown>(args?: CallArgs): Promise<T>;
  functions_update_trigger<T = unknown>(args?: CallArgs): Promise<T>;
  functions_delete_trigger<T = unknown>(args?: CallArgs): Promise<T>;
  images_list<T = unknown>(args?: CallArgs): Promise<T>;
  images_create_custom<T = unknown>(args?: CallArgs): Promise<T>;
  images_get<T = unknown>(args?: CallArgs): Promise<T>;
  images_update<T = unknown>(args?: CallArgs): Promise<T>;
  images_delete<T = unknown>(args?: CallArgs): Promise<T>;
  imageActions_list<T = unknown>(args?: CallArgs): Promise<T>;
  imageActions_post<T = unknown>(args?: CallArgs): Promise<T>;
  imageActions_get<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_list_clusters<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_create_cluster<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_get_cluster<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_update_cluster<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_delete_cluster<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_get_clusterLintResults<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_run_clusterLint<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_get_credentials<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_list_associatedResources<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_destroy_associatedResourcesDangerous<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_destroy_associatedResourcesSelective<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_get_kubeconfig<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_list_nodePools<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_add_nodePool<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_get_nodePool<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_update_nodePool<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_delete_nodePool<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_delete_node<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_recycle_node_pool<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_upgrade_cluster<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_get_availableUpgrades<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_get_clusterUser<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_list_options<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_add_registry<T = unknown>(args?: CallArgs): Promise<T>;
  kubernetes_remove_registry<T = unknown>(args?: CallArgs): Promise<T>;
  loadBalancers_list<T = unknown>(args?: CallArgs): Promise<T>;
  loadBalancers_create<T = unknown>(args?: CallArgs): Promise<T>;
  loadBalancers_get<T = unknown>(args?: CallArgs): Promise<T>;
  loadBalancers_update<T = unknown>(args?: CallArgs): Promise<T>;
  loadBalancers_delete<T = unknown>(args?: CallArgs): Promise<T>;
  loadBalancers_add_droplets<T = unknown>(args?: CallArgs): Promise<T>;
  loadBalancers_remove_droplets<T = unknown>(args?: CallArgs): Promise<T>;
  loadBalancers_add_forwardingRules<T = unknown>(args?: CallArgs): Promise<T>;
  loadBalancers_remove_forwardingRules<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_list_alertPolicy<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_create_alertPolicy<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_alertPolicy<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_update_alertPolicy<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_delete_alertPolicy<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_dropletBandwidthMetrics<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_DropletCpuMetrics<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_dropletFilesystemFreeMetrics<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_dropletFilesystemSizeMetrics<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_dropletLoad1Metrics<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_dropletLoad15Metrics<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_dropletLoad5Metrics<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_dropletMemoryAvailableMetrics<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_dropletMemoryCachedMetrics<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_dropletMemoryFreeMetrics<T = unknown>(args?: CallArgs): Promise<T>;
  monitoring_get_dropletMemoryTotalMetrics<T = unknown>(args?: CallArgs): Promise<T>;
  projects_list<T = unknown>(args?: CallArgs): Promise<T>;
  projects_create<T = unknown>(args?: CallArgs): Promise<T>;
  projects_get_default<T = unknown>(args?: CallArgs): Promise<T>;
  projects_update_default<T = unknown>(args?: CallArgs): Promise<T>;
  projects_patch_default<T = unknown>(args?: CallArgs): Promise<T>;
  projects_list_resources_default<T = unknown>(args?: CallArgs): Promise<T>;
  projects_assign_resources_default<T = unknown>(args?: CallArgs): Promise<T>;
  projects_get<T = unknown>(args?: CallArgs): Promise<T>;
  projects_update<T = unknown>(args?: CallArgs): Promise<T>;
  projects_patch<T = unknown>(args?: CallArgs): Promise<T>;
  projects_delete<T = unknown>(args?: CallArgs): Promise<T>;
  projects_list_resources<T = unknown>(args?: CallArgs): Promise<T>;
  projects_assign_resources<T = unknown>(args?: CallArgs): Promise<T>;
  regions_list<T = unknown>(args?: CallArgs): Promise<T>;
  registry_get<T = unknown>(args?: CallArgs): Promise<T>;
  registry_create<T = unknown>(args?: CallArgs): Promise<T>;
  registry_delete<T = unknown>(args?: CallArgs): Promise<T>;
  registry_get_dockerCredentials<T = unknown>(args?: CallArgs): Promise<T>;
  registry_get_options<T = unknown>(args?: CallArgs): Promise<T>;
  registry_get_subscription<T = unknown>(args?: CallArgs): Promise<T>;
  registry_update_subscription<T = unknown>(args?: CallArgs): Promise<T>;
  registry_validate_name<T = unknown>(args?: CallArgs): Promise<T>;
  registry_get_garbageCollection<T = unknown>(args?: CallArgs): Promise<T>;
  registry_run_garbageCollection<T = unknown>(args?: CallArgs): Promise<T>;
  registry_update_garbageCollection<T = unknown>(args?: CallArgs): Promise<T>;
  registry_list_garbageCollections<T = unknown>(args?: CallArgs): Promise<T>;
  registry_list_repositories<T = unknown>(args?: CallArgs): Promise<T>;
  registry_list_repositoriesV2<T = unknown>(args?: CallArgs): Promise<T>;
  registry_list_repositoryManifests<T = unknown>(args?: CallArgs): Promise<T>;
  registry_delete_repositoryManifest<T = unknown>(args?: CallArgs): Promise<T>;
  registry_list_repositoryTags<T = unknown>(args?: CallArgs): Promise<T>;
  registry_delete_repositoryTag<T = unknown>(args?: CallArgs): Promise<T>;
  droplets_list_neighborsIds<T = unknown>(args?: CallArgs): Promise<T>;
  reservedIPs_list<T = unknown>(args?: CallArgs): Promise<T>;
  reservedIPs_create<T = unknown>(args?: CallArgs): Promise<T>;
  reservedIPs_get<T = unknown>(args?: CallArgs): Promise<T>;
  reservedIPs_delete<T = unknown>(args?: CallArgs): Promise<T>;
  reservedIPsActions_list<T = unknown>(args?: CallArgs): Promise<T>;
  reservedIPsActions_post<T = unknown>(args?: CallArgs): Promise<T>;
  reservedIPsActions_get<T = unknown>(args?: CallArgs): Promise<T>;
  sizes_list<T = unknown>(args?: CallArgs): Promise<T>;
  snapshots_list<T = unknown>(args?: CallArgs): Promise<T>;
  snapshots_get<T = unknown>(args?: CallArgs): Promise<T>;
  snapshots_delete<T = unknown>(args?: CallArgs): Promise<T>;
  tags_list<T = unknown>(args?: CallArgs): Promise<T>;
  tags_create<T = unknown>(args?: CallArgs): Promise<T>;
  tags_get<T = unknown>(args?: CallArgs): Promise<T>;
  tags_delete<T = unknown>(args?: CallArgs): Promise<T>;
  tags_assign_resources<T = unknown>(args?: CallArgs): Promise<T>;
  tags_unassign_resources<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_checks_list<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_check_create<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_check_get<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_check_update<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_check_delete<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_check_alerts_list<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_alert_create<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_alert_get<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_alert_update<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_alert_delete<T = unknown>(args?: CallArgs): Promise<T>;
  uptime_check_state_get<T = unknown>(args?: CallArgs): Promise<T>;
  volumes_list<T = unknown>(args?: CallArgs): Promise<T>;
  volumes_create<T = unknown>(args?: CallArgs): Promise<T>;
  volumes_delete_byName<T = unknown>(args?: CallArgs): Promise<T>;
  volumeActions_post<T = unknown>(args?: CallArgs): Promise<T>;
  volumeSnapshots_get_byId<T = unknown>(args?: CallArgs): Promise<T>;
  volumeSnapshots_delete_byId<T = unknown>(args?: CallArgs): Promise<T>;
  volumes_get<T = unknown>(args?: CallArgs): Promise<T>;
  volumes_delete<T = unknown>(args?: CallArgs): Promise<T>;
  volumeActions_list<T = unknown>(args?: CallArgs): Promise<T>;
  volumeActions_post_byId<T = unknown>(args?: CallArgs): Promise<T>;
  volumeActions_get<T = unknown>(args?: CallArgs): Promise<T>;
  volumeSnapshots_list<T = unknown>(args?: CallArgs): Promise<T>;
  volumeSnapshots_create<T = unknown>(args?: CallArgs): Promise<T>;
  vpcs_list<T = unknown>(args?: CallArgs): Promise<T>;
  vpcs_create<T = unknown>(args?: CallArgs): Promise<T>;
  vpcs_get<T = unknown>(args?: CallArgs): Promise<T>;
  vpcs_update<T = unknown>(args?: CallArgs): Promise<T>;
  vpcs_patch<T = unknown>(args?: CallArgs): Promise<T>;
  vpcs_delete<T = unknown>(args?: CallArgs): Promise<T>;
  vpcs_list_members<T = unknown>(args?: CallArgs): Promise<T>;
}

/** Typed client for the DigitalOcean API (operation methods merged in from {@link Api}). */
export interface OrchidClient extends Api {}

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
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refresh: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = safeRecord(options.headers, "headers") as Readonly<Record<string, string>>;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const bound = this as unknown as Record<string, (args?: CallArgs) => Promise<unknown>>;
    for (const entry of SDK_ENDPOINTS) {
      bound[entry.operationId] = (args: CallArgs = {}) => this.call(entry.method, entry.path, args);
    }
  }

  /** The manifest entry for a method and path pair, if documented. */
  endpoint(method: string, routePath: string): EndpointSpec | undefined {
    return findEndpoint(method, routePath);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(routePath: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = assertSameOrigin(new URL(`${base}${routePath.startsWith("/") ? routePath : `/${routePath}`}`), base);
    for (const [key, value] of Object.entries(safeRecord(query, "query"))) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value as QueryValue));
      }
    }
    return url;
  }

  /** Resolve the bearer token, sharing one in-flight refresh across callers. */
  private async authToken(): Promise<string | undefined> {
    if (this.token) return this.token;
    if (!this.tokenProvider) return undefined;
    if (!this.refresh) {
      this.refresh = this.tokenProvider().finally(() => {
        this.refresh = undefined;
      });
    }
    return this.refresh;
  }

  /** Execute any documented operation by HTTP method and path template. */
  async call<T = unknown>(method: string, routePath: string, args: CallArgs = {}): Promise<T> {
    const url = this.buildUrl(expandSafePath(routePath, safeRecord(args.path, "path") as Record<string, string | number>), args.query);
    const headers = new Headers({ Accept: "application/json" });
    const token = await this.authToken();
    if (token) headers.set("Authorization", `Bearer ${headerValue(token)}`);
    for (const [key, value] of Object.entries(this.headers)) headers.set(headerName(key), headerValue(value));
    for (const [key, value] of Object.entries(safeRecord(args.headers, "headers"))) {
      headers.set(headerName(key), headerValue(String(value)));
    }
    const init: RequestInit = { method: method.toUpperCase(), headers };
    if (args.body !== undefined) {
      headers.set("Content-Type", "application/json");
      init.body = safeBody(args.body);
    }
    return this.send<T>(url, init, args.signal);
  }

  private async send<T>(url: URL, init: RequestInit, signal?: AbortSignal): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, { ...init, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${init.method ?? "GET"} ${url.pathname}`, [this.token]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) {
          const message = error instanceof Error ? error.message : "Request failed";
          throw new Error(redact(message, [this.token]));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Guard used by MCP handlers before forwarding untrusted input. */
export function assertSafeInput(input: unknown): void {
  assertBounded(input);
}
