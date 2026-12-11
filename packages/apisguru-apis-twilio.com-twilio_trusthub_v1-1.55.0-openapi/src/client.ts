/**
 * Zero-dependency TypeScript SDK for the Twilio Trusthub REST API.
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`), so it runs unchanged in browsers, Bun, Deno and Node 18+.
 *
 * Every OpenAPI operation is one row of {@link ENDPOINT_ROWS}: a single generic
 * request pipeline and a generic parameter mapper turn each row into a client
 * method, so the runtime stays one shared code path.
 *
 * Untrusted input is hardened in one place ({@link "./security.js"}): the base
 * URL is pinned to one origin, path parameters refuse traversal, header names and
 * values refuse CRLF injection, form and query keys refuse prototype pollution,
 * and error bodies are redacted before an auth secret can escape into a log.
 */
import {
  assertBaseUrl,
  assertHeaderName,
  assertHeaderValue,
  assertSafeKey,
  encodeSegment,
  inspectJson,
  redact,
} from "./security.js";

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

/** Decoded payload returned by an API call. */
export interface ResourceResult {
  readonly [key: string]: unknown;
  readonly results?: readonly ResourceResult[];
}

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

/** How a table row maps the trailing method argument onto the request. */
export type ParamKind = "list" | "body";

/**
 * Every OpenAPI operation of the Trusthub v1 API as one row:
 * `[method, path template, operationId, parameter kind]`.
 *
 * The whole SDK is generated from this table: `SDK_ENDPOINTS`, the client
 * methods and the MCP tool registry all iterate the same rows.
 */
