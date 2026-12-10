/**
 * Zero-dependency TypeScript SDK for the LetMC API v2 free tier
 * (`apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v2/tier1/{shortName}/area/areas", operationId: "AreaController_areas" },
  { method: "GET", path: "/v2/tier1/{shortName}/area/areas/{areaID}", operationId: "AreaController_area" },
  { method: "GET", path: "/v2/tier1/{shortName}/branch/branches", operationId: "BranchController_branches" },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/branch/branches/{branchID}",
    operationId: "BranchController_branch",
  },
  { method: "GET", path: "/v2/tier1/{shortName}/company", operationId: "CompanyController_GetCompany" },
  { method: "GET", path: "/v2/tier1/{shortName}/county/counties", operationId: "CountyController_counties" },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/county/counties/{countyID}",
    operationId: "CountyController_county",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/county/counties/{countyID}/branches",
    operationId: "CountyController_GetCountiesBranches",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/diary/allocations",
    operationId: "DiaryController_allocations",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/diary/allocations/{diaryAllocationID}",
    operationId: "DiaryController_allocation",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/diary/appointments",
    operationId: "DiaryController_appointments",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/diary/appointments/{diaryAppointmentID}",
    operationId: "DiaryController_appointment",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/diary/appointmenttypes",
    operationId: "DiaryController_appointmentTypes",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}",
    operationId: "DiaryController_appointmentType",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/lettings/advertised",
    operationId: "LettingsController_GetAdvertised",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/lettings/advertisedbetweendates",
    operationId: "LettingsController_GetAdvertisedBetweenDates",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/lettings/tenancies",
    operationId: "LettingsController_tenancies",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/lettings/tenancies/{tenancyID}",
    operationId: "LettingsController_tenancy",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/lettings/tenancies/{tenancyID}/brochure",
    operationId: "LettingsController_GetTenancyBrochure",
  },
  { method: "GET", path: "/v2/tier1/{shortName}/photo/photos", operationId: "PhotoController_photos" },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/photo/photos/{photoID}",
    operationId: "PhotoController_photo",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/photos/photo/{photoID}/download",
    operationId: "PhotoController_GetPhotoDownload",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/property/properties",
    operationId: "PropertyController_properties",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/property/properties/{propertyID}",
    operationId: "PropertyController_property",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/property/properties/{propertyID}/facilities",
    operationId: "PropertyController_GetPropertiesFacilities",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/property/properties/{propertyID}/photos",
    operationId: "PropertyController_GetPropertiesPhotos",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/property/properties/{propertyID}/rooms",
    operationId: "PropertyController_GetPropertiesRooms",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/property/properties/{propertyID}/tenancies",
    operationId: "PropertyController_GetPropertiesTenancies",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eer",
    operationId: "PropertyController_GetPropertyEERDownload",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eir",
    operationId: "PropertyController_GetPropertyEIRDownload",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/advertisedsales",
    operationId: "SalesController_GetAdvertisedSales",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/reports/eer/{salesInstructionID}",
    operationId: "SalesController_GetEER",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/reports/eir/{salesInstructionID}",
    operationId: "SalesController_GetEIR",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/salesfeaturetypes",
    operationId: "SalesController_salesFeatureTypes",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}",
    operationId: "SalesController_salesFeatureType",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/salesinstructions",
    operationId: "SalesController_salesInstructions",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}",
    operationId: "SalesController_salesInstruction",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/features",
    operationId: "SalesController_GetSalesInstructionsFeatures",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans",
    operationId: "SalesController_GetSalesInstructionsFloorPlans",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/photos",
    operationId: "SalesController_GetSalesInstructionsPhotos",
  },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms",
    operationId: "SalesController_GetSalesInstructionsRooms",
  },
  { method: "GET", path: "/v2/tier1/{shortName}/staff/staff", operationId: "StaffController_staff" },
  {
    method: "GET",
    path: "/v2/tier1/{shortName}/staff/staff/{applicationStaffID}",
    operationId: "StaffController_applicationStaff",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Holds results from a paged query. */
export interface PagedResults<T> {
  Count?: number;
  Data?: T[];
}

/** Information about a company. */
export interface CompanyModel {
  CompanyName?: string;
  CompanyRegistration?: string;
  ETag?: string;
  MarketingCompanyName?: string;
  OID?: string;
  ShortName?: string;
}

