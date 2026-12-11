/**
 * Zero-dependency TypeScript SDK for Amazon Simple Email Service v2 (2019-09-27).
 *
 * Built on Web Standards only: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Requests are signed by the caller with AWS Signature V4,
 * supplied through the `Authorization` header.
 */

/** Loose JSON object shape used for free-form Amazon SES payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link SesClient}. */
export interface SesClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

/** Base URL used when none is configured. */
export const DEFAULT_BASE_URL = `https://email.${DEFAULT_REGION}.amazonaws.com`;

/** One operation of the Amazon SES v2 REST API. */
export interface OperationSpec {
  readonly operationId: string;
  readonly method: "GET" | "POST" | "PUT" | "DELETE";
  readonly path: string;
}

/**
 * Every operation defined by the Amazon SES v2 OpenAPI description, in spec
 * order: 87 (method, path) pairs across 68 paths.
 */
export const OPERATIONS: readonly OperationSpec[] = [
  { operationId: "BatchGetMetricData", method: "POST", path: "/v2/email/metrics/batch" },
  { operationId: "CreateConfigurationSet", method: "POST", path: "/v2/email/configuration-sets" },
  { operationId: "ListConfigurationSets", method: "GET", path: "/v2/email/configuration-sets" },
  {
    operationId: "CreateConfigurationSetEventDestination",
    method: "POST",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations",
  },
  {
    operationId: "GetConfigurationSetEventDestinations",
    method: "GET",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations",
  },
  {
    operationId: "CreateContact",
    method: "POST",
    path: "/v2/email/contact-lists/{ContactListName}/contacts",
  },
  {
    operationId: "ListContacts",
    method: "GET",
    path: "/v2/email/contact-lists/{ContactListName}/contacts",
  },
  { operationId: "CreateContactList", method: "POST", path: "/v2/email/contact-lists" },
  { operationId: "ListContactLists", method: "GET", path: "/v2/email/contact-lists" },
  {
    operationId: "CreateCustomVerificationEmailTemplate",
    method: "POST",
    path: "/v2/email/custom-verification-email-templates",
  },
  {
    operationId: "ListCustomVerificationEmailTemplates",
    method: "GET",
    path: "/v2/email/custom-verification-email-templates",
  },
  { operationId: "CreateDedicatedIpPool", method: "POST", path: "/v2/email/dedicated-ip-pools" },
  { operationId: "ListDedicatedIpPools", method: "GET", path: "/v2/email/dedicated-ip-pools" },
  {
    operationId: "CreateDeliverabilityTestReport",
    method: "POST",
    path: "/v2/email/deliverability-dashboard/test",
  },
  { operationId: "CreateEmailIdentity", method: "POST", path: "/v2/email/identities" },
  { operationId: "ListEmailIdentities", method: "GET", path: "/v2/email/identities" },
  {
    operationId: "CreateEmailIdentityPolicy",
    method: "POST",
    path: "/v2/email/identities/{EmailIdentity}/policies/{PolicyName}",
  },
  {
    operationId: "DeleteEmailIdentityPolicy",
    method: "DELETE",
    path: "/v2/email/identities/{EmailIdentity}/policies/{PolicyName}",
  },
  {
    operationId: "UpdateEmailIdentityPolicy",
    method: "PUT",
    path: "/v2/email/identities/{EmailIdentity}/policies/{PolicyName}",
  },
  { operationId: "CreateEmailTemplate", method: "POST", path: "/v2/email/templates" },
  { operationId: "ListEmailTemplates", method: "GET", path: "/v2/email/templates" },
  { operationId: "CreateImportJob", method: "POST", path: "/v2/email/import-jobs" },
  { operationId: "ListImportJobs", method: "GET", path: "/v2/email/import-jobs" },
  {
    operationId: "DeleteConfigurationSet",
    method: "DELETE",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}",
  },
  {
    operationId: "GetConfigurationSet",
    method: "GET",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}",
  },
  {
    operationId: "DeleteConfigurationSetEventDestination",
    method: "DELETE",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}",
  },
  {
    operationId: "UpdateConfigurationSetEventDestination",
    method: "PUT",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}",
  },
  {
    operationId: "DeleteContact",
    method: "DELETE",
    path: "/v2/email/contact-lists/{ContactListName}/contacts/{EmailAddress}",
  },
  {
    operationId: "GetContact",
    method: "GET",
    path: "/v2/email/contact-lists/{ContactListName}/contacts/{EmailAddress}",
  },
  {
    operationId: "UpdateContact",
    method: "PUT",
    path: "/v2/email/contact-lists/{ContactListName}/contacts/{EmailAddress}",
  },
  { operationId: "DeleteContactList", method: "DELETE", path: "/v2/email/contact-lists/{ContactListName}" },
  { operationId: "GetContactList", method: "GET", path: "/v2/email/contact-lists/{ContactListName}" },
  { operationId: "UpdateContactList", method: "PUT", path: "/v2/email/contact-lists/{ContactListName}" },
  {
    operationId: "DeleteCustomVerificationEmailTemplate",
    method: "DELETE",
    path: "/v2/email/custom-verification-email-templates/{TemplateName}",
  },
  {
    operationId: "GetCustomVerificationEmailTemplate",
    method: "GET",
    path: "/v2/email/custom-verification-email-templates/{TemplateName}",
  },
  {
    operationId: "UpdateCustomVerificationEmailTemplate",
    method: "PUT",
    path: "/v2/email/custom-verification-email-templates/{TemplateName}",
  },
  { operationId: "DeleteDedicatedIpPool", method: "DELETE", path: "/v2/email/dedicated-ip-pools/{PoolName}" },
  { operationId: "GetDedicatedIpPool", method: "GET", path: "/v2/email/dedicated-ip-pools/{PoolName}" },
  { operationId: "DeleteEmailIdentity", method: "DELETE", path: "/v2/email/identities/{EmailIdentity}" },
  { operationId: "GetEmailIdentity", method: "GET", path: "/v2/email/identities/{EmailIdentity}" },
  { operationId: "DeleteEmailTemplate", method: "DELETE", path: "/v2/email/templates/{TemplateName}" },
  { operationId: "GetEmailTemplate", method: "GET", path: "/v2/email/templates/{TemplateName}" },
  { operationId: "UpdateEmailTemplate", method: "PUT", path: "/v2/email/templates/{TemplateName}" },
  {
    operationId: "DeleteSuppressedDestination",
    method: "DELETE",
    path: "/v2/email/suppression/addresses/{EmailAddress}",
  },
  {
    operationId: "GetSuppressedDestination",
    method: "GET",
    path: "/v2/email/suppression/addresses/{EmailAddress}",
  },
  { operationId: "GetAccount", method: "GET", path: "/v2/email/account" },
  {
    operationId: "GetBlacklistReports",
    method: "GET",
    path: "/v2/email/deliverability-dashboard/blacklist-report#BlacklistItemNames",
  },
  { operationId: "GetDedicatedIp", method: "GET", path: "/v2/email/dedicated-ips/{IP}" },
  { operationId: "GetDedicatedIps", method: "GET", path: "/v2/email/dedicated-ips" },
  {
    operationId: "GetDeliverabilityDashboardOptions",
    method: "GET",
    path: "/v2/email/deliverability-dashboard",
  },
  {
    operationId: "PutDeliverabilityDashboardOption",
    method: "PUT",
    path: "/v2/email/deliverability-dashboard",
  },
  {
    operationId: "GetDeliverabilityTestReport",
    method: "GET",
    path: "/v2/email/deliverability-dashboard/test-reports/{ReportId}",
  },
  {
    operationId: "GetDomainDeliverabilityCampaign",
    method: "GET",
    path: "/v2/email/deliverability-dashboard/campaigns/{CampaignId}",
  },
  {
    operationId: "GetDomainStatisticsReport",
    method: "GET",
    path: "/v2/email/deliverability-dashboard/statistics-report/{Domain}#StartDate&EndDate",
  },
  {
    operationId: "GetEmailIdentityPolicies",
    method: "GET",
    path: "/v2/email/identities/{EmailIdentity}/policies",
  },
  { operationId: "GetImportJob", method: "GET", path: "/v2/email/import-jobs/{JobId}" },
  {
    operationId: "ListDeliverabilityTestReports",
    method: "GET",
    path: "/v2/email/deliverability-dashboard/test-reports",
  },
  {
    operationId: "ListDomainDeliverabilityCampaigns",
    method: "GET",
    path: "/v2/email/deliverability-dashboard/domains/{SubscribedDomain}/campaigns#StartDate&EndDate",
  },
  { operationId: "ListRecommendations", method: "POST", path: "/v2/email/vdm/recommendations" },
  { operationId: "ListSuppressedDestinations", method: "GET", path: "/v2/email/suppression/addresses" },
  { operationId: "PutSuppressedDestination", method: "PUT", path: "/v2/email/suppression/addresses" },
  { operationId: "ListTagsForResource", method: "GET", path: "/v2/email/tags#ResourceArn" },
  {
    operationId: "PutAccountDedicatedIpWarmupAttributes",
    method: "PUT",
    path: "/v2/email/account/dedicated-ips/warmup",
  },
  { operationId: "PutAccountDetails", method: "POST", path: "/v2/email/account/details" },
  { operationId: "PutAccountSendingAttributes", method: "PUT", path: "/v2/email/account/sending" },
  {
    operationId: "PutAccountSuppressionAttributes",
    method: "PUT",
    path: "/v2/email/account/suppression",
  },
  { operationId: "PutAccountVdmAttributes", method: "PUT", path: "/v2/email/account/vdm" },
  {
    operationId: "PutConfigurationSetDeliveryOptions",
    method: "PUT",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}/delivery-options",
  },
  {
    operationId: "PutConfigurationSetReputationOptions",
    method: "PUT",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}/reputation-options",
  },
  {
    operationId: "PutConfigurationSetSendingOptions",
    method: "PUT",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}/sending",
  },
  {
    operationId: "PutConfigurationSetSuppressionOptions",
    method: "PUT",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}/suppression-options",
  },
  {
    operationId: "PutConfigurationSetTrackingOptions",
    method: "PUT",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}/tracking-options",
  },
  {
    operationId: "PutConfigurationSetVdmOptions",
    method: "PUT",
    path: "/v2/email/configuration-sets/{ConfigurationSetName}/vdm-options",
  },
  { operationId: "PutDedicatedIpInPool", method: "PUT", path: "/v2/email/dedicated-ips/{IP}/pool" },
  {
    operationId: "PutDedicatedIpPoolScalingAttributes",
    method: "PUT",
    path: "/v2/email/dedicated-ip-pools/{PoolName}/scaling",
  },
  { operationId: "PutDedicatedIpWarmupAttributes", method: "PUT", path: "/v2/email/dedicated-ips/{IP}/warmup" },
  {
    operationId: "PutEmailIdentityConfigurationSetAttributes",
    method: "PUT",
    path: "/v2/email/identities/{EmailIdentity}/configuration-set",
  },
  {
    operationId: "PutEmailIdentityDkimAttributes",
    method: "PUT",
    path: "/v2/email/identities/{EmailIdentity}/dkim",
  },
  {
    operationId: "PutEmailIdentityDkimSigningAttributes",
    method: "PUT",
    path: "/v1/email/identities/{EmailIdentity}/dkim/signing",
  },
  {
    operationId: "PutEmailIdentityFeedbackAttributes",
    method: "PUT",
    path: "/v2/email/identities/{EmailIdentity}/feedback",
  },
  {
    operationId: "PutEmailIdentityMailFromAttributes",
    method: "PUT",
    path: "/v2/email/identities/{EmailIdentity}/mail-from",
  },
  { operationId: "SendBulkEmail", method: "POST", path: "/v2/email/outbound-bulk-emails" },
  {
    operationId: "SendCustomVerificationEmail",
    method: "POST",
    path: "/v2/email/outbound-custom-verification-emails",
  },
  { operationId: "SendEmail", method: "POST", path: "/v2/email/outbound-emails" },
  { operationId: "TagResource", method: "POST", path: "/v2/email/tags" },
  {
    operationId: "TestRenderEmailTemplate",
    method: "POST",
    path: "/v2/email/templates/{TemplateName}/render",
  },
  { operationId: "UntagResource", method: "DELETE", path: "/v2/email/tags#ResourceArn&TagKeys" },
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** Values substituted into `{placeholder}` path segments. */
export type PathParams = Record<string, string | number>;

