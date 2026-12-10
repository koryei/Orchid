/**
 * Zero-dependency TypeScript SDK for the reCAPTCHA Enterprise API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/v1/{key}:retrieveLegacySecretKey",
    operationId: "recaptchaenterprise.projects.keys.retrieveLegacySecretKey",
  },
  { method: "DELETE", path: "/v1/{name}", operationId: "recaptchaenterprise.projects.keys.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "recaptchaenterprise.projects.keys.getMetrics" },
  { method: "PATCH", path: "/v1/{name}", operationId: "recaptchaenterprise.projects.keys.patch" },
  {
    method: "POST",
    path: "/v1/{name}:annotate",
    operationId: "recaptchaenterprise.projects.assessments.annotate",
  },
  { method: "POST", path: "/v1/{name}:migrate", operationId: "recaptchaenterprise.projects.keys.migrate" },
  {
    method: "POST",
    path: "/v1/{parent}/assessments",
    operationId: "recaptchaenterprise.projects.assessments.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/firewallpolicies",
    operationId: "recaptchaenterprise.projects.firewallpolicies.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/firewallpolicies",
    operationId: "recaptchaenterprise.projects.firewallpolicies.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/firewallpolicies:reorder",
    operationId: "recaptchaenterprise.projects.firewallpolicies.reorder",
  },
  { method: "GET", path: "/v1/{parent}/keys", operationId: "recaptchaenterprise.projects.keys.list" },
  { method: "POST", path: "/v1/{parent}/keys", operationId: "recaptchaenterprise.projects.keys.create" },
  {
    method: "GET",
    path: "/v1/{parent}/memberships",
    operationId: "recaptchaenterprise.projects.relatedaccountgroups.memberships.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/relatedaccountgroups",
    operationId: "recaptchaenterprise.projects.relatedaccountgroups.list",
  },
  {
    method: "POST",
    path: "/v1/{project}/relatedaccountgroupmemberships:search",
    operationId: "recaptchaenterprise.projects.relatedaccountgroupmemberships.search",
  },
];

export interface Empty {
  [field: string]: unknown;
}

export interface WebKeySettings {
  allowAllDomains?: boolean;
  allowAmpTraffic?: boolean;
  allowedDomains?: string[];
  challengeSecurityPreference?: "CHALLENGE_SECURITY_PREFERENCE_UNSPECIFIED" | "USABILITY" | "BALANCE" | "SECURITY";
  integrationType?: "INTEGRATION_TYPE_UNSPECIFIED" | "SCORE" | "CHECKBOX" | "INVISIBLE";
}

export interface AppleDeveloperId {
  keyId?: string;
  privateKey?: string;
  teamId?: string;
}

export interface AndroidKeySettings {
  allowAllPackageNames?: boolean;
  allowedPackageNames?: string[];
  supportNonGoogleAppStoreDistribution?: boolean;
}

export interface IosKeySettings {
  allowAllBundleIds?: boolean;
  allowedBundleIds?: string[];
  appleDeveloperId?: AppleDeveloperId;
}

export interface TestingOptions {
  testingChallenge?: "TESTING_CHALLENGE_UNSPECIFIED" | "NOCAPTCHA" | "UNSOLVABLE_CHALLENGE";
  testingScore?: number;
}

export interface WafSettings {
  wafFeature?: "WAF_FEATURE_UNSPECIFIED" | "CHALLENGE_PAGE" | "SESSION_TOKEN" | "ACTION_TOKEN" | "EXPRESS";
  wafService?: "WAF_SERVICE_UNSPECIFIED" | "CA" | "FASTLY" | "CLOUDFLARE";
}

export interface Key {
  name?: string;
  displayName?: string;
  createTime?: string;
  labels?: Record<string, string>;
  webSettings?: WebKeySettings;
  androidSettings?: AndroidKeySettings;
  iosSettings?: IosKeySettings;
  testingOptions?: TestingOptions;
  wafSettings?: WafSettings;
}

export interface UserId {
  email?: string;
  phoneNumber?: string;
  username?: string;
}

export interface UserInfo {
  accountId?: string;
  createAccountTime?: string;
  userIds?: UserId[];
}

export interface TransactionDataAddress {
  address?: string[];
  administrativeArea?: string;
  locality?: string;
  postalCode?: string;
  recipient?: string;
  regionCode?: string;
}

export interface TransactionDataUser {
  accountId?: string;
  creationMs?: string;
  email?: string;
  emailVerified?: boolean;
  phoneNumber?: string;
  phoneVerified?: boolean;
}

export interface TransactionDataItem {
  merchantAccountId?: string;
  name?: string;
  quantity?: string;
  value?: number;
}

export interface TransactionDataGatewayInfo {
  avsResponseCode?: string;
  cvvResponseCode?: string;
  gatewayResponseCode?: string;
  name?: string;
}

export interface TransactionData {
  billingAddress?: TransactionDataAddress;
  cardBin?: string;
  cardLastFour?: string;
  currencyCode?: string;
  gatewayInfo?: TransactionDataGatewayInfo;
  items?: TransactionDataItem[];
  merchants?: TransactionDataUser[];
  paymentMethod?: string;
  shippingAddress?: TransactionDataAddress;
  shippingValue?: number;
  transactionId?: string;
  user?: TransactionDataUser;
  value?: number;
}

export interface Event {
  expectedAction?: string;
  express?: boolean;
  firewallPolicyEvaluation?: boolean;
  hashedAccountId?: string;
  headers?: string[];
  ja3?: string;
  requestedUri?: string;
  siteKey?: string;
  token?: string;
  transactionData?: TransactionData;
  userAgent?: string;
  userInfo?: UserInfo;
  userIpAddress?: string;
  wafTokenAssessment?: boolean;
}

export interface EndpointVerificationInfo {
  emailAddress?: string;
  lastVerificationTime?: string;
  phoneNumber?: string;
  requestToken?: string;
}

export interface AccountVerificationInfo {
  endpoints?: EndpointVerificationInfo[];
  languageCode?: string;
  latestVerificationResult?: string;
  username?: string;
}

export interface PrivatePasswordLeakVerification {
  encryptedLeakMatchPrefixes?: string[];
  encryptedUserCredentialsHash?: string;
  lookupHashPrefix?: string;
  reencryptedUserCredentialsHash?: string;
}

export interface TokenProperties {
  action?: string;
  androidPackageName?: string;
  createTime?: string;
  hostname?: string;
  invalidReason?: string;
  iosBundleId?: string;
  valid?: boolean;
}

export interface Assessment {
  accountDefenderAssessment?: Record<string, unknown>;
  accountVerification?: AccountVerificationInfo;
  event?: Event;
  firewallPolicyAssessment?: Record<string, unknown>;
  fraudPreventionAssessment?: Record<string, unknown>;
  fraudSignals?: Record<string, unknown>;
  name?: string;
  privatePasswordLeakVerification?: PrivatePasswordLeakVerification;
  riskAnalysis?: Record<string, unknown>;
  tokenProperties?: TokenProperties;
}

export interface AnnotateAssessmentResponse {
  [field: string]: unknown;
}

export interface MigrateKeyRequest {
  skipBillingCheck?: boolean;
}

export interface FirewallAction {
  allow?: Record<string, unknown>;
  block?: Record<string, unknown>;
  includeRecaptchaScript?: Record<string, unknown>;
  redirect?: Record<string, unknown>;
  setHeader?: { key?: string; value?: string };
  substitute?: { path?: string };
}

export interface FirewallPolicy {
  actions?: FirewallAction[];
  condition?: string;
  description?: string;
  name?: string;
  path?: string;
}

export interface ReorderFirewallPoliciesRequest {
  names?: string[];
}

export interface ReorderFirewallPoliciesResponse {
  [field: string]: unknown;
}

export interface ScoreDistribution {
  scoreBuckets?: Record<string, string>;
}

export interface ScoreMetrics {
  actionMetrics?: Record<string, ScoreDistribution>;
  overallMetrics?: ScoreDistribution;
}

export interface ChallengeMetrics {
  failedCount?: string;
  nocaptchaCount?: string;
  pageloadCount?: string;
  passedCount?: string;
}

export interface Metrics {
  challengeMetrics?: ChallengeMetrics[];
  name?: string;
  scoreMetrics?: ScoreMetrics[];
  startTime?: string;
}

export interface ListKeysResponse {
  keys?: Key[];
  nextPageToken?: string;
}

export interface ListFirewallPoliciesResponse {
  firewallPolicies?: FirewallPolicy[];
  nextPageToken?: string;
}

export interface RelatedAccountGroup {
  name?: string;
}

export interface RelatedAccountGroupMembership {
  accountId?: string;
  hashedAccountId?: string;
  name?: string;
}

export interface ListRelatedAccountGroupsResponse {
  nextPageToken?: string;
  relatedAccountGroups?: RelatedAccountGroup[];
}

export interface ListRelatedAccountGroupMembershipsResponse {
  nextPageToken?: string;
  relatedAccountGroupMemberships?: RelatedAccountGroupMembership[];
}

export interface SearchRelatedAccountGroupMembershipsRequest {
  accountId?: string;
  hashedAccountId?: string;
  pageSize?: number;
  pageToken?: string;
}

export interface SearchRelatedAccountGroupMembershipsResponse {
  nextPageToken?: string;
  relatedAccountGroupMemberships?: RelatedAccountGroupMembership[];
}

export interface RetrieveLegacySecretKeyResponse {
  legacySecretKey?: string;
}

/**
 * Discovery-style query parameters shared by every reCAPTCHA Enterprise method.
 * Field names mirror the OpenAPI parameter definitions; `apiKey` is sent as `key`.
 */
