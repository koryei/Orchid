/**
 * Public types of the Azure Security Center SDK: resource models, client
 * options and the Web-Standards fetch/query primitives.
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

/** Supplies (and optionally refreshes) the OAuth2 bearer token. */
export type TokenProvider = () => string | Promise<string>;

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of an auto provisioning setting. */
export interface AutoProvisioningSettingProperties {
  readonly autoProvision: "On" | "Off";
}

/** Auto provisioning setting resource. */
export interface AutoProvisioningSetting extends AzureResource {
  readonly properties?: AutoProvisioningSettingProperties;
}

/** List of auto provisioning settings. */
export interface AutoProvisioningSettingList {
  readonly value?: readonly AutoProvisioningSetting[];
  readonly nextLink?: string;
}

/** Pricing tier data. */
export interface PricingProperties {
  readonly pricingTier: "Free" | "Standard";
}

/** Pricing configuration resource. */
export interface Pricing extends AzureResource {
  readonly properties?: PricingProperties;
}

/** List of pricing configurations. */
export interface PricingList {
  readonly value: readonly Pricing[];
  readonly nextLink?: string;
}

/** Security contact details. */
export interface SecurityContactProperties {
  readonly email: string;
  readonly phone?: string;
  readonly alertNotifications: "On" | "Off";
  readonly alertsToAdmins: "On" | "Off";
}

/** Security contact resource. */
export interface SecurityContact extends AzureResource {
  readonly properties?: SecurityContactProperties;
}

/** List of security contacts. */
export interface SecurityContactList {
  readonly value?: readonly SecurityContact[];
  readonly nextLink?: string;
}

/** Kind discriminator of a security setting. */
export type SettingKind = "DataExportSetting" | "AlertSuppressionSetting";

/** Name of the subscription-level setting. */
export type SettingName = "MCAS" | "WDATP";

/** Properties shared by every setting kind. */
export interface SettingProperties {
  readonly enabled?: boolean;
}

/** Security setting resource. */
export interface Setting extends AzureResource {
  readonly kind: SettingKind;
  readonly properties?: SettingProperties;
}

/** List of settings. */
export interface SettingsList {
  readonly value?: readonly Setting[];
  readonly nextLink?: string;
}

/** Workspace setting data. */
export interface WorkspaceSettingProperties {
  readonly workspaceId: string;
  readonly scope: string;
}

/** Workspace setting resource. */
export interface WorkspaceSetting extends AzureResource {
  readonly properties?: WorkspaceSettingProperties;
}

/** List of workspace settings. */
export interface WorkspaceSettingList {
  readonly value: readonly WorkspaceSetting[];
  readonly nextLink?: string;
}

/** Advanced Threat Protection properties. */
export interface AdvancedThreatProtectionProperties {
  readonly isEnabled?: boolean;
}

/** Advanced Threat Protection resource. */
export interface AdvancedThreatProtectionSetting extends AzureResource {
  readonly properties?: AdvancedThreatProtectionProperties;
}

/** One segment of a compliance assessment. */
export interface ComplianceSegment {
  readonly percentage?: number;
  readonly segmentType?: string;
}

/** Properties of a compliance record. */
export interface ComplianceProperties {
  readonly assessmentTimestampUtcDate?: string;
  readonly resourceCount?: number;
  readonly assessmentResult?: readonly ComplianceSegment[];
}

/** Compliance of a scope. */
export interface Compliance extends AzureResource {
  readonly properties?: ComplianceProperties;
}

/** List of compliance records. */
export interface ComplianceList {
  readonly value?: readonly Compliance[];
  readonly nextLink?: string;
}

/** An information protection keyword. */
export interface InformationProtectionKeyword {
  readonly canBeNumeric?: boolean;
  readonly custom?: boolean;
  readonly excluded?: boolean;
  readonly pattern?: string;
}

/** An information type. */
export interface InformationType {
  readonly displayName?: string;
  readonly enabled?: boolean;
  readonly custom?: boolean;
  readonly recommendedLabelId?: string;
  readonly order?: number;
  readonly keywords?: readonly InformationProtectionKeyword[];
}

/** A sensitivity label. */
export interface SensitivityLabel {
  readonly displayName?: string;
  readonly enabled?: boolean;
  readonly order?: number;
}

/** Properties of an information protection policy. */
export interface InformationProtectionPolicyProperties {
  readonly lastModifiedUtc?: string;
  readonly labels?: Readonly<Record<string, SensitivityLabel>>;
  readonly informationTypes?: Readonly<Record<string, InformationType>>;
}

/** Information protection policy resource. */
export interface InformationProtectionPolicy extends AzureResource {
  readonly properties?: InformationProtectionPolicyProperties;
}

/** List of information protection policies. */
export interface InformationProtectionPolicyList {
  readonly value?: readonly InformationProtectionPolicy[];
  readonly nextLink?: string;
}

/** Name of an information protection policy. */
export type InformationProtectionPolicyName = "effective" | "custom";

/** Error body returned by the Azure resource provider. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
}

/** Error envelope returned by the Azure resource provider. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for the Security Center client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-08-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** OAuth2 bearer token supplier; concurrent requests share one refresh (single-flight). */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxRetryDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}
