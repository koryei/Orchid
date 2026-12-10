/**
 * Zero-dependency TypeScript SDK for the LetMC Api V2, Basic (Tier 2)
 * (`apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger`).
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
  { method: "GET", path: "/v2/tier2/{shortName}/area/areas", operationId: "listAreas" },
  { method: "GET", path: "/v2/tier2/{shortName}/area/areas/{areaID}", operationId: "getArea" },
  { method: "GET", path: "/v2/tier2/{shortName}/branch/branches", operationId: "listBranches" },
  { method: "GET", path: "/v2/tier2/{shortName}/branch/branches/{branchID}", operationId: "getBranch" },
  { method: "GET", path: "/v2/tier2/{shortName}/company", operationId: "CompanyController_GetCompany" },
  { method: "GET", path: "/v2/tier2/{shortName}/county/counties", operationId: "listCounties" },
  { method: "GET", path: "/v2/tier2/{shortName}/county/counties/{countyID}", operationId: "getCounty" },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/county/counties/{countyID}/branches",
    operationId: "CountyController_GetCountiesBranches",
  },
  { method: "GET", path: "/v2/tier2/{shortName}/diary/allocations", operationId: "listDiaryAllocations" },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/diary/allocations/{diaryAllocationID}",
    operationId: "getDiaryAllocation",
  },
  { method: "GET", path: "/v2/tier2/{shortName}/diary/appointments", operationId: "listDiaryAppointments" },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/diary/appointments/{diaryAppointmentID}",
    operationId: "getDiaryAppointment",
  },
  { method: "GET", path: "/v2/tier2/{shortName}/diary/appointmenttypes", operationId: "listDiaryAppointmentTypes" },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}",
    operationId: "getDiaryAppointmentType",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/lettings/advertised",
    operationId: "LettingsController_GetAdvertised",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/lettings/advertisedbetweendates",
    operationId: "LettingsController_GetAdvertisedBetweenDates",
  },
  { method: "GET", path: "/v2/tier2/{shortName}/lettings/tenancies", operationId: "listTenancies" },
  { method: "GET", path: "/v2/tier2/{shortName}/lettings/tenancies/{tenancyID}", operationId: "getTenancy" },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/lettings/tenancies/{tenancyID}/brochure",
    operationId: "LettingsController_GetTenancyBrochure",
  },
  { method: "GET", path: "/v2/tier2/{shortName}/photo/photos", operationId: "listPhotos" },
  { method: "GET", path: "/v2/tier2/{shortName}/photo/photos/{photoID}", operationId: "getPhoto" },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/photos/photo/{photoID}/download",
    operationId: "PhotoController_GetPhotoDownload",
  },
  { method: "GET", path: "/v2/tier2/{shortName}/property/properties", operationId: "listProperties" },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/property/properties/{propertyID}",
    operationId: "getProperty",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/property/properties/{propertyID}/facilities",
    operationId: "PropertyController_GetPropertiesFacilities",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/property/properties/{propertyID}/photos",
    operationId: "PropertyController_GetPropertiesPhotos",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/property/properties/{propertyID}/rooms",
    operationId: "PropertyController_GetPropertiesRooms",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/property/properties/{propertyID}/tenancies",
    operationId: "PropertyController_GetPropertiesTenancies",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/property/structures/{propertyStructureID}/reports/eer",
    operationId: "PropertyController_GetPropertyEERDownload",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/property/structures/{propertyStructureID}/reports/eir",
    operationId: "PropertyController_GetPropertyEIRDownload",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/sales/advertisedsales",
    operationId: "SalesController_GetAdvertisedSales",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/sales/reports/eer/{salesInstructionID}",
    operationId: "SalesController_GetEER",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/sales/reports/eir/{salesInstructionID}",
    operationId: "SalesController_GetEIR",
  },
  { method: "GET", path: "/v2/tier2/{shortName}/sales/salesfeaturetypes", operationId: "listSalesFeatureTypes" },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}",
    operationId: "getSalesFeatureType",
  },
  { method: "GET", path: "/v2/tier2/{shortName}/sales/salesinstructions", operationId: "listSalesInstructions" },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}",
    operationId: "getSalesInstruction",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/features",
    operationId: "SalesController_GetSalesInstructionsFeatures",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans",
    operationId: "SalesController_GetSalesInstructionsFloorPlans",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/photos",
    operationId: "SalesController_GetSalesInstructionsPhotos",
  },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms",
    operationId: "SalesController_GetSalesInstructionsRooms",
  },
  { method: "GET", path: "/v2/tier2/{shortName}/staff/staff", operationId: "listStaff" },
  { method: "GET", path: "/v2/tier2/{shortName}/staff/staff/{applicationStaffID}", operationId: "getStaffMember" },
  {
    method: "GET",
    path: "/v2/tier2/{shortName}/viewing/bookings",
    operationId: "ViewingController_GetBookings",
  },
  {
    method: "POST",
    path: "/v2/tier2/{shortName}/viewing/bookings",
    operationId: "ViewingController_MakeBooking",
  },
];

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
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter "${key}" for ${template}`);
    }
    return encodeURIComponent(value);
  });
}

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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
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
    url.searchParams.append(key, String(value));
  }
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

/**
 * Typed client for the LetMC Api V2, Basic (Tier 2).
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.LETMC_API_KEY });
 * const company = await client.getCompany({ shortName: "acme" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    const hasBasic = options.username !== undefined && options.password !== undefined;
    this.authorization = hasBasic
      ? `Basic ${btoa(`${options.username ?? ""}:${options.password ?? ""}`)}`
      : undefined;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, unknown> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      appendQuery(url, key, value);
    }
    return url;
  }

  /** `GET /v2/tier2/{shortName}/area/areas` — a collection of all the areas for a company. */
  async listAreas(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/area/areas", { shortName: params.shortName }), {
      offset: params.offset,
      count: params.count,
    }, options);
  }

  /** `GET /v2/tier2/{shortName}/area/areas/{areaID}` — a specific area by Object ID. */
  async getArea(params: EntityParams & { areaID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/area/areas/{areaID}", {
      shortName: params.shortName,
      areaID: params.areaID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/branch/branches` — all branches defined for a company. */
  async listBranches(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/branch/branches", { shortName: params.shortName }), {
      offset: params.offset,
      count: params.count,
    }, options);
  }

  /** `GET /v2/tier2/{shortName}/branch/branches/{branchID}` — a specific branch by Object ID. */
  async getBranch(params: EntityParams & { branchID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/branch/branches/{branchID}", {
      shortName: params.shortName,
      branchID: params.branchID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/company` — information about a specific company. */
  async getCompany(params: EntityParams, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/company", { shortName: params.shortName }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/county/counties` — all counties available for a company. */
  async listCounties(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/county/counties", { shortName: params.shortName }), {
      offset: params.offset,
      count: params.count,
    }, options);
  }

  /** `GET /v2/tier2/{shortName}/county/counties/{countyID}` — a specific county by Object ID. */
  async getCounty(params: EntityParams & { countyID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/county/counties/{countyID}", {
      shortName: params.shortName,
      countyID: params.countyID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/county/counties/{countyID}/branches` — branches managing a county. */
  async getCountyBranches(
    params: EntityParams & { countyID: string } & Paging,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/county/counties/{countyID}/branches", {
        shortName: params.shortName,
        countyID: params.countyID,
      }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/diary/allocations` — all diary allocations. */
  async listDiaryAllocations(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/diary/allocations", { shortName: params.shortName }), {
      offset: params.offset,
      count: params.count,
    }, options);
  }

  /** `GET /v2/tier2/{shortName}/diary/allocations/{diaryAllocationID}` — a diary allocation by Object ID. */
  async getDiaryAllocation(
    params: EntityParams & { diaryAllocationID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/diary/allocations/{diaryAllocationID}", {
      shortName: params.shortName,
      diaryAllocationID: params.diaryAllocationID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/diary/appointments` — all diary appointments. */
  async listDiaryAppointments(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/diary/appointments", { shortName: params.shortName }), {
      offset: params.offset,
      count: params.count,
    }, options);
  }

  /** `GET /v2/tier2/{shortName}/diary/appointments/{diaryAppointmentID}` — a diary appointment by Object ID. */
  async getDiaryAppointment(
    params: EntityParams & { diaryAppointmentID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/diary/appointments/{diaryAppointmentID}", {
      shortName: params.shortName,
      diaryAppointmentID: params.diaryAppointmentID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/diary/appointmenttypes` — all diary appointment types. */
  async listDiaryAppointmentTypes(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/diary/appointmenttypes", { shortName: params.shortName }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}` — an appointment type by Object ID. */
  async getDiaryAppointmentType(
    params: EntityParams & { diaryAppointmentTypeID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}", {
      shortName: params.shortName,
      diaryAppointmentTypeID: params.diaryAppointmentTypeID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/lettings/advertised` — search lettings properties by criteria. */
  async getAdvertisedTenancies(
    params: EntityParams & Paging & {
      branchID: string;
      areaID?: string;
      rentMinimum?: number;
      rentMaximum?: number;
      maximumTenants?: number;
      wantSharedProperties?: boolean;
      wantStudentProperties?: boolean;
    },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/lettings/advertised", { shortName: params.shortName }),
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
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/lettings/advertisedbetweendates` — search lettings by criteria and dates. */
  async getAdvertisedTenanciesBetweenDates(
    params: EntityParams & Paging & {
      branchID: string;
      rangeStartDate: string;
      rangeEndDate: string;
      areaID?: string;
      rentMinimum?: number;
      rentMaximum?: number;
      maximumTenants?: number;
      wantSharedProperties?: boolean;
      wantStudentProperties?: boolean;
    },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/lettings/advertisedbetweendates", { shortName: params.shortName }),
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
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/lettings/tenancies` — all the company's tenancies. */
  async listTenancies(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/lettings/tenancies", { shortName: params.shortName }), {
      offset: params.offset,
      count: params.count,
    }, options);
  }

  /** `GET /v2/tier2/{shortName}/lettings/tenancies/{tenancyID}` — a tenancy by Object ID. */
  async getTenancy(params: EntityParams & { tenancyID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/lettings/tenancies/{tenancyID}", {
      shortName: params.shortName,
      tenancyID: params.tenancyID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/lettings/tenancies/{tenancyID}/brochure` — brochure download. */
  async getTenancyBrochure(
    params: EntityParams & { tenancyID: string },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.requestRaw("GET", fillPath("/v2/tier2/{shortName}/lettings/tenancies/{tenancyID}/brochure", {
      shortName: params.shortName,
      tenancyID: params.tenancyID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/photo/photos` — all photos in the company. */
  async listPhotos(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/photo/photos", { shortName: params.shortName }), {
      offset: params.offset,
      count: params.count,
    }, options);
  }

  /** `GET /v2/tier2/{shortName}/photo/photos/{photoID}` — a photo by Object ID. */
  async getPhoto(params: EntityParams & { photoID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/photo/photos/{photoID}", {
      shortName: params.shortName,
      photoID: params.photoID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/photos/photo/{photoID}/download` — photo binary download. */
  async getPhotoDownload(
    params: EntityParams & { photoID: string; width?: number; height?: number },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.requestRaw("GET", fillPath("/v2/tier2/{shortName}/photos/photo/{photoID}/download", {
      shortName: params.shortName,
      photoID: params.photoID,
    }), { width: params.width, height: params.height }, options);
  }

  /** `GET /v2/tier2/{shortName}/property/properties` — all properties within a company. */
  async listProperties(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/property/properties", { shortName: params.shortName }), {
      offset: params.offset,
      count: params.count,
    }, options);
  }

  /** `GET /v2/tier2/{shortName}/property/properties/{propertyID}` — a property by Object ID. */
  async getProperty(params: EntityParams & { propertyID: string }, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/property/properties/{propertyID}", {
      shortName: params.shortName,
      propertyID: params.propertyID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/property/properties/{propertyID}/facilities` — facilities of a structure. */
  async getPropertyFacilities(
    params: EntityParams & { propertyID: string } & Paging,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/property/properties/{propertyID}/facilities", {
        shortName: params.shortName,
        propertyID: params.propertyID,
      }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/property/properties/{propertyID}/photos` — photos of a structure. */
  async getPropertyPhotos(
    params: EntityParams & { propertyID: string } & Paging,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/property/properties/{propertyID}/photos", {
        shortName: params.shortName,
        propertyID: params.propertyID,
      }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/property/properties/{propertyID}/rooms` — rooms of a structure. */
  async getPropertyRooms(
    params: EntityParams & { propertyID: string } & Paging,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/property/properties/{propertyID}/rooms", {
        shortName: params.shortName,
        propertyID: params.propertyID,
      }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/property/properties/{propertyID}/tenancies` — tenancies of a structure. */
  async getPropertyTenancies(
    params: EntityParams & { propertyID: string } & Paging,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/property/properties/{propertyID}/tenancies", {
        shortName: params.shortName,
        propertyID: params.propertyID,
      }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/property/structures/{propertyStructureID}/reports/eer` — EER graph download. */
  async getPropertyEerReport(
    params: EntityParams & { propertyStructureID: string },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.requestRaw(
      "GET",
      fillPath("/v2/tier2/{shortName}/property/structures/{propertyStructureID}/reports/eer", {
        shortName: params.shortName,
        propertyStructureID: params.propertyStructureID,
      }),
      {},
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/property/structures/{propertyStructureID}/reports/eir` — EIR graph download. */
  async getPropertyEirReport(
    params: EntityParams & { propertyStructureID: string },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.requestRaw(
      "GET",
      fillPath("/v2/tier2/{shortName}/property/structures/{propertyStructureID}/reports/eir", {
        shortName: params.shortName,
        propertyStructureID: params.propertyStructureID,
      }),
      {},
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/sales/advertisedsales` — search advertised sales properties. */
  async getAdvertisedSales(
    params: EntityParams & Paging & {
      branchID: string;
      onlyDevelopement: boolean;
      onlyInvestements: boolean;
      minimumPrice?: number;
      maximumPrice?: number;
      minimumBeds?: number;
      minimumBathrooms?: number;
      minimumEnsuites?: number;
      minimumToilets?: number;
      minimumReception?: number;
    },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/sales/advertisedsales", { shortName: params.shortName }),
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
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/sales/reports/eer/{salesInstructionID}` — sales EER graph download. */
  async getSalesEerReport(
    params: EntityParams & { salesInstructionID: string },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.requestRaw("GET", fillPath("/v2/tier2/{shortName}/sales/reports/eer/{salesInstructionID}", {
      shortName: params.shortName,
      salesInstructionID: params.salesInstructionID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/reports/eir/{salesInstructionID}` — sales EIR graph download. */
  async getSalesEirReport(
    params: EntityParams & { salesInstructionID: string },
    options: CallOptions = {}
  ): Promise<DownloadResult> {
    return this.requestRaw("GET", fillPath("/v2/tier2/{shortName}/sales/reports/eir/{salesInstructionID}", {
      shortName: params.shortName,
      salesInstructionID: params.salesInstructionID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesfeaturetypes` — all sales feature types. */
  async listSalesFeatureTypes(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/sales/salesfeaturetypes", { shortName: params.shortName }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}` — a feature type by Object ID. */
  async getSalesFeatureType(
    params: EntityParams & { salesFeatureTypeID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}", {
      shortName: params.shortName,
      salesFeatureTypeID: params.salesFeatureTypeID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions` — all sales instructions. */
  async listSalesInstructions(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/sales/salesinstructions", { shortName: params.shortName }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}` — a sales instruction by Object ID. */
  async getSalesInstruction(
    params: EntityParams & { salesInstructionID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}", {
      shortName: params.shortName,
      salesInstructionID: params.salesInstructionID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/features` — instruction features. */
  async getSalesInstructionFeatures(
    params: EntityParams & { salesInstructionID: string } & Paging,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/features", {
        shortName: params.shortName,
        salesInstructionID: params.salesInstructionID,
      }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans` — instruction floor plans. */
  async getSalesInstructionFloorPlans(
    params: EntityParams & { salesInstructionID: string } & Paging,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans", {
        shortName: params.shortName,
        salesInstructionID: params.salesInstructionID,
      }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/photos` — instruction photos. */
  async getSalesInstructionPhotos(
    params: EntityParams & { salesInstructionID: string } & Paging,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/photos", {
        shortName: params.shortName,
        salesInstructionID: params.salesInstructionID,
      }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms` — instruction rooms. */
  async getSalesInstructionRooms(
    params: EntityParams & { salesInstructionID: string } & Paging,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      fillPath("/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms", {
        shortName: params.shortName,
        salesInstructionID: params.salesInstructionID,
      }),
      { offset: params.offset, count: params.count },
      options
    );
  }

  /** `GET /v2/tier2/{shortName}/staff/staff` — all staff members of a company. */
  async listStaff(params: CollectionParams, options: CallOptions = {}): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/staff/staff", { shortName: params.shortName }), {
      offset: params.offset,
      count: params.count,
    }, options);
  }

  /** `GET /v2/tier2/{shortName}/staff/staff/{applicationStaffID}` — a staff member by Object ID. */
  async getStaffMember(
    params: EntityParams & { applicationStaffID: string },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/staff/staff/{applicationStaffID}", {
      shortName: params.shortName,
      applicationStaffID: params.applicationStaffID,
    }), {}, options);
  }

  /** `GET /v2/tier2/{shortName}/viewing/bookings` — available viewing slots for properties. */
  async getViewingBookings(
    params: EntityParams & { preferredDate: string; propertyIDsToView: readonly string[] },
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.request("GET", fillPath("/v2/tier2/{shortName}/viewing/bookings", { shortName: params.shortName }), {
      preferredDate: params.preferredDate,
      propertyIDsToView: params.propertyIDsToView,
    }, options);
  }

  /** `POST /v2/tier2/{shortName}/viewing/bookings` — book a viewing appointment. */
  async makeViewingBooking(
    params: EntityParams & {
      forename: string;
      surname: string;
      mobilePhone: string;
      emailAddress: string;
      propertyIDsToView: readonly string[];
      wantRoomInSharedProperty?: boolean;
      alertMinRent?: number;
      alertMaxRent?: number;
      alertNumberOfBeds?: number;
      alertAreaID?: string;
      alertTenantType?: string;
      subscribeToEmailAlerts?: boolean;
      subscribeToSMSAlerts?: boolean;
    },
    body: Record<string, unknown>,
    options: CallOptions = {}
  ): Promise<boolean> {
    return this.request<boolean>(
      "POST",
      fillPath("/v2/tier2/{shortName}/viewing/bookings", { shortName: params.shortName }),
      {
        forename: params.forename,
        surname: params.surname,
        mobilePhone: params.mobilePhone,
        emailAddress: params.emailAddress,
        propertyIDsToView: params.propertyIDsToView,
        wantRoomInSharedProperty: params.wantRoomInSharedProperty,
        alertMinRent: params.alertMinRent,
        alertMaxRent: params.alertMaxRent,
        alertNumberOfBeds: params.alertNumberOfBeds,
        alertAreaID: params.alertAreaID,
        alertTenantType: params.alertTenantType,
        subscribeToEmailAlerts: params.subscribeToEmailAlerts,
        subscribeToSMSAlerts: params.subscribeToSMSAlerts,
      },
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, unknown>,
    options: CallOptions,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, query, options, body);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, unknown>,
    options: CallOptions
  ): Promise<DownloadResult> {
    const response = await this.send(method, path, query, options);
    return {
      contentType: response.headers.get("Content-Type") ?? "application/octet-stream",
      bytes: await response.arrayBuffer(),
    };
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, unknown>,
    options: CallOptions,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, query);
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });

        if (response.status >= 400 && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        if (!response.ok) {
          const text = await response.text();
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text));
        }
        return response;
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
