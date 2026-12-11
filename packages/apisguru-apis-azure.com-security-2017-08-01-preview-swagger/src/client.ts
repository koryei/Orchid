/**
 * Zero-dependency TypeScript SDK for the Azure Security Center API
 * (`apisguru-apis-azure.com-security-2017-08-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Security Center OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings",
    operationId: "AutoProvisioningSettings_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
    operationId: "AutoProvisioningSettings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
    operationId: "AutoProvisioningSettings_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings",
    operationId: "Pricings_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
    operationId: "Pricings_GetSubscriptionPricing",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
    operationId: "Pricings_UpdateSubscriptionPricing",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts",
    operationId: "SecurityContacts_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
    operationId: "SecurityContacts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
    operationId: "SecurityContacts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
    operationId: "SecurityContacts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
    operationId: "SecurityContacts_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings",
    operationId: "Settings_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}",
    operationId: "Settings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}",
    operationId: "Settings_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings",
    operationId: "WorkspaceSettings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
    operationId: "WorkspaceSettings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
    operationId: "WorkspaceSettings_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
    operationId: "WorkspaceSettings_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
    operationId: "WorkspaceSettings_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings",
    operationId: "Pricings_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
    operationId: "Pricings_GetResourceGroupPricing",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
    operationId: "Pricings_CreateOrUpdateResourceGroupPricing",
  },
  {
    method: "GET",
    path: "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
    operationId: "AdvancedThreatProtection_Get",
  },
  {
    method: "PUT",
    path: "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
    operationId: "AdvancedThreatProtection_Create",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Security/compliances",
    operationId: "Compliances_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Security/compliances/{complianceName}",
    operationId: "Compliances_Get",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Security/informationProtectionPolicies",
    operationId: "InformationProtectionPolicies_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
    operationId: "InformationProtectionPolicies_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
    operationId: "InformationProtectionPolicies_CreateOrUpdate",
  },
];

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

/** Constructor options for {@link SecurityCenterClient}. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-08-01-preview";
const DEFAULT_MAX_RETRY_DELAY_MS = 2_000;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["resourceId", "scope"]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function abortError(): Error {
  const error = new Error("Request aborted");
  error.name = "AbortError";
  return error;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function encodeResourcePath(key: string, value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return `/${segments.join("/")}`;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(key, value) : encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status < 400) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Security Center management API.
 *
 * @example
 * const client = new SecurityCenterClient({ token: process.env.AZURE_TOKEN });
 * const pricings = await client.listPricings(subscriptionId);
 */
