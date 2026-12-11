/**
 * Zero-dependency TypeScript SDK for the Azure Logic Apps Resource Provider
 * (`apisguru-apis-azure.com-logic-2015-08-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeQueryValue,
  encodeSegment,
  redactSecrets,
  toSafeJson,
} from "./guard";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path parameters shared by every resource-group scoped operation. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Path parameters of the integration account agreement operations. */
export interface AgreementParams extends ResourceGroupParams, IntegrationAccountParams {
  agreementName: string;
}

/** Path parameters of the integration account certificate operations. */
export interface CertificateParams extends ResourceGroupParams, IntegrationAccountParams {
  certificateName: string;
}

/** Path parameters of the integration account map operations. */
export interface MapParams extends ResourceGroupParams, IntegrationAccountParams {
  mapName: string;
}

/** Path parameters of the integration account partner operations. */
export interface PartnerParams extends ResourceGroupParams, IntegrationAccountParams {
  partnerName: string;
}

/** Path parameters of the integration account schema operations. */
export interface SchemaParams extends ResourceGroupParams, IntegrationAccountParams {
  schemaName: string;
}

/** Path parameters of the integration account operations. */
export interface IntegrationAccountParams extends ResourceGroupParams {
  integrationAccountName: string;
}

/** Pagination and filtering query parameters of the list operations. */
export interface ListQueryParams {
  /** The number of items to be included in the result. */
  top?: number;
  /** The filter to apply on the operation. */
  filter?: string;
}

/** Options accepted by the subscription scoped integration account list. */
export interface IntegrationAccountsListBySubscriptionParams extends ListQueryParams {
  subscriptionId: string;
}

/** Options accepted by the resource-group scoped integration account list. */
export interface IntegrationAccountsListByResourceGroupParams
  extends ResourceGroupParams,
    ListQueryParams {}

/** Options accepted by the integration account agreement list. */
export interface IntegrationAccountAgreementsListParams extends IntegrationAccountParams, ListQueryParams {}

/** Options accepted by the integration account certificate list. */
export interface IntegrationAccountCertificatesListParams extends IntegrationAccountParams, ListQueryParams {}

/** Options accepted by the integration account map list. */
export interface IntegrationAccountMapsListParams extends IntegrationAccountParams, ListQueryParams {}

/** Options accepted by the integration account partner list. */
export interface IntegrationAccountPartnersListParams extends IntegrationAccountParams, ListQueryParams {}

/** Options accepted by the integration account schema list. */
export interface IntegrationAccountSchemasListParams extends IntegrationAccountParams, ListQueryParams {}

/** Body of the integration account callback URL request. */
export interface ListCallbackUrlParameters {
  /** The expiry time. */
  NotAfter?: string;
}

/** The integration account callback URL. */
export interface CallbackUrl {
  /** The URL value. */
  value?: string;
}

/** An empty metadata bag as used by the Logic Apps resource properties. */
export type MetadataBag = Record<string, unknown>;

/** SKU names accepted by an integration account. */
export type IntegrationAccountSkuName =
  | "NotSpecified"
  | "Free"
  | "Shared"
  | "Basic"
  | "Standard"
  | "Premium";

/** The SKU of an integration account. */
export interface IntegrationAccountSku {
  name?: IntegrationAccountSkuName;
}

/** The properties of an integration account. */
export type IntegrationAccountProperties = Record<string, never>;

/** An integration account resource. */
export interface IntegrationAccount {
  /** The resource id. */
  id?: string;
  /** The resource location. */
  location?: string;
  /** The resource name. */
  name?: string;
  /** The resource tags. */
  tags?: Record<string, string>;
  /** The resource type. */
  type?: string;
  properties?: IntegrationAccountProperties;
  sku?: IntegrationAccountSku;
}

/** The list of integration accounts. */
export interface IntegrationAccountListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccount[];
}

/** Agreement types understood by the B2B agreement engine. */
export type AgreementType = "NotSpecified" | "AS2" | "X12" | "Edifact";

/** Map types understood by the integration account map engine. */
export type MapType = "NotSpecified" | "Xslt";

/** Schema types understood by the integration account schema engine. */
export type SchemaType = "NotSpecified" | "Xml";

/** Partner types understood by the integration account partner engine. */
export type PartnerType = "NotSpecified" | "B2B";

/** A business identity of a B2B partner. */
export interface BusinessIdentity {
  /** The business identity qualifier. */
  Qualifier?: string;
  /** The business identity value. */
  Value?: string;
}