/** Query-string values: scalars stringify, arrays expand into repeated entries. */
export type QueryValue = string | number | boolean | readonly (string | number | boolean)[];

/** Query-string parameters of one call. */
export type QueryParams = Record<string, QueryValue | undefined>;

/** Everything needed to describe one HTTP call. */
export interface RequestSpec {
  method: string;
  path: string;
  pathParams?: PathParams;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SesApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SesApiError";
    this.status = status;
    this.body = body;
  }
}

const PLACEHOLDER = /\{([A-Za-z0-9_.]+)\}/g;

/**
 * Substitutes `{name}` placeholders in an OpenAPI path template.
 *
 * Every placeholder must be supplied and values are percent-encoded, so an
 * email address such as `a@b.c` or a hostile `../` value cannot alter the
 * resolved path shape.
 *
 * @throws Error when a placeholder has no value.
 */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(PLACEHOLDER, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 * The `#fragment` of OpenAPI paths is documentation only and is never sent.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  url.hash = "";
  return url.toString();
}

/** Appends every defined query parameter, expanding arrays into repeats. */
export function appendQuery(url: URL, query: QueryParams = {}): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    const values = Array.isArray(value) ? (value as readonly (string | number | boolean)[]) : [value];
    for (const item of values) {
      url.searchParams.append(key, String(item));
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Serialises `body` to JSON unless it is already a string or absent. */
function encodeBody(body: unknown): string | undefined {
  if (body === undefined) return undefined;
  if (typeof body === "string") return body;
  return JSON.stringify(body);
}

/**
 * Client for Amazon SES v2.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in one place so every operation stays a thin typed wrapper around
 * {@link SesClient.request}.
 */
export class SesClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SesClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://email.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The origin every request is locked to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Builds the request URL and init for one call without sending it. */
  buildRequest(spec: RequestSpec): { url: string; init: RequestInit } {
    const url = new URL(this.buildUrl(fillPath(spec.path, spec.pathParams)));
    appendQuery(url, spec.query);
    const headers = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(spec.headers ?? {})) {
      headers.set(key, value);
    }
    const init: RequestInit = { method: spec.method, headers };
    const encoded = encodeBody(spec.body);
    if (encoded !== undefined) {
      headers.set("Content-Type", "application/json");
      init.body = encoded;
    }
    if (spec.signal !== undefined) {
      init.signal = spec.signal;
    }
    return { url: url.toString(), init };
  }

  /**
   * Performs one HTTP call and returns its parsed response.
   *
   * Retries `429`/`5xx` responses with exponential backoff (honouring
   * `Retry-After`) and aborts after `timeoutMs`.
   */
  async request<T = unknown>(spec: RequestSpec): Promise<T> {
    const external = spec.signal ?? this.signal;
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) controller.abort();
      try {
        const { url, init } = this.buildRequest(spec);
        init.signal = controller.signal;
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new SesApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SesApiError) throw error;
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Calls one operation by its OpenAPI operation id. */
  call(operationId: string, spec: Omit<RequestSpec, "method" | "path"> = {}): Promise<unknown> {
    const operation = OPERATIONS.find((candidate) => candidate.operationId === operationId);
    if (operation === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request({ ...spec, method: operation.method, path: operation.path });
  }

  /** Retrieves batches of metric data collected from your sending activity. */
  batchGetMetricData(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "POST", path: "/v2/email/metrics/batch", body: input, ...options });
  }

  /** Creates a configuration set. */
  createConfigurationSet(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/configuration-sets",
      body: input,
      ...options,
    });
  }

  /** Lists all configuration sets in the current region. */
  listConfigurationSets(query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "GET", path: "/v2/email/configuration-sets", query, ...options });
  }

  /** Creates an event destination for a configuration set. */
  createConfigurationSetEventDestination(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Lists the event destinations of a configuration set. */
  getConfigurationSetEventDestinations(
    pathParams: PathParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations",
      pathParams,
      ...options,
    });
  }

  /** Creates a contact and adds it to a contact list. */
  createContact(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/contact-lists/{ContactListName}/contacts",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Lists the contacts of a contact list. */
  listContacts(
    pathParams: PathParams,
    query?: QueryParams,
    input?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/contact-lists/{ContactListName}/contacts",
      pathParams,
      query,
      body: input,
      ...options,
    });
  }

  /** Creates a contact list. */
  createContactList(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "POST", path: "/v2/email/contact-lists", body: input, ...options });
  }

  /** Lists all of the contact lists available. */
  listContactLists(query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "GET", path: "/v2/email/contact-lists", query, ...options });
  }

  /** Creates a custom verification email template. */
  createCustomVerificationEmailTemplate(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/custom-verification-email-templates",
      body: input,
      ...options,
    });
  }

  /** Lists the custom verification email templates of the account. */
  listCustomVerificationEmailTemplates(
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/custom-verification-email-templates",
      query,
      ...options,
    });
  }

  /** Creates a dedicated IP pool. */
  createDedicatedIpPool(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/dedicated-ip-pools",
      body: input,
      ...options,
    });
  }

  /** Lists the dedicated IP pools of the account. */
  listDedicatedIpPools(query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "GET", path: "/v2/email/dedicated-ip-pools", query, ...options });
  }

  /** Creates a predictive inbox placement test. */
  createDeliverabilityTestReport(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/deliverability-dashboard/test",
      body: input,
      ...options,
    });
  }

  /** Starts the process of verifying an email identity. */
  createEmailIdentity(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "POST", path: "/v2/email/identities", body: input, ...options });
  }

  /** Lists every email identity associated with the account. */
  listEmailIdentities(query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "GET", path: "/v2/email/identities", query, ...options });
  }

  /** Creates a sending authorization policy for an identity. */
  createEmailIdentityPolicy(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/identities/{EmailIdentity}/policies/{PolicyName}",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Deletes a sending authorization policy of an identity. */
  deleteEmailIdentityPolicy(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/identities/{EmailIdentity}/policies/{PolicyName}",
      pathParams,
      ...options,
    });
  }

  /** Updates a sending authorization policy of an identity. */
  updateEmailIdentityPolicy(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/identities/{EmailIdentity}/policies/{PolicyName}",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Creates an email template. */
  createEmailTemplate(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "POST", path: "/v2/email/templates", body: input, ...options });
  }

  /** Lists the email templates of the account. */
  listEmailTemplates(query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "GET", path: "/v2/email/templates", query, ...options });
  }

  /** Creates an import job for a data destination. */
  createImportJob(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "POST", path: "/v2/email/import-jobs", body: input, ...options });
  }

  /** Lists all of the import jobs. */
  listImportJobs(
    query?: QueryParams,
    input?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/import-jobs",
      query,
      body: input,
      ...options,
    });
  }

  /** Deletes a configuration set. */
  deleteConfigurationSet(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}",
      pathParams,
      ...options,
    });
  }

  /** Gets information about a configuration set. */
  getConfigurationSet(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}",
      pathParams,
      ...options,
    });
  }

  /** Deletes an event destination of a configuration set. */
  deleteConfigurationSetEventDestination(
    pathParams: PathParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}",
      pathParams,
      ...options,
    });
  }

  /** Updates an event destination of a configuration set. */
  updateConfigurationSetEventDestination(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Removes a contact from a contact list. */
  deleteContact(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/contact-lists/{ContactListName}/contacts/{EmailAddress}",
      pathParams,
      ...options,
    });
  }

  /** Returns one contact of a contact list. */
  getContact(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/contact-lists/{ContactListName}/contacts/{EmailAddress}",
      pathParams,
      ...options,
    });
  }

  /** Updates a contact's topic preferences. */
  updateContact(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/contact-lists/{ContactListName}/contacts/{EmailAddress}",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Deletes a contact list and all of its contacts. */
  deleteContactList(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/contact-lists/{ContactListName}",
      pathParams,
      ...options,
    });
  }

  /** Returns contact list metadata. */
  getContactList(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/contact-lists/{ContactListName}",
      pathParams,
      ...options,
    });
  }

  /** Replaces contact list metadata. */
  updateContactList(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/contact-lists/{ContactListName}",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Deletes a custom verification email template. */
  deleteCustomVerificationEmailTemplate(
    pathParams: PathParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/custom-verification-email-templates/{TemplateName}",
      pathParams,
      ...options,
    });
  }

  /** Returns one custom verification email template. */
  getCustomVerificationEmailTemplate(
    pathParams: PathParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/custom-verification-email-templates/{TemplateName}",
      pathParams,
      ...options,
    });
  }

  /** Updates a custom verification email template. */
  updateCustomVerificationEmailTemplate(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/custom-verification-email-templates/{TemplateName}",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Deletes a dedicated IP pool. */
  deleteDedicatedIpPool(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/dedicated-ip-pools/{PoolName}",
      pathParams,
      ...options,
    });
  }

  /** Retrieves information about a dedicated IP pool. */
  getDedicatedIpPool(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/dedicated-ip-pools/{PoolName}",
      pathParams,
      ...options,
    });
  }

  /** Deletes an email identity. */
  deleteEmailIdentity(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/identities/{EmailIdentity}",
      pathParams,
      ...options,
    });
  }

  /** Provides information about a specific identity. */
  getEmailIdentity(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/identities/{EmailIdentity}",
      pathParams,
      ...options,
    });
  }

  /** Deletes an email template. */
  deleteEmailTemplate(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/templates/{TemplateName}",
      pathParams,
      ...options,
    });
  }

  /** Displays the template object for the template you specify. */
  getEmailTemplate(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/templates/{TemplateName}",
      pathParams,
      ...options,
    });
  }

  /** Updates an email template. */
  updateEmailTemplate(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/templates/{TemplateName}",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Removes an email address from the account suppression list. */
  deleteSuppressedDestination(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/suppression/addresses/{EmailAddress}",
      pathParams,
      ...options,
    });
  }

  /** Retrieves one suppressed email address. */
  getSuppressedDestination(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/suppression/addresses/{EmailAddress}",
      pathParams,
      ...options,
    });
  }

  /** Obtains the email-sending status and capabilities of the account. */
  getAccount(options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "GET", path: "/v2/email/account", ...options });
  }

  /** Retrieves the blacklists that the dedicated IP addresses appear on. */
  getBlacklistReports(query: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/deliverability-dashboard/blacklist-report#BlacklistItemNames",
      query,
      ...options,
    });
  }

  /** Gets information about one dedicated IP address. */
  getDedicatedIp(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/dedicated-ips/{IP}",
      pathParams,
      ...options,
    });
  }

  /** Lists the dedicated IP addresses of the account. */
  getDedicatedIps(query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "GET", path: "/v2/email/dedicated-ips", query, ...options });
  }

  /** Retrieves the status of the Deliverability dashboard. */
  getDeliverabilityDashboardOptions(options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "GET", path: "/v2/email/deliverability-dashboard", ...options });
  }

  /** Enables or disables the Deliverability dashboard. */
  putDeliverabilityDashboardOption(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/deliverability-dashboard",
      body: input,
      ...options,
    });
  }

  /** Retrieves the results of a predictive inbox placement test. */
  getDeliverabilityTestReport(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/deliverability-dashboard/test-reports/{ReportId}",
      pathParams,
      ...options,
    });
  }

  /** Retrieves deliverability data for one campaign. */
  getDomainDeliverabilityCampaign(
    pathParams: PathParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/deliverability-dashboard/campaigns/{CampaignId}",
      pathParams,
      ...options,
    });
  }

  /** Retrieves inbox placement and engagement rates for a domain. */
  getDomainStatisticsReport(
    pathParams: PathParams,
    query: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/deliverability-dashboard/statistics-report/{Domain}#StartDate&EndDate",
      pathParams,
      query,
      ...options,
    });
  }

  /** Returns the sending authorization policies of an identity. */
  getEmailIdentityPolicies(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/identities/{EmailIdentity}/policies",
      pathParams,
      ...options,
    });
  }

  /** Provides information about an import job. */
  getImportJob(pathParams: PathParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/import-jobs/{JobId}",
      pathParams,
      ...options,
    });
  }

  /** Lists the predictive inbox placement tests performed. */
  listDeliverabilityTestReports(query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/deliverability-dashboard/test-reports",
      query,
      ...options,
    });
  }

  /** Retrieves deliverability data for campaigns of a domain. */
  listDomainDeliverabilityCampaigns(
    pathParams: PathParams,
    query: QueryParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/deliverability-dashboard/domains/{SubscribedDomain}/campaigns#StartDate&EndDate",
      pathParams,
      query,
      ...options,
    });
  }

  /** Lists the recommendations present in the account. */
  listRecommendations(
    query?: QueryParams,
    input?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/vdm/recommendations",
      query,
      body: input,
      ...options,
    });
  }

  /** Lists the email addresses on the account suppression list. */
  listSuppressedDestinations(query?: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/suppression/addresses",
      query,
      ...options,
    });
  }

  /** Adds an email address to the account suppression list. */
  putSuppressedDestination(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/suppression/addresses",
      body: input,
      ...options,
    });
  }

  /** Retrieves the tags associated with a resource. */
  listTagsForResource(query: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "GET",
      path: "/v2/email/tags#ResourceArn",
      query,
      ...options,
    });
  }

  /** Enables or disables automatic warm-up for dedicated IP addresses. */
  putAccountDedicatedIpWarmupAttributes(
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/account/dedicated-ips/warmup",
      body: input,
      ...options,
    });
  }

  /** Updates the account details. */
  putAccountDetails(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/account/details",
      body: input,
      ...options,
    });
  }

  /** Enables or disables the ability of the account to send email. */
  putAccountSendingAttributes(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/account/sending",
      body: input,
      ...options,
    });
  }

  /** Changes the account-level suppression list settings. */
  putAccountSuppressionAttributes(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/account/suppression",
      body: input,
      ...options,
    });
  }

  /** Updates the account VDM attributes. */
  putAccountVdmAttributes(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "PUT", path: "/v2/email/account/vdm", body: input, ...options });
  }

  /** Associates a configuration set with a dedicated IP pool. */
  putConfigurationSetDeliveryOptions(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}/delivery-options",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Enables or disables reputation metrics for a configuration set. */
  putConfigurationSetReputationOptions(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}/reputation-options",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Enables or disables email sending for a configuration set. */
  putConfigurationSetSendingOptions(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}/sending",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Specifies the suppression list preferences of a configuration set. */
  putConfigurationSetSuppressionOptions(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}/suppression-options",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Specifies a custom domain for open and click tracking. */
  putConfigurationSetTrackingOptions(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}/tracking-options",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Specifies VDM preferences for a configuration set. */
  putConfigurationSetVdmOptions(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/configuration-sets/{ConfigurationSetName}/vdm-options",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Moves a dedicated IP address to an existing dedicated IP pool. */
  putDedicatedIpInPool(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/dedicated-ips/{IP}/pool",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Converts a dedicated IP pool to a different scaling mode. */
  putDedicatedIpPoolScalingAttributes(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/dedicated-ip-pools/{PoolName}/scaling",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Updates the warm-up attributes of a dedicated IP address. */
  putDedicatedIpWarmupAttributes(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/dedicated-ips/{IP}/warmup",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Associates a configuration set with an email identity. */
  putEmailIdentityConfigurationSetAttributes(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/identities/{EmailIdentity}/configuration-set",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Enables or disables DKIM authentication for an email identity. */
  putEmailIdentityDkimAttributes(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/identities/{EmailIdentity}/dkim",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Configures the DKIM authentication settings of a domain identity. */
  putEmailIdentityDkimSigningAttributes(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v1/email/identities/{EmailIdentity}/dkim/signing",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Enables or disables feedback forwarding for an identity. */
  putEmailIdentityFeedbackAttributes(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/identities/{EmailIdentity}/feedback",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Enables or disables the custom Mail-From domain of an identity. */
  putEmailIdentityMailFromAttributes(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "PUT",
      path: "/v2/email/identities/{EmailIdentity}/mail-from",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Composes an email message to multiple destinations. */
  sendBulkEmail(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/outbound-bulk-emails",
      body: input,
      ...options,
    });
  }

  /** Sends a customized verification email to an address. */
  sendCustomVerificationEmail(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/outbound-custom-verification-emails",
      body: input,
      ...options,
    });
  }

  /** Sends an email message. */
  sendEmail(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/outbound-emails",
      body: input,
      ...options,
    });
  }

  /** Adds one or more tags to a resource. */
  tagResource(input: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request({ method: "POST", path: "/v2/email/tags", body: input, ...options });
  }

  /** Renders a preview of the MIME content of an email template. */
  testRenderEmailTemplate(
    pathParams: PathParams,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request({
      method: "POST",
      path: "/v2/email/templates/{TemplateName}/render",
      pathParams,
      body: input,
      ...options,
    });
  }

  /** Removes one or more tags from a resource. */
  untagResource(query: QueryParams, options?: RequestOptions): Promise<JsonObject> {
    return this.request({
      method: "DELETE",
      path: "/v2/email/tags#ResourceArn&TagKeys",
      query,
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SesClientConfig = {}): SesClient {
  return new SesClient(config);
}