/** A property area. */
export interface AreaModel {
  Branch?: string;
  ETag?: string;
  Name?: string;
  OID?: string;
  ShowOnSites?: boolean;
}

/** A single branch of a client. */
export interface BranchModel {
  Address1?: string;
  Address2?: string;
  Address3?: string;
  Address4?: string;
  CompanyName?: string;
  County?: string;
  EMailAddress?: string;
  ETag?: string;
  FaxPhone?: string;
  LandPhone?: string;
  Name?: string;
  OID?: string;
  Postcode?: string;
  WebAddress?: string;
}

/** A single property county. */
export interface CountyModel {
  ETag?: string;
  Name?: string;
  OID?: string;
}

/** A diary allocation. */
export interface DiaryAllocationModel {
  AppointmentType?: string;
  ETag?: string;
  End?: string;
  OID?: string;
  Staff?: string;
  Start?: string;
}

/** A single diary appointment. */
export interface DiaryAppointmentModel {
  AppointmentType?: string;
  Cancelled?: boolean;
  Comment?: string;
  CreatedAt?: string;
  CreatedBy?: string;
  ETag?: string;
  End?: string;
  OID?: string;
  RemindAt?: string;
  RemindBefore?: string;
  Staff?: string;
  Start?: string;
  Subject?: string;
}

/** A diary appointment type. */
export interface DiaryAppointmentTypeModel {
  ETag?: string;
  Name?: string;
  OID?: string;
  SystemType?: string;
}

/** A photo linked to a property structure. */
export interface PhotoModel {
  ETag?: string;
  FileName?: string;
  InspectionItem?: string;
  InterimInspection?: string;
  InventoryItem?: string;
  Name?: string;
  OID?: string;
  PhotoNumber?: number;
  PhotoType?: string;
  Property?: string;
  Room?: string;
}

/** A single tenancy on a property structure. */
export interface TenancyModel {
  AdvertiseFrom?: string;
  Area?: string;
  BondRequired?: number;
  Branch?: string;
  ETag?: string;
  Furnished?: string;
  GlobalReference?: string;
  IsShareProperty?: boolean;
  IsStudentProperty?: boolean;
  IsTenancyAdvertised?: boolean;
  IsTenancyProposed?: boolean;
  MaximumTenants?: number;
  MinimumTenants?: number;
  OID?: string;
  RentAdvertised?: number;
  RentRecurrence?: number;
  RentSchedule?: string;
  TenancyProperty?: string;
  TenantSystemTypes?: string[];
  TermMaximum?: number;
  TermMinimum?: number;
  TermStart?: string;
  UtilityCouncilTax?: string;
  UtilityElectricity?: string;
  UtilityGas?: string;
  UtilityTelephone?: string;
  UtilityWater?: string;
}

/** A block, property or room. */
export interface PropertyModel {
  Area?: string;
  Branch?: string;
  Description?: string;
  ETag?: string;
  FullAddress?: string;
  GlobalReference?: string;
  MainPhoto?: string;
  ManagedByStaff?: string;
  OID?: string;
  PropertySource?: string;
  PropertyType?: string;
  RoomName?: string;
  VideoURL?: string;
}

/** A single room property structure. */
export interface PropertyRoomModel {
  Area?: string;
  Branch?: string;
  Description?: string;
  ETag?: string;
  FullAddress?: string;
  GlobalReference?: string;
  HeightCentimeters?: number;
  HeightMeters?: number;
  LengthCentimeters?: number;
  LengthMeters?: number;
  MainPhoto?: string;
  ManagedByStaff?: string;
  OID?: string;
  PropertySource?: string;
  RoomFloor?: string;
  RoomName?: string;
  WidthCentiMeters?: number;
  WidthMeters?: number;
}

/** A property facility. */
export interface PropertyFacilityModel {
  ETag?: string;
  Name?: string;
  OID?: string;
}

/** A sales feature. */
export interface SalesFeatureModel {
  Comment?: string;
  ETag?: string;
  OID?: string;
  Type?: string;
}

/** A sales feature type. */
export interface SalesFeatureTypeModel {
  ETag?: string;
  Name?: string;
  OID?: string;
}