/** The B2B partner content. */
export interface B2BPartnerContent {
  /** The list of partner business identities. */
  businessIdentities?: BusinessIdentity[];
}

/** The partner content. */
export interface PartnerContent {
  b2b?: B2BPartnerContent;
}

/** The properties of an integration account agreement. */
export interface IntegrationAccountAgreementProperties {
  agreementType?: AgreementType;
  /** The changed time. */
  changedTime?: string;
  content?: Record<string, unknown>;
  /** The created time. */
  createdTime?: string;
  guestIdentity?: BusinessIdentity;
  /** The guest partner. */
  guestPartner?: string;
  hostIdentity?: BusinessIdentity;
  /** The host partner. */
  hostPartner?: string;
  /** The metadata. */
  metadata?: MetadataBag;
}

/** An integration account agreement resource. */
export interface IntegrationAccountAgreement extends IntegrationAccountResource {
  properties?: IntegrationAccountAgreementProperties;
}

/** The list of integration account agreements. */
export interface IntegrationAccountAgreementListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccountAgreement[];
}

/** A key vault reference used by an integration account certificate. */
export interface KeyVaultKeyReference {
  /** The private key name in key vault. */
  keyName?: string;
  /** The key vault reference. */
  keyVault?: {
    /** The resource id. */
    id?: string;
    /** The resource name. */
    name?: string;
    /** The resource type. */
    type?: string;
  };
  /** The private key version in key vault. */
  keyVersion?: string;
}

/** The properties of an integration account certificate. */
export interface IntegrationAccountCertificateProperties {
  /** The changed time. */
  changedTime?: string;
  /** The created time. */
  createdTime?: string;
  key?: KeyVaultKeyReference;
  /** The metadata. */
  metadata?: MetadataBag;
  /** The public certificate. */
  publicCertificate?: string;
}

/** An integration account certificate resource. */
export interface IntegrationAccountCertificate extends IntegrationAccountResource {
  properties?: IntegrationAccountCertificateProperties;
}

/** The list of integration account certificates. */
export interface IntegrationAccountCertificateListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccountCertificate[];
}

/** A content hash of an integration account artifact. */
export interface IntegrationAccountContentHash {
  /** The content hash algorithm. */
  algorithm?: string;
  /** The content hash value. */
  value?: string;
}

/** A content link of an integration account artifact. */
export interface IntegrationAccountContentLink {
  contentHash?: IntegrationAccountContentHash;
  /** The content size. */
  contentSize?: number;
  /** The content version. */
  contentVersion?: string;
  /** The metadata. */
  metadata?: MetadataBag;
  /** The content link URI. */
  uri?: string;
}

/** The properties of an integration account map. */
export interface IntegrationAccountMapProperties {
  /** The changed time. */
  changedTime?: string;
  /** The content. */
  content?: MetadataBag;
  contentLink?: IntegrationAccountContentLink;
  /** The content type. */
  contentType?: string;
  /** The created time. */
  createdTime?: string;
  mapType?: MapType;
  /** The metadata. */
  metadata?: MetadataBag;
}

/** An integration account map resource. */
export interface IntegrationAccountMap extends IntegrationAccountResource {
  properties?: IntegrationAccountMapProperties;
}

/** The list of integration account maps. */
export interface IntegrationAccountMapListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccountMap[];
}

/** The properties of an integration account partner. */
export interface IntegrationAccountPartnerProperties {
  /** The changed time. */
  changedTime?: string;
  content?: PartnerContent;
  /** The created time. */
  createdTime?: string;
  /** The metadata. */
  metadata?: MetadataBag;
  partnerType?: PartnerType;
}

/** An integration account partner resource. */
export interface IntegrationAccountPartner extends IntegrationAccountResource {
  properties?: IntegrationAccountPartnerProperties;
}

/** The list of integration account partners. */
export interface IntegrationAccountPartnerListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccountPartner[];
}

/** The properties of an integration account schema. */
export interface IntegrationAccountSchemaProperties {
  /** The changed time. */
  changedTime?: string;
  /** The content. */
  content?: MetadataBag;
  contentLink?: IntegrationAccountContentLink;
  /** The content type. */
  contentType?: string;
  /** The created time. */
  createdTime?: string;
  /** The metadata. */
  metadata?: MetadataBag;
  schemaType?: SchemaType;
  /** The target namespace. */
  targetNamespace?: string;
}

/** An integration account schema resource. */
export interface IntegrationAccountSchema extends IntegrationAccountResource {
  properties?: IntegrationAccountSchemaProperties;
}