export class SecurityCenterClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly fetchFn: FetchLike;
  private inflightToken: Promise<string> | null = null;
  private cachedToken: string | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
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

  /** Current bearer token, refreshing at most once for all concurrent callers. */
  async getToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.token;
    }
    if (this.cachedToken !== null) {
      return this.cachedToken;
    }
    if (this.inflightToken === null) {
      this.inflightToken = Promise.resolve()
        .then(() => this.tokenProvider?.() ?? "")
        .then((value) => {
          this.cachedToken = value;
          this.inflightToken = null;
          return value;
        })
        .catch((error: unknown) => {
          this.inflightToken = null;
          throw error;
        });
    }
    return this.inflightToken;
  }

  /** Invalidate the cached OAuth token (for example after a 401). */
  invalidateToken(): void {
    this.cachedToken = null;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings`. */
  async listAutoProvisioningSettings(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<AutoProvisioningSettingList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings",
      { subscriptionId }
    );
    return this.send<AutoProvisioningSettingList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}`. */
  async getAutoProvisioningSetting(
    subscriptionId: string,
    settingName: string,
    options: RequestOptions = {}
  ): Promise<AutoProvisioningSetting> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
      { subscriptionId, settingName }
    );
    return this.send<AutoProvisioningSetting>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}`. */
  async createAutoProvisioningSetting(
    subscriptionId: string,
    settingName: string,
    body: AutoProvisioningSetting,
    options: RequestOptions = {}
  ): Promise<AutoProvisioningSetting> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
      { subscriptionId, settingName }
    );
    return this.send<AutoProvisioningSetting>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings`. */
  async listPricings(subscriptionId: string, options: RequestOptions = {}): Promise<PricingList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings", {
      subscriptionId,
    });
    return this.send<PricingList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}`. */
  async getSubscriptionPricing(
    subscriptionId: string,
    pricingName: string,
    options: RequestOptions = {}
  ): Promise<Pricing> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
      { subscriptionId, pricingName }
    );
    return this.send<Pricing>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}`. */
  async updateSubscriptionPricing(
    subscriptionId: string,
    pricingName: string,
    body: Pricing,
    options: RequestOptions = {}
  ): Promise<Pricing> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
      { subscriptionId, pricingName }
    );
    return this.send<Pricing>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts`. */
  async listSecurityContacts(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<SecurityContactList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts", {
      subscriptionId,
    });
    return this.send<SecurityContactList>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}`. */
  async deleteSecurityContact(
    subscriptionId: string,
    securityContactName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      { subscriptionId, securityContactName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}`. */
  async getSecurityContact(
    subscriptionId: string,
    securityContactName: string,
    options: RequestOptions = {}
  ): Promise<SecurityContact> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      { subscriptionId, securityContactName }
    );
    return this.send<SecurityContact>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}`. */
  async updateSecurityContact(
    subscriptionId: string,
    securityContactName: string,
    body: SecurityContact,
    options: RequestOptions = {}
  ): Promise<SecurityContact> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      { subscriptionId, securityContactName }
    );
    return this.send<SecurityContact>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}`. */
  async createSecurityContact(
    subscriptionId: string,
    securityContactName: string,
    body: SecurityContact,
    options: RequestOptions = {}
  ): Promise<SecurityContact> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
      { subscriptionId, securityContactName }
    );
    return this.send<SecurityContact>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/settings`. */
  async listSettings(subscriptionId: string, options: RequestOptions = {}): Promise<SettingsList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings", {
      subscriptionId,
    });
    return this.send<SettingsList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}`. */
  async getSetting(
    subscriptionId: string,
    settingName: SettingName,
    options: RequestOptions = {}
  ): Promise<Setting> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}", {
      subscriptionId,
      settingName,
    });
    return this.send<Setting>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}`. */
  async updateSetting(
    subscriptionId: string,
    settingName: SettingName,
    body: Setting,
    options: RequestOptions = {}
  ): Promise<Setting> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}", {
      subscriptionId,
      settingName,
    });
    return this.send<Setting>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings`. */
  async listWorkspaceSettings(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<WorkspaceSettingList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings", {
      subscriptionId,
    });
    return this.send<WorkspaceSettingList>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`. */
  async deleteWorkspaceSetting(
    subscriptionId: string,
    workspaceSettingName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      { subscriptionId, workspaceSettingName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`. */
  async getWorkspaceSetting(
    subscriptionId: string,
    workspaceSettingName: string,
    options: RequestOptions = {}
  ): Promise<WorkspaceSetting> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      { subscriptionId, workspaceSettingName }
    );
    return this.send<WorkspaceSetting>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`. */
  async updateWorkspaceSetting(
    subscriptionId: string,
    workspaceSettingName: string,
    body: WorkspaceSetting,
    options: RequestOptions = {}
  ): Promise<WorkspaceSetting> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      { subscriptionId, workspaceSettingName }
    );
    return this.send<WorkspaceSetting>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}`. */
  async createWorkspaceSetting(
    subscriptionId: string,
    workspaceSettingName: string,
    body: WorkspaceSetting,
    options: RequestOptions = {}
  ): Promise<WorkspaceSetting> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
      { subscriptionId, workspaceSettingName }
    );
    return this.send<WorkspaceSetting>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings`. */
  async listPricingsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PricingList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings",
      { subscriptionId, resourceGroupName }
    );
    return this.send<PricingList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}`. */
  async getResourceGroupPricing(
    subscriptionId: string,
    resourceGroupName: string,
    pricingName: string,
    options: RequestOptions = {}
  ): Promise<Pricing> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
      { subscriptionId, resourceGroupName, pricingName }
    );
    return this.send<Pricing>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}`. */
  async createOrUpdateResourceGroupPricing(
    subscriptionId: string,
    resourceGroupName: string,
    pricingName: string,
    body: Pricing,
    options: RequestOptions = {}
  ): Promise<Pricing> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
      { subscriptionId, resourceGroupName, pricingName }
    );
    return this.send<Pricing>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}`. */
  async getAdvancedThreatProtection(
    resourceId: string,
    settingName: string,
    options: RequestOptions = {}
  ): Promise<AdvancedThreatProtectionSetting> {
    const path = fillPath(
      "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
      { resourceId, settingName }
    );
    return this.send<AdvancedThreatProtectionSetting>("GET", path, { signal: options.signal });
  }

  /** `PUT /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}`. */
  async createAdvancedThreatProtection(
    resourceId: string,
    settingName: string,
    body: AdvancedThreatProtectionSetting,
    options: RequestOptions = {}
  ): Promise<AdvancedThreatProtectionSetting> {
    const path = fillPath(
      "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
      { resourceId, settingName }
    );
    return this.send<AdvancedThreatProtectionSetting>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Security/compliances`. */
  async listCompliances(scope: string, options: RequestOptions = {}): Promise<ComplianceList> {
    const path = fillPath("/{scope}/providers/Microsoft.Security/compliances", { scope });
    return this.send<ComplianceList>("GET", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Security/compliances/{complianceName}`. */
  async getCompliance(
    scope: string,
    complianceName: string,
    options: RequestOptions = {}
  ): Promise<Compliance> {
    const path = fillPath("/{scope}/providers/Microsoft.Security/compliances/{complianceName}", {
      scope,
      complianceName,
    });
    return this.send<Compliance>("GET", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Security/informationProtectionPolicies`. */
  async listInformationProtectionPolicies(
    scope: string,
    options: RequestOptions = {}
  ): Promise<InformationProtectionPolicyList> {
    const path = fillPath("/{scope}/providers/Microsoft.Security/informationProtectionPolicies", { scope });
    return this.send<InformationProtectionPolicyList>("GET", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}`. */
  async getInformationProtectionPolicy(
    scope: string,
    informationProtectionPolicyName: InformationProtectionPolicyName,
    options: RequestOptions = {}
  ): Promise<InformationProtectionPolicy> {
    const path = fillPath(
      "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
      { scope, informationProtectionPolicyName }
    );
    return this.send<InformationProtectionPolicy>("GET", path, { signal: options.signal });
  }

  /** `PUT /{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}`. */
  async createOrUpdateInformationProtectionPolicy(
    scope: string,
    informationProtectionPolicyName: InformationProtectionPolicyName,
    body: InformationProtectionPolicy,
    options: RequestOptions = {}
  ): Promise<InformationProtectionPolicy> {
    const path = fillPath(
      "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
      { scope, informationProtectionPolicyName }
    );
    return this.send<InformationProtectionPolicy>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    if (options.signal?.aborted) {
      throw abortError();
    }

    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      const controller = new AbortController();
      const timedOut = { value: false };
      const timer = setTimeout(() => {
        timedOut.value = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const bearer = await this.getToken();
        if (bearer !== undefined && bearer.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.status);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw abortError();
        }
        if (timedOut.value) {
          const timeoutError = new Error(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`);
          timeoutError.name = "TimeoutError";
          if (!canRetry) {
            throw timeoutError;
          }
          await sleep(this.baseDelayMs * (attempt + 1), options.signal);
          continue;
        }
        if (!canRetry) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1), options.signal);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    let delay = this.baseDelayMs * (attempt + 1);
    if (header !== null) {
      const seconds = Number(header.trim());
      if (header.trim().length > 0 && Number.isFinite(seconds) && seconds >= 0) {
        delay = seconds * 1000;
      } else {
        const at = Date.parse(header);
        if (!Number.isNaN(at)) {
          delay = Math.max(0, at - Date.now());
        }
      }
    }
    return Math.min(delay, this.maxRetryDelayMs);
  }
}

/** Convenience factory mirroring `new SecurityCenterClient(options)`. */
export function createClient(options: ClientOptions = {}): SecurityCenterClient {
  return new SecurityCenterClient(options);
}
