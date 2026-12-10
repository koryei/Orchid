/**
 * Zero-dependency TypeScript SDK for the Twilio Trusthub REST API.
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`), so it runs unchanged in browsers, Bun, Deno and Node 18+.
 */

/** JSON document values used for free-form resource attributes. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Values accepted by form encoded request bodies. */
export type FormValue = string | number | boolean | null | undefined | JsonValue;
/** Form encoded request body. */
export type FormBody = { readonly [key: string]: FormValue };
/** Query string parameters. */
export type QueryParams = { readonly [key: string]: string | number | boolean | undefined | null };

/** HTTP methods used by the Trusthub API. */
export type HttpMethod = "GET" | "POST" | "DELETE";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Signature of a `fetch` compatible implementation. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A Trusthub resource returned by the API. */
export type Resource = { readonly [key: string]: JsonValue };

/** A single page of a Trusthub list resource. */
export interface Page<T = Resource> {
  readonly meta?: {
    readonly first_page_url?: string;
    readonly key?: string;
    readonly next_page_url?: string | null;
    readonly page?: number;
    readonly page_size?: number;
    readonly previous_page_url?: string | null;
    readonly url?: string;
  };
  readonly results?: readonly T[];
}

/** Standard list paging parameters. */
export interface PageOptions {
  /** How many resources to return in each list page (1 to 1000, default 50). */
  readonly pageSize?: number;
  /** The page index. This value is simply for client state. */
  readonly page?: number;
  /** The page token, provided by the API. */
  readonly pageToken?: string;
}