/** The list of integration account schemas. */
export interface IntegrationAccountSchemaListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccountSchema[];
}

/** The base shape of every integration account child resource. */
export interface IntegrationAccountResource {
  /** The resource id. */
  id?: string;
  /** The resource location. */
  location?: string;
  /** The resource name. */
  name?: string;
  /** The resource tags. */
  tags?: Record<string, string>;
  /** The resource type. */
  type?: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-08-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const INTEGRATION_ACCOUNTS_BASE = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP_PREFIX = `${INTEGRATION_ACCOUNTS_BASE}/resourceGroups/{resourceGroupName}`;
const ACCOUNT_PATH = `${RESOURCE_GROUP_PREFIX}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${INTEGRATION_ACCOUNTS_BASE}/providers/Microsoft.Logic/integrationAccounts`,
    operationId: "IntegrationAccounts_ListBySubscription",
  },
  {
    method: "GET",
    path: `${RESOURCE_GROUP_PREFIX}/providers/Microsoft.Logic/integrationAccounts`,
    operationId: "IntegrationAccounts_ListByResourceGroup",
  },
  { method: "DELETE", path: ACCOUNT_PATH, operationId: "IntegrationAccounts_Delete" },
  { method: "GET", path: ACCOUNT_PATH, operationId: "IntegrationAccounts_Get" },
  { method: "PATCH", path: ACCOUNT_PATH, operationId: "IntegrationAccounts_Update" },
  { method: "PUT", path: ACCOUNT_PATH, operationId: "IntegrationAccounts_CreateOrUpdate" },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/agreements`,
    operationId: "IntegrationAccountAgreements_List",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/agreements/{agreementName}`,
    operationId: "IntegrationAccountAgreements_Delete",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/agreements/{agreementName}`,
    operationId: "IntegrationAccountAgreements_Get",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/agreements/{agreementName}`,
    operationId: "IntegrationAccountAgreements_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/certificates`,
    operationId: "IntegrationAccountCertificates_List",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/certificates/{certificateName}`,
    operationId: "IntegrationAccountCertificates_Delete",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/certificates/{certificateName}`,
    operationId: "IntegrationAccountCertificates_Get",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/certificates/{certificateName}`,
    operationId: "IntegrationAccountCertificates_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${ACCOUNT_PATH}/listCallbackUrl`,
    operationId: "IntegrationAccounts_ListCallbackUrl",
  },
  { method: "GET", path: `${ACCOUNT_PATH}/maps`, operationId: "IntegrationAccountMaps_List" },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/maps/{mapName}`,
    operationId: "IntegrationAccountMaps_Delete",
  },
  { method: "GET", path: `${ACCOUNT_PATH}/maps/{mapName}`, operationId: "IntegrationAccountMaps_Get" },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/maps/{mapName}`,
    operationId: "IntegrationAccountMaps_CreateOrUpdate",
  },
  { method: "GET", path: `${ACCOUNT_PATH}/partners`, operationId: "IntegrationAccountPartners_List" },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/partners/{partnerName}`,
    operationId: "IntegrationAccountPartners_Delete",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/partners/{partnerName}`,
    operationId: "IntegrationAccountPartners_Get",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/partners/{partnerName}`,
    operationId: "IntegrationAccountPartners_CreateOrUpdate",
  },
  { method: "GET", path: `${ACCOUNT_PATH}/schemas`, operationId: "IntegrationAccountSchemas_List" },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/schemas/{schemaName}`,
    operationId: "IntegrationAccountSchemas_Delete",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/schemas/{schemaName}`,
    operationId: "IntegrationAccountSchemas_Get",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/schemas/{schemaName}`,
    operationId: "IntegrationAccountSchemas_CreateOrUpdate",
  },
];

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactSecrets(text.slice(0, 512)));
    }
    return text;
  }
}

function accountPath(params: IntegrationAccountParams): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    `/providers/Microsoft.Logic/integrationAccounts/${encodeSegment(
      params.integrationAccountName,
      "integrationAccountName"
    )}`
  );
}

function childPath(params: IntegrationAccountParams, collection: string, name?: string): string {
  const base = `${accountPath(params)}/${collection}`;
  return name === undefined ? base : `${base}/${encodeSegment(name, `${collection} name`)}`;
}

function listQuery(params: ListQueryParams, filter: boolean): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = { "api-version": undefined };
  query["$top"] = params.top;
  if (filter) {
    query["$filter"] = params.filter;
  }
  return query;
}

