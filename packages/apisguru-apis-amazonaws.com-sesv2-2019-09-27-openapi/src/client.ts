/**
 * Zero-dependency TypeScript SDK for Amazon Simple Email Service v2 (2019-09-27).
 *
 * Built on Web Standards only: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Requests are signed by the caller with AWS Signature V4,
 * supplied through the `Authorization` header.
 *
 * Every operation is one short row of {@link ROWS}; the SDK methods and
 * {@link SDK_ENDPOINTS} are generated from that table, which keeps the bundle
 * small and the endpoint surface impossible to desynchronise from the spec.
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
 * Every operation of the Amazon SES v2 OpenAPI description as
 * `[operationId, method, path, argumentShape?]`, in spec order: 87
 * (method, path) pairs across 68 paths.
 *
 * `argumentShape` overrides the default positional signature. Each character
 * is one argument: `p` path parameters, `q` query parameters, `b` JSON body,
 * `o` per-call options. The default is derived from the method and path.
 */
const ROWS = [
  ["BatchGetMetricData", "POST", "/v2/email/metrics/batch"],
  ["CreateConfigurationSet", "POST", "/v2/email/configuration-sets"],
  ["ListConfigurationSets", "GET", "/v2/email/configuration-sets"],
  ["CreateConfigurationSetEventDestination", "POST", "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations"],
  ["GetConfigurationSetEventDestinations", "GET", "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations"],
  ["CreateContact", "POST", "/v2/email/contact-lists/{ContactListName}/contacts"],
  ["ListContacts", "GET", "/v2/email/contact-lists/{ContactListName}/contacts", "pqbo"],
  ["CreateContactList", "POST", "/v2/email/contact-lists"],
  ["ListContactLists", "GET", "/v2/email/contact-lists"],
  ["CreateCustomVerificationEmailTemplate", "POST", "/v2/email/custom-verification-email-templates"],
  ["ListCustomVerificationEmailTemplates", "GET", "/v2/email/custom-verification-email-templates"],
  ["CreateDedicatedIpPool", "POST", "/v2/email/dedicated-ip-pools"],
  ["ListDedicatedIpPools", "GET", "/v2/email/dedicated-ip-pools"],
  ["CreateDeliverabilityTestReport", "POST", "/v2/email/deliverability-dashboard/test"],
  ["CreateEmailIdentity", "POST", "/v2/email/identities"],
  ["ListEmailIdentities", "GET", "/v2/email/identities"],
  ["CreateEmailIdentityPolicy", "POST", "/v2/email/identities/{EmailIdentity}/policies/{PolicyName}"],
  ["DeleteEmailIdentityPolicy", "DELETE", "/v2/email/identities/{EmailIdentity}/policies/{PolicyName}"],
  ["UpdateEmailIdentityPolicy", "PUT", "/v2/email/identities/{EmailIdentity}/policies/{PolicyName}"],
  ["CreateEmailTemplate", "POST", "/v2/email/templates"],
  ["ListEmailTemplates", "GET", "/v2/email/templates"],
  ["CreateImportJob", "POST", "/v2/email/import-jobs"],
  ["ListImportJobs", "GET", "/v2/email/import-jobs", "qbo"],
  ["DeleteConfigurationSet", "DELETE", "/v2/email/configuration-sets/{ConfigurationSetName}"],
  ["GetConfigurationSet", "GET", "/v2/email/configuration-sets/{ConfigurationSetName}"],
  ["DeleteConfigurationSetEventDestination", "DELETE", "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}"],
  ["UpdateConfigurationSetEventDestination", "PUT", "/v2/email/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}"],
  ["DeleteContact", "DELETE", "/v2/email/contact-lists/{ContactListName}/contacts/{EmailAddress}"],
  ["GetContact", "GET", "/v2/email/contact-lists/{ContactListName}/contacts/{EmailAddress}"],
  ["UpdateContact", "PUT", "/v2/email/contact-lists/{ContactListName}/contacts/{EmailAddress}"],
  ["DeleteContactList", "DELETE", "/v2/email/contact-lists/{ContactListName}"],
  ["GetContactList", "GET", "/v2/email/contact-lists/{ContactListName}"],
  ["UpdateContactList", "PUT", "/v2/email/contact-lists/{ContactListName}"],
  ["DeleteCustomVerificationEmailTemplate", "DELETE", "/v2/email/custom-verification-email-templates/{TemplateName}"],
  ["GetCustomVerificationEmailTemplate", "GET", "/v2/email/custom-verification-email-templates/{TemplateName}"],
  ["UpdateCustomVerificationEmailTemplate", "PUT", "/v2/email/custom-verification-email-templates/{TemplateName}"],
  ["DeleteDedicatedIpPool", "DELETE", "/v2/email/dedicated-ip-pools/{PoolName}"],
  ["GetDedicatedIpPool", "GET", "/v2/email/dedicated-ip-pools/{PoolName}"],
  ["DeleteEmailIdentity", "DELETE", "/v2/email/identities/{EmailIdentity}"],
  ["GetEmailIdentity", "GET", "/v2/email/identities/{EmailIdentity}"],
  ["DeleteEmailTemplate", "DELETE", "/v2/email/templates/{TemplateName}"],
  ["GetEmailTemplate", "GET", "/v2/email/templates/{TemplateName}"],
  ["UpdateEmailTemplate", "PUT", "/v2/email/templates/{TemplateName}"],
  ["DeleteSuppressedDestination", "DELETE", "/v2/email/suppression/addresses/{EmailAddress}"],
  ["GetSuppressedDestination", "GET", "/v2/email/suppression/addresses/{EmailAddress}"],
  ["GetAccount", "GET", "/v2/email/account", "o"],
  ["GetBlacklistReports", "GET", "/v2/email/deliverability-dashboard/blacklist-report#BlacklistItemNames"],
  ["GetDedicatedIp", "GET", "/v2/email/dedicated-ips/{IP}"],
  ["GetDedicatedIps", "GET", "/v2/email/dedicated-ips"],
  ["GetDeliverabilityDashboardOptions", "GET", "/v2/email/deliverability-dashboard", "o"],
  ["PutDeliverabilityDashboardOption", "PUT", "/v2/email/deliverability-dashboard"],
  ["GetDeliverabilityTestReport", "GET", "/v2/email/deliverability-dashboard/test-reports/{ReportId}"],
  ["GetDomainDeliverabilityCampaign", "GET", "/v2/email/deliverability-dashboard/campaigns/{CampaignId}"],
  ["GetDomainStatisticsReport", "GET", "/v2/email/deliverability-dashboard/statistics-report/{Domain}#StartDate&EndDate"],
  ["GetEmailIdentityPolicies", "GET", "/v2/email/identities/{EmailIdentity}/policies"],
  ["GetImportJob", "GET", "/v2/email/import-jobs/{JobId}"],
  ["ListDeliverabilityTestReports", "GET", "/v2/email/deliverability-dashboard/test-reports"],
  ["ListDomainDeliverabilityCampaigns", "GET", "/v2/email/deliverability-dashboard/domains/{SubscribedDomain}/campaigns#StartDate&EndDate"],
  ["ListRecommendations", "POST", "/v2/email/vdm/recommendations", "qbo"],
  ["ListSuppressedDestinations", "GET", "/v2/email/suppression/addresses"],
  ["PutSuppressedDestination", "PUT", "/v2/email/suppression/addresses"],
  ["ListTagsForResource", "GET", "/v2/email/tags#ResourceArn"],
  ["PutAccountDedicatedIpWarmupAttributes", "PUT", "/v2/email/account/dedicated-ips/warmup"],
  ["PutAccountDetails", "POST", "/v2/email/account/details"],
  ["PutAccountSendingAttributes", "PUT", "/v2/email/account/sending"],
  ["PutAccountSuppressionAttributes", "PUT", "/v2/email/account/suppression"],
  ["PutAccountVdmAttributes", "PUT", "/v2/email/account/vdm"],
  ["PutConfigurationSetDeliveryOptions", "PUT", "/v2/email/configuration-sets/{ConfigurationSetName}/delivery-options"],
  ["PutConfigurationSetReputationOptions", "PUT", "/v2/email/configuration-sets/{ConfigurationSetName}/reputation-options"],
  ["PutConfigurationSetSendingOptions", "PUT", "/v2/email/configuration-sets/{ConfigurationSetName}/sending"],
  ["PutConfigurationSetSuppressionOptions", "PUT", "/v2/email/configuration-sets/{ConfigurationSetName}/suppression-options"],
  ["PutConfigurationSetTrackingOptions", "PUT", "/v2/email/configuration-sets/{ConfigurationSetName}/tracking-options"],
  ["PutConfigurationSetVdmOptions", "PUT", "/v2/email/configuration-sets/{ConfigurationSetName}/vdm-options"],
  ["PutDedicatedIpInPool", "PUT", "/v2/email/dedicated-ips/{IP}/pool"],
  ["PutDedicatedIpPoolScalingAttributes", "PUT", "/v2/email/dedicated-ip-pools/{PoolName}/scaling"],
  ["PutDedicatedIpWarmupAttributes", "PUT", "/v2/email/dedicated-ips/{IP}/warmup"],
  ["PutEmailIdentityConfigurationSetAttributes", "PUT", "/v2/email/identities/{EmailIdentity}/configuration-set"],
  ["PutEmailIdentityDkimAttributes", "PUT", "/v2/email/identities/{EmailIdentity}/dkim"],
  ["PutEmailIdentityDkimSigningAttributes", "PUT", "/v1/email/identities/{EmailIdentity}/dkim/signing"],
  ["PutEmailIdentityFeedbackAttributes", "PUT", "/v2/email/identities/{EmailIdentity}/feedback"],
  ["PutEmailIdentityMailFromAttributes", "PUT", "/v2/email/identities/{EmailIdentity}/mail-from"],
  ["SendBulkEmail", "POST", "/v2/email/outbound-bulk-emails"],
  ["SendCustomVerificationEmail", "POST", "/v2/email/outbound-custom-verification-emails"],
  ["SendEmail", "POST", "/v2/email/outbound-emails"],
  ["TagResource", "POST", "/v2/email/tags"],
  ["TestRenderEmailTemplate", "POST", "/v2/email/templates/{TemplateName}/render"],
  ["UntagResource", "DELETE", "/v2/email/tags#ResourceArn&TagKeys"],
] as const;

