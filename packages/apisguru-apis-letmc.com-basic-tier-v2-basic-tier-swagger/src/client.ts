/**
 * Zero-dependency TypeScript SDK for the LetMC Api V2, Basic (Tier 2)
 * (`apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Untrusted input (path parameters, query keys and values, headers, JSON
 * bodies) is validated by the hardening helpers in `./guard` before it can
 * reach the network, so traversal, header injection, prototype pollution and
 * oversized payloads are refused instead of forwarded.
 */
import { UNSAFE_KEYS, headerName, headerValue, pathSegment, plain, redact } from "./guard";
import { sessionFetch } from "./session";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Shared path prefix of every operation in the OpenAPI document. */
const V = "/v2/tier2/{shortName}";

/** Compact route table: every OpenAPI path template exactly once. */
const R = {
  areas: `${V}/area/areas`,
  area: `${V}/area/areas/{areaID}`,
  branches: `${V}/branch/branches`,
  branch: `${V}/branch/branches/{branchID}`,
  company: `${V}/company`,
  counties: `${V}/county/counties`,
  county: `${V}/county/counties/{countyID}`,
  countyBranches: `${V}/county/counties/{countyID}/branches`,
  allocations: `${V}/diary/allocations`,
  allocation: `${V}/diary/allocations/{diaryAllocationID}`,
  appointments: `${V}/diary/appointments`,
  appointment: `${V}/diary/appointments/{diaryAppointmentID}`,
  appointmentTypes: `${V}/diary/appointmenttypes`,
  appointmentType: `${V}/diary/appointmenttypes/{diaryAppointmentTypeID}`,
  advertised: `${V}/lettings/advertised`,
  advertisedDates: `${V}/lettings/advertisedbetweendates`,
  tenancies: `${V}/lettings/tenancies`,
  tenancy: `${V}/lettings/tenancies/{tenancyID}`,
  tenancyBrochure: `${V}/lettings/tenancies/{tenancyID}/brochure`,
  photos: `${V}/photo/photos`,
  photo: `${V}/photo/photos/{photoID}`,
  photoDownload: `${V}/photos/photo/{photoID}/download`,
  properties: `${V}/property/properties`,
  property: `${V}/property/properties/{propertyID}`,
  propertyFacilities: `${V}/property/properties/{propertyID}/facilities`,
  propertyPhotos: `${V}/property/properties/{propertyID}/photos`,
  propertyRooms: `${V}/property/properties/{propertyID}/rooms`,
  propertyTenancies: `${V}/property/properties/{propertyID}/tenancies`,
  propertyEer: `${V}/property/structures/{propertyStructureID}/reports/eer`,
  propertyEir: `${V}/property/structures/{propertyStructureID}/reports/eir`,
  advertisedSales: `${V}/sales/advertisedsales`,
  salesEer: `${V}/sales/reports/eer/{salesInstructionID}`,
  salesEir: `${V}/sales/reports/eir/{salesInstructionID}`,
  salesFeatureTypes: `${V}/sales/salesfeaturetypes`,
  salesFeatureType: `${V}/sales/salesfeaturetypes/{salesFeatureTypeID}`,
  salesInstructions: `${V}/sales/salesinstructions`,
  salesInstruction: `${V}/sales/salesinstructions/{salesInstructionID}`,
  salesFeatures: `${V}/sales/salesinstructions/{salesInstructionID}/features`,
  salesFloorPlans: `${V}/sales/salesinstructions/{salesInstructionID}/floorplans`,
  salesPhotos: `${V}/sales/salesinstructions/{salesInstructionID}/photos`,
  salesRooms: `${V}/sales/salesinstructions/{salesInstructionID}/rooms`,
  staff: `${V}/staff/staff`,
  staffMember: `${V}/staff/staff/{applicationStaffID}`,
  bookings: `${V}/viewing/bookings`,
};