/** A sales instruction. */
export interface SalesInstructionModel {
  Address1?: string;
  Address2?: string;
  Address3?: string;
  Address4?: string;
  AddressNumber?: string;
  Area?: string;
  Bathrooms?: number;
  BathroomsEnsuite?: number;
  Bedrooms?: number;
  ContractType?: string;
  Country?: string;
  Description?: string;
  DevelopmentOpp?: boolean;
  Directions?: string;
  EPCCurrentEER?: number;
  EPCCurrentEI?: number;
  EPCPotentialEER?: number;
  EPCPotentialEI?: number;
  ETag?: string;
  HasElectricitySupply?: boolean;
  HasGasSupply?: boolean;
  HasWaterMeter?: boolean;
  InvestmentOpp?: boolean;
  Kitchens?: number;
  OID?: string;
  OutsideSpaceBalcony?: boolean;
  OutsideSpaceCommunalGarden?: boolean;
  OutsideSpaceConservatory?: boolean;
  OutsideSpaceGarden?: boolean;
  OutsideSpaceLargeGarden?: boolean;
  OutsideSpacePatio?: boolean;
  OutsideSpaceRoofTerrace?: boolean;
  OutsideSpaceSouthFacingGarden?: boolean;
  ParkingAllocated?: boolean;
  ParkingCarport?: boolean;
  ParkingDoubleGarage?: boolean;
  ParkingGarage?: boolean;
  ParkingOffRoad?: boolean;
  ParkingOnRoad?: boolean;
  ParkingPermit?: boolean;
  ParkingSecureGated?: boolean;
  ParkingTripleGarage?: boolean;
  Postcode?: string;
  Price?: number;
  PropertyOwnableType?: string;
  ReceptionRooms?: number;
  State?: string;
  Tenure?: string;
  VideoURL?: string;
}

/** A member of staff. */
export interface ApplicationStaffModel {
  ETag?: string;
  Forename?: string;
  GlobalReference?: string;
  IsEnabled?: boolean;
  ManagedBy?: string;
  Middlename?: string;
  OID?: string;
  Surname?: string;
  Title?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** The client short-name substituted into every `{shortName}` path parameter. */
  shortName?: string;
  /** API key sent in the `ApiKey` header. */
  apiKey?: string;
  /** Basic authentication credentials (`Authorization: Basic ...`). */
  basicAuth?: { username: string; password: string };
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://live-api.letmc.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodeBasic(username: string, password: string): string {
  const raw = `${username}:${password}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * Typed client for the LetMC API v2 free tier.
 *
 * @example
 * const client = new OrchidClient({ shortName: "mycompany", apiKey: process.env.API_KEY });
 * const company = await client.getCompany();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly shortName: string;
  private readonly apiKey: string | undefined;
  private readonly basicAuth: { username: string; password: string } | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.shortName = options.shortName ?? "";
    this.apiKey = options.apiKey;
    this.basicAuth = options.basicAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, filling path parameters. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    let resolved = path;
    for (const [key, value] of Object.entries(pathParams)) {
      resolved = resolved.split(`{${key}}`).join(encodeURIComponent(value));
    }
    if (resolved.includes("{")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** The client short-name used for `{shortName}` path parameters. */
  get clientShortName(): string {
    return this.shortName;
  }

  /** `GET /v2/tier1/{shortName}/area/areas` */
  async getAreas(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<AreaModel>> {
    return this.request<PagedResults<AreaModel>>(
      "/v2/tier1/{shortName}/area/areas",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/area/areas/{areaID}` */
  async getArea(areaID: string, options: RequestOptions = {}): Promise<AreaModel> {
    return this.request<AreaModel>("/v2/tier1/{shortName}/area/areas/{areaID}", {}, { areaID }, options);
  }

