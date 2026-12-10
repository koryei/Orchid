/**
 * Zero-dependency TypeScript SDK for the ATO Business Registries REST API.
 *
 * Built on Web Standards only (`fetch`, `URL`, `Headers`, `AbortController`) so
 * it runs unchanged in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };
export type PathParams = { readonly [key: string]: string };

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** The classification-scheme entry shared by most metadata endpoints. */
export interface TypeEntry {
  readonly description?: string;
  readonly id?: string;
  readonly name?: string;
}

export type ClassificationType = TypeEntry;
export type AddressType = ClassificationType;
export type BusinessNameLifecycleState = ClassificationType;
export type ElectronicAddressType = ClassificationType;
export type LegalEntityType = ClassificationType;
export type LicenseLifecycleState = ClassificationType;
export type LicenseType = ClassificationType;
export type NameDirection = ClassificationType;
export type NamePrefix = ClassificationType;
export type NameType = ClassificationType;
export type RegisteredIdentifierType = ClassificationType;

export interface Gender {
  readonly gender?: string;
  readonly id?: string;
}

export interface Role {
  readonly id?: string;
  readonly reciprocalRole?: string;
  readonly reciprocalRoleDescription?: string;
  readonly relationship?: string;
  readonly role?: string;
  readonly roleDescription?: string;
}

export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

export interface ErrorBody {
  readonly code?: string;
  readonly details?: readonly ErrorDetail[] | ErrorDetail;
  readonly message?: string;
  readonly status?: string;
}

export interface Address {
  readonly city?: string;
  readonly country?: string;
  readonly fromDate?: string;
  readonly id?: string;
  readonly line1?: string;
  readonly line2?: string;
  readonly line3?: string;
  readonly name?: string;
  readonly postalCode?: string;
  readonly suburb?: string;
  readonly toDate?: string;
}

export type IndividualAddressType = "Mailing" | "Principal Place of Business" | "Principal Place of Residence";

export interface IndividualAddress extends Address {
  readonly addressType?: IndividualAddressType;
}

export type OrganisationAddressType = "Mailing" | "Principal Place of Business";

export interface OrganisationAddress extends Address {
  readonly addressType?: OrganisationAddressType;
}

export type ElectronicAddressTypeName = "Email" | "Fax" | "Landline" | "Mobile" | "Website";

export interface ElectronicAddress {
  readonly areaCode?: string;
  readonly countryPrefix?: string;
  readonly electronicAddressType?: ElectronicAddressTypeName;
  readonly email?: string;
  readonly extension?: string;
  readonly fromDate?: string;
  readonly id?: string;
  readonly number?: string;
  readonly toDate?: string;
  readonly url?: string;
}

export type BusinessNameLifecycleStateName = "Approved" | "Expired" | "Issued" | "Pending Approval" | "Suspended";

export interface BusinessName {
  readonly fromDate?: string;
  readonly id?: string;
  readonly lifecycleState?: BusinessNameLifecycleStateName;
  readonly name?: string;
  readonly toDate?: string;
}

export type LicenseTypeName = "Australian Financial Services License" | "License 2B";

export interface License {
  readonly fromDate?: string;
  readonly id?: string;
  readonly licenseType?: LicenseTypeName;
  readonly lifecycleState?: BusinessNameLifecycleStateName;
  readonly toDate?: string;
}

export type PartyRoleType = "Director" | "Employee" | "Member" | "Partner" | "Trustee";
export type RelatedPartyRoleType = "Association" | "Company" | "Employer" | "Organisation" | "Partnership" | "Trust";
export type RelationshipType = "Directorship" | "Employment" | "Membership" | "Partnership" | "Trusteeship";

export interface PartyRole {
  readonly fromDate?: string;
  readonly id?: string;
  readonly partyRoleType?: PartyRoleType;
  readonly relatedPartyId: string;
  readonly relatedPartyRoleType?: RelatedPartyRoleType;
  readonly relationshipType: RelationshipType;
  readonly toDate?: string;
}

export type RegisteredIdentifierTypeName = "ACN" | "ABN";

