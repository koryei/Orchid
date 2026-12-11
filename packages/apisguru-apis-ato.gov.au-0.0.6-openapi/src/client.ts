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

export type PartyKind = "individuals" | "organisations";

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
const PLACEHOLDER = /\{(\w+)\}/g;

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
  const resolved = pathTemplate.replace(PLACEHOLDER, (_match, key: string) => {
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

/** `METHOD;path;operationId` per line, parsed once into the route table below. */
const ROUTES: readonly (readonly [HttpMethod, string, string])[] = `
GET;/business-names;listBusinessNames
GET;/classifications/address-types;listAddressTypes
GET;/classifications/business-name-lifecycle-states;listBusinessNameLifecycleStates
GET;/classifications/electronic-address-types;listElectronicAddressTypes
GET;/classifications/genders;listGenders
GET;/classifications/legal-entity-types;listLegalEntityTypes
GET;/classifications/license-lifecycle-states;listLicenseLifecycleStates
GET;/classifications/license-types;listLicenseTypes
GET;/classifications/name-directions;listNameDirections
GET;/classifications/name-prefixes;listNamePrefixes
GET;/classifications/name-types;listNameTypes
GET;/classifications/registered-identifier-types;listRegisteredIdentifierTypes
GET;/classifications/roles;listRoleTypes
GET;/individuals;listIndividuals
POST;/individuals;createIndividual
DELETE;/individuals/{partyId};deleteIndividual
GET;/individuals/{partyId};getIndividual
PUT;/individuals/{partyId};updateIndividual
GET;/individuals/{partyId}/addresses;listIndividualAddresses
POST;/individuals/{partyId}/addresses;createIndividualAddress
DELETE;/individuals/{partyId}/addresses/{addressId};deleteIndividualAddress
GET;/individuals/{partyId}/addresses/{addressId};getIndividualAddress
PUT;/individuals/{partyId}/addresses/{addressId};updateIndividualAddress
GET;/individuals/{partyId}/business-names;listIndividualBusinessNames
POST;/individuals/{partyId}/business-names;createIndividualBusinessName
DELETE;/individuals/{partyId}/business-names/{productId};deleteIndividualBusinessName
GET;/individuals/{partyId}/business-names/{productId};getIndividualBusinessName
PUT;/individuals/{partyId}/business-names/{productId};updateIndividualBusinessName
GET;/individuals/{partyId}/electronic-addresses;listIndividualElectronicAddresses
POST;/individuals/{partyId}/electronic-addresses;createIndividualElectronicAddress
DELETE;/individuals/{partyId}/electronic-addresses/{addressId};deleteIndividualElectronicAddress
GET;/individuals/{partyId}/electronic-addresses/{addressId};getIndividualElectronicAddress
PUT;/individuals/{partyId}/electronic-addresses/{addressId};updateIndividualElectronicAddress
GET;/individuals/{partyId}/licenses;listIndividualLicenses
POST;/individuals/{partyId}/licenses;createIndividualLicense
DELETE;/individuals/{partyId}/licenses/{productId};deleteIndividualLicense
GET;/individuals/{partyId}/licenses/{productId};getIndividualLicense
PUT;/individuals/{partyId}/licenses/{productId};updateIndividualLicense
GET;/individuals/{partyId}/roles;listIndividualRoles
POST;/individuals/{partyId}/roles;createIndividualRole
DELETE;/individuals/{partyId}/roles/{roleId};deleteIndividualRole
GET;/individuals/{partyId}/roles/{roleId};getIndividualRole
PUT;/individuals/{partyId}/roles/{roleId};updateIndividualRole
GET;/licenses;listLicenses
GET;/organisations;listOrganisations
POST;/organisations;createOrganisation
DELETE;/organisations/{partyId};deleteOrganisation
GET;/organisations/{partyId};getOrganisation
PUT;/organisations/{partyId};updateOrganisation
GET;/organisations/{partyId}/addresses;listOrganisationAddresses
POST;/organisations/{partyId}/addresses;createOrganisationAddress
DELETE;/organisations/{partyId}/addresses/{addressId};deleteOrganisationAddress
GET;/organisations/{partyId}/addresses/{addressId};getOrganisationAddress
PUT;/organisations/{partyId}/addresses/{addressId};updateOrganisationAddress
GET;/organisations/{partyId}/business-names;listOrganisationBusinessNames
POST;/organisations/{partyId}/business-names;createOrganisationBusinessName
DELETE;/organisations/{partyId}/business-names/{productId};deleteOrganisationBusinessName
GET;/organisations/{partyId}/business-names/{productId};getOrganisationBusinessName
PUT;/organisations/{partyId}/business-names/{productId};updateOrganisationBusinessName
GET;/organisations/{partyId}/electronic-addresses;listOrganisationElectronicAddresses
POST;/organisations/{partyId}/electronic-addresses;createOrganisationElectronicAddress
DELETE;/organisations/{partyId}/electronic-addresses/{addressId};deleteOrganisationElectronicAddress
GET;/organisations/{partyId}/electronic-addresses/{addressId};getOrganisationElectronicAddress
PUT;/organisations/{partyId}/electronic-addresses/{addressId};updateOrganisationElectronicAddress
GET;/organisations/{partyId}/licenses;listOrganisationLicenses
POST;/organisations/{partyId}/licenses;createOrganisationLicense
DELETE;/organisations/{partyId}/licenses/{productId};deleteOrganisationLicense
GET;/organisations/{partyId}/licenses/{productId};getOrganisationLicense
PUT;/organisations/{partyId}/licenses/{productId};updateOrganisationLicense
GET;/organisations/{partyId}/roles;listOrganisationRoles
POST;/organisations/{partyId}/roles;createOrganisationRole
DELETE;/organisations/{partyId}/roles/{roleId};deleteOrganisationRole
GET;/organisations/{partyId}/roles/{roleId};getOrganisationRole
PUT;/organisations/{partyId}/roles/{roleId};updateOrganisationRole
`
  .trim()
  .split("\n")
  .map((line) => line.split(";") as unknown as readonly [HttpMethod, string, string]);

export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Typed surface of the SDK; implemented at runtime from {@link ROUTES}. */
export interface BusinessRegistriesClient {
  listBusinessNames(): Promise<BusinessName[]>;
  listLicenses(): Promise<License[]>;
  listAddressTypes(): Promise<AddressType[]>;
  listBusinessNameLifecycleStates(): Promise<BusinessNameLifecycleState[]>;
  listElectronicAddressTypes(): Promise<ElectronicAddressType[]>;
  listGenders(): Promise<Gender[]>;
  listLegalEntityTypes(): Promise<LegalEntityType[]>;
  listLicenseLifecycleStates(): Promise<LicenseLifecycleState[]>;
  listLicenseTypes(): Promise<LicenseType[]>;
  listNameDirections(): Promise<NameDirection[]>;
  listNamePrefixes(): Promise<NamePrefix[]>;
  listNameTypes(): Promise<NameType[]>;
  listRegisteredIdentifierTypes(): Promise<RegisteredIdentifierType[]>;
  listRoleTypes(): Promise<Role[]>;
  listIndividuals(query?: IndividualQuery): Promise<Individual[]>;
  createIndividual(individual: Individual): Promise<Individual>;
  getIndividual(partyId: string): Promise<Individual>;
  updateIndividual(partyId: string, individual: Individual): Promise<Individual>;
  deleteIndividual(partyId: string): Promise<void>;
  listIndividualAddresses(partyId: string): Promise<IndividualAddress[]>;
  createIndividualAddress(partyId: string, address: IndividualAddress): Promise<IndividualAddress>;
  getIndividualAddress(partyId: string, addressId: string): Promise<IndividualAddress>;
  updateIndividualAddress(partyId: string, addressId: string, address: IndividualAddress): Promise<IndividualAddress>;
  deleteIndividualAddress(partyId: string, addressId: string): Promise<void>;
  listIndividualBusinessNames(partyId: string): Promise<BusinessName[]>;
  createIndividualBusinessName(partyId: string, businessName: BusinessName): Promise<BusinessName>;
  getIndividualBusinessName(partyId: string, productId: string): Promise<BusinessName>;
  updateIndividualBusinessName(partyId: string, productId: string, businessName: BusinessName): Promise<BusinessName>;
  deleteIndividualBusinessName(partyId: string, productId: string): Promise<void>;
  listIndividualElectronicAddresses(partyId: string): Promise<ElectronicAddress[]>;
  createIndividualElectronicAddress(partyId: string, address: ElectronicAddress): Promise<ElectronicAddress>;
  getIndividualElectronicAddress(partyId: string, addressId: string): Promise<ElectronicAddress>;
  updateIndividualElectronicAddress(partyId: string, addressId: string, address: ElectronicAddress): Promise<ElectronicAddress>;
  deleteIndividualElectronicAddress(partyId: string, addressId: string): Promise<void>;
  listIndividualLicenses(partyId: string): Promise<License[]>;
  createIndividualLicense(partyId: string, license: License): Promise<License>;
  getIndividualLicense(partyId: string, productId: string): Promise<License>;
  updateIndividualLicense(partyId: string, productId: string, license: License): Promise<License>;
  deleteIndividualLicense(partyId: string, productId: string): Promise<void>;
  listIndividualRoles(partyId: string): Promise<PartyRole[]>;
  createIndividualRole(partyId: string, role: PartyRole): Promise<PartyRole>;
  getIndividualRole(partyId: string, roleId: string): Promise<PartyRole>;
  updateIndividualRole(partyId: string, roleId: string, role: PartyRole): Promise<PartyRole>;
  deleteIndividualRole(partyId: string, roleId: string): Promise<void>;
  listOrganisations(query?: OrganisationQuery): Promise<Organisation[]>;
  createOrganisation(organisation: Organisation): Promise<Organisation>;
  getOrganisation(partyId: string): Promise<Organisation>;
  updateOrganisation(partyId: string, organisation: Organisation): Promise<Organisation>;
  deleteOrganisation(partyId: string): Promise<void>;
  listOrganisationAddresses(partyId: string): Promise<OrganisationAddress[]>;
  createOrganisationAddress(partyId: string, address: OrganisationAddress): Promise<OrganisationAddress>;
  getOrganisationAddress(partyId: string, addressId: string): Promise<OrganisationAddress>;
  updateOrganisationAddress(partyId: string, addressId: string, address: OrganisationAddress): Promise<OrganisationAddress>;
  deleteOrganisationAddress(partyId: string, addressId: string): Promise<void>;
  listOrganisationBusinessNames(partyId: string): Promise<BusinessName[]>;
  createOrganisationBusinessName(partyId: string, businessName: BusinessName): Promise<BusinessName>;
  getOrganisationBusinessName(partyId: string, productId: string): Promise<BusinessName>;
  updateOrganisationBusinessName(partyId: string, productId: string, businessName: BusinessName): Promise<BusinessName>;
  deleteOrganisationBusinessName(partyId: string, productId: string): Promise<void>;
  listOrganisationElectronicAddresses(partyId: string): Promise<ElectronicAddress[]>;
  createOrganisationElectronicAddress(partyId: string, address: ElectronicAddress): Promise<ElectronicAddress>;
  getOrganisationElectronicAddress(partyId: string, addressId: string): Promise<ElectronicAddress>;
  updateOrganisationElectronicAddress(partyId: string, addressId: string, address: ElectronicAddress): Promise<ElectronicAddress>;
  deleteOrganisationElectronicAddress(partyId: string, addressId: string): Promise<void>;
  listOrganisationLicenses(partyId: string): Promise<License[]>;
  createOrganisationLicense(partyId: string, license: License): Promise<License>;
  getOrganisationLicense(partyId: string, productId: string): Promise<License>;
  updateOrganisationLicense(partyId: string, productId: string, license: License): Promise<License>;
  deleteOrganisationLicense(partyId: string, productId: string): Promise<void>;
  listOrganisationRoles(partyId: string): Promise<PartyRole[]>;
  createOrganisationRole(partyId: string, role: PartyRole): Promise<PartyRole>;
  getOrganisationRole(partyId: string, roleId: string): Promise<PartyRole>;
  updateOrganisationRole(partyId: string, roleId: string, role: PartyRole): Promise<PartyRole>;
  deleteOrganisationRole(partyId: string, roleId: string): Promise<void>;
}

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

  /** Dispatches a generated route method: positional path params, then query or body. */
  call(method: HttpMethod, pathTemplate: string, args: readonly unknown[]): Promise<unknown> {
    const names: string[] = [];
    for (const match of pathTemplate.matchAll(PLACEHOLDER)) names.push(match[1] ?? "");
    const pathParams: { [key: string]: string } = {};
    names.forEach((name, index) => {
      pathParams[name] = args[index] as string;
    });
    const extra = args[names.length];
    if (extra === undefined) return this.send(method, pathTemplate, pathParams);
    return this.send(method, pathTemplate, pathParams, method === "GET" ? { query: extra as QueryParams } : { body: extra });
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
}

const prototype = BusinessRegistriesClient.prototype as unknown as {
  [operationId: string]: (this: BusinessRegistriesClient, ...args: unknown[]) => Promise<unknown>;
};

for (const [method, path, operationId] of ROUTES) {
  prototype[operationId] = function (this: BusinessRegistriesClient, ...args: unknown[]): Promise<unknown> {
    return this.call(method, path, args);
  };
}

export function createClient(config: ClientConfig = {}): BusinessRegistriesClient {
  return new BusinessRegistriesClient(config);
}