/** Operation id of one row of {@link ROWS}. */
export type OperationId = (typeof ROWS)[number][0];

/** SDK method name generated from an operation id. */
export type MethodName = Uncapitalize<OperationId>;

/** Default positional argument shape of one operation. */
function shapeOf(method: string, path: string): string {
  const pathShape = path.includes("{") ? "p" : "";
  const payloadShape = method === "GET" || method === "DELETE" ? "q" : "b";
  return `${pathShape}${payloadShape}o`;
}

/** Every operation defined by the Amazon SES v2 OpenAPI description. */
export const OPERATIONS: readonly OperationSpec[] = ROWS.map(([operationId, method, path]) => ({
  operationId,
  method,
  path,
}));

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS;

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

/** Positional arguments of one generated SDK method. */
type ArgsOf<S extends string> = S extends `p${infer R}`
  ? [pathParams: PathParams, ...OptionalArgs<R>]
  : OptionalArgs<S>;

type OptionalArgs<S extends string> = S extends `q${infer R}`
  ? [query?: QueryParams, ...OptionalArgs<R>]
  : S extends `b${infer R}`
    ? [input?: JsonObject, ...OptionalArgs<R>]
    : S extends `o${infer R}`
      ? [options?: RequestOptions, ...OptionalArgs<R>]
      : [];