  /** `GET /v2/tier1/{shortName}/branch/branches` */
  async getBranches(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<BranchModel>> {
    return this.request<PagedResults<BranchModel>>(
      "/v2/tier1/{shortName}/branch/branches",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/branch/branches/{branchID}` */
  async getBranch(branchID: string, options: RequestOptions = {}): Promise<BranchModel> {
    return this.request<BranchModel>("/v2/tier1/{shortName}/branch/branches/{branchID}", {}, { branchID }, options);
  }

  /** `GET /v2/tier1/{shortName}/company` */
  async getCompany(options: RequestOptions = {}): Promise<CompanyModel> {
    return this.request<CompanyModel>("/v2/tier1/{shortName}/company", {}, {}, options);
  }

  /** `GET /v2/tier1/{shortName}/county/counties` */
  async getCounties(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<CountyModel>> {
    return this.request<PagedResults<CountyModel>>(
      "/v2/tier1/{shortName}/county/counties",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/county/counties/{countyID}` */
  async getCounty(countyID: string, options: RequestOptions = {}): Promise<CountyModel> {
    return this.request<CountyModel>("/v2/tier1/{shortName}/county/counties/{countyID}", {}, { countyID }, options);
  }

  /** `GET /v2/tier1/{shortName}/county/counties/{countyID}/branches` */
  async getCountyBranches(
    countyID: string,
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<BranchModel>> {
    return this.request<PagedResults<BranchModel>>(
      "/v2/tier1/{shortName}/county/counties/{countyID}/branches",
      { offset: params.offset, count: params.count },
      { countyID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/diary/allocations` */
  async getDiaryAllocations(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<DiaryAllocationModel>> {
    return this.request<PagedResults<DiaryAllocationModel>>(
      "/v2/tier1/{shortName}/diary/allocations",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/diary/allocations/{diaryAllocationID}` */
  async getDiaryAllocation(diaryAllocationID: string, options: RequestOptions = {}): Promise<DiaryAllocationModel> {
    return this.request<DiaryAllocationModel>(
      "/v2/tier1/{shortName}/diary/allocations/{diaryAllocationID}",
      {},
      { diaryAllocationID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/diary/appointments` */
  async getDiaryAppointments(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<DiaryAppointmentModel>> {
    return this.request<PagedResults<DiaryAppointmentModel>>(
      "/v2/tier1/{shortName}/diary/appointments",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/diary/appointments/{diaryAppointmentID}` */
  async getDiaryAppointment(diaryAppointmentID: string, options: RequestOptions = {}): Promise<DiaryAppointmentModel> {
    return this.request<DiaryAppointmentModel>(
      "/v2/tier1/{shortName}/diary/appointments/{diaryAppointmentID}",
      {},
      { diaryAppointmentID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/diary/appointmenttypes` */
  async getDiaryAppointmentTypes(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<DiaryAppointmentTypeModel>> {
    return this.request<PagedResults<DiaryAppointmentTypeModel>>(
      "/v2/tier1/{shortName}/diary/appointmenttypes",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}` */
  async getDiaryAppointmentType(
    diaryAppointmentTypeID: string,
    options: RequestOptions = {}
  ): Promise<DiaryAppointmentTypeModel> {
    return this.request<DiaryAppointmentTypeModel>(
      "/v2/tier1/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}",
      {},
      { diaryAppointmentTypeID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/lettings/advertised` */
  async getAdvertisedTenancies(
    params: AdvertisedTenancyParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<TenancyModel>> {
    return this.request<PagedResults<TenancyModel>>(
      "/v2/tier1/{shortName}/lettings/advertised",
      {
        branchID: params.branchID,
        offset: params.offset,
        count: params.count,
        areaID: params.areaID,
        rentMinimum: params.rentMinimum,
        rentMaximum: params.rentMaximum,
        maximumTenants: params.maximumTenants,
        wantSharedProperties: params.wantSharedProperties,
        wantStudentProperties: params.wantStudentProperties,
      },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/lettings/advertisedbetweendates` */
  async getAdvertisedTenanciesBetweenDates(
    params: AdvertisedTenancyBetweenDatesParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<TenancyModel>> {
    return this.request<PagedResults<TenancyModel>>(
      "/v2/tier1/{shortName}/lettings/advertisedbetweendates",
      {
        branchID: params.branchID,
        offset: params.offset,
        count: params.count,
        rangeStartDate: params.rangeStartDate,
        rangeEndDate: params.rangeEndDate,
        areaID: params.areaID,
        rentMinimum: params.rentMinimum,
        rentMaximum: params.rentMaximum,
        maximumTenants: params.maximumTenants,
        wantSharedProperties: params.wantSharedProperties,
        wantStudentProperties: params.wantStudentProperties,
      },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/lettings/tenancies` */
  async getTenancies(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<TenancyModel>> {
    return this.request<PagedResults<TenancyModel>>(
      "/v2/tier1/{shortName}/lettings/tenancies",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/lettings/tenancies/{tenancyID}` */
  async getTenancy(tenancyID: string, options: RequestOptions = {}): Promise<TenancyModel> {
    return this.request<TenancyModel>(
      "/v2/tier1/{shortName}/lettings/tenancies/{tenancyID}",
      {},
      { tenancyID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/lettings/tenancies/{tenancyID}/brochure` */
  async getTenancyBrochure(tenancyID: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "/v2/tier1/{shortName}/lettings/tenancies/{tenancyID}/brochure",
      {},
      { tenancyID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/photo/photos` */
  async getPhotos(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<PhotoModel>> {
    return this.request<PagedResults<PhotoModel>>(
      "/v2/tier1/{shortName}/photo/photos",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/photo/photos/{photoID}` */
  async getPhoto(photoID: string, options: RequestOptions = {}): Promise<PhotoModel> {
    return this.request<PhotoModel>("/v2/tier1/{shortName}/photo/photos/{photoID}", {}, { photoID }, options);
  }

  /** `GET /v2/tier1/{shortName}/photos/photo/{photoID}/download` */
  async downloadPhoto(
    photoID: string,
    params: { width?: number; height?: number } = {},
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "/v2/tier1/{shortName}/photos/photo/{photoID}/download",
      { width: params.width, height: params.height },
      { photoID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/property/properties` */
  async getProperties(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<PropertyModel>> {
    return this.request<PagedResults<PropertyModel>>(
      "/v2/tier1/{shortName}/property/properties",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/property/properties/{propertyID}` */
  async getProperty(propertyID: string, options: RequestOptions = {}): Promise<PropertyModel> {
    return this.request<PropertyModel>(
      "/v2/tier1/{shortName}/property/properties/{propertyID}",
      {},
      { propertyID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/property/properties/{propertyID}/facilities` */
  async getPropertyFacilities(
    propertyID: string,
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<PropertyFacilityModel>> {
    return this.request<PagedResults<PropertyFacilityModel>>(
      "/v2/tier1/{shortName}/property/properties/{propertyID}/facilities",
      { offset: params.offset, count: params.count },
      { propertyID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/property/properties/{propertyID}/photos` */
  async getPropertyPhotos(
    propertyID: string,
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<PhotoModel>> {
    return this.request<PagedResults<PhotoModel>>(
      "/v2/tier1/{shortName}/property/properties/{propertyID}/photos",
      { offset: params.offset, count: params.count },
      { propertyID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/property/properties/{propertyID}/rooms` */
  async getPropertyRooms(
    propertyID: string,
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<PropertyRoomModel>> {
    return this.request<PagedResults<PropertyRoomModel>>(
      "/v2/tier1/{shortName}/property/properties/{propertyID}/rooms",
      { offset: params.offset, count: params.count },
      { propertyID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/property/properties/{propertyID}/tenancies` */
  async getPropertyTenancies(
    propertyID: string,
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<TenancyModel>> {
    return this.request<PagedResults<TenancyModel>>(
      "/v2/tier1/{shortName}/property/properties/{propertyID}/tenancies",
      { offset: params.offset, count: params.count },
      { propertyID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eer` */
  async downloadPropertyEer(propertyStructureID: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "/v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eer",
      {},
      { propertyStructureID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eir` */
  async downloadPropertyEir(propertyStructureID: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "/v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eir",
      {},
      { propertyStructureID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/advertisedsales` */
  async getAdvertisedSales(
    params: AdvertisedSalesParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<SalesInstructionModel>> {
    return this.request<PagedResults<SalesInstructionModel>>(
      "/v2/tier1/{shortName}/sales/advertisedsales",
      {
        branchID: params.branchID,
        offset: params.offset,
        count: params.count,
        onlyDevelopement: params.onlyDevelopement,
        onlyInvestements: params.onlyInvestements,
        minimumPrice: params.minimumPrice,
        maximumPrice: params.maximumPrice,
        minimumBeds: params.minimumBeds,
        minimumBathrooms: params.minimumBathrooms,
        minimumEnsuites: params.minimumEnsuites,
        minimumToilets: params.minimumToilets,
        minimumReception: params.minimumReception,
      },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/reports/eer/{salesInstructionID}` */
  async downloadSalesEer(salesInstructionID: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "/v2/tier1/{shortName}/sales/reports/eer/{salesInstructionID}",
      {},
      { salesInstructionID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/reports/eir/{salesInstructionID}` */
  async downloadSalesEir(salesInstructionID: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "/v2/tier1/{shortName}/sales/reports/eir/{salesInstructionID}",
      {},
      { salesInstructionID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/salesfeaturetypes` */
  async getSalesFeatureTypes(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<SalesFeatureTypeModel>> {
    return this.request<PagedResults<SalesFeatureTypeModel>>(
      "/v2/tier1/{shortName}/sales/salesfeaturetypes",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}` */
  async getSalesFeatureType(salesFeatureTypeID: string, options: RequestOptions = {}): Promise<SalesFeatureTypeModel> {
    return this.request<SalesFeatureTypeModel>(
      "/v2/tier1/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}",
      {},
      { salesFeatureTypeID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions` */
  async getSalesInstructions(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<SalesInstructionModel>> {
    return this.request<PagedResults<SalesInstructionModel>>(
      "/v2/tier1/{shortName}/sales/salesinstructions",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}` */
  async getSalesInstruction(salesInstructionID: string, options: RequestOptions = {}): Promise<SalesInstructionModel> {
    return this.request<SalesInstructionModel>(
      "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}",
      {},
      { salesInstructionID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/features` */
  async getSalesInstructionFeatures(
    salesInstructionID: string,
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<SalesFeatureModel>> {
    return this.request<PagedResults<SalesFeatureModel>>(
      "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/features",
      { offset: params.offset, count: params.count },
      { salesInstructionID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans` */
  async getSalesInstructionFloorPlans(
    salesInstructionID: string,
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<PhotoModel>> {
    return this.request<PagedResults<PhotoModel>>(
      "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans",
      { offset: params.offset, count: params.count },
      { salesInstructionID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/photos` */
  async getSalesInstructionPhotos(
    salesInstructionID: string,
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<PhotoModel>> {
    return this.request<PagedResults<PhotoModel>>(
      "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/photos",
      { offset: params.offset, count: params.count },
      { salesInstructionID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms` */
  async getSalesInstructionRooms(
    salesInstructionID: string,
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<PropertyRoomModel>> {
    return this.request<PagedResults<PropertyRoomModel>>(
      "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms",
      { offset: params.offset, count: params.count },
      { salesInstructionID },
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/staff/staff` */
  async getStaff(
    params: { offset: number; count: number },
    options: RequestOptions = {}
  ): Promise<PagedResults<ApplicationStaffModel>> {
    return this.request<PagedResults<ApplicationStaffModel>>(
      "/v2/tier1/{shortName}/staff/staff",
      { offset: params.offset, count: params.count },
      {},
      options
    );
  }

  /** `GET /v2/tier1/{shortName}/staff/staff/{applicationStaffID}` */
  async getApplicationStaff(applicationStaffID: string, options: RequestOptions = {}): Promise<ApplicationStaffModel> {
    return this.request<ApplicationStaffModel>(
      "/v2/tier1/{shortName}/staff/staff/{applicationStaffID}",
      {},
      { applicationStaffID },
      options
    );
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue>,
    pathParams: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const resolvedPathParams: Record<string, string> = { shortName: this.shortName, ...pathParams };
    const url = this.buildUrl(path, resolvedPathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("ApiKey", sanitizeHeaderValue(this.apiKey));
        }
        if (this.basicAuth !== undefined) {
          headers.set("Authorization", encodeBasic(this.basicAuth.username, this.basicAuth.password));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Search criteria for advertised tenancies. */
export interface AdvertisedTenancyParams {
  branchID: string;
  offset: number;
  count: number;
  areaID?: string;
  rentMinimum?: number;
  rentMaximum?: number;
  maximumTenants?: number;
  wantSharedProperties?: boolean;
  wantStudentProperties?: boolean;
}

/** Search criteria for advertised tenancies between two dates. */
export interface AdvertisedTenancyBetweenDatesParams extends AdvertisedTenancyParams {
  rangeStartDate: string;
  rangeEndDate: string;
}

/** Search criteria for advertised sales instructions. */
export interface AdvertisedSalesParams {
  branchID: string;
  offset: number;
  count: number;
  onlyDevelopement: boolean;
  onlyInvestements: boolean;
  minimumPrice?: number;
  maximumPrice?: number;
  minimumBeds?: number;
  minimumBathrooms?: number;
  minimumEnsuites?: number;
  minimumToilets?: number;
  minimumReception?: number;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