export const ENDPOINT_ROWS = [
  ["POST", "/v1/ComplianceInquiries/Customers/Initialize", "CreateComplianceInquiry", "body"],
  ["POST", "/v1/ComplianceInquiries/Customers/{CustomerId}/Initialize", "UpdateComplianceInquiry", "body"],
  ["POST", "/v1/ComplianceInquiries/Registration/RegulatoryCompliance/GB/Initialize", "CreateComplianceRegistration", "body"],
  ["POST", "/v1/ComplianceInquiries/Tollfree/Initialize", "CreateComplianceTollfreeInquiry", "body"],
  ["GET", "/v1/CustomerProfiles", "ListCustomerProfile", "list"],
  ["POST", "/v1/CustomerProfiles", "CreateCustomerProfile", "body"],
  ["GET", "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments", "ListCustomerProfileChannelEndpointAssignment", "list"],
  ["POST", "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments", "CreateCustomerProfileChannelEndpointAssignment", "body"],
  ["DELETE", "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments/{Sid}", "DeleteCustomerProfileChannelEndpointAssignment"],
  ["GET", "/v1/CustomerProfiles/{CustomerProfileSid}/ChannelEndpointAssignments/{Sid}", "FetchCustomerProfileChannelEndpointAssignment"],
  ["GET", "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments", "ListCustomerProfileEntityAssignment", "list"],
  ["POST", "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments", "CreateCustomerProfileEntityAssignment", "body"],
  ["DELETE", "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments/{Sid}", "DeleteCustomerProfileEntityAssignment"],
  ["GET", "/v1/CustomerProfiles/{CustomerProfileSid}/EntityAssignments/{Sid}", "FetchCustomerProfileEntityAssignment"],
  ["GET", "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations", "ListCustomerProfileEvaluation", "list"],
  ["POST", "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations", "CreateCustomerProfileEvaluation", "body"],
  ["GET", "/v1/CustomerProfiles/{CustomerProfileSid}/Evaluations/{Sid}", "FetchCustomerProfileEvaluation"],
  ["DELETE", "/v1/CustomerProfiles/{Sid}", "DeleteCustomerProfile"],
  ["GET", "/v1/CustomerProfiles/{Sid}", "FetchCustomerProfile"],
  ["POST", "/v1/CustomerProfiles/{Sid}", "UpdateCustomerProfile", "body"],
  ["GET", "/v1/EndUserTypes", "ListEndUserType", "list"],
  ["GET", "/v1/EndUserTypes/{Sid}", "FetchEndUserType"],
  ["GET", "/v1/EndUsers", "ListEndUser", "list"],
  ["POST", "/v1/EndUsers", "CreateEndUser", "body"],
  ["DELETE", "/v1/EndUsers/{Sid}", "DeleteEndUser"],
  ["GET", "/v1/EndUsers/{Sid}", "FetchEndUser"],
  ["POST", "/v1/EndUsers/{Sid}", "UpdateEndUser", "body"],
  ["GET", "/v1/Policies", "ListPolicies", "list"],
  ["GET", "/v1/Policies/{Sid}", "FetchPolicies"],
  ["GET", "/v1/SupportingDocumentTypes", "ListSupportingDocumentType", "list"],
  ["GET", "/v1/SupportingDocumentTypes/{Sid}", "FetchSupportingDocumentType"],
  ["GET", "/v1/SupportingDocuments", "ListSupportingDocument", "list"],
  ["POST", "/v1/SupportingDocuments", "CreateSupportingDocument", "body"],
  ["DELETE", "/v1/SupportingDocuments/{Sid}", "DeleteSupportingDocument"],
  ["GET", "/v1/SupportingDocuments/{Sid}", "FetchSupportingDocument"],
  ["POST", "/v1/SupportingDocuments/{Sid}", "UpdateSupportingDocument", "body"],
  ["GET", "/v1/TrustProducts", "ListTrustProduct", "list"],
  ["POST", "/v1/TrustProducts", "CreateTrustProduct", "body"],
  ["DELETE", "/v1/TrustProducts/{Sid}", "DeleteTrustProduct"],
  ["GET", "/v1/TrustProducts/{Sid}", "FetchTrustProduct"],
  ["POST", "/v1/TrustProducts/{Sid}", "UpdateTrustProduct", "body"],
  ["GET", "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments", "ListTrustProductChannelEndpointAssignment", "list"],
  ["POST", "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments", "CreateTrustProductChannelEndpointAssignment", "body"],
  ["DELETE", "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments/{Sid}", "DeleteTrustProductChannelEndpointAssignment"],
  ["GET", "/v1/TrustProducts/{TrustProductSid}/ChannelEndpointAssignments/{Sid}", "FetchTrustProductChannelEndpointAssignment"],
  ["GET", "/v1/TrustProducts/{TrustProductSid}/EntityAssignments", "ListTrustProductEntityAssignment", "list"],
  ["POST", "/v1/TrustProducts/{TrustProductSid}/EntityAssignments", "CreateTrustProductEntityAssignment", "body"],
  ["DELETE", "/v1/TrustProducts/{TrustProductSid}/EntityAssignments/{Sid}", "DeleteTrustProductEntityAssignment"],
  ["GET", "/v1/TrustProducts/{TrustProductSid}/EntityAssignments/{Sid}", "FetchTrustProductEntityAssignment"],
  ["GET", "/v1/TrustProducts/{TrustProductSid}/Evaluations", "ListTrustProductEvaluation", "list"],
  ["POST", "/v1/TrustProducts/{TrustProductSid}/Evaluations", "CreateTrustProductEvaluation", "body"],
  ["GET", "/v1/TrustProducts/{TrustProductSid}/Evaluations/{Sid}", "FetchTrustProductEvaluation"],
] as const;

/** One row of {@link ENDPOINT_ROWS}. */
export type EndpointRow = (typeof ENDPOINT_ROWS)[number];

/** Operation ids declared by {@link ENDPOINT_ROWS}. */
export type OperationId = EndpointRow[2];

/** Every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://trusthub.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 *
 * The base URL is parsed once and pinned: only `http:`/`https:` are accepted,
 * embedded credentials, queries and fragments are refused, and the resolved URL
 * must keep the exact origin of the base URL, so a `@evil.test` or `//evil.test`
 * path parameter can never retarget the request.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = assertBaseUrl(baseUrl);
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
      if (value !== undefined && value !== null) url.searchParams.set(assertSafeKey(key), String(value));
    }
  }
  return url;
}

function formItem(value: JsonValue): string {
  return typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
}

/**
 * Serialize a form body, dropping `undefined` values and expanding arrays.
 * Prototype-polluting keys are refused instead of being written to the wire.
 */
export function encodeForm(form: FormBody): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    assertSafeKey(key);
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