/** Per request options. */
export interface RequestOptions {
  readonly query?: QueryParams;
  readonly form?: FormBody;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

/** SDK client configuration. */
export interface ClientConfig {
  readonly baseUrl?: string;
  readonly accountSid?: string;
  readonly authToken?: string;
  readonly bearerToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

/** Error raised for non 2xx API responses. */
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

/** Compliance inquiry session handle. */
export interface ComplianceInquiry {
  readonly customer_id?: string | null;
  readonly inquiry_id?: string | null;
  readonly inquiry_session_token?: string | null;
  readonly url?: string | null;
}

/** Compliance registration session handle. */
export interface ComplianceRegistration {
  readonly inquiry_id?: string | null;
  readonly inquiry_session_token?: string | null;
  readonly registration_id?: string | null;
  readonly url?: string | null;
}

/** Compliance tollfree inquiry session handle. */
export type ComplianceTollfreeInquiry = ComplianceRegistration;

/** Verification status of a Customer Profile or Trust Product. */
export type CustomerProfileStatus =
  | "draft"
  | "pending-review"
  | "in-review"
  | "twilio-rejected"
  | "twilio-approved";

/** Alias kept for the Trust Product resource, which shares the status enum. */
export type TrustProductStatus = CustomerProfileStatus;

/** A Customer Profile. */
export interface CustomerProfile {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly email?: string | null;
  readonly friendly_name?: string | null;
  readonly links?: { readonly [key: string]: string } | null;
  readonly policy_sid?: string | null;
  readonly sid?: string | null;
  readonly status?: CustomerProfileStatus | null;
  readonly status_callback?: string | null;
  readonly url?: string | null;
  readonly valid_until?: string | null;
}

/** A channel endpoint assignment on a Customer Profile. */
export interface CustomerProfileChannelEndpointAssignment {
  readonly account_sid?: string | null;
  readonly channel_endpoint_sid?: string | null;
  readonly channel_endpoint_type?: string | null;
  readonly customer_profile_sid?: string | null;
  readonly date_created?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** An entity assignment on a Customer Profile. */
export interface CustomerProfileEntityAssignment {
  readonly account_sid?: string | null;
  readonly customer_profile_sid?: string | null;
  readonly date_created?: string | null;
  readonly object_sid?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** A Customer Profile evaluation. */
export interface CustomerProfileEvaluation {
  readonly account_sid?: string | null;
  readonly customer_profile_sid?: string | null;
  readonly date_created?: string | null;
  readonly policy_sid?: string | null;
  readonly results?: readonly JsonValue[] | null;
  readonly sid?: string | null;
  readonly status?: "compliant" | "noncompliant" | null;
  readonly url?: string | null;
}

/** An End User. */
export interface EndUser {
  readonly account_sid?: string | null;
  readonly attributes?: JsonValue;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly sid?: string | null;
  readonly type?: string | null;
  readonly url?: string | null;
}

/** An End User Type. */
export interface EndUserType {
  readonly fields?: readonly JsonValue[] | null;
  readonly friendly_name?: string | null;
  readonly machine_name?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** A Trusthub policy. */
export interface Policy {
  readonly friendly_name?: string | null;
  readonly requirements?: JsonValue;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** Verification status of a Supporting Document. */
export type SupportingDocumentStatus =
  | "draft"
  | "pending-review"
  | "rejected"
  | "approved"
  | "expired"
  | "provisionally-approved";

/** A Supporting Document. */
export interface SupportingDocument {
  readonly account_sid?: string | null;
  readonly attributes?: JsonValue;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly mime_type?: string | null;
  readonly sid?: string | null;
  readonly status?: SupportingDocumentStatus | null;
  readonly type?: string | null;
  readonly url?: string | null;
}

/** A Supporting Document Type. */
export interface SupportingDocumentType {
  readonly fields?: readonly JsonValue[] | null;
  readonly friendly_name?: string | null;
  readonly machine_name?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** A Trust Product. */
export interface TrustProduct {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly email?: string | null;
  readonly friendly_name?: string | null;
  readonly links?: { readonly [key: string]: string } | null;
  readonly policy_sid?: string | null;
  readonly sid?: string | null;
  readonly status?: TrustProductStatus | null;
  readonly status_callback?: string | null;
  readonly url?: string | null;
  readonly valid_until?: string | null;
}

/** A channel endpoint assignment on a Trust Product. */
export interface TrustProductChannelEndpointAssignment {
  readonly account_sid?: string | null;
  readonly channel_endpoint_sid?: string | null;
  readonly channel_endpoint_type?: string | null;
  readonly date_created?: string | null;
  readonly sid?: string | null;
  readonly trust_product_sid?: string | null;
  readonly url?: string | null;
}

/** An entity assignment on a Trust Product. */
export interface TrustProductEntityAssignment {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly object_sid?: string | null;
  readonly sid?: string | null;
  readonly trust_product_sid?: string | null;
  readonly url?: string | null;
}

/** A Trust Product evaluation. */
export interface TrustProductEvaluation {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly policy_sid?: string | null;
  readonly results?: readonly JsonValue[] | null;
  readonly sid?: string | null;
  readonly status?: "compliant" | "noncompliant" | null;
  readonly trust_product_sid?: string | null;
  readonly url?: string | null;
}

/** Body accepted when creating a compliance inquiry. */
export interface CreateComplianceInquiryParams {
  readonly PrimaryProfileSid: string;
  readonly NotificationEmail?: string;
}

/** Body accepted when resuming a compliance inquiry. */
export interface UpdateComplianceInquiryParams {
  readonly PrimaryProfileSid?: string;
}

/** Body accepted when creating a GB compliance registration inquiry. */
export interface CreateComplianceRegistrationParams {
  readonly EndUserType: string;
  readonly PhoneNumberType: string;
  readonly AddressCity?: string;
  readonly AddressCountryCode?: string;
  readonly AddressPostalCode?: string;
  readonly AddressStreet?: string;
  readonly AddressStreetSecondary?: string;
  readonly AddressSubdivision?: string;
  readonly AcceptedNotificationReceipt?: boolean;
  readonly AuthorizedRepresentative1DateOfBirth?: string;
  readonly AuthorizedRepresentative1Email?: string;
  readonly AuthorizedRepresentative1FirstName?: string;
  readonly AuthorizedRepresentative1LastName?: string;
  readonly AuthorizedRepresentative1Phone?: string;
  readonly BusinessIdentityType?: string;
  readonly BusinessLegalName?: string;
  readonly BusinessRegistrationAuthority?: string;
  readonly BusinessRegistrationNumber?: string;
  readonly BusinessWebsiteUrl?: string;
  readonly DateOfBirth?: string;
  readonly EmergencyAddressCity?: string;
  readonly EmergencyAddressCountryCode?: string;
  readonly EmergencyAddressPostalCode?: string;
  readonly EmergencyAddressStreet?: string;
  readonly EmergencyAddressStreetSecondary?: string;
  readonly EmergencyAddressSubdivision?: string;
  readonly File?: string;
  readonly FileName?: string;
  readonly FirstName?: string;
  readonly FriendlyName?: string;
  readonly IndividualEmail?: string;
  readonly IndividualPhone?: string;
  readonly IsIsvEmbed?: boolean;
  readonly LastName?: string;
  readonly NotificationEmail?: string;
  readonly UseAddressAsEmergencyAddress?: boolean;
}

/** Body accepted when creating a tollfree verification inquiry. */
export interface CreateComplianceTollfreeInquiryParams {
  readonly TollfreePhoneNumber: string;
  readonly NotificationEmail: string;
  readonly AdditionalInformation?: string;
  readonly BusinessCity?: string;
  readonly BusinessContactEmail?: string;
  readonly BusinessContactFirstName?: string;
  readonly BusinessContactLastName?: string;
  readonly BusinessContactPhone?: string;
  readonly BusinessCountry?: string;
  readonly BusinessName?: string;
  readonly BusinessPostalCode?: string;
  readonly BusinessStateProvinceRegion?: string;
  readonly BusinessStreetAddress?: string;
  readonly BusinessStreetAddress2?: string;
  readonly BusinessWebsite?: string;
  readonly MessageVolume?: string;
  readonly OptInImageUrls?: readonly string[];
  readonly OptInType?: string;
  readonly ProductionMessageSample?: string;
  readonly UseCaseCategories?: readonly string[];
  readonly UseCaseSummary?: string;
}

/** Body accepted when creating a Customer Profile. */
export interface CreateCustomerProfileParams {
  readonly FriendlyName: string;
  readonly Email: string;
  readonly PolicySid: string;
  readonly StatusCallback?: string;
}

/** Body accepted when updating a Customer Profile. */
export interface UpdateCustomerProfileParams {
  readonly Email?: string;
  readonly FriendlyName?: string;
  readonly Status?: CustomerProfileStatus;
  readonly StatusCallback?: string;
}

/** Query accepted when listing Customer Profiles. */
export interface ListCustomerProfileParams extends PageOptions {
  readonly status?: CustomerProfileStatus;
  readonly friendlyName?: string;
  readonly policySid?: string;
}

/** Body accepted when creating a channel endpoint assignment. */
export interface CreateChannelEndpointAssignmentParams {
  readonly ChannelEndpointType: string;
  readonly ChannelEndpointSid: string;
}

/** Query accepted when listing channel endpoint assignments. */
export interface ListChannelEndpointAssignmentParams extends PageOptions {
  readonly channelEndpointSid?: string;
  readonly channelEndpointSids?: string;
}

/** Body accepted when creating an entity assignment. */
export interface CreateEntityAssignmentParams {
  readonly ObjectSid: string;
}

/** Body accepted when creating an evaluation. */
export interface CreateEvaluationParams {
  readonly PolicySid: string;
}

/** Body accepted when creating an End User. */
export interface CreateEndUserParams {
  readonly FriendlyName: string;
  readonly Type: string;
  readonly Attributes?: JsonValue;
}

/** Body accepted when updating an End User. */
export interface UpdateEndUserParams {
  readonly FriendlyName?: string;
  readonly Attributes?: JsonValue;
}

/** Body accepted when creating a Supporting Document. */
export interface CreateSupportingDocumentParams {
  readonly FriendlyName: string;
  readonly Type: string;
  readonly Attributes?: JsonValue;
}

/** Body accepted when updating a Supporting Document. */
export interface UpdateSupportingDocumentParams {
  readonly FriendlyName?: string;
  readonly Attributes?: JsonValue;
}

/** Body accepted when creating a Trust Product. */
export interface CreateTrustProductParams {
  readonly FriendlyName: string;
  readonly Email: string;
  readonly PolicySid: string;
  readonly StatusCallback?: string;
}

/** Body accepted when updating a Trust Product. */
export interface UpdateTrustProductParams {
  readonly Email?: string;
  readonly FriendlyName?: string;
  readonly Status?: TrustProductStatus;
  readonly StatusCallback?: string;
}

/** Query accepted when listing Trust Products. */
export interface ListTrustProductParams extends PageOptions {
  readonly status?: TrustProductStatus;
  readonly friendlyName?: string;
  readonly policySid?: string;
}

const DEFAULT_BASE_URL = "https://trusthub.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertHeaderValue(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\]/.test(value) || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Resolve a path template against a base URL, percent-encoding every path
 * parameter and refusing values that could escape the configured origin.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

function formItem(value: JsonValue): string {
  return typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
}

/** Serialize a form body, dropping `undefined` values and expanding arrays. */
export function encodeForm(form: FormBody): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, formItem(item));
    } else if (typeof value === "object") {
      params.append(key, JSON.stringify(value));
    } else {
      params.append(key, String(value));
    }
  }
  return params.toString();
}

/** Every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/ComplianceInquiries/Customers/Initialize", operationId: "CreateComplianceInquiry" },
  { method: "POST", path: "/v1/ComplianceInquiries/Customers/{CustomerId}/Initialize", operationId: "UpdateComplianceInquiry" },
  { method: "POST", path: "/v1/ComplianceInquiries/Registration/RegulatoryCompliance/GB/Initialize", operationId: "CreateComplianceRegistration" },
  { method: "POST", path: "/v1/ComplianceInquiries/Tollfree/Initialize", operationId: "CreateComplianceTollfreeInquiry" },
  { method: "GET", path: "/v1/CustomerProfiles", operationId: "ListCustomerProfile" },
  { method: "POST", path: "/v1/CustomerProfiles", operationId: "CreateCustomerProfile" },
  { method: "GET", path: "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments", operationId: "ListCustomerProfileChannelEndpointAssignment" },
  { method: "POST", path: "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments", operationId: "CreateCustomerProfileChannelEndpointAssignment" },
  { method: "DELETE", path: "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments/{Sid}", operationId: "DeleteCustomerProfileChannelEndpointAssignment" },
  { method: "GET", path: "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments/{Sid}", operationId: "FetchCustomerProfileChannelEndpointAssignment" },
  { method: "GET", path: "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments", operationId: "ListCustomerProfileEntityAssignment" },
  { method: "POST", path: "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments", operationId: "CreateCustomerProfileEntityAssignment" },
  { method: "DELETE", path: "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments/{Sid}", operationId: "DeleteCustomerProfileEntityAssignment" },
  { method: "GET", path: "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments/{Sid}", operationId: "FetchCustomerProfileEntityAssignment" },
  { method: "GET", path: "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations", operationId: "ListCustomerProfileEvaluation" },
  { method: "POST", path: "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations", operationId: "CreateCustomerProfileEvaluation" },
  { method: "GET", path: "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations/{Sid}", operationId: "FetchCustomerProfileEvaluation" },
  { method: "DELETE", path: "/v1/CustomerProfiles/{Sid}", operationId: "DeleteCustomerProfile" },
  { method: "GET", path: "/v1/CustomerProfiles/{Sid}", operationId: "FetchCustomerProfile" },
  { method: "POST", path: "/v1/CustomerProfiles/{Sid}", operationId: "UpdateCustomerProfile" },
  { method: "GET", path: "/v1/EndUserTypes", operationId: "ListEndUserType" },
  { method: "GET", path: "/v1/EndUserTypes/{Sid}", operationId: "FetchEndUserType" },
  { method: "GET", path: "/v1/EndUsers", operationId: "ListEndUser" },
  { method: "POST", path: "/v1/EndUsers", operationId: "CreateEndUser" },
  { method: "DELETE", path: "/v1/EndUsers/{Sid}", operationId: "DeleteEndUser" },
  { method: "GET", path: "/v1/EndUsers/{Sid}", operationId: "FetchEndUser" },
  { method: "POST", path: "/v1/EndUsers/{Sid}", operationId: "UpdateEndUser" },
  { method: "GET", path: "/v1/Policies", operationId: "ListPolicies" },
  { method: "GET", path: "/v1/Policies/{Sid}", operationId: "FetchPolicies" },
  { method: "GET", path: "/v1/SupportingDocumentTypes", operationId: "ListSupportingDocumentType" },
  { method: "GET", path: "/v1/SupportingDocumentTypes/{Sid}", operationId: "FetchSupportingDocumentType" },
  { method: "GET", path: "/v1/SupportingDocuments", operationId: "ListSupportingDocument" },
  { method: "POST", path: "/v1/SupportingDocuments", operationId: "CreateSupportingDocument" },
  { method: "DELETE", path: "/v1/SupportingDocuments/{Sid}", operationId: "DeleteSupportingDocument" },
  { method: "GET", path: "/v1/SupportingDocuments/{Sid}", operationId: "FetchSupportingDocument" },
  { method: "POST", path: "/v1/SupportingDocuments/{Sid}", operationId: "UpdateSupportingDocument" },
  { method: "GET", path: "/v1/TrustProducts", operationId: "ListTrustProduct" },
  { method: "POST", path: "/v1/TrustProducts", operationId: "CreateTrustProduct" },
  { method: "DELETE", path: "/v1/TrustProducts/{Sid}", operationId: "DeleteTrustProduct" },
  { method: "GET", path: "/v1/TrustProducts/{Sid}", operationId: "FetchTrustProduct" },
  { method: "POST", path: "/v1/TrustProducts/{Sid}", operationId: "UpdateTrustProduct" },
  { method: "GET", path: "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments", operationId: "ListTrustProductChannelEndpointAssignment" },
  { method: "POST", path: "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments", operationId: "CreateTrustProductChannelEndpointAssignment" },
  { method: "DELETE", path: "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments/{Sid}", operationId: "DeleteTrustProductChannelEndpointAssignment" },
  { method: "GET", path: "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments/{Sid}", operationId: "FetchTrustProductChannelEndpointAssignment" },
  { method: "GET", path: "/v1/TrustProducts/{TrustProductSid}/EntityAssignments", operationId: "ListTrustProductEntityAssignment" },
  { method: "POST", path: "/v1/TrustProducts/{TrustProductSid}/EntityAssignments", operationId: "CreateTrustProductEntityAssignment" },
  { method: "DELETE", path: "/v1/TrustProducts/{TrustProductSid}/EntityAssignments/{Sid}", operationId: "DeleteTrustProductEntityAssignment" },
  { method: "GET", path: "/v1/TrustProducts/{TrustProductSid}/EntityAssignments/{Sid}", operationId: "FetchTrustProductEntityAssignment" },
  { method: "GET", path: "/v1/TrustProducts/{TrustProductSid}/Evaluations", operationId: "ListTrustProductEvaluation" },
  { method: "POST", path: "/v1/TrustProducts/{TrustProductSid}/Evaluations", operationId: "CreateTrustProductEvaluation" },
  { method: "GET", path: "/v1/TrustProducts/{TrustProductSid}/Evaluations/{Sid}", operationId: "FetchTrustProductEvaluation" },
];

type PathParams = { readonly [key: string]: string };

function pageQuery(options: PageOptions | undefined): QueryParams {
  return { PageSize: options?.pageSize, Page: options?.page, PageToken: options?.pageToken };
}

/** Client for the Twilio Trusthub v1 REST API. */
export class TrusthubClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertHeaderValue(key, value);
    }
    if (config.bearerToken) {
      headers.Authorization = `Bearer ${assertHeaderValue("Authorization", config.bearerToken)}`;
    } else if (config.accountSid && config.authToken) {
      headers.Authorization = `Basic ${encodeBase64(`${config.accountSid}:${config.authToken}`)}`;
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertHeaderValue(key, value));
      }
      let body: string | undefined;
      if (options?.form !== undefined) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        body = encodeForm(options.form);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Trusthub request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    return (await this.send(method, pathTemplate, pathParams, options)) as T;
  }

  /** Create a new Compliance Inquiry for the authenticated account. */
  createComplianceInquiry(params: CreateComplianceInquiryParams): Promise<ComplianceInquiry> {
    return this.request<ComplianceInquiry>("POST", "/v1/ComplianceInquiries/Customers/Initialize", undefined, {
      form: { PrimaryProfileSid: params.PrimaryProfileSid, NotificationEmail: params.NotificationEmail },
    });
  }

  /** Resume an expired or rejected Compliance Inquiry. */
  updateComplianceInquiry(
    customerId: string,
    params: UpdateComplianceInquiryParams = {}
  ): Promise<ComplianceInquiry> {
    return this.request<ComplianceInquiry>(
      "POST",
      "/v1/ComplianceInquiries/Customers/{CustomerId}/Initialize",
      { CustomerId: customerId },
      { form: { PrimaryProfileSid: params.PrimaryProfileSid } }
    );
  }

  /** Create a new GB Compliance Registration Inquiry. */
  createComplianceRegistration(params: CreateComplianceRegistrationParams): Promise<ComplianceRegistration> {
    return this.request<ComplianceRegistration>(
      "POST",
      "/v1/ComplianceInquiries/Registration/RegulatoryCompliance/GB/Initialize",
      undefined,
      { form: { ...params } }
    );
  }

  /** Create a new Compliance Tollfree Verification Inquiry. */
  createComplianceTollfreeInquiry(
    params: CreateComplianceTollfreeInquiryParams
  ): Promise<ComplianceTollfreeInquiry> {
    return this.request<ComplianceTollfreeInquiry>(
      "POST",
      "/v1/ComplianceInquiries/Tollfree/Initialize",
      undefined,
      { form: { ...params } }
    );
  }

  /** Retrieve a list of Customer Profiles for an account. */
  listCustomerProfile(params: ListCustomerProfileParams = {}): Promise<Page<CustomerProfile>> {
    return this.request<Page<CustomerProfile>>("GET", "/v1/CustomerProfiles", undefined, {
      query: {
        Status: params.status,
        FriendlyName: params.friendlyName,
        PolicySid: params.policySid,
        ...pageQuery(params),
      },
    });
  }

  /** Create a new Customer Profile. */
  createCustomerProfile(params: CreateCustomerProfileParams): Promise<CustomerProfile> {
    return this.request<CustomerProfile>("POST", "/v1/CustomerProfiles", undefined, {
      form: {
        FriendlyName: params.FriendlyName,
        Email: params.Email,
        PolicySid: params.PolicySid,
        StatusCallback: params.StatusCallback,
      },
    });
  }

  /** List all channel endpoint assignments of a Customer Profile. */
  listCustomerProfileChannelEndpointAssignment(
    customerProfileSid: string,
    params: ListChannelEndpointAssignmentParams = {}
  ): Promise<Page<CustomerProfileChannelEndpointAssignment>> {
    return this.request<Page<CustomerProfileChannelEndpointAssignment>>(
      "GET",
      "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments",
      { CustomerProfileSid: customerProfileSid },
      {
        query: {
          ChannelEndpointSid: params.channelEndpointSid,
          ChannelEndpointSids: params.channelEndpointSids,
          ...pageQuery(params),
        },
      }
    );
  }

  /** Create a new channel endpoint assignment. */
  createCustomerProfileChannelEndpointAssignment(
    customerProfileSid: string,
    params: CreateChannelEndpointAssignmentParams
  ): Promise<CustomerProfileChannelEndpointAssignment> {
    return this.request<CustomerProfileChannelEndpointAssignment>(
      "POST",
      "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments",
      { CustomerProfileSid: customerProfileSid },
      { form: { ChannelEndpointType: params.ChannelEndpointType, ChannelEndpointSid: params.ChannelEndpointSid } }
    );
  }

  /** Remove a channel endpoint assignment. */
  deleteCustomerProfileChannelEndpointAssignment(customerProfileSid: string, sid: string): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments/{Sid}",
      { CustomerProfileSid: customerProfileSid, Sid: sid }
    );
  }

  /** Fetch a specific channel endpoint assignment. */
  fetchCustomerProfileChannelEndpointAssignment(
    customerProfileSid: string,
    sid: string
  ): Promise<CustomerProfileChannelEndpointAssignment> {
    return this.request<CustomerProfileChannelEndpointAssignment>(
      "GET",
      "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments/{Sid}",
      { CustomerProfileSid: customerProfileSid, Sid: sid }
    );
  }

  /** List all entity assignments of a Customer Profile. */
  listCustomerProfileEntityAssignment(
    customerProfileSid: string,
    params: PageOptions = {}
  ): Promise<Page<CustomerProfileEntityAssignment>> {
    return this.request<Page<CustomerProfileEntityAssignment>>(
      "GET",
      "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments",
      { CustomerProfileSid: customerProfileSid },
      { query: pageQuery(params) }
    );
  }

  /** Create a new entity assignment. */
  createCustomerProfileEntityAssignment(
    customerProfileSid: string,
    params: CreateEntityAssignmentParams
  ): Promise<CustomerProfileEntityAssignment> {
    return this.request<CustomerProfileEntityAssignment>(
      "POST",
      "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments",
      { CustomerProfileSid: customerProfileSid },
      { form: { ObjectSid: params.ObjectSid } }
    );
  }

  /** Remove an entity assignment. */
  deleteCustomerProfileEntityAssignment(customerProfileSid: string, sid: string): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments/{Sid}",
      { CustomerProfileSid: customerProfileSid, Sid: sid }
    );
  }

  /** Fetch a specific entity assignment. */
  fetchCustomerProfileEntityAssignment(
    customerProfileSid: string,
    sid: string
  ): Promise<CustomerProfileEntityAssignment> {
    return this.request<CustomerProfileEntityAssignment>(
      "GET",
      "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments/{Sid}",
      { CustomerProfileSid: customerProfileSid, Sid: sid }
    );
  }

  /** List Evaluations associated with a Customer Profile. */
  listCustomerProfileEvaluation(
    customerProfileSid: string,
    params: PageOptions = {}
  ): Promise<Page<CustomerProfileEvaluation>> {
    return this.request<Page<CustomerProfileEvaluation>>(
      "GET",
      "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations",
      { CustomerProfileSid: customerProfileSid },
      { query: pageQuery(params) }
    );
  }

  /** Create a new Evaluation for a Customer Profile. */
  createCustomerProfileEvaluation(
    customerProfileSid: string,
    params: CreateEvaluationParams
  ): Promise<CustomerProfileEvaluation> {
    return this.request<CustomerProfileEvaluation>(
      "POST",
      "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations",
      { CustomerProfileSid: customerProfileSid },
      { form: { PolicySid: params.PolicySid } }
    );
  }

  /** Fetch a specific Evaluation. */
  fetchCustomerProfileEvaluation(customerProfileSid: string, sid: string): Promise<CustomerProfileEvaluation> {
    return this.request<CustomerProfileEvaluation>(
      "GET",
      "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations/{Sid}",
      { CustomerProfileSid: customerProfileSid, Sid: sid }
    );
  }

  /** Delete a specific Customer Profile. */
  deleteCustomerProfile(sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/CustomerProfiles/{Sid}", { Sid: sid });
  }

  /** Fetch a specific Customer Profile. */
  fetchCustomerProfile(sid: string): Promise<CustomerProfile> {
    return this.request<CustomerProfile>("GET", "/v1/CustomerProfiles/{Sid}", { Sid: sid });
  }

  /** Update a Customer Profile. */
  updateCustomerProfile(sid: string, params: UpdateCustomerProfileParams = {}): Promise<CustomerProfile> {
    return this.request<CustomerProfile>("POST", "/v1/CustomerProfiles/{Sid}", { Sid: sid }, {
      form: {
        Email: params.Email,
        FriendlyName: params.FriendlyName,
        Status: params.Status,
        StatusCallback: params.StatusCallback,
      },
    });
  }

  /** Retrieve a list of all End User Types. */
  listEndUserType(params: PageOptions = {}): Promise<Page<EndUserType>> {
    return this.request<Page<EndUserType>>("GET", "/v1/EndUserTypes", undefined, { query: pageQuery(params) });
  }

  /** Fetch a specific End User Type. */
  fetchEndUserType(sid: string): Promise<EndUserType> {
    return this.request<EndUserType>("GET", "/v1/EndUserTypes/{Sid}", { Sid: sid });
  }

  /** Retrieve a list of all End Users for an account. */
  listEndUser(params: PageOptions = {}): Promise<Page<EndUser>> {
    return this.request<Page<EndUser>>("GET", "/v1/EndUsers", undefined, { query: pageQuery(params) });
  }

  /** Create a new End User. */
  createEndUser(params: CreateEndUserParams): Promise<EndUser> {
    return this.request<EndUser>("POST", "/v1/EndUsers", undefined, {
      form: { FriendlyName: params.FriendlyName, Type: params.Type, Attributes: params.Attributes },
    });
  }

  /** Delete a specific End User. */
  deleteEndUser(sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/EndUsers/{Sid}", { Sid: sid });
  }

  /** Fetch a specific End User. */
  fetchEndUser(sid: string): Promise<EndUser> {
    return this.request<EndUser>("GET", "/v1/EndUsers/{Sid}", { Sid: sid });
  }

  /** Update an existing End User. */
  updateEndUser(sid: string, params: UpdateEndUserParams = {}): Promise<EndUser> {
    return this.request<EndUser>("POST", "/v1/EndUsers/{Sid}", { Sid: sid }, {
      form: { FriendlyName: params.FriendlyName, Attributes: params.Attributes },
    });
  }

  /** Retrieve a list of all Policies. */
  listPolicies(params: PageOptions = {}): Promise<Page<Policy>> {
    return this.request<Page<Policy>>("GET", "/v1/Policies", undefined, { query: pageQuery(params) });
  }

  /** Fetch a specific Policy. */
  fetchPolicies(sid: string): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/Policies/{Sid}", { Sid: sid });
  }

  /** Retrieve a list of all Supporting Document Types. */
  listSupportingDocumentType(params: PageOptions = {}): Promise<Page<SupportingDocumentType>> {
    return this.request<Page<SupportingDocumentType>>("GET", "/v1/SupportingDocumentTypes", undefined, {
      query: pageQuery(params),
    });
  }

  /** Fetch a specific Supporting Document Type. */
  fetchSupportingDocumentType(sid: string): Promise<SupportingDocumentType> {
    return this.request<SupportingDocumentType>("GET", "/v1/SupportingDocumentTypes/{Sid}", { Sid: sid });
  }

  /** Retrieve a list of all Supporting Documents for an account. */
  listSupportingDocument(params: PageOptions = {}): Promise<Page<SupportingDocument>> {
    return this.request<Page<SupportingDocument>>("GET", "/v1/SupportingDocuments", undefined, {
      query: pageQuery(params),
    });
  }

  /** Create a new Supporting Document. */
  createSupportingDocument(params: CreateSupportingDocumentParams): Promise<SupportingDocument> {
    return this.request<SupportingDocument>("POST", "/v1/SupportingDocuments", undefined, {
      form: { FriendlyName: params.FriendlyName, Type: params.Type, Attributes: params.Attributes },
    });
  }

  /** Delete a specific Supporting Document. */
  deleteSupportingDocument(sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/SupportingDocuments/{Sid}", { Sid: sid });
  }

  /** Fetch a specific Supporting Document. */
  fetchSupportingDocument(sid: string): Promise<SupportingDocument> {
    return this.request<SupportingDocument>("GET", "/v1/SupportingDocuments/{Sid}", { Sid: sid });
  }

  /** Update an existing Supporting Document. */
  updateSupportingDocument(sid: string, params: UpdateSupportingDocumentParams = {}): Promise<SupportingDocument> {
    return this.request<SupportingDocument>("POST", "/v1/SupportingDocuments/{Sid}", { Sid: sid }, {
      form: { FriendlyName: params.FriendlyName, Attributes: params.Attributes },
    });
  }

  /** Retrieve a list of Trust Products for an account. */
  listTrustProduct(params: ListTrustProductParams = {}): Promise<Page<TrustProduct>> {
    return this.request<Page<TrustProduct>>("GET", "/v1/TrustProducts", undefined, {
      query: {
        Status: params.status,
        FriendlyName: params.friendlyName,
        PolicySid: params.policySid,
        ...pageQuery(params),
      },
    });
  }

  /** Create a new Trust Product. */
  createTrustProduct(params: CreateTrustProductParams): Promise<TrustProduct> {
    return this.request<TrustProduct>("POST", "/v1/TrustProducts", undefined, {
      form: {
        FriendlyName: params.FriendlyName,
        Email: params.Email,
        PolicySid: params.PolicySid,
        StatusCallback: params.StatusCallback,
      },
    });
  }

  /** Delete a specific Trust Product. */
  deleteTrustProduct(sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/TrustProducts/{Sid}", { Sid: sid });
  }

  /** Fetch a specific Trust Product. */
  fetchTrustProduct(sid: string): Promise<TrustProduct> {
    return this.request<TrustProduct>("GET", "/v1/TrustProducts/{Sid}", { Sid: sid });
  }

  /** Update a Trust Product. */
  updateTrustProduct(sid: string, params: UpdateTrustProductParams = {}): Promise<TrustProduct> {
    return this.request<TrustProduct>("POST", "/v1/TrustProducts/{Sid}", { Sid: sid }, {
      form: {
        Email: params.Email,
        FriendlyName: params.FriendlyName,
        Status: params.Status,
        StatusCallback: params.StatusCallback,
      },
    });
  }

  /** List all channel endpoint assignments of a Trust Product. */
  listTrustProductChannelEndpointAssignment(
    trustProductSid: string,
    params: ListChannelEndpointAssignmentParams = {}
  ): Promise<Page<TrustProductChannelEndpointAssignment>> {
    return this.request<Page<TrustProductChannelEndpointAssignment>>(
      "GET",
      "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments",
      { TrustProductSid: trustProductSid },
      {
        query: {
          ChannelEndpointSid: params.channelEndpointSid,
          ChannelEndpointSids: params.channelEndpointSids,
          ...pageQuery(params),
        },
      }
    );
  }

  /** Create a new Trust Product channel endpoint assignment. */
  createTrustProductChannelEndpointAssignment(
    trustProductSid: string,
    params: CreateChannelEndpointAssignmentParams
  ): Promise<TrustProductChannelEndpointAssignment> {
    return this.request<TrustProductChannelEndpointAssignment>(
      "POST",
      "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments",
      { TrustProductSid: trustProductSid },
      { form: { ChannelEndpointType: params.ChannelEndpointType, ChannelEndpointSid: params.ChannelEndpointSid } }
    );
  }

  /** Remove a Trust Product channel endpoint assignment. */
  deleteTrustProductChannelEndpointAssignment(trustProductSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments/{Sid}", {
      TrustProductSid: trustProductSid,
      Sid: sid,
    });
  }

  /** Fetch a specific Trust Product channel endpoint assignment. */
  fetchTrustProductChannelEndpointAssignment(
    trustProductSid: string,
    sid: string
  ): Promise<TrustProductChannelEndpointAssignment> {
    return this.request<TrustProductChannelEndpointAssignment>(
      "GET",
      "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments/{Sid}",
      { TrustProductSid: trustProductSid, Sid: sid }
    );
  }

  /** List all entity assignments of a Trust Product. */
  listTrustProductEntityAssignment(
    trustProductSid: string,
    params: PageOptions = {}
  ): Promise<Page<TrustProductEntityAssignment>> {
    return this.request<Page<TrustProductEntityAssignment>>(
      "GET",
      "/v1/TrustProducts/{TrustProductSid}/EntityAssignments",
      { TrustProductSid: trustProductSid },
      { query: pageQuery(params) }
    );
  }

  /** Create a new Trust Product entity assignment. */
  createTrustProductEntityAssignment(
    trustProductSid: string,
    params: CreateEntityAssignmentParams
  ): Promise<TrustProductEntityAssignment> {
    return this.request<TrustProductEntityAssignment>(
      "POST",
      "/v1/TrustProducts/{TrustProductSid}/EntityAssignments",
      { TrustProductSid: trustProductSid },
      { form: { ObjectSid: params.ObjectSid } }
    );
  }

  /** Remove a Trust Product entity assignment. */
  deleteTrustProductEntityAssignment(trustProductSid: string, sid: string): Promise<void> {
    return this.request<void>("DELETE", "/v1/TrustProducts/{TrustProductSid}/EntityAssignments/{Sid}", {
      TrustProductSid: trustProductSid,
      Sid: sid,
    });
  }

  /** Fetch a specific Trust Product entity assignment. */
  fetchTrustProductEntityAssignment(
    trustProductSid: string,
    sid: string
  ): Promise<TrustProductEntityAssignment> {
    return this.request<TrustProductEntityAssignment>(
      "GET",
      "/v1/TrustProducts/{TrustProductSid}/EntityAssignments/{Sid}",
      { TrustProductSid: trustProductSid, Sid: sid }
    );
  }

  /** List Evaluations associated with a Trust Product. */
  listTrustProductEvaluation(
    trustProductSid: string,
    params: PageOptions = {}
  ): Promise<Page<TrustProductEvaluation>> {
    return this.request<Page<TrustProductEvaluation>>(
      "GET",
      "/v1/TrustProducts/{TrustProductSid}/Evaluations",
      { TrustProductSid: trustProductSid },
      { query: pageQuery(params) }
    );
  }

  /** Create a new Evaluation for a Trust Product. */
  createTrustProductEvaluation(
    trustProductSid: string,
    params: CreateEvaluationParams
  ): Promise<TrustProductEvaluation> {
    return this.request<TrustProductEvaluation>(
      "POST",
      "/v1/TrustProducts/{TrustProductSid}/Evaluations",
      { TrustProductSid: trustProductSid },
      { form: { PolicySid: params.PolicySid } }
    );
  }

  /** Fetch a specific Trust Product Evaluation. */
  fetchTrustProductEvaluation(trustProductSid: string, sid: string): Promise<TrustProductEvaluation> {
    return this.request<TrustProductEvaluation>(
      "GET",
      "/v1/TrustProducts/{TrustProductSid}/Evaluations/{Sid}",
      { TrustProductSid: trustProductSid, Sid: sid }
    );
  }
}

/** Create a {@link TrusthubClient}. */
export function createClient(config: ClientConfig = {}): TrusthubClient {
  return new TrusthubClient(config);
}