export interface RegisteredIdentifier {
  readonly fromDate?: string;
  readonly id?: string;
  readonly identifier?: string;
  readonly identifierType?: RegisteredIdentifierTypeName;
  readonly toDate?: string;
}

export type IndividualGender = "Female" | "Male" | "Not Applicable" | "Not Known";
export type NameDirectionName = "left-to-right" | "right-to-left";
export type NamePrefixName = "Mr" | "Ms";
export type NameTypeName = "Alias" | "Principal Name";

export interface IndividualName {
  readonly direction?: NameDirectionName;
  readonly familyName?: string;
  readonly formalSalutation?: string;
  readonly fromDate?: string;
  readonly givenName?: string;
  readonly id?: string;
  readonly informalSalutation?: string;
  readonly middleName?: string;
  readonly namePrefix?: NamePrefixName;
  readonly nameSuffix?: string;
  readonly nameType?: NameTypeName;
  readonly toDate?: string;
}

export interface Individual {
  readonly addresses?: readonly IndividualAddress[];
  readonly dateOfBirth: string;
  readonly electronicAddresses?: readonly ElectronicAddress[];
  readonly fromDate?: string;
  readonly gender?: IndividualGender;
  readonly id?: string;
  readonly names?: readonly IndividualName[];
  readonly placeOfBirth: string;
  readonly toDate?: string;
}

export type LegalEntityTypeName = "Company" | "Partnership" | "Trust" | "Joint Venture";

export interface OrganisationName {
  readonly fromDate?: string;
  readonly id?: string;
  readonly name?: string;
  readonly toDate?: string;
}

export interface Organisation {
  readonly addresses?: readonly OrganisationAddress[];
  readonly electronicAddresses?: readonly ElectronicAddress[];
  readonly establishmentDate: string;
  readonly fromDate?: string;
  readonly id?: string;
  readonly legalEntityType: LegalEntityTypeName;
  readonly names?: readonly OrganisationName[];
  readonly registeredIdentifiers?: readonly RegisteredIdentifier[];
  readonly toDate?: string;
}

export interface IndividualQuery {
  readonly dateOfBirth?: string;
  readonly placeOfBirth?: string;
}