type ShapeOf<P extends string, M extends string> =
  `${P extends `${string}{${string}` ? "p" : ""}${M extends "GET" | "DELETE" ? "q" : "b"}o`;

type RowShape<R> = R extends readonly [string, string, string, infer S extends string]
  ? S
  : R extends readonly [string, infer M extends string, infer P extends string]
    ? ShapeOf<P, M>
    : never;

/** Generated method surface of {@link SesClient}, one method per operation. */
type MethodTable = {
  [R in (typeof ROWS)[number] as Uncapitalize<R[0]>]: (
    ...args: ArgsOf<RowShape<R>>
  ) => Promise<JsonObject>;
};

/**
 * Client for Amazon SES v2.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in one place so every operation stays a thin wrapper around
 * {@link SesClient.request}. The per-operation methods are installed from
 * {@link ROWS} below.
 */
export interface SesClient extends MethodTable {}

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
}

type GeneratedMethod = (this: SesClient, ...args: unknown[]) => Promise<JsonObject>;

const generated: Record<string, GeneratedMethod> = {};

for (const row of ROWS) {
  const [operationId, method, path, override] = row as readonly [string, string, string, string?];
  const shape = override ?? shapeOf(method, path);
  generated[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: SesClient,
    ...args: unknown[]
  ): Promise<JsonObject> {
    const spec: RequestSpec = { method, path };
    let index = 0;
    for (const part of shape) {
      const value = args[index];
      index += 1;
      if (value === undefined) continue;
      if (part === "p") spec.pathParams = value as PathParams;
      else if (part === "q") spec.query = value as QueryParams;
      else if (part === "b") spec.body = value;
      else Object.assign(spec, value as RequestOptions);
    }
    return this.request<JsonObject>(spec);
  };
}

Object.assign(SesClient.prototype, generated);

/** Creates a client with the given configuration. */
export function createClient(config: SesClientConfig = {}): SesClient {
  return new SesClient(config);
}