/** Camel case SDK parameter name to the wire name used by the API. */
function wireName(key: string): string {
  return key.charAt(0).toUpperCase() + key.slice(1);
}

/** OpenAPI operation id to its camel case SDK method name. */
function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Path parameter names, in template order. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Build the request options of one table row from its trailing argument. */
function optionsFor(
  kind: ParamKind | undefined,
  params: Record<string, FormValue> | undefined
): RequestOptions | undefined {
  if (!params || !kind) return undefined;
  if (kind === "body") return { form: params };
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) query[wireName(key)] = String(value);
  }
  return { query };
}

/** One generated client method: path parameters first, then the request payload. */
export type ClientMethod = (...args: readonly unknown[]) => Promise<ResourceResult>;

/** Base request pipeline shared by every generated client method. */
export interface ClientCore {
  readonly baseUrl: string;
  request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T>;
}

/** Camel case SDK method name of an operation id. */
export type MethodName<K extends string> = K extends `${infer Head}${infer Rest}` ? `${Lowercase<Head>}${Rest}` : K;

/** The Trusthub client: the request pipeline plus one method per operation. */
export type TrusthubClient = ClientCore & { readonly [K in OperationId as MethodName<K>]: ClientMethod };

/** The Trusthub client class: a constructor and the full generated surface. */
export interface TrusthubClientClass {
  new (config?: ClientConfig): TrusthubClient;
}

/**
 * Client for the Twilio Trusthub v1 REST API.
 *
 * Instances expose one method per {@link ENDPOINT_ROWS} entry, named after the
 * camel case of the OpenAPI `operationId`, all backed by the single
 * {@link TrusthubClientBase.request} request pipeline.
 */
export class TrusthubClientBase {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly secrets: readonly string[];
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = assertBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL).toString().replace(/\/+$/, "");
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const secrets: string[] = [];
    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[assertHeaderName(key)] = assertHeaderValue(key, value);
    }
    if (config.bearerToken) {
      headers.Authorization = `Bearer ${assertHeaderValue("Authorization", config.bearerToken)}`;
      secrets.push(config.bearerToken);
    } else if (config.accountSid && config.authToken) {
      headers.Authorization = `Basic ${encodeBase64(`${config.accountSid}:${config.authToken}`)}`;
      secrets.push(config.authToken);
    }
    if (config.authToken) secrets.push(config.authToken);
    this.secrets = secrets;
    this.defaultHeaders = headers;

    const self = this as unknown as Record<string, ClientMethod>;
    for (const [method, path, operationId, kind] of ENDPOINT_ROWS) {
      const names = pathParamNames(path);
      self[methodName(operationId)] = async (...args: readonly unknown[]): Promise<ResourceResult> => {
        const pathParams: Record<string, string> = {};
        for (const [index, name] of names.entries()) pathParams[name] = String(args[index]);
        const params = args[names.length] as Record<string, FormValue> | undefined;
        return this.request<ResourceResult>(method, path, pathParams, optionsFor(kind, params));
      };
    }
  }

  /** Scrub every configured secret from a message or payload. */
  private scrub(text: string): string {
    return redact(text, this.secrets);
  }

  /**
   * Perform one API request, retrying 429/502/503/504 with `Retry-After`
   * aware exponential backoff and decoding a JSON payload.
   *
   * Error bodies are redacted before they are attached to an {@link ApiError},
   * so an auth token echoed by a hostile upstream can never reach a log.
   */
  async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(assertHeaderName(key), assertHeaderValue(key, value));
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
        if (response.ok) return parseBody(text) as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        const redacted = this.scrub(text);
        throw new ApiError(`Trusthub request failed with status ${response.status}`, response.status, parseBody(redacted));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) {
          if (error instanceof Error) throw new Error(this.scrub(error.message));
          throw error;
        }
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }
}

/** Constructor of {@link TrusthubClient}. */
export const TrusthubClient: TrusthubClientClass = TrusthubClientBase as unknown as TrusthubClientClass;

/** Create a {@link TrusthubClient}. */
export function createClient(config: ClientConfig = {}): TrusthubClient {
  return new TrusthubClient(config);
}

/** Report the first problem of a free-form JSON payload, if any. */
export function validateJsonPayload(value: unknown): string | undefined {
  return inspectJson(value);
}