export interface OrganisationQuery {
  readonly identifier?: string;
  readonly registeredIdentifier?: string;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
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

const DEFAULT_BASE_URL = "https://api.abr.ato.gov.au";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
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

export type PartyKind = "individuals" | "organisations";

function partyPath(kind: PartyKind, resource?: string, idName?: string): string {
  const base = `/${kind}/{partyId}`;
  if (resource === undefined) return base;
  return idName === undefined ? `${base}/${resource}` : `${base}/${resource}/{${idName}}`;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/business-names", operationId: "listBusinessNames" },
  { method: "GET", path: "/classifications/address-types", operationId: "listAddressTypes" },
  { method: "GET", path: "/classifications/business-name-lifecycle-states", operationId: "listBusinessNameLifecycleStates" },
  { method: "GET", path: "/classifications/electronic-address-types", operationId: "listElectronicAddressTypes" },
  { method: "GET", path: "/classifications/genders", operationId: "listGenders" },
  { method: "GET", path: "/classifications/legal-entity-types", operationId: "listLegalEntityTypes" },
  { method: "GET", path: "/classifications/license-lifecycle-states", operationId: "listLicenseLifecycleStates" },
  { method: "GET", path: "/classifications/license-types", operationId: "listLicenseTypes" },
  { method: "GET", path: "/classifications/name-directions", operationId: "listNameDirections" },
  { method: "GET", path: "/classifications/name-prefixes", operationId: "listNamePrefixes" },
  { method: "GET", path: "/classifications/name-types", operationId: "listNameTypes" },
  { method: "GET", path: "/classifications/registered-identifier-types", operationId: "listRegisteredIdentifierTypes" },
  { method: "GET", path: "/classifications/roles", operationId: "listRoleTypes" },
  { method: "GET", path: "/individuals", operationId: "listIndividuals" },
  { method: "POST", path: "/individuals", operationId: "createIndividual" },
  { method: "DELETE", path: "/individuals/{partyId}", operationId: "deleteIndividual" },
  { method: "GET", path: "/individuals/{partyId}", operationId: "getIndividual" },
  { method: "PUT", path: "/individuals/{partyId}", operationId: "updateIndividual" },
  { method: "GET", path: "/individuals/{partyId}/addresses", operationId: "listIndividualAddresses" },
  { method: "POST", path: "/individuals/{partyId}/addresses", operationId: "createIndividualAddress" },
  { method: "DELETE", path: "/individuals/{partyId}/addresses/{addressId}", operationId: "deleteIndividualAddress" },
  { method: "GET", path: "/individuals/{partyId}/addresses/{addressId}", operationId: "getIndividualAddress" },
  { method: "PUT", path: "/individuals/{partyId}/addresses/{addressId}", operationId: "updateIndividualAddress" },
  { method: "GET", path: "/individuals/{partyId}/business-names", operationId: "listIndividualBusinessNames" },
  { method: "POST", path: "/individuals/{partyId}/business-names", operationId: "createIndividualBusinessName" },
  { method: "DELETE", path: "/individuals/{partyId}/business-names/{productId}", operationId: "deleteIndividualBusinessName" },
  { method: "GET", path: "/individuals/{partyId}/business-names/{productId}", operationId: "getIndividualBusinessName" },
  { method: "PUT", path: "/individuals/{partyId}/business-names/{productId}", operationId: "updateIndividualBusinessName" },
  { method: "GET", path: "/individuals/{partyId}/electronic-addresses", operationId: "listIndividualElectronicAddresses" },
  { method: "POST", path: "/individuals/{partyId}/electronic-addresses", operationId: "createIndividualElectronicAddress" },
  { method: "DELETE", path: "/individuals/{partyId}/electronic-addresses/{addressId}", operationId: "deleteIndividualElectronicAddress" },
  { method: "GET", path: "/individuals/{partyId}/electronic-addresses/{addressId}", operationId: "getIndividualElectronicAddress" },
  { method: "PUT", path: "/individuals/{partyId}/electronic-addresses/{addressId}", operationId: "updateIndividualElectronicAddress" },
  { method: "GET", path: "/individuals/{partyId}/licenses", operationId: "listIndividualLicenses" },
  { method: "POST", path: "/individuals/{partyId}/licenses", operationId: "createIndividualLicense" },
  { method: "DELETE", path: "/individuals/{partyId}/licenses/{productId}", operationId: "deleteIndividualLicense" },
  { method: "GET", path: "/individuals/{partyId}/licenses/{productId}", operationId: "getIndividualLicense" },
  { method: "PUT", path: "/individuals/{partyId}/licenses/{productId}", operationId: "updateIndividualLicense" },
  { method: "GET", path: "/individuals/{partyId}/roles", operationId: "listIndividualRoles" },
  { method: "POST", path: "/individuals/{partyId}/roles", operationId: "createIndividualRole" },
  { method: "DELETE", path: "/individuals/{partyId}/roles/{roleId}", operationId: "deleteIndividualRole" },
  { method: "GET", path: "/individuals/{partyId}/roles/{roleId}", operationId: "getIndividualRole" },
  { method: "PUT", path: "/individuals/{partyId}/roles/{roleId}", operationId: "updateIndividualRole" },
  { method: "GET", path: "/licenses", operationId: "listLicenses" },
  { method: "GET", path: "/organisations", operationId: "listOrganisations" },
  { method: "POST", path: "/organisations", operationId: "createOrganisation" },
  { method: "DELETE", path: "/organisations/{partyId}", operationId: "deleteOrganisation" },
  { method: "GET", path: "/organisations/{partyId}", operationId: "getOrganisation" },
  { method: "PUT", path: "/organisations/{partyId}", operationId: "updateOrganisation" },
  { method: "GET", path: "/organisations/{partyId}/addresses", operationId: "listOrganisationAddresses" },
  { method: "POST", path: "/organisations/{partyId}/addresses", operationId: "createOrganisationAddress" },
  { method: "DELETE", path: "/organisations/{partyId}/addresses/{addressId}", operationId: "deleteOrganisationAddress" },
  { method: "GET", path: "/organisations/{partyId}/addresses/{addressId}", operationId: "getOrganisationAddress" },
  { method: "PUT", path: "/organisations/{partyId}/addresses/{addressId}", operationId: "updateOrganisationAddress" },
  { method: "GET", path: "/organisations/{partyId}/business-names", operationId: "listOrganisationBusinessNames" },
  { method: "POST", path: "/organisations/{partyId}/business-names", operationId: "createOrganisationBusinessName" },
  { method: "DELETE", path: "/organisations/{partyId}/business-names/{productId}", operationId: "deleteOrganisationBusinessName" },
  { method: "GET", path: "/organisations/{partyId}/business-names/{productId}", operationId: "getOrganisationBusinessName" },
  { method: "PUT", path: "/organisations/{partyId}/business-names/{productId}", operationId: "updateOrganisationBusinessName" },
  { method: "GET", path: "/organisations/{partyId}/electronic-addresses", operationId: "listOrganisationElectronicAddresses" },
  { method: "POST", path: "/organisations/{partyId}/electronic-addresses", operationId: "createOrganisationElectronicAddress" },
  { method: "DELETE", path: "/organisations/{partyId}/electronic-addresses/{addressId}", operationId: "deleteOrganisationElectronicAddress" },
  { method: "GET", path: "/organisations/{partyId}/electronic-addresses/{addressId}", operationId: "getOrganisationElectronicAddress" },
  { method: "PUT", path: "/organisations/{partyId}/electronic-addresses/{addressId}", operationId: "updateOrganisationElectronicAddress" },
  { method: "GET", path: "/organisations/{partyId}/licenses", operationId: "listOrganisationLicenses" },
  { method: "POST", path: "/organisations/{partyId}/licenses", operationId: "createOrganisationLicense" },
  { method: "DELETE", path: "/organisations/{partyId}/licenses/{productId}", operationId: "deleteOrganisationLicense" },
  { method: "GET", path: "/organisations/{partyId}/licenses/{productId}", operationId: "getOrganisationLicense" },
  { method: "PUT", path: "/organisations/{partyId}/licenses/{productId}", operationId: "updateOrganisationLicense" },
  { method: "GET", path: "/organisations/{partyId}/roles", operationId: "listOrganisationRoles" },
  { method: "POST", path: "/organisations/{partyId}/roles", operationId: "createOrganisationRole" },
  { method: "DELETE", path: "/organisations/{partyId}/roles/{roleId}", operationId: "deleteOrganisationRole" },
  { method: "GET", path: "/organisations/{partyId}/roles/{roleId}", operationId: "getOrganisationRole" },
  { method: "PUT", path: "/organisations/{partyId}/roles/{roleId}", operationId: "updateOrganisationRole" },
];

export class BusinessRegistriesClient {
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
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.apiKey !== undefined) headers.apiKey = assertSafeHeader("apiKey", config.apiKey);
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
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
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
        throw new ApiError(`Business Registries request failed with status ${response.status}`, response.status, parseBody(text));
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