export interface CommonParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  apiKey?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiKey?: string;
  accessToken?: string;
}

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

export const DEFAULT_BASE_URL = "https://recaptchaenterprise.googleapis.com";

const COMMON_QUERY_NAMES: ReadonlyArray<readonly [keyof CommonParams, string]> = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["apiKey", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

type QueryValue = string | number | boolean | undefined;

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [field, name] of COMMON_QUERY_NAMES) {
    const value = params[field];
    if (value !== undefined) {
      query[name] = value;
    }
  }
  return query;
}

function encodeResourceName(value: string): string {
  const encoded: string[] = [];
  for (const segment of value.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal segment rejected");
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeResourceName(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/** JSON request payload accepted by resource-creating methods. */
export type RequestBody = Record<string, unknown>;

export class RecaptchaEnterpriseClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const path = fillPath(template, options.pathParams ?? {});
    const query: Record<string, QueryValue> = { ...(options.query ?? {}) };
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    if (this.accessToken !== undefined && query["access_token"] === undefined) {
      query["access_token"] = this.accessToken;
    }
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = {};
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Returns the legacy secret key related to a public key. GET /v1/{key}:retrieveLegacySecretKey */
  retrieveLegacySecretKey(
    params: { key: string } & CommonParams
  ): Promise<RetrieveLegacySecretKeyResponse> {
    const { key, ...common } = params;
    return this.request<RetrieveLegacySecretKeyResponse>("GET", "/v1/{key}:retrieveLegacySecretKey", {
      pathParams: { key },
      query: commonQuery(common),
    });
  }

  /** Deletes the specified key. DELETE /v1/{name} */
  deleteKey(params: { name: string } & CommonParams): Promise<Empty> {
    const { name, ...common } = params;
    return this.request<Empty>("DELETE", "/v1/{name}", {
      pathParams: { name },
      query: commonQuery(common),
    });
  }

  /** Aggregated metrics for a key. GET /v1/{name} */
  getKeyMetrics(params: { name: string } & CommonParams): Promise<Metrics> {
    const { name, ...common } = params;
    return this.request<Metrics>("GET", "/v1/{name}", {
      pathParams: { name },
      query: commonQuery(common),
    });
  }

  /** Updates the specified key. PATCH /v1/{name} */
  patchKey(
    params: { name: string; updateMask?: string; body?: Key | RequestBody } & CommonParams
  ): Promise<Key> {
    const { name, updateMask, body, ...common } = params;
    const query = commonQuery(common);
    if (updateMask !== undefined) {
      query["updateMask"] = updateMask;
    }
    return this.request<Key>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query,
      body: body ?? {},
    });
  }

  /** Annotates a previously created assessment. POST /v1/{name}:annotate */
  annotateAssessment(
    params: { name: string; body: RequestBody } & CommonParams
  ): Promise<AnnotateAssessmentResponse> {
    const { name, body, ...common } = params;
    return this.request<AnnotateAssessmentResponse>("POST", "/v1/{name}:annotate", {
      pathParams: { name },
      query: commonQuery(common),
      body,
    });
  }

  /** Migrates an existing key from reCAPTCHA to reCAPTCHA Enterprise. POST /v1/{name}:migrate */
  migrateKey(params: { name: string; body?: MigrateKeyRequest } & CommonParams): Promise<Key> {
    const { name, body, ...common } = params;
    return this.request<Key>("POST", "/v1/{name}:migrate", {
      pathParams: { name },
      query: commonQuery(common),
      body: body ?? {},
    });
  }

  /** Creates an assessment of the likelihood an event is legitimate. POST /v1/{parent}/assessments */
  createAssessment(params: { parent: string; body: Assessment | RequestBody } & CommonParams): Promise<Assessment> {
    const { parent, body, ...common } = params;
    return this.request<Assessment>("POST", "/v1/{parent}/assessments", {
      pathParams: { parent },
      query: commonQuery(common),
      body,
    });
  }

  /** Lists every firewall policy that belongs to a project. GET /v1/{parent}/firewallpolicies */
  listFirewallPolicies(
    params: { parent: string; pageSize?: number; pageToken?: string } & CommonParams
  ): Promise<ListFirewallPoliciesResponse> {
    const { parent, pageSize, pageToken, ...common } = params;
    const query = commonQuery(common);
    if (pageSize !== undefined) query["pageSize"] = pageSize;
    if (pageToken !== undefined) query["pageToken"] = pageToken;
    return this.request<ListFirewallPoliciesResponse>("GET", "/v1/{parent}/firewallpolicies", {
      pathParams: { parent },
      query,
    });
  }

  /** Creates a new firewall policy. POST /v1/{parent}/firewallpolicies */
  createFirewallPolicy(
    params: { parent: string; body: FirewallPolicy | RequestBody } & CommonParams
  ): Promise<FirewallPolicy> {
    const { parent, body, ...common } = params;
    return this.request<FirewallPolicy>("POST", "/v1/{parent}/firewallpolicies", {
      pathParams: { parent },
      query: commonQuery(common),
      body,
    });
  }

  /** Reorders all firewall policies. POST /v1/{parent}/firewallpolicies:reorder */
  reorderFirewallPolicies(
    params: { parent: string; body: ReorderFirewallPoliciesRequest } & CommonParams
  ): Promise<ReorderFirewallPoliciesResponse> {
    const { parent, body, ...common } = params;
    return this.request<ReorderFirewallPoliciesResponse>(
      "POST",
      "/v1/{parent}/firewallpolicies:reorder",
      { pathParams: { parent }, query: commonQuery(common), body }
    );
  }

  /** Lists every key that belongs to a project. GET /v1/{parent}/keys */
  listKeys(
    params: { parent: string; pageSize?: number; pageToken?: string } & CommonParams
  ): Promise<ListKeysResponse> {
    const { parent, pageSize, pageToken, ...common } = params;
    const query = commonQuery(common);
    if (pageSize !== undefined) query["pageSize"] = pageSize;
    if (pageToken !== undefined) query["pageToken"] = pageToken;
    return this.request<ListKeysResponse>("GET", "/v1/{parent}/keys", {
      pathParams: { parent },
      query,
    });
  }

  /** Creates a new reCAPTCHA Enterprise key. POST /v1/{parent}/keys */
  createKey(params: { parent: string; body: Key | RequestBody } & CommonParams): Promise<Key> {
    const { parent, body, ...common } = params;
    return this.request<Key>("POST", "/v1/{parent}/keys", {
      pathParams: { parent },
      query: commonQuery(common),
      body,
    });
  }

  /** Lists memberships in a group of related accounts. GET /v1/{parent}/memberships */
  listRelatedAccountGroupMemberships(
    params: { parent: string; pageSize?: number; pageToken?: string } & CommonParams
  ): Promise<ListRelatedAccountGroupMembershipsResponse> {
    const { parent, pageSize, pageToken, ...common } = params;
    const query = commonQuery(common);
    if (pageSize !== undefined) query["pageSize"] = pageSize;
    if (pageToken !== undefined) query["pageToken"] = pageToken;
    return this.request<ListRelatedAccountGroupMembershipsResponse>(
      "GET",
      "/v1/{parent}/memberships",
      { pathParams: { parent }, query }
    );
  }

  /** Lists groups of related accounts. GET /v1/{parent}/relatedaccountgroups */
  listRelatedAccountGroups(
    params: { parent: string; pageSize?: number; pageToken?: string } & CommonParams
  ): Promise<ListRelatedAccountGroupsResponse> {
    const { parent, pageSize, pageToken, ...common } = params;
    const query = commonQuery(common);
    if (pageSize !== undefined) query["pageSize"] = pageSize;
    if (pageToken !== undefined) query["pageToken"] = pageToken;
    return this.request<ListRelatedAccountGroupsResponse>(
      "GET",
      "/v1/{parent}/relatedaccountgroups",
      { pathParams: { parent }, query }
    );
  }

  /** Searches group memberships related to a given account. POST /v1/{project}/relatedaccountgroupmemberships:search */
  searchRelatedAccountGroupMemberships(
    params: { project: string; body: SearchRelatedAccountGroupMembershipsRequest } & CommonParams
  ): Promise<SearchRelatedAccountGroupMembershipsResponse> {
    const { project, body, ...common } = params;
    return this.request<SearchRelatedAccountGroupMembershipsResponse>(
      "POST",
      "/v1/{project}/relatedaccountgroupmemberships:search",
      { pathParams: { project }, query: commonQuery(common), body }
    );
  }
}

export function createClient(options: ClientOptions = {}): RecaptchaEnterpriseClient {
  return new RecaptchaEnterpriseClient(options);
}
