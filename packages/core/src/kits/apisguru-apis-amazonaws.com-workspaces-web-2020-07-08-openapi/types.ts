/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A tag: a key-value pair used to organize AWS resources. */
export interface Tag {
  readonly Key: string;
  readonly Value: string;
}

/** Map of string keys to string values (encryption context, provider details). */
export type StringMap = Readonly<Record<string, string>>;

/** Whether a user settings capability is enabled. */
export type EnabledType = "Disabled" | "Enabled";

/** The status of a web portal. */
export type PortalStatus = "Incomplete" | "Pending" | "Active";

/** The authentication integration points used when signing into a web portal. */
export type AuthenticationType = "Standard" | "IAM_Identity_Center";

/** The browser that users see when using a streaming session. */
export type BrowserType = "Chrome";

/** The renderer used in streaming sessions. */
export type RendererType = "AppStream";

/** The identity provider type. */
export type IdentityProviderType =
  | "SAML"
  | "Facebook"
  | "Google"
  | "LoginWithAmazon"
  | "SignInWithApple"
  | "OIDC";

/** An IP rule: a single IP address or an IP range in CIDR notation. */
export interface IpRule {
  readonly ipRange: string;
  readonly description?: string;
}

/** The browser settings resource that can be associated with a web portal. */
export interface BrowserSettings {
  readonly browserSettingsArn?: string;
  readonly browserPolicy?: string;
  readonly associatedPortalArns?: readonly string[];
}

/** The IP access settings resource that can be associated with a web portal. */
export interface IpAccessSettings {
  readonly ipAccessSettingsArn?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly creationDate?: string;
  readonly ipRules?: readonly IpRule[];
  readonly associatedPortalArns?: readonly string[];
}

/** The network settings resource that can be associated with a web portal. */
export interface NetworkSettings {
  readonly networkSettingsArn?: string;
  readonly vpcId?: string;
  readonly subnetIds?: readonly string[];
  readonly securityGroupIds?: readonly string[];
  readonly associatedPortalArns?: readonly string[];
}

/** A trust store holding certificate authority certificates. */
export interface TrustStore {
  readonly trustStoreArn?: string;
  readonly associatedPortalArns?: readonly string[];
}

/** The user access logging settings resource. */
export interface UserAccessLoggingSettings {
  readonly userAccessLoggingSettingsArn?: string;
  readonly kinesisStreamArn?: string;
  readonly associatedPortalArns?: readonly string[];
}

/** The user settings resource. */
export interface UserSettings {
  readonly userSettingsArn?: string;
  readonly copyAllowed?: EnabledType;
  readonly disconnectTimeoutInMinutes?: number;
  readonly downloadAllowed?: EnabledType;
  readonly idleDisconnectTimeoutInMinutes?: number;
  readonly pasteAllowed?: EnabledType;
  readonly printAllowed?: EnabledType;
  readonly uploadAllowed?: EnabledType;
  readonly associatedPortalArns?: readonly string[];
}

/** The web portal. */
export interface Portal {
  readonly portalArn?: string;
  readonly portalEndpoint?: string;
  readonly displayName?: string;
  readonly portalStatus?: PortalStatus;
  readonly authenticationType?: AuthenticationType;
  readonly browserType?: BrowserType;
  readonly rendererType?: RendererType;
  readonly statusReason?: string;
  readonly creationDate?: string;
  readonly browserSettingsArn?: string;
  readonly ipAccessSettingsArn?: string;
  readonly networkSettingsArn?: string;
  readonly trustStoreArn?: string;
  readonly userAccessLoggingSettingsArn?: string;
  readonly userSettingsArn?: string;
}

/** The identity provider resource. */
export interface IdentityProvider {
  readonly identityProviderArn?: string;
  readonly identityProviderName?: string;
  readonly identityProviderType?: IdentityProviderType;
  readonly identityProviderDetails?: StringMap;
}

/** The certificate stored in a trust store. */
export interface Certificate {
  readonly body?: string;
  readonly issuer?: string;
  readonly notValidAfter?: string;
  readonly notValidBefore?: string;
  readonly subject?: string;
  readonly thumbprint?: string;
}

/** Summary shapes returned by the list operations. */
export type BrowserSettingsSummary = Pick<BrowserSettings, "browserSettingsArn">;
export type PortalSummary = Pick<
  Portal,
  | "portalArn"
  | "portalEndpoint"
  | "displayName"
  | "portalStatus"
  | "authenticationType"
  | "browserType"
  | "rendererType"
  | "creationDate"
  | "browserSettingsArn"
  | "ipAccessSettingsArn"
  | "networkSettingsArn"
  | "trustStoreArn"
  | "userAccessLoggingSettingsArn"
  | "userSettingsArn"
>;
export type IpAccessSettingsSummary = Pick<
  IpAccessSettings,
  "ipAccessSettingsArn" | "displayName" | "description" | "creationDate"
>;
export type NetworkSettingsSummary = Pick<NetworkSettings, "networkSettingsArn" | "vpcId">;
export type TrustStoreSummary = Pick<TrustStore, "trustStoreArn">;
export type UserAccessLoggingSettingsSummary = Pick<
  UserAccessLoggingSettings,
  "userAccessLoggingSettingsArn" | "kinesisStreamArn"
>;
export type UserSettingsSummary = Pick<
  UserSettings,
  | "userSettingsArn"
  | "copyAllowed"
  | "disconnectTimeoutInMinutes"
  | "downloadAllowed"
  | "idleDisconnectTimeoutInMinutes"
  | "pasteAllowed"
  | "printAllowed"
  | "uploadAllowed"
>;
export type IdentityProviderSummary = Pick<
  IdentityProvider,
  "identityProviderArn" | "identityProviderName" | "identityProviderType"
>;
export type CertificateSummary = Omit<Certificate, "body">;

/** Envelope returned by every associate operation. */
export interface AssociateResponse {
  readonly portalArn?: string;
  readonly browserSettingsArn?: string;
  readonly ipAccessSettingsArn?: string;
  readonly networkSettingsArn?: string;
  readonly trustStoreArn?: string;
  readonly userAccessLoggingSettingsArn?: string;
  readonly userSettingsArn?: string;
}

/** Envelope returned by the create operations: the ARN of the new resource. */
export interface CreatedResource {
  readonly browserSettingsArn?: string;
  readonly identityProviderArn?: string;
  readonly ipAccessSettingsArn?: string;
  readonly networkSettingsArn?: string;
  readonly portalArn?: string;
  readonly portalEndpoint?: string;
  readonly trustStoreArn?: string;
  readonly userAccessLoggingSettingsArn?: string;
  readonly userSettingsArn?: string;
}

/** Pagination parameters shared by the list operations. */
export interface Pagination {
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/**
 * Operation input: the attribute map of the request, which must also carry the
 * path parameter named by the method signature.
 */
export type Input<K extends string = never> = Readonly<Record<string, unknown>> &
  ([K] extends [never] ? object : { readonly [P in K]: string });

/** Constructor options for {@link WorkSpacesWebClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://workspaces-web.{region}.amazonaws.com`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request (for example cached SigV4 headers). */
  readonly headers?: Readonly<Record<string, string>>;
  /** Optional hook returning a fresh `Authorization` header per attempt. */
  readonly getAuthHeader?: () => string | undefined | Promise<string | undefined>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller-owned abort signal. */
  readonly signal?: AbortSignal;
}