/**
 * Typed client for the Azure Logic Apps Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.integrationAccountsListBySubscription({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken =
      options.accessToken === undefined
        ? undefined
        : assertSafeHeaderValue(options.accessToken, "access token");
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[assertSafeHeaderName(name)] = assertSafeHeaderValue(value, `header ${name}`);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const origin = assertSafeBaseUrl(this.baseUrl);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(String(value), key));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Logic/integrationAccounts`. */
  async integrationAccountsListBySubscription(
    params: IntegrationAccountsListBySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Logic/integrationAccounts";
    return this.request<IntegrationAccountListResult>(
      "GET",
      path,
      this.withApiVersion(listQuery(params, false)),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts`. */
  async integrationAccountsListByResourceGroup(
    params: IntegrationAccountsListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Logic/integrationAccounts";
    return this.request<IntegrationAccountListResult>(
      "GET",
      path,
      this.withApiVersion(listQuery(params, false)),
      undefined,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}` — gets an integration account. */
  async integrationAccountsGet(
    params: IntegrationAccountParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccount> {
    return this.request<IntegrationAccount>("GET", accountPath(params), this.versionQuery(), undefined, options);
  }

  /**
   * `PUT .../integrationAccounts/{integrationAccountName}` — creates or updates
   * an integration account.
   */
  async integrationAccountsCreateOrUpdate(
    params: IntegrationAccountParams,
    body: IntegrationAccount = {},
    options: RequestOptions = {}
  ): Promise<IntegrationAccount> {
    return this.request<IntegrationAccount>("PUT", accountPath(params), this.versionQuery(), body, options);
  }

  /**
   * `PATCH .../integrationAccounts/{integrationAccountName}` — updates an
   * integration account.
   */
  async integrationAccountsUpdate(
    params: IntegrationAccountParams,
    body: IntegrationAccount = {},
    options: RequestOptions = {}
  ): Promise<IntegrationAccount> {
    return this.request<IntegrationAccount>("PATCH", accountPath(params), this.versionQuery(), body, options);
  }

  /** `DELETE .../integrationAccounts/{integrationAccountName}` — deletes an integration account. */
  async integrationAccountsDelete(
    params: IntegrationAccountParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", accountPath(params), this.versionQuery(), undefined, options);
  }

  /** `POST .../integrationAccounts/{integrationAccountName}/listCallbackUrl`. */
  async integrationAccountsListCallbackUrl(
    params: IntegrationAccountParams,
    body: ListCallbackUrlParameters = {},
    options: RequestOptions = {}
  ): Promise<CallbackUrl> {
    return this.request<CallbackUrl>(
      "POST",
      `${accountPath(params)}/listCallbackUrl`,
      this.versionQuery(),
      body,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}/agreements`. */
  async integrationAccountAgreementsList(
    params: IntegrationAccountAgreementsListParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountAgreementListResult> {
    return this.request<IntegrationAccountAgreementListResult>(
      "GET",
      childPath(params, "agreements"),
      this.withApiVersion(listQuery(params, true)),
      undefined,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}/agreements/{agreementName}`. */
  async integrationAccountAgreementsGet(
    params: AgreementParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountAgreement> {
    return this.request<IntegrationAccountAgreement>(
      "GET",
      childPath(params, "agreements", params.agreementName),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../integrationAccounts/{integrationAccountName}/agreements/{agreementName}`. */
  async integrationAccountAgreementsCreateOrUpdate(
    params: AgreementParams,
    body: IntegrationAccountAgreement,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountAgreement> {
    return this.request<IntegrationAccountAgreement>(
      "PUT",
      childPath(params, "agreements", params.agreementName),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../integrationAccounts/{integrationAccountName}/agreements/{agreementName}`. */
  async integrationAccountAgreementsDelete(
    params: AgreementParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      childPath(params, "agreements", params.agreementName),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}/certificates`. */
  async integrationAccountCertificatesList(
    params: IntegrationAccountCertificatesListParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountCertificateListResult> {
    return this.request<IntegrationAccountCertificateListResult>(
      "GET",
      childPath(params, "certificates"),
      this.withApiVersion(listQuery(params, false)),
      undefined,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}/certificates/{certificateName}`. */
  async integrationAccountCertificatesGet(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountCertificate> {
    return this.request<IntegrationAccountCertificate>(
      "GET",
      childPath(params, "certificates", params.certificateName),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../integrationAccounts/{integrationAccountName}/certificates/{certificateName}`. */
  async integrationAccountCertificatesCreateOrUpdate(
    params: CertificateParams,
    body: IntegrationAccountCertificate,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountCertificate> {
    return this.request<IntegrationAccountCertificate>(
      "PUT",
      childPath(params, "certificates", params.certificateName),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../integrationAccounts/{integrationAccountName}/certificates/{certificateName}`. */
  async integrationAccountCertificatesDelete(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      childPath(params, "certificates", params.certificateName),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}/maps`. */
  async integrationAccountMapsList(
    params: IntegrationAccountMapsListParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountMapListResult> {
    return this.request<IntegrationAccountMapListResult>(
      "GET",
      childPath(params, "maps"),
      this.withApiVersion(listQuery(params, true)),
      undefined,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}/maps/{mapName}`. */
  async integrationAccountMapsGet(
    params: MapParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountMap> {
    return this.request<IntegrationAccountMap>(
      "GET",
      childPath(params, "maps", params.mapName),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../integrationAccounts/{integrationAccountName}/maps/{mapName}`. */
  async integrationAccountMapsCreateOrUpdate(
    params: MapParams,
    body: IntegrationAccountMap,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountMap> {
    return this.request<IntegrationAccountMap>(
      "PUT",
      childPath(params, "maps", params.mapName),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../integrationAccounts/{integrationAccountName}/maps/{mapName}`. */
  async integrationAccountMapsDelete(params: MapParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      childPath(params, "maps", params.mapName),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}/partners`. */
  async integrationAccountPartnersList(
    params: IntegrationAccountPartnersListParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountPartnerListResult> {
    return this.request<IntegrationAccountPartnerListResult>(
      "GET",
      childPath(params, "partners"),
      this.withApiVersion(listQuery(params, true)),
      undefined,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}/partners/{partnerName}`. */
  async integrationAccountPartnersGet(
    params: PartnerParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountPartner> {
    return this.request<IntegrationAccountPartner>(
      "GET",
      childPath(params, "partners", params.partnerName),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../integrationAccounts/{integrationAccountName}/partners/{partnerName}`. */
  async integrationAccountPartnersCreateOrUpdate(
    params: PartnerParams,
    body: IntegrationAccountPartner,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountPartner> {
    return this.request<IntegrationAccountPartner>(
      "PUT",
      childPath(params, "partners", params.partnerName),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../integrationAccounts/{integrationAccountName}/partners/{partnerName}`. */
  async integrationAccountPartnersDelete(params: PartnerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      childPath(params, "partners", params.partnerName),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}/schemas`. */
  async integrationAccountSchemasList(
    params: IntegrationAccountSchemasListParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountSchemaListResult> {
    return this.request<IntegrationAccountSchemaListResult>(
      "GET",
      childPath(params, "schemas"),
      this.withApiVersion(listQuery(params, true)),
      undefined,
      options
    );
  }

  /** `GET .../integrationAccounts/{integrationAccountName}/schemas/{schemaName}`. */
  async integrationAccountSchemasGet(
    params: SchemaParams,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountSchema> {
    return this.request<IntegrationAccountSchema>(
      "GET",
      childPath(params, "schemas", params.schemaName),
      this.versionQuery(),
      undefined,
      options
    );
  }

  /** `PUT .../integrationAccounts/{integrationAccountName}/schemas/{schemaName}`. */
  async integrationAccountSchemasCreateOrUpdate(
    params: SchemaParams,
    body: IntegrationAccountSchema,
    options: RequestOptions = {}
  ): Promise<IntegrationAccountSchema> {
    return this.request<IntegrationAccountSchema>(
      "PUT",
      childPath(params, "schemas", params.schemaName),
      this.versionQuery(),
      body,
      options
    );
  }

  /** `DELETE .../integrationAccounts/{integrationAccountName}/schemas/{schemaName}`. */
  async integrationAccountSchemasDelete(params: SchemaParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      childPath(params, "schemas", params.schemaName),
      this.versionQuery(),
      undefined,
      options
    );
  }

  private versionQuery(): Record<string, QueryValue> {
    return { "api-version": this.apiVersion };
  }

  private withApiVersion(query: Record<string, QueryValue>): Record<string, QueryValue> {
    return { ...query, "api-version": this.apiVersion };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(toSafeJson(body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertSafeHeaderValue(value, `header ${key}`));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeaderValue(this.accessToken, "access token")}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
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