/** `[HTTP method, route key, operation id]` for 100% of the OpenAPI operations. */
const ROUTES: readonly (readonly [string, keyof typeof R, string])[] = [
  ["GET", "areas", "listAreas"],
  ["GET", "area", "getArea"],
  ["GET", "branches", "listBranches"],
  ["GET", "branch", "getBranch"],
  ["GET", "company", "getCompany"],
  ["GET", "counties", "listCounties"],
  ["GET", "county", "getCounty"],
  ["GET", "countyBranches", "getCountyBranches"],
  ["GET", "allocations", "listDiaryAllocations"],
  ["GET", "allocation", "getDiaryAllocation"],
  ["GET", "appointments", "listDiaryAppointments"],
  ["GET", "appointment", "getDiaryAppointment"],
  ["GET", "appointmentTypes", "listDiaryAppointmentTypes"],
  ["GET", "appointmentType", "getDiaryAppointmentType"],
  ["GET", "advertised", "getAdvertisedTenancies"],
  ["GET", "advertisedDates", "getAdvertisedTenanciesBetweenDates"],
  ["GET", "tenancies", "listTenancies"],
  ["GET", "tenancy", "getTenancy"],
  ["GET", "tenancyBrochure", "getTenancyBrochure"],
  ["GET", "photos", "listPhotos"],
  ["GET", "photo", "getPhoto"],
  ["GET", "photoDownload", "getPhotoDownload"],
  ["GET", "properties", "listProperties"],
  ["GET", "property", "getProperty"],
  ["GET", "propertyFacilities", "getPropertyFacilities"],
  ["GET", "propertyPhotos", "getPropertyPhotos"],
  ["GET", "propertyRooms", "getPropertyRooms"],
  ["GET", "propertyTenancies", "getPropertyTenancies"],
  ["GET", "propertyEer", "getPropertyEerReport"],
  ["GET", "propertyEir", "getPropertyEirReport"],
  ["GET", "advertisedSales", "getAdvertisedSales"],
  ["GET", "salesEer", "getSalesEerReport"],
  ["GET", "salesEir", "getSalesEirReport"],
  ["GET", "salesFeatureTypes", "listSalesFeatureTypes"],
  ["GET", "salesFeatureType", "getSalesFeatureType"],
  ["GET", "salesInstructions", "listSalesInstructions"],
  ["GET", "salesInstruction", "getSalesInstruction"],
  ["GET", "salesFeatures", "getSalesInstructionFeatures"],
  ["GET", "salesFloorPlans", "getSalesInstructionFloorPlans"],
  ["GET", "salesPhotos", "getSalesInstructionPhotos"],
  ["GET", "salesRooms", "getSalesInstructionRooms"],
  ["GET", "staff", "listStaff"],
  ["GET", "staffMember", "getStaffMember"],
  ["GET", "bookings", "getViewingBookings"],
  ["POST", "bookings", "makeViewingBooking"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, route, operationId]) => ({
  method,
  path: R[route],
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Offset/count paging accepted by every collection endpoint. */
export interface Paging {
  readonly offset: number;
  readonly count: number;
}

/** Paged envelope shared by every `*ModelResults` schema. */
export interface PagedResults<T> {
  readonly Count?: number;
  readonly Data?: readonly T[];
}

/** Raw payload returned by download endpoints. */
export interface DownloadResult {
  readonly contentType: string;
  readonly bytes: ArrayBuffer;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `ApiKey` header. */
  apiKey?: string;
  /** Basic-auth user name (requires `password`). */
  username?: string;
  /** Basic-auth password (requires `username`). */
  password?: string;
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
  /** Obtains a fresh access token after a 401 (single flight per client). */
  onUnauthorized?: () => string | undefined | Promise<string | undefined>;
  /** How many refreshes one request may trigger (default 1). */
  maxAuthRetries?: number;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Parameters shared by every collection endpoint. */
export interface CollectionParams extends Paging {
  readonly shortName: string;
}

/** Parameters for single-entity lookups. */
export interface EntityParams {
  readonly shortName: string;
}

/** Options accepted by every generated SDK method. */
export interface CallOptions extends RequestOptions {}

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

/** Longest single query value accepted (denial-of-service bound). */
const MAX_QUERY_VALUE = 1024;

/** Most repeated values accepted for one array query parameter. */
const MAX_QUERY_ITEMS = 64;

/** 429 plus the transient 502/503/504 gateway family. */
function retryable(status: number): boolean {
  return status === 429 || (status > 501 && status < 505);
}

/** Expand `{name}` placeholders and split the remaining parameters into the query. */
function fill(template: string, params: object): [string, Record<string, unknown>] {
  const entries = Object.entries(params);
  const used = new Set<string>();
  const path = template.replace(/\{(\w+)\}/g, (_placeholder, name: string) => {
    const value = entries.find(([key]) => key === name)?.[1];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    used.add(name);
    return pathSegment(name, value);
  });
  const query: Record<string, unknown> = {};
  for (const [key, value] of entries) {
    if (!used.has(key) && !UNSAFE_KEYS.has(key)) {
      query[key] = value;
    }
  }
  return [path, query];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function appendQuery(url: URL, key: string, value: unknown): void {
  if (value === undefined || value === null || value === "") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_QUERY_ITEMS) {
      throw new Error(`Too many values for query parameter "${key}"`);
    }
    for (const item of value) {
      appendQuery(url, key, item);
    }
    return;
  }
  if (value instanceof Date) {
    url.searchParams.append(key, value.toISOString());
    return;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    const text = String(value);
    if (text.length > MAX_QUERY_VALUE) {
      throw new Error(`Query parameter "${key}" is too long`);
    }
    url.searchParams.append(key, text);
  }
}

/** Search filters shared by the advertised lettings endpoints. */
export interface AdvertisedFilters extends EntityParams, Paging {
  readonly branchID: string;
  readonly areaID?: string;
  readonly rentMinimum?: number;
  readonly rentMaximum?: number;
  readonly maximumTenants?: number;
  readonly wantSharedProperties?: boolean;
  readonly wantStudentProperties?: boolean;
}

/** Parameters for the advertised lettings search between two dates. */
export interface AdvertisedBetweenDatesParams extends AdvertisedFilters {
  readonly rangeStartDate: string;
  readonly rangeEndDate: string;
}

/** Parameters for the advertised sales search. */
export interface AdvertisedSalesParams extends EntityParams, Paging {
  readonly branchID: string;
  readonly onlyDevelopement: boolean;
  readonly onlyInvestements: boolean;
  readonly minimumPrice?: number;
  readonly maximumPrice?: number;
  readonly minimumBeds?: number;
  readonly minimumBathrooms?: number;
  readonly minimumEnsuites?: number;
  readonly minimumToilets?: number;
  readonly minimumReception?: number;
}

/** Parameters for booking a viewing appointment. */
export interface MakeViewingBookingParams extends EntityParams {
  readonly forename: string;
  readonly surname: string;
  readonly mobilePhone: string;
  readonly emailAddress: string;
  readonly propertyIDsToView: readonly string[];
  readonly wantRoomInSharedProperty?: boolean;
  readonly alertMinRent?: number;
  readonly alertMaxRent?: number;
  readonly alertNumberOfBeds?: number;
  readonly alertAreaID?: string;
  readonly alertTenantType?: string;
  readonly subscribeToEmailAlerts?: boolean;
  readonly subscribeToSMSAlerts?: boolean;
}

/** Readable reason from an unknown thrown value. */
function describe(error: unknown): string {
  if (error instanceof Error) {
    return error.name === "AbortError" ? "Request aborted" : error.message;
  }
  return "Request failed";
}

/**
 * Typed client for the LetMC Api V2, Basic (Tier 2).
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.LETMC_API_KEY });
 * const areas = await client.listAreas({ shortName: "acme", offset: 0, count: 25 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly authorization?: string;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.authorization =
      options.username !== undefined && options.password !== undefined
        ? `Basic ${btoa(`${options.username}:${options.password}`)}`
        : undefined;
    this.extra = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    const base = options.fetch ?? globalThis.fetch;
    const refresh = options.onUnauthorized;
    this.fetchFn =
      refresh === undefined
        ? base
        : sessionFetch({ fetch: base, onUnauthorized: refresh, maxAuthRetries: options.maxAuthRetries });
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The resolved origin must equal the configured origin, so a path that tries
   * to override the host (`@evil.test`, `//evil.test`, `..`) is refused.
   */
  buildUrl(path: string, query: Record<string, unknown> = {}): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const origin = new URL(base).origin;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (!UNSAFE_KEYS.has(key)) {
        appendQuery(url, key, value);
      }
    }
    return url;
  }

  /** `GET /v2/tier2/{shortName}/area/areas` */
  listAreas(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.areas, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/area/areas/{areaID}` */
  getArea(params: EntityParams & { areaID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.area, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/branch/branches` */
  listBranches(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.branches, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/branch/branches/{branchID}` */
  getBranch(params: EntityParams & { branchID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.branch, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/company` */
  getCompany(params: EntityParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.company, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/county/counties` */
  listCounties(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.counties, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/county/counties/{countyID}` */
  getCounty(params: EntityParams & { countyID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.county, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/county/counties/{countyID}/branches` */
  getCountyBranches(params: EntityParams & Paging & { countyID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.countyBranches, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/diary/allocations` */
  listDiaryAllocations(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.allocations, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/diary/allocations/{diaryAllocationID}` */
  getDiaryAllocation(
    params: EntityParams & { diaryAllocationID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.allocation, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/diary/appointments` */
  listDiaryAppointments(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.appointments, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/diary/appointments/{diaryAppointmentID}` */
  getDiaryAppointment(
    params: EntityParams & { diaryAppointmentID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.appointment, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/diary/appointmenttypes` */
  listDiaryAppointmentTypes(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.appointmentTypes, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}` */
  getDiaryAppointmentType(
    params: EntityParams & { diaryAppointmentTypeID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.appointmentType, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/lettings/advertised` */
  getAdvertisedTenancies(params: AdvertisedFilters, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.advertised, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/lettings/advertisedbetweendates` */
  getAdvertisedTenanciesBetweenDates(
    params: AdvertisedBetweenDatesParams,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.advertisedDates, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/lettings/tenancies` */
  listTenancies(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.tenancies, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/lettings/tenancies/{tenancyID}` */
  getTenancy(params: EntityParams & { tenancyID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.tenancy, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/lettings/tenancies/{tenancyID}/brochure` */
  getTenancyBrochure(params: EntityParams & { tenancyID: string }, options: CallOptions = {}): Promise<DownloadResult> {
    return this.raw(R.tenancyBrochure, params, options);
  }

  /** `GET /v2/tier2/{shortName}/photo/photos` */
  listPhotos(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.photos, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/photo/photos/{photoID}` */
  getPhoto(params: EntityParams & { photoID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.photo, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/photos/photo/{photoID}/download` */
  getPhotoDownload(
    params: EntityParams & { photoID: string; width?: number; height?: number },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.raw(R.photoDownload, params, options);
  }

  /** `GET /v2/tier2/{shortName}/property/properties` */
  listProperties(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.properties, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/property/properties/{propertyID}` */
  getProperty(params: EntityParams & { propertyID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.property, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/property/properties/{propertyID}/facilities` */
  getPropertyFacilities(
    params: EntityParams & Paging & { propertyID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.propertyFacilities, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/property/properties/{propertyID}/photos` */
  getPropertyPhotos(params: EntityParams & Paging & { propertyID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.propertyPhotos, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/property/properties/{propertyID}/rooms` */
  getPropertyRooms(params: EntityParams & Paging & { propertyID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.propertyRooms, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/property/properties/{propertyID}/tenancies` */
  getPropertyTenancies(
    params: EntityParams & Paging & { propertyID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.propertyTenancies, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/property/structures/{propertyStructureID}/reports/eer` */
  getPropertyEerReport(
    params: EntityParams & { propertyStructureID: string },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.raw(R.propertyEer, params, options);
  }

  /** `GET /v2/tier2/{shortName}/property/structures/{propertyStructureID}/reports/eir` */
  getPropertyEirReport(
    params: EntityParams & { propertyStructureID: string },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.raw(R.propertyEir, params, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/advertisedsales` */
  getAdvertisedSales(params: AdvertisedSalesParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.advertisedSales, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/reports/eer/{salesInstructionID}` */
  getSalesEerReport(
    params: EntityParams & { salesInstructionID: string },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.raw(R.salesEer, params, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/reports/eir/{salesInstructionID}` */
  getSalesEirReport(
    params: EntityParams & { salesInstructionID: string },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.raw(R.salesEir, params, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesfeaturetypes` */
  listSalesFeatureTypes(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.salesFeatureTypes, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}` */
  getSalesFeatureType(
    params: EntityParams & { salesFeatureTypeID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.salesFeatureType, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions` */
  listSalesInstructions(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.salesInstructions, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}` */
  getSalesInstruction(
    params: EntityParams & { salesInstructionID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.salesInstruction, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/features` */
  getSalesInstructionFeatures(
    params: EntityParams & Paging & { salesInstructionID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.salesFeatures, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans` */
  getSalesInstructionFloorPlans(
    params: EntityParams & Paging & { salesInstructionID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.salesFloorPlans, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/photos` */
  getSalesInstructionPhotos(
    params: EntityParams & Paging & { salesInstructionID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.salesPhotos, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms` */
  getSalesInstructionRooms(
    params: EntityParams & Paging & { salesInstructionID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.salesRooms, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/staff/staff` */
  listStaff(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.op("GET", R.staff, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/staff/staff/{applicationStaffID}` */
  getStaffMember(
    params: EntityParams & { applicationStaffID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.staffMember, params, undefined, options);
  }

  /** `GET /v2/tier2/{shortName}/viewing/bookings` */
  getViewingBookings(
    params: EntityParams & { preferredDate: string; propertyIDsToView: readonly string[] },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.op("GET", R.bookings, params, undefined, options);
  }

  /** `POST /v2/tier2/{shortName}/viewing/bookings` */
  makeViewingBooking(
    params: MakeViewingBookingParams,
    body: Record<string, unknown>,
    options: CallOptions = {}
  ): Promise<boolean> {
    return this.op<boolean>("POST", R.bookings, params, body, options);
  }

  /** Expand a route template synchronously, then execute the operation. */
  private op<T>(
    method: string,
    template: string,
    params: object,
    body: unknown,
    options: CallOptions
  ): Promise<T> {
    const [path, query] = fill(template, params);
    return this.json<T>(method, path, query, body, options);
  }

  /** Expand a download route template synchronously, then stream the payload. */
  private raw(template: string, params: object, options: CallOptions): Promise<DownloadResult> {
    const [path, query] = fill(template, params);
    return this.download(path, query, options);
  }

  /** Redact every configured credential from a message before it escapes. */
  private scrub(message: string): string {
    return redact(message, [this.apiKey, this.authorization]);
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, unknown>,
    body: unknown,
    options: CallOptions
  ): Promise<T> {
    const response = await this.exec(method, path, query, body, options);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as unknown as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async download(
    path: string,
    query: Record<string, unknown>,
    options: CallOptions
  ): Promise<DownloadResult> {
    const response = await this.exec("GET", path, query, undefined, options);
    return {
      contentType: response.headers.get("Content-Type") ?? "application/octet-stream",
      bytes: await response.arrayBuffer(),
    };
  }

  private async exec(
    method: string,
    path: string,
    query: Record<string, unknown>,
    body: unknown,
    options: CallOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const retryAllowed = attempt < this.maxRetries;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        if (options.signal?.aborted === true) {
          throw new Error("Request aborted by caller");
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extra)) {
          headers.set(headerName(key), headerValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("ApiKey", headerValue(this.apiKey));
        }
        if (this.authorization !== undefined) {
          headers.set("Authorization", headerValue(this.authorization));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(plain(body));
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        if (retryable(response.status) && retryAllowed) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        if (!response.ok) {
          const text = await response.text();
          throw new ApiError(
            this.scrub(`HTTP ${response.status} for ${method} ${path}`),
            response.status,
            parseBody(text)
          );
        }
        return response;
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const reason = timedOut ? `Request timed out after ${this.timeoutMs}ms` : describe(error);
        if (options.signal?.aborted === true || !retryAllowed) {
          throw new Error(this.scrub(reason));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After") ?? "";
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    const at = Date.parse(header);
    if (!Number.isNaN(at)) {
      return Math.min(Math.max(at - Date.now(), 0), 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
