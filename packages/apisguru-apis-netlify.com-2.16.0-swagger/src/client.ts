/**
 * Zero-dependency TypeScript SDK for Netlify's API
 * (`apisguru-apis-netlify.com-2.16.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type Json = Record<string, unknown>;

/** Per-request options. */
export interface RequestOptions {
  /** Extra query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON (or raw) request body. */
  body?: unknown;
  /** Content type of the request body (default `application/json`). */
  contentType?: string;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** OAuth access token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://api.netlify.com/api/v1";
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

function fillPath(template: string, params?: Record<string, string | number>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

// ---------------------------------------------------------------------------
// Response models (OpenAPI components.schemas, structural subset)
// ---------------------------------------------------------------------------

/** A Netlify user. */
export interface User {
  readonly id?: string;
  readonly uid?: string;
  readonly email?: string;
  readonly full_name?: string;
  readonly avatar_url?: string;
  readonly created_at?: string;
  readonly last_login?: string;
  readonly login_providers?: readonly string[];
  readonly site_count?: number;
  readonly affiliate_id?: string;
}

/** A team/account membership. */
export interface AccountMembership {
  readonly id?: string;
  readonly name?: string;
  readonly slug?: string;
  readonly type?: string;
  readonly type_id?: string;
  readonly type_name?: string;
  readonly billing_email?: string;
  readonly billing_name?: string;
  readonly billing_period?: string;
  readonly owner_ids?: readonly string[];
  readonly roles_allowed?: readonly string[];
  readonly capabilities?: Record<string, { included?: number; used?: number }>;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** An account plan. */
export interface AccountType {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly capabilities?: Record<string, unknown>;
  readonly monthly_dollar_price?: number;
  readonly yearly_dollar_price?: number;
}

/** A team member. */
export interface Member {
  readonly id?: string;
  readonly email?: string;
  readonly full_name?: string;
  readonly role?: string;
  readonly avatar?: string;
}

/** An audit log entry. */
export interface AuditLog {
  readonly id?: string;
  readonly account_id?: string;
  readonly payload?: Record<string, unknown>;
}

/** A payment method. */
export interface PaymentMethod {
  readonly id?: string;
  readonly type?: string;
  readonly method_name?: string;
  readonly state?: string;
  readonly data?: { card_type?: string; email?: string; last4?: string };
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** An environment variable value. */
export interface EnvVarValue {
  readonly id?: string;
  readonly value?: string;
  readonly context?: string;
}

/** An environment variable. */
export interface EnvVar {
  readonly key?: string;
  readonly scopes?: readonly string[];
  readonly values?: readonly EnvVarValue[];
  readonly updated_at?: string;
  readonly updated_by?: { id?: string; email?: string; full_name?: string; avatar_url?: string };
}

/** A Netlify site. */
export interface Site {
  readonly id?: string;
  readonly name?: string;
  readonly url?: string;
  readonly ssl_url?: string;
  readonly admin_url?: string;
  readonly deploy_url?: string;
  readonly custom_domain?: string;
  readonly domain_aliases?: readonly string[];
  readonly account_id?: string;
  readonly account_name?: string;
  readonly account_slug?: string;
  readonly state?: string;
  readonly plan?: string;
  readonly ssl?: boolean;
  readonly force_ssl?: boolean;
  readonly managed_dns?: boolean;
  readonly notification_email?: string;
  readonly build_image?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
  readonly user_id?: string;
  readonly published_deploy?: Deploy;
  readonly capabilities?: Record<string, unknown>;
}

/** A deploy of a site. */
export interface Deploy {
  readonly id?: string;
  readonly site_id?: string;
  readonly build_id?: string;
  readonly name?: string;
  readonly url?: string;
  readonly ssl_url?: string;
  readonly deploy_url?: string;
  readonly deploy_ssl_url?: string;
  readonly admin_url?: string;
  readonly branch?: string;
  readonly context?: string;
  readonly state?: string;
  readonly draft?: boolean;
  readonly locked?: boolean;
  readonly skipped?: boolean;
  readonly title?: string;
  readonly commit_ref?: string;
  readonly commit_url?: string;
  readonly error_message?: string;
  readonly framework?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
  readonly published_at?: string;
  readonly user_id?: string;
}

/** A build of a deploy. */
export interface Build {
  readonly id?: string;
  readonly deploy_id?: string;
  readonly sha?: string;
  readonly done?: boolean;
  readonly error?: string;
  readonly created_at?: string;
}

/** Build usage status for an account. */
export interface BuildStatus {
  readonly active?: number;
  readonly enqueued?: number;
  readonly build_count?: number;
  readonly pending_concurrency?: number;
  readonly minutes?: Record<string, unknown>;
}

/** A build hook. */
export interface BuildHook {
  readonly id?: string;
  readonly site_id?: string;
  readonly title?: string;
  readonly branch?: string;
  readonly url?: string;
  readonly created_at?: string;
}

/** A deploy key. */
export interface DeployKey {
  readonly id?: string;
  readonly public_key?: string;
  readonly created_at?: string;
}

/** A deployed branch. */
export interface DeployedBranch {
  readonly id?: string;
  readonly name?: string;
  readonly slug?: string;
  readonly deploy_id?: string;
  readonly url?: string;
  readonly ssl_url?: string;
}

/** A DNS zone. */
export interface DnsZone {
  readonly id?: string;
  readonly name?: string;
  readonly domain?: string;
  readonly account_id?: string;
  readonly account_name?: string;
  readonly account_slug?: string;
  readonly site_id?: string;
  readonly user_id?: string;
  readonly dedicated?: boolean;
  readonly ipv6_enabled?: boolean;
  readonly errors?: readonly string[];
  readonly dns_servers?: readonly string[];
  readonly supported_record_types?: readonly string[];
  readonly records?: readonly DnsRecord[];
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A DNS record. */
export interface DnsRecord {
  readonly id?: string;
  readonly dns_zone_id?: string;
  readonly hostname?: string;
  readonly type?: string;
  readonly value?: string;
  readonly ttl?: number;
  readonly priority?: number;
  readonly flag?: number;
  readonly tag?: string;
  readonly managed?: boolean;
  readonly site_id?: string;
}

/** A webhook. */
export interface Hook {
  readonly id?: string;
  readonly site_id?: string;
  readonly type?: string;
  readonly event?: string;
  readonly data?: Record<string, unknown>;
  readonly disabled?: boolean;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A webhook type. */
export interface HookType {
  readonly name?: string;
  readonly events?: readonly string[];
  readonly fields?: readonly Record<string, unknown>[];
}

/** A site file entry. */
export interface FileEntry {
  readonly id?: string;
  readonly path?: string;
  readonly sha?: string;
  readonly mime_type?: string;
  readonly size?: number;
}

/** A site metadata document. */
export interface Metadata {
  readonly [key: string]: unknown;
}

/** A form. */
export interface Form {
  readonly id?: string;
  readonly site_id?: string;
  readonly name?: string;
  readonly paths?: readonly string[];
  readonly fields?: readonly Record<string, unknown>[];
  readonly submission_count?: number;
  readonly created_at?: string;
}

/** A form submission. */
export interface Submission {
  readonly id?: string;
  readonly number?: number;
  readonly email?: string;
  readonly name?: string;
  readonly first_name?: string;
  readonly last_name?: string;
  readonly company?: string;
  readonly summary?: string;
  readonly body?: string;
  readonly data?: Record<string, unknown>;
  readonly site_url?: string;
  readonly created_at?: string;
}

/** A site snippet. */
export interface Snippet {
  readonly id?: number;
  readonly site_id?: string;
  readonly title?: string;
  readonly general?: string;
  readonly general_position?: string;
  readonly goal?: string;
  readonly goal_position?: string;
}

/** A split test. */
export interface SplitTest {
  readonly id?: string;
  readonly site_id?: string;
  readonly name?: string;
  readonly path?: string;
  readonly active?: boolean;
  readonly branches?: readonly Record<string, unknown>[];
  readonly created_at?: string;
  readonly updated_at?: string;
  readonly unpublished_at?: string;
}

/** An SNI certificate. */
export interface SniCertificate {
  readonly state?: string;
  readonly domains?: readonly string[];
  readonly created_at?: string;
  readonly updated_at?: string;
  readonly expires_at?: string;
}

/** A service (add-on) offered in the Netlify directory. */
export interface Service {
  readonly id?: string;
  readonly name?: string;
  readonly slug?: string;
  readonly description?: string;
  readonly long_description?: string;
  readonly icon?: string;
  readonly manifest_url?: string;
  readonly service_path?: string;
  readonly environments?: readonly string[];
  readonly tags?: readonly string[];
  readonly events?: readonly Record<string, unknown>[];
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** An instance of a service bound to a site. */
export interface ServiceInstance {
  readonly id?: string;
  readonly url?: string;
  readonly auth_url?: string;
  readonly config?: Record<string, unknown>;
  readonly env?: Record<string, unknown>;
  readonly external_attributes?: Record<string, unknown>;
  readonly service_name?: string;
  readonly service_path?: string;
  readonly service_slug?: string;
  readonly snippets?: readonly Record<string, unknown>[];
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A large-media asset. */
export interface Asset {
  readonly id?: string;
  readonly site_id?: string;
  readonly name?: string;
  readonly key?: string;
  readonly url?: string;
  readonly content_type?: string;
  readonly size?: number;
  readonly state?: string;
  readonly visibility?: string;
  readonly creator_id?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A signed upload form for an asset. */
export interface AssetSignature {
  readonly asset?: Asset;
  readonly form?: { url?: string; fields?: Record<string, string> };
}

/** The public signature of an asset. */
export interface AssetPublicSignature {
  readonly url?: string;
}

/** A plugin attached to a site. */
export interface Plugin {
  readonly package?: string;
  readonly pinned_version?: string;
}

/** A plugin run record. */
export interface PluginRun {
  readonly package?: string;
  readonly version?: string;
  readonly state?: string;
  readonly title?: string;
  readonly summary?: string;
  readonly text?: string;
  readonly deploy_id?: string;
}

/** A function uploaded with a deploy. */
export interface Function {
  readonly id?: string;
  readonly name?: string;
  readonly sha?: string;
}

/** An OAuth ticket. */
export interface Ticket {
  readonly id?: string;
  readonly client_id?: string;
  readonly authorized?: boolean;
  readonly created_at?: string;
}

/** An OAuth access token. */
export interface AccessToken {
  readonly id?: string;
  readonly access_token?: string;
  readonly user_id?: string;
  readonly user_email?: string;
  readonly created_at?: string;
}

// ---------------------------------------------------------------------------
// Operation table
// ---------------------------------------------------------------------------

const ENDPOINTS = [
  ["GET", "/accounts", "listAccountsForUser"],
  ["POST", "/accounts", "createAccount"],
  ["GET", "/accounts/types", "listAccountTypesForUser"],
  ["DELETE", "/accounts/{account_id}", "cancelAccount"],
  ["GET", "/accounts/{account_id}", "getAccount"],
  ["PUT", "/accounts/{account_id}", "updateAccount"],
  ["GET", "/accounts/{account_id}/audit", "listAccountAuditEvents"],
  ["GET", "/accounts/{account_id}/env", "getEnvVars"],
  ["POST", "/accounts/{account_id}/env", "createEnvVars"],
  ["DELETE", "/accounts/{account_id}/env/{key}", "deleteEnvVar"],
  ["GET", "/accounts/{account_id}/env/{key}", "getEnvVar"],
  ["PATCH", "/accounts/{account_id}/env/{key}", "setEnvVarValue"],
  ["PUT", "/accounts/{account_id}/env/{key}", "updateEnvVar"],
  ["DELETE", "/accounts/{account_id}/env/{key}/value/{id}", "deleteEnvVarValue"],
  ["GET", "/billing/payment_methods", "listPaymentMethodsForUser"],
  ["GET", "/builds/{build_id}", "getSiteBuild"],
  ["POST", "/builds/{build_id}/log", "updateSiteBuildLog"],
  ["POST", "/builds/{build_id}/start", "notifyBuildStart"],
  ["GET", "/deploy_keys", "listDeployKeys"],
  ["POST", "/deploy_keys", "createDeployKey"],
  ["DELETE", "/deploy_keys/{key_id}", "deleteDeployKey"],
  ["GET", "/deploy_keys/{key_id}", "getDeployKey"],
  ["DELETE", "/deploys/{deploy_id}", "deleteDeploy"],
  ["GET", "/deploys/{deploy_id}", "getDeploy"],
  ["POST", "/deploys/{deploy_id}/cancel", "cancelSiteDeploy"],
  ["PUT", "/deploys/{deploy_id}/files/{path}", "uploadDeployFile"],
  ["PUT", "/deploys/{deploy_id}/functions/{name}", "uploadDeployFunction"],
  ["POST", "/deploys/{deploy_id}/lock", "lockDeploy"],
  ["POST", "/deploys/{deploy_id}/plugin_runs", "createPluginRun"],
  ["POST", "/deploys/{deploy_id}/unlock", "unlockDeploy"],
  ["GET", "/dns_zones", "getDnsZones"],
  ["POST", "/dns_zones", "createDnsZone"],
  ["DELETE", "/dns_zones/{zone_id}", "deleteDnsZone"],
  ["GET", "/dns_zones/{zone_id}", "getDnsZone"],
  ["GET", "/dns_zones/{zone_id}/dns_records", "getDnsRecords"],
  ["POST", "/dns_zones/{zone_id}/dns_records", "createDnsRecord"],
  ["DELETE", "/dns_zones/{zone_id}/dns_records/{dns_record_id}", "deleteDnsRecord"],
  ["GET", "/dns_zones/{zone_id}/dns_records/{dns_record_id}", "getIndividualDnsRecord"],
  ["PUT", "/dns_zones/{zone_id}/transfer", "transferDnsZone"],
  ["GET", "/forms/{form_id}/submissions", "listFormSubmissions"],
  ["GET", "/hooks", "listHooksBySiteId"],
  ["POST", "/hooks", "createHookBySiteId"],
  ["GET", "/hooks/types", "listHookTypes"],
  ["DELETE", "/hooks/{hook_id}", "deleteHook"],
  ["GET", "/hooks/{hook_id}", "getHook"],
  ["PUT", "/hooks/{hook_id}", "updateHook"],
  ["POST", "/hooks/{hook_id}/enable", "enableHook"],
  ["POST", "/oauth/tickets", "createTicket"],
  ["GET", "/oauth/tickets/{ticket_id}", "showTicket"],
  ["POST", "/oauth/tickets/{ticket_id}/exchange", "exchangeTicket"],
  ["GET", "/services/", "getServices"],
  ["GET", "/services/{addonName}", "showService"],
  ["GET", "/services/{addonName}/manifest", "showServiceManifest"],
  ["GET", "/sites", "listSites"],
  ["POST", "/sites", "createSite"],
  ["DELETE", "/sites/{site_id}", "deleteSite"],
  ["GET", "/sites/{site_id}", "getSite"],
  ["PATCH", "/sites/{site_id}", "updateSite"],
  ["GET", "/sites/{site_id}/assets", "listSiteAssets"],
  ["POST", "/sites/{site_id}/assets", "createSiteAsset"],
  ["DELETE", "/sites/{site_id}/assets/{asset_id}", "deleteSiteAsset"],
  ["GET", "/sites/{site_id}/assets/{asset_id}", "getSiteAssetInfo"],
  ["PUT", "/sites/{site_id}/assets/{asset_id}", "updateSiteAsset"],
  ["GET", "/sites/{site_id}/assets/{asset_id}/public_signature", "getSiteAssetPublicSignature"],
  ["GET", "/sites/{site_id}/build_hooks", "listSiteBuildHooks"],
  ["POST", "/sites/{site_id}/build_hooks", "createSiteBuildHook"],
  ["DELETE", "/sites/{site_id}/build_hooks/{id}", "deleteSiteBuildHook"],
  ["GET", "/sites/{site_id}/build_hooks/{id}", "getSiteBuildHook"],
  ["PUT", "/sites/{site_id}/build_hooks/{id}", "updateSiteBuildHook"],
  ["GET", "/sites/{site_id}/builds", "listSiteBuilds"],
  ["POST", "/sites/{site_id}/builds", "createSiteBuild"],
  ["GET", "/sites/{site_id}/deployed-branches", "listSiteDeployedBranches"],
  ["GET", "/sites/{site_id}/deploys", "listSiteDeploys"],
  ["POST", "/sites/{site_id}/deploys", "createSiteDeploy"],
  ["DELETE", "/sites/{site_id}/deploys/{deploy_id}", "deleteSiteDeploy"],
  ["GET", "/sites/{site_id}/deploys/{deploy_id}", "getSiteDeploy"],
  ["PUT", "/sites/{site_id}/deploys/{deploy_id}", "updateSiteDeploy"],
  ["POST", "/sites/{site_id}/deploys/{deploy_id}/restore", "restoreSiteDeploy"],
  ["GET", "/sites/{site_id}/dns", "getDNSForSite"],
  ["PUT", "/sites/{site_id}/dns", "configureDNSForSite"],
  ["GET", "/sites/{site_id}/files", "listSiteFiles"],
  ["GET", "/sites/{site_id}/files/{file_path}", "getSiteFileByPathName"],
  ["GET", "/sites/{site_id}/forms", "listSiteForms"],
  ["DELETE", "/sites/{site_id}/forms/{form_id}", "deleteSiteForm"],
  ["GET", "/sites/{site_id}/metadata", "getSiteMetadata"],
  ["PUT", "/sites/{site_id}/metadata", "updateSiteMetadata"],
  ["GET", "/sites/{site_id}/plugin_runs/latest", "getLatestPluginRuns"],
  ["PUT", "/sites/{site_id}/plugins/{package}", "updatePlugin"],
  ["PUT", "/sites/{site_id}/rollback", "rollbackSiteDeploy"],
  ["GET", "/sites/{site_id}/service-instances", "listServiceInstancesForSite"],
  ["POST", "/sites/{site_id}/services/{addon}/instances", "createServiceInstance"],
  ["DELETE", "/sites/{site_id}/services/{addon}/instances/{instance_id}", "deleteServiceInstance"],
  ["GET", "/sites/{site_id}/services/{addon}/instances/{instance_id}", "showServiceInstance"],
  ["PUT", "/sites/{site_id}/services/{addon}/instances/{instance_id}", "updateServiceInstance"],
  ["GET", "/sites/{site_id}/snippets", "listSiteSnippets"],
  ["POST", "/sites/{site_id}/snippets", "createSiteSnippet"],
  ["DELETE", "/sites/{site_id}/snippets/{snippet_id}", "deleteSiteSnippet"],
  ["GET", "/sites/{site_id}/snippets/{snippet_id}", "getSiteSnippet"],
  ["PUT", "/sites/{site_id}/snippets/{snippet_id}", "updateSiteSnippet"],
  ["GET", "/sites/{site_id}/ssl", "showSiteTLSCertificate"],
  ["POST", "/sites/{site_id}/ssl", "provisionSiteTLSCertificate"],
  ["GET", "/sites/{site_id}/submissions", "listSiteSubmissions"],
  ["GET", "/sites/{site_id}/traffic_splits", "getSplitTests"],
  ["POST", "/sites/{site_id}/traffic_splits", "createSplitTest"],
  ["GET", "/sites/{site_id}/traffic_splits/{split_test_id}", "getSplitTest"],
  ["PUT", "/sites/{site_id}/traffic_splits/{split_test_id}", "updateSplitTest"],
  ["POST", "/sites/{site_id}/traffic_splits/{split_test_id}/publish", "enableSplitTest"],
  ["POST", "/sites/{site_id}/traffic_splits/{split_test_id}/unpublish", "disableSplitTest"],
  ["PUT", "/sites/{site_id}/unlink_repo", "unlinkSiteRepo"],
  ["DELETE", "/submissions/{submission_id}", "deleteSubmission"],
  ["GET", "/submissions/{submission_id}", "listFormSubmission"],
  ["GET", "/user", "getCurrentUser"],
  ["GET", "/{account_id}/builds/status", "getAccountBuildStatus"],
  ["GET", "/{account_slug}/members", "listMembersForAccount"],
  ["POST", "/{account_slug}/members", "addMemberToAccount"],
  ["DELETE", "/{account_slug}/members/{member_id}", "removeAccountMember"],
  ["GET", "/{account_slug}/members/{member_id}", "getAccountMember"],
  ["PUT", "/{account_slug}/members/{member_id}", "updateAccountMember"],
  ["GET", "/{account_slug}/sites", "listSitesForAccount"],
  ["POST", "/{account_slug}/sites", "createSiteInTeam"],
] as const;

/** One entry of the literal operation table: `[method, path, operationId]`. */
export type EndpointTuple = (typeof ENDPOINTS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

/** Path parameter names extracted from an OpenAPI path template. */
export type PathParamNames<P extends string> = P extends `${string}{${infer K}}${infer R}`
  ? K | PathParamNames<R>
  : never;

/** Parameters accepted by a generated operation method. */
export type CallParams<P extends string = string> = RequestOptions &
  ([PathParamNames<P>] extends [never]
    ? { path?: Record<string, string | number> }
    : { path: Record<PathParamNames<P>, string | number> });

/** Response types for operations with a modelled payload. */
export interface ResponseTypes {
  getCurrentUser: User[];
  listAccountsForUser: AccountMembership[];
  createAccount: AccountMembership;
  getAccount: AccountMembership[];
  updateAccount: AccountMembership;
  listAccountTypesForUser: AccountType[];
  listPaymentMethodsForUser: PaymentMethod[];
  listMembersForAccount: Member[];
  addMemberToAccount: Member[];
  getAccountMember: Member;
  updateAccountMember: Member;
  getEnvVars: EnvVar[];
  createEnvVars: EnvVar[];
  getEnvVar: EnvVar;
  setEnvVarValue: EnvVar;
  updateEnvVar: EnvVar;
  listAccountAuditEvents: AuditLog[];
  listSites: Site[];
  createSite: Site;
  getSite: Site;
  updateSite: Site;
  listSitesForAccount: Site[];
  createSiteInTeam: Site;
  unlinkSiteRepo: Site;
  listSiteDeploys: Deploy[];
  createSiteDeploy: Deploy;
  getSiteDeploy: Deploy;
  updateSiteDeploy: Deploy;
  restoreSiteDeploy: Deploy;
  getDeploy: Deploy;
  cancelSiteDeploy: Deploy;
  lockDeploy: Deploy;
  unlockDeploy: Deploy;
  listSiteBuilds: Build[];
  createSiteBuild: Build;
  getSiteBuild: Build;
  getAccountBuildStatus: BuildStatus[];
  listSiteBuildHooks: BuildHook[];
  createSiteBuildHook: BuildHook;
  getSiteBuildHook: BuildHook;
  listDeployKeys: DeployKey[];
  createDeployKey: DeployKey;
  getDeployKey: DeployKey;
  listSiteDeployedBranches: DeployedBranch[];
  getDnsZones: DnsZone[];
  createDnsZone: DnsZone;
  getDnsZone: DnsZone;
  getDnsRecords: DnsRecord[];
  createDnsRecord: DnsRecord;
  getIndividualDnsRecord: DnsRecord;
  transferDnsZone: DnsZone;
  getDNSForSite: DnsZone[];
  configureDNSForSite: DnsZone[];
  listHooksBySiteId: Hook[];
  createHookBySiteId: Hook;
  getHook: Hook;
  updateHook: Hook;
  enableHook: Hook;
  listHookTypes: HookType[];
  listSiteFiles: FileEntry[];
  getSiteFileByPathName: FileEntry;
  getSiteMetadata: Metadata;
  listSiteForms: Form[];
  listFormSubmissions: Submission[];
  listSiteSubmissions: Submission[];
  listFormSubmission: Submission[];
  listSiteSnippets: Snippet[];
  createSiteSnippet: Snippet;
  getSiteSnippet: Snippet;
  getSplitTests: SplitTest[];
  createSplitTest: SplitTest;
  getSplitTest: SplitTest;
  updateSplitTest: SplitTest;
  showSiteTLSCertificate: SniCertificate;
  provisionSiteTLSCertificate: SniCertificate;
  getServices: Service[];
  showService: Service;
  showServiceManifest: Record<string, unknown>;
  listServiceInstancesForSite: ServiceInstance[];
  createServiceInstance: ServiceInstance;
  showServiceInstance: ServiceInstance;
  listSiteAssets: Asset[];
  createSiteAsset: AssetSignature;
  getSiteAssetInfo: Asset;
  updateSiteAsset: Asset;
  getSiteAssetPublicSignature: AssetPublicSignature;
  updatePlugin: Plugin;
  getLatestPluginRuns: PluginRun[];
  createPluginRun: PluginRun;
  uploadDeployFunction: Function;
  createTicket: Ticket;
  showTicket: Ticket;
  exchangeTicket: AccessToken;
}

/** The operation methods generated for every OpenAPI operation. */
export type Operations = {
  [Entry in EndpointTuple as Entry[2]]: (
    params?: CallParams<Entry[1]>
  ) => Promise<Entry[2] extends keyof ResponseTypes ? ResponseTypes[Entry[2]] : unknown>;
};

/**
 * Typed client for Netlify's REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.NETLIFY_TOKEN });
 * const sites = await client.operations.listSites();
 */
export class OrchidClient {
  readonly baseUrl: string;
  /** One typed method per OpenAPI operation. */
  readonly operations: Operations;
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
    this.operations = this.buildOperations();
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

  /** Invoke an operation by HTTP method and path template. */
  async call<T>(
    method: string,
    template: string,
    params: CallParams = {},
    pathParams?: Record<string, string | number>
  ): Promise<T> {
    return this.request<T>(method, fillPath(template, pathParams ?? params.path), params);
  }

  /** Low-level request with timeout, retry and abort handling. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        let body: BodyInit | undefined;
        if (typeof options.body === "string" || options.body instanceof Blob) {
          body = options.body;
        } else if (options.body !== undefined) {
          body = JSON.stringify(options.body);
          headers.set("Content-Type", options.contentType ?? "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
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

  private buildOperations(): Operations {
    const ops: Record<string, (params?: CallParams) => Promise<unknown>> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      ops[endpoint.operationId] = (params?: CallParams) =>
        this.call(endpoint.method, endpoint.path, params ?? {}, params?.path);
    }
    return ops as unknown as Operations;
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