  private request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    return this.send(method, pathTemplate, pathParams, options) as Promise<T>;
  }

  listBusinessNames(): Promise<BusinessName[]> {
    return this.request("GET", "/business-names");
  }

  listLicenses(): Promise<License[]> {
    return this.request("GET", "/licenses");
  }

  listAddressTypes(): Promise<AddressType[]> {
    return this.request("GET", "/classifications/address-types");
  }

  listBusinessNameLifecycleStates(): Promise<BusinessNameLifecycleState[]> {
    return this.request("GET", "/classifications/business-name-lifecycle-states");
  }

  listElectronicAddressTypes(): Promise<ElectronicAddressType[]> {
    return this.request("GET", "/classifications/electronic-address-types");
  }

  listGenders(): Promise<Gender[]> {
    return this.request("GET", "/classifications/genders");
  }

  listLegalEntityTypes(): Promise<LegalEntityType[]> {
    return this.request("GET", "/classifications/legal-entity-types");
  }

  listLicenseLifecycleStates(): Promise<LicenseLifecycleState[]> {
    return this.request("GET", "/classifications/license-lifecycle-states");
  }

  listLicenseTypes(): Promise<LicenseType[]> {
    return this.request("GET", "/classifications/license-types");
  }

  listNameDirections(): Promise<NameDirection[]> {
    return this.request("GET", "/classifications/name-directions");
  }

  listNamePrefixes(): Promise<NamePrefix[]> {
    return this.request("GET", "/classifications/name-prefixes");
  }

  listNameTypes(): Promise<NameType[]> {
    return this.request("GET", "/classifications/name-types");
  }

  listRegisteredIdentifierTypes(): Promise<RegisteredIdentifierType[]> {
    return this.request("GET", "/classifications/registered-identifier-types");
  }

  listRoleTypes(): Promise<Role[]> {
    return this.request("GET", "/classifications/roles");
  }

  listIndividuals(query?: IndividualQuery): Promise<Individual[]> {
    return this.request("GET", "/individuals", undefined, {
      query: { dateOfBirth: query?.dateOfBirth, placeOfBirth: query?.placeOfBirth },
    });
  }

  createIndividual(individual: Individual): Promise<Individual> {
    return this.request("POST", "/individuals", undefined, { body: individual });
  }

  getIndividual(partyId: string): Promise<Individual> {
    return this.request("GET", partyPath("individuals"), { partyId });
  }

  updateIndividual(partyId: string, individual: Individual): Promise<Individual> {
    return this.request("PUT", partyPath("individuals"), { partyId }, { body: individual });
  }

  deleteIndividual(partyId: string): Promise<void> {
    return this.request("DELETE", partyPath("individuals"), { partyId });
  }

  listIndividualAddresses(partyId: string): Promise<IndividualAddress[]> {
    return this.request("GET", partyPath("individuals", "addresses"), { partyId });
  }

  createIndividualAddress(partyId: string, address: IndividualAddress): Promise<IndividualAddress> {
    return this.request("POST", partyPath("individuals", "addresses"), { partyId }, { body: address });
  }

  getIndividualAddress(partyId: string, addressId: string): Promise<IndividualAddress> {
    return this.request("GET", partyPath("individuals", "addresses", "addressId"), { partyId, addressId });
  }

  updateIndividualAddress(partyId: string, addressId: string, address: IndividualAddress): Promise<IndividualAddress> {
    return this.request("PUT", partyPath("individuals", "addresses", "addressId"), { partyId, addressId }, { body: address });
  }

  deleteIndividualAddress(partyId: string, addressId: string): Promise<void> {
    return this.request("DELETE", partyPath("individuals", "addresses", "addressId"), { partyId, addressId });
  }

  listIndividualBusinessNames(partyId: string): Promise<BusinessName[]> {
    return this.request("GET", partyPath("individuals", "business-names"), { partyId });
  }

  createIndividualBusinessName(partyId: string, businessName: BusinessName): Promise<BusinessName> {
    return this.request("POST", partyPath("individuals", "business-names"), { partyId }, { body: businessName });
  }

  getIndividualBusinessName(partyId: string, productId: string): Promise<BusinessName> {
    return this.request("GET", partyPath("individuals", "business-names", "productId"), { partyId, productId });
  }

  updateIndividualBusinessName(partyId: string, productId: string, businessName: BusinessName): Promise<BusinessName> {
    return this.request("PUT", partyPath("individuals", "business-names", "productId"), { partyId, productId }, { body: businessName });
  }

  deleteIndividualBusinessName(partyId: string, productId: string): Promise<void> {
    return this.request("DELETE", partyPath("individuals", "business-names", "productId"), { partyId, productId });
  }

  listIndividualElectronicAddresses(partyId: string): Promise<ElectronicAddress[]> {
    return this.request("GET", partyPath("individuals", "electronic-addresses"), { partyId });
  }

  createIndividualElectronicAddress(partyId: string, address: ElectronicAddress): Promise<ElectronicAddress> {
    return this.request("POST", partyPath("individuals", "electronic-addresses"), { partyId }, { body: address });
  }

  getIndividualElectronicAddress(partyId: string, addressId: string): Promise<ElectronicAddress> {
    return this.request("GET", partyPath("individuals", "electronic-addresses", "addressId"), { partyId, addressId });
  }

  updateIndividualElectronicAddress(partyId: string, addressId: string, address: ElectronicAddress): Promise<ElectronicAddress> {
    return this.request("PUT", partyPath("individuals", "electronic-addresses", "addressId"), { partyId, addressId }, { body: address });
  }

  deleteIndividualElectronicAddress(partyId: string, addressId: string): Promise<void> {
    return this.request("DELETE", partyPath("individuals", "electronic-addresses", "addressId"), { partyId, addressId });
  }

  listIndividualLicenses(partyId: string): Promise<License[]> {
    return this.request("GET", partyPath("individuals", "licenses"), { partyId });
  }

  createIndividualLicense(partyId: string, license: License): Promise<License> {
    return this.request("POST", partyPath("individuals", "licenses"), { partyId }, { body: license });
  }

  getIndividualLicense(partyId: string, productId: string): Promise<License> {
    return this.request("GET", partyPath("individuals", "licenses", "productId"), { partyId, productId });
  }

  updateIndividualLicense(partyId: string, productId: string, license: License): Promise<License> {
    return this.request("PUT", partyPath("individuals", "licenses", "productId"), { partyId, productId }, { body: license });
  }

  deleteIndividualLicense(partyId: string, productId: string): Promise<void> {
    return this.request("DELETE", partyPath("individuals", "licenses", "productId"), { partyId, productId });
  }

  listIndividualRoles(partyId: string): Promise<PartyRole[]> {
    return this.request("GET", partyPath("individuals", "roles"), { partyId });
  }

  createIndividualRole(partyId: string, role: PartyRole): Promise<PartyRole> {
    return this.request("POST", partyPath("individuals", "roles"), { partyId }, { body: role });
  }

  getIndividualRole(partyId: string, roleId: string): Promise<PartyRole> {
    return this.request("GET", partyPath("individuals", "roles", "roleId"), { partyId, roleId });
  }

  updateIndividualRole(partyId: string, roleId: string, role: PartyRole): Promise<PartyRole> {
    return this.request("PUT", partyPath("individuals", "roles", "roleId"), { partyId, roleId }, { body: role });
  }

  deleteIndividualRole(partyId: string, roleId: string): Promise<void> {
    return this.request("DELETE", partyPath("individuals", "roles", "roleId"), { partyId, roleId });
  }

  listOrganisations(query?: OrganisationQuery): Promise<Organisation[]> {
    return this.request("GET", "/organisations", undefined, {
      query: { registeredIdentifier: query?.registeredIdentifier, identifier: query?.identifier },
    });
  }

  createOrganisation(organisation: Organisation): Promise<Organisation> {
    return this.request("POST", "/organisations", undefined, { body: organisation });
  }

  getOrganisation(partyId: string): Promise<Organisation> {
    return this.request("GET", partyPath("organisations"), { partyId });
  }

  updateOrganisation(partyId: string, organisation: Organisation): Promise<Organisation> {
    return this.request("PUT", partyPath("organisations"), { partyId }, { body: organisation });
  }

  deleteOrganisation(partyId: string): Promise<void> {
    return this.request("DELETE", partyPath("organisations"), { partyId });
  }

  listOrganisationAddresses(partyId: string): Promise<OrganisationAddress[]> {
    return this.request("GET", partyPath("organisations", "addresses"), { partyId });
  }

  createOrganisationAddress(partyId: string, address: OrganisationAddress): Promise<OrganisationAddress> {
    return this.request("POST", partyPath("organisations", "addresses"), { partyId }, { body: address });
  }

  getOrganisationAddress(partyId: string, addressId: string): Promise<OrganisationAddress> {
    return this.request("GET", partyPath("organisations", "addresses", "addressId"), { partyId, addressId });
  }

  updateOrganisationAddress(partyId: string, addressId: string, address: OrganisationAddress): Promise<OrganisationAddress> {
    return this.request("PUT", partyPath("organisations", "addresses", "addressId"), { partyId, addressId }, { body: address });
  }

  deleteOrganisationAddress(partyId: string, addressId: string): Promise<void> {
    return this.request("DELETE", partyPath("organisations", "addresses", "addressId"), { partyId, addressId });
  }

  listOrganisationBusinessNames(partyId: string): Promise<BusinessName[]> {
    return this.request("GET", partyPath("organisations", "business-names"), { partyId });
  }

  createOrganisationBusinessName(partyId: string, businessName: BusinessName): Promise<BusinessName> {
    return this.request("POST", partyPath("organisations", "business-names"), { partyId }, { body: businessName });
  }

  getOrganisationBusinessName(partyId: string, productId: string): Promise<BusinessName> {
    return this.request("GET", partyPath("organisations", "business-names", "productId"), { partyId, productId });
  }

  updateOrganisationBusinessName(partyId: string, productId: string, businessName: BusinessName): Promise<BusinessName> {
    return this.request("PUT", partyPath("organisations", "business-names", "productId"), { partyId, productId }, { body: businessName });
  }

  deleteOrganisationBusinessName(partyId: string, productId: string): Promise<void> {
    return this.request("DELETE", partyPath("organisations", "business-names", "productId"), { partyId, productId });
  }

  listOrganisationElectronicAddresses(partyId: string): Promise<ElectronicAddress[]> {
    return this.request("GET", partyPath("organisations", "electronic-addresses"), { partyId });
  }

  createOrganisationElectronicAddress(partyId: string, address: ElectronicAddress): Promise<ElectronicAddress> {
    return this.request("POST", partyPath("organisations", "electronic-addresses"), { partyId }, { body: address });
  }

  getOrganisationElectronicAddress(partyId: string, addressId: string): Promise<ElectronicAddress> {
    return this.request("GET", partyPath("organisations", "electronic-addresses", "addressId"), { partyId, addressId });
  }

  updateOrganisationElectronicAddress(partyId: string, addressId: string, address: ElectronicAddress): Promise<ElectronicAddress> {
    return this.request("PUT", partyPath("organisations", "electronic-addresses", "addressId"), { partyId, addressId }, { body: address });
  }

  deleteOrganisationElectronicAddress(partyId: string, addressId: string): Promise<void> {
    return this.request("DELETE", partyPath("organisations", "electronic-addresses", "addressId"), { partyId, addressId });
  }

  listOrganisationLicenses(partyId: string): Promise<License[]> {
    return this.request("GET", partyPath("organisations", "licenses"), { partyId });
  }

  createOrganisationLicense(partyId: string, license: License): Promise<License> {
    return this.request("POST", partyPath("organisations", "licenses"), { partyId }, { body: license });
  }

  getOrganisationLicense(partyId: string, productId: string): Promise<License> {
    return this.request("GET", partyPath("organisations", "licenses", "productId"), { partyId, productId });
  }

  updateOrganisationLicense(partyId: string, productId: string, license: License): Promise<License> {
    return this.request("PUT", partyPath("organisations", "licenses", "productId"), { partyId, productId }, { body: license });
  }

  deleteOrganisationLicense(partyId: string, productId: string): Promise<void> {
    return this.request("DELETE", partyPath("organisations", "licenses", "productId"), { partyId, productId });
  }

  listOrganisationRoles(partyId: string): Promise<PartyRole[]> {
    return this.request("GET", partyPath("organisations", "roles"), { partyId });
  }

  createOrganisationRole(partyId: string, role: PartyRole): Promise<PartyRole> {
    return this.request("POST", partyPath("organisations", "roles"), { partyId }, { body: role });
  }

  getOrganisationRole(partyId: string, roleId: string): Promise<PartyRole> {
    return this.request("GET", partyPath("organisations", "roles", "roleId"), { partyId, roleId });
  }

  updateOrganisationRole(partyId: string, roleId: string, role: PartyRole): Promise<PartyRole> {
    return this.request("PUT", partyPath("organisations", "roles", "roleId"), { partyId, roleId }, { body: role });
  }

  deleteOrganisationRole(partyId: string, roleId: string): Promise<void> {
    return this.request("DELETE", partyPath("organisations", "roles", "roleId"), { partyId, roleId });
  }
}

export function createClient(config: ClientConfig = {}): BusinessRegistriesClient {
  return new BusinessRegistriesClient(config);
}
