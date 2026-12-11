/**
 * Structural response models for Netlify's OpenAPI `components.schemas`.
 * Pure types: nothing here is emitted at runtime.
 */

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

/** Response types keyed by OpenAPI operationId. */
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
