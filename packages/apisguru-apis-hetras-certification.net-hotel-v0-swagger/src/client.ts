/**
 * Zero-dependency TypeScript SDK for the hetras Hotel API Version 0
 * (`apisguru-apis-hetras-certification.net-hotel-v0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { appendQuery, buildEndpointUrl, type QueryValue } from "./build-url-snippet";
import type { CODE_TYPES } from "./code-types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/hotel/v0/hotels", operationId: "Hotels_GetHotels" },
  { method: "GET", path: "/api/hotel/v0/hotels/{hotelId}", operationId: "Hotels_GetHotel" },
  { method: "GET", path: "/api/hotel/v0/hotels/{hotelId}/codes", operationId: "Codes_GetCodes" },
  { method: "GET", path: "/api/hotel/v0/hotels/{hotelId}/codes/{id}", operationId: "Codes_GetCode" },
  { method: "GET", path: "/api/hotel/v0/hotels/{hotelId}/rateplans", operationId: "RatePlans_GetRateplans" },
  {
    method: "GET",
    path: "/api/hotel/v0/hotels/{hotelId}/rateplans/$count",
    operationId: "RatePlans_GetRateplansCount",
  },
  {
    method: "PUT",
    path: "/api/hotel/v0/hotels/{hotelId}/rateplans/batch/$rates",
    operationId: "RatePlans_BatchUpdateRates",
  },
  {
    method: "GET",
    path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}",
    operationId: "RatePlans_GetRateplan",
  },
  {
    method: "GET",
    path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates",
    operationId: "RatePlans_GetRates",
  },
  {
    method: "PATCH",
    path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates",
    operationId: "RatePlans_PatchRates",
  },
  {
    method: "GET",
    path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/$count",
    operationId: "RatePlans_GetRatesCount",
  },
  {
    method: "GET",
    path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}",
    operationId: "RatePlans_GetRate",
  },
  {
    method: "PATCH",
    path: "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}",
    operationId: "RatePlans_PatchRate",
  },
  { method: "GET", path: "/api/hotel/v0/hotels/{hotelId}/room_types", operationId: "RoomTypes_GetRoomTypes" },
  {
    method: "GET",
    path: "/api/hotel/v0/hotels/{hotelId}/room_types/{code}",
    operationId: "RoomTypes_GetRoomType",
  },
  { method: "GET", path: "/api/hotel/v0/hotels/{hotelId}/rooms", operationId: "Rooms_GetRooms" },
  { method: "GET", path: "/api/hotel/v0/hotels/{hotelId}/rooms/$count", operationId: "Rooms_GetRoomsCount" },
  {
    method: "GET",
    path: "/api/hotel/v0/hotels/{hotelId}/rooms/available",
    operationId: "Rooms_GetAvailableRooms",
  },
  { method: "GET", path: "/api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}", operationId: "Rooms_GetRoom" },
  {
    method: "PATCH",
    path: "/api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}",
    operationId: "Rooms_PatchRoom",
  },
  {
    method: "PUT",
    path: "/api/hotel/v0/hotels/{hotelId}/yieldable_rateplans/{rateplanCode}/$rates",
    operationId: "YieldableRates_SavePrices",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary decoded JSON payload. */
export type Json = unknown;

/** A hypermedia link object as returned by the API. */
export interface LinkObject {
  readonly href: string;
  readonly rel?: string;
  readonly title?: string;
  readonly type?: string;
  readonly templated?: boolean;
}

/** Link collection keyed by relation name. */
export type Links = Readonly<Record<string, LinkObject>>;

/** A hotel of the chain. */
export interface Hotel {
  readonly hotel_id?: number;
  readonly code?: string;
  readonly name?: string;
  readonly desc?: string;
  readonly city?: string;
  readonly country?: string;
  readonly state?: string;
  readonly street?: string;
  readonly postal_code?: string;
  readonly phone?: string;
  readonly fax?: string;
  readonly email?: string;
  readonly url?: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly utc_offset?: string;
  readonly current_business_day?: string;
  readonly created?: string;
  readonly updated?: string;
}

/** Type or category of a code. */
export type CodeType = (typeof CODE_TYPES)[number];

/** Base entry of a code. */
export interface CodeBaseEntry {
  readonly id?: string;
  readonly code?: string;
  readonly name?: string;
  readonly type?: CodeType;
  readonly default?: boolean;
  readonly _links?: Links;
}

/** Full entry of a code including its parent. */
export interface CodeFullEntry extends CodeBaseEntry {
  readonly comment?: string;
  readonly parent?: CodeBaseEntry;
}

/** Response envelope of `GET /hotels/{hotelId}/codes`. */
export interface CodesListResponse {
  readonly codes?: readonly CodeBaseEntry[];
}

/** Room condition status. */
export type RoomCondition = "CleanNotInspected" | "Clean" | "Dirty";

/** Maintenance status of a room. */
export type RoomMaintenanceStatus = "NotSet" | "None" | "OutOfInventory" | "OutOfOrder" | "OutOfService";

/** Frontdesk/housekeeping occupancy of a room. */
export type RoomOccupancy = "Occupied" | "Vacant";

/** Bed type of a room type or bedding. */
export type BeddingType =
  | "NotDefined"
  | "Double"
  | "Futon"
  | "King"
  | "MurphyBed"
  | "Queen"
  | "SofaBed"
  | "TatamiMats"
  | "Twin"
  | "Single";

/** A simple attribute such as an amenity, view or location. */
export interface SimpleAttribute {
  readonly code?: string;
  readonly name?: string;
}

/** Maintenance details of a room. */
export interface RoomMaintenance {
  readonly value?: RoomMaintenanceStatus;
  readonly reason?: string;
  readonly from?: string;
  readonly to?: string;
}

/** Current status of a room. */
export interface RoomStatus {
  readonly condition?: RoomCondition;
  readonly frontdesk_occupancy?: RoomOccupancy;
  readonly housekeeping_occupancy?: RoomOccupancy;
  readonly maintenance?: RoomMaintenance;
}

/** Basic room type data. */
export interface EmbeddedRoomType {
  readonly code?: string;
  readonly name?: string;
  readonly description?: string;
  readonly _links?: Links;
}

/** Room type without cross-links. */
export interface EmbeddedRoomTypeSimple {
  readonly code?: string;
  readonly name?: string;
  readonly description?: string;
}

/** Bedding information of a room. */
export interface RoomBedding {
  readonly type?: BeddingType;
  readonly count?: number;
}

/** A room type of a hotel. */
export interface RoomType {
  readonly code?: string;
  readonly name?: string;
  readonly description?: string;
  readonly default?: boolean;
  readonly min_persons?: number;
  readonly max_persons?: number;
  readonly expected_occupancy?: number;
  readonly bedding_type?: BeddingType;
  readonly amenities?: readonly SimpleAttribute[];
  readonly facilities?: readonly SimpleAttribute[];
  readonly views?: readonly SimpleAttribute[];
  readonly created?: string;
  readonly updated?: string;
}

/** Reservation statuses used by the API. */
export type ReservationStatus =
  | "Tentative"
  | "Waitlisted"
  | "OnRequest"
  | "NonGuaranteed"
  | "Guaranteed"
  | "InHouse"
  | "CheckedOut"
  | "NoShow"
  | "Denied"
  | "Cancelled"
  | "Released"
  | "Walked"
  | "Expired"
  | "WalkIn"
  | "Registered";

/** Basic reservation data embedded in a room. */
export interface EmbeddedReservation {
  readonly confirmation_id: string;
  readonly reservation_number: number;
  readonly reservation_status: ReservationStatus;
  readonly arrival_date: string;
  readonly departure_date: string;
  readonly _links?: Links;
}

/** A room with its current status. */
export interface EmbeddedRoomWithStatus {
  readonly number?: string;
  readonly name?: string;
  readonly description?: string;
  readonly room_type?: EmbeddedRoomType;
  readonly status?: RoomStatus;
  readonly created?: string;
  readonly updated?: string;
  readonly _links?: Links;
}

/** A room of a hotel. */
export interface Room {
  readonly number: string;
  readonly room_type: EmbeddedRoomType;
  readonly status: RoomStatus;
  readonly min_persons: number;
  readonly max_persons: number;
  readonly expected_occupancy: number;
  readonly floor: number;
  readonly name?: string;
  readonly description?: string;
  readonly extra_bed_allowed?: boolean;
  readonly amenities?: readonly SimpleAttribute[];
  readonly beddings?: readonly RoomBedding[];
  readonly locations?: readonly SimpleAttribute[];
  readonly views?: readonly SimpleAttribute[];
  readonly reservations?: readonly EmbeddedReservation[];
  readonly created?: string;
  readonly updated?: string;
}

/** Response envelope of the room list endpoints. */
export interface RoomListResponse {
  readonly _count?: number;
  readonly _links?: Links;
  readonly rooms?: readonly EmbeddedRoomWithStatus[];
}

/** Date period used by rateplan definitions. */
export interface DatePeriod {
  readonly from?: string;
  readonly to?: string;
}

/** Distribution channel access control of a rateplan. */
export interface AccessControlInfo {
  readonly channel_group?: string;
  readonly channel_codes?: readonly string[];
}

/** Rateplan group reference. */
export interface RateplanGroup {
  readonly code?: string;
  readonly name?: string;
}

/** Booking restrictions of a rateplan. */
export interface Restrictions {
  readonly leadtime_to_book?: number;
  readonly max_advance_booking?: number;
}

/** Visibility of a rateplan. */
export type RateplanVisibility = "Public" | "Negotiated";

/** Rateplan entry as returned in list responses. */
export interface ListRateplanEntry {
  readonly code?: string;
  readonly name?: string;
  readonly description?: string;
  readonly active?: boolean;
  readonly suspended?: boolean;
  readonly commissionable?: boolean;
  readonly day_use?: boolean;
  readonly is_yieldable?: boolean;
  readonly market_code?: string;
  readonly group?: string;
  readonly base_rateplan?: string;
  readonly derived_rateplans?: readonly string[];
  readonly included_services?: readonly string[];
  readonly room_types?: readonly EmbeddedRoomTypeSimple[];
  readonly access_control?: readonly AccessControlInfo[];
  readonly active_periods?: readonly DatePeriod[];
  readonly booking_periods?: readonly DatePeriod[];
  readonly visibility?: RateplanVisibility;
  readonly created?: string;
  readonly updated?: string;
  readonly _links?: Links;
}

/** Response envelope of `GET /hotels/{hotelId}/rateplans`. */
export interface RateplansListResponse {
  readonly _count?: number;
  readonly _links?: Links;
  readonly rateplans?: readonly ListRateplanEntry[];
}

/** Related rateplan reference. */
export interface RelatedRateplan {
  readonly code?: string;
  readonly name?: string;
  readonly _links?: Links;
}

/** Derivation settings of a rateplan. */
export interface Derivation {
  readonly adjustment?: "Amount" | "Percentage";
  readonly base_rateplan?: RelatedRateplan;
}

/** Extended rateplan details. */
export interface ExtendedRateplanEntry extends ListRateplanEntry {
  readonly taxes_included?: boolean;
  readonly folio_name?: string;
  readonly noshow_policy?: string;
  readonly derivation?: Derivation;
  readonly restrictions?: Restrictions;
}

/** Response envelope carrying a total count. */
export interface TotalCountResponse {
  readonly _count: number;
}

/** Policy reference such as a cancellation policy. */
export interface Policy {
  readonly name?: string;
  readonly description?: string;
}

/** Price derivation details of a daily rate. */
export interface PriceDerivation {
  readonly adjustment?: "Amount" | "Percentage";
  readonly value?: number;
}

/** Supplement for a room type and number of adults. */
export interface Supplement {
  readonly adults?: number;
  readonly supplement?: number;
  readonly adjustment?: "Amount" | "Percentage";
}

/** Supplement entry per room type. */
export interface RoomTypeSupplement {
  readonly code?: string;
  readonly default?: boolean;
  readonly supplements?: readonly Supplement[];
  readonly _links?: Links;
}

/** Minimum guarantee types of a daily rate. */
export type MinimumGuaranteeType =
  | "PM4Hold"
  | "PM6Hold"
  | "GuaranteeToCreditCard"
  | "GuaranteeToGuestAccount"
  | "GuaranteeByTravelAgent"
  | "GuaranteeByCompany"
  | "Deposit"
  | "Voucher"
  | "Prepayment"
  | "NonGuaranteed"
  | "Tentative"
  | "Waitlist";

/** Daily rate setup of a rateplan. */
export interface RateResponse {
  readonly business_day?: string;
  readonly base_price?: number;
  readonly per_person_surcharge?: number;
  readonly minimum_guarantee_type?: MinimumGuaranteeType;
  readonly cancellation_policy?: Policy;
  readonly derivation?: PriceDerivation;
  readonly room_type_supplements?: readonly RoomTypeSupplement[];
  readonly _links?: Links;
}

/** Response envelope of the rate list endpoints. */
export interface RatesResponse {
  readonly _count?: number;
  readonly _links?: Links;
  readonly rates?: readonly RateResponse[];
}

/** One entry of a batch rate update. */
export interface RatesBatchUpdateRequestItem {
  readonly rateplan: string;
  readonly from: string;
  readonly to: string;
  readonly base_price: number;
}

/** A single JSON Patch operation. */
export interface JsonPatchOperation {
  readonly op?: string;
  readonly path?: string;
  readonly value?: Json;
  readonly from?: string;
}

/** Yieldable rate price slice. */
export interface YieldableRateTimeSlice {
  readonly room_type: string;
  readonly number_of_persons: number;
  readonly rate_value: number;
  readonly date?: string;
}

/** Paging query shared by list endpoints. */
export interface PagedQuery {
  skip?: number;
  top?: number;
  inlinecount?: "None" | "AllPages";
}

/** Filter set shared by the rateplan list endpoints. */
export interface RateplanFilter {
  sellingStatus?: "Active" | "Inactive" | "All";
  commissionable?: boolean;
  group?: string;
  baseRateplan?: string;
  channelGroup?: string;
  channelCode?: string;
  marketCodes?: readonly string[];
  roomTypes?: readonly string[];
  includedServices?: readonly string[];
}

/** Filter set shared by the room list endpoints. */
export interface RoomListFilter {
  occupancy?: RoomOccupancy;
  conditions?: readonly RoomCondition[];
  maintenances?: readonly RoomMaintenanceStatus[];
  roomTypes?: readonly string[];
  amenities?: readonly string[];
  views?: readonly string[];
  locations?: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Application identifier sent as the `App-Id` header. */
  appId?: string;
  /** Application key sent as the `App-Key` header. */
  appKey?: string;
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
  headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://api.hetras-certification.net";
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

function fillPath(template: string, values: Readonly<Record<string, PathValue>>): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, name: string): string => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function rateplanQuery(params: RateplanFilter): Record<string, QueryValue> {
  return {
    sellingStatus: params.sellingStatus,
    commissionable: params.commissionable,
    group: params.group,
    baseRateplan: params.baseRateplan,
    channelGroup: params.channelGroup,
    channelCode: params.channelCode,
    marketCodes: params.marketCodes,
    roomTypes: params.roomTypes,
    includedServices: params.includedServices,
  };
}

function roomQuery(params: RoomListFilter): Record<string, QueryValue> {
  return {
    occupancy: params.occupancy,
    conditions: params.conditions,
    maintenances: params.maintenances,
    roomTypes: params.roomTypes,
    amenities: params.amenities,
    views: params.views,
    locations: params.locations,
  };
}

/**
 * Typed client for the hetras Hotel API.
 *
 * @example
 * const client = new OrchidClient({ appId, appKey });
 * const hotels = await client.getHotels();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly appKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.appKey = options.appKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    return buildEndpointUrl(this.baseUrl, path, query);
  }

  /** `GET /api/hotel/v0/hotels` — all hotels of the chain. */
  getHotels(options: RequestOptions = {}): Promise<Hotel[]> {
    return this.request<Hotel[]>("GET", "/api/hotel/v0/hotels", {}, {}, undefined, options);
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}` — details of one hotel. */
  getHotel(params: { hotelId: number }, options: RequestOptions = {}): Promise<Hotel> {
    return this.request<Hotel>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}",
      { hotelId: params.hotelId },
      {},
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/codes` — codes of a hotel. */
  getCodes(
    params: { hotelId: number; code?: string; type?: CodeType },
    options: RequestOptions = {}
  ): Promise<CodesListResponse> {
    return this.request<CodesListResponse>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/codes",
      { hotelId: params.hotelId },
      { code: params.code, type: params.type },
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/codes/{id}` — one code in detail. */
  getCode(params: { hotelId: number; id: string }, options: RequestOptions = {}): Promise<CodeFullEntry> {
    return this.request<CodeFullEntry>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/codes/{id}",
      { hotelId: params.hotelId, id: params.id },
      {},
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/rateplans` — filtered rateplans. */
  getRateplans(
    params: { hotelId: number } & RateplanFilter & PagedQuery,
    options: RequestOptions = {}
  ): Promise<RateplansListResponse> {
    return this.request<RateplansListResponse>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/rateplans",
      { hotelId: params.hotelId },
      { ...rateplanQuery(params), skip: params.skip, top: params.top, inlinecount: params.inlinecount },
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/rateplans/$count` — rateplan count. */
  getRateplansCount(
    params: { hotelId: number } & RateplanFilter,
    options: RequestOptions = {}
  ): Promise<TotalCountResponse> {
    return this.request<TotalCountResponse>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/rateplans/$count",
      { hotelId: params.hotelId },
      rateplanQuery(params),
      undefined,
      options
    );
  }

  /** `PUT /api/hotel/v0/hotels/{hotelId}/rateplans/batch/$rates` — batch rate update. */
  batchUpdateRates(
    params: { hotelId: number; body: readonly RatesBatchUpdateRequestItem[] },
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "PUT",
      "/api/hotel/v0/hotels/{hotelId}/rateplans/batch/$rates",
      { hotelId: params.hotelId },
      {},
      params.body,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}` — rateplan details. */
  getRateplan(
    params: { hotelId: number; rateplanCode: string },
    options: RequestOptions = {}
  ): Promise<ExtendedRateplanEntry> {
    return this.request<ExtendedRateplanEntry>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}",
      { hotelId: params.hotelId, rateplanCode: params.rateplanCode },
      {},
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates` — daily rates. */
  getRates(
    params: {
      hotelId: number;
      rateplanCode: string;
      from: string;
      to: string;
      expand?: "RoomTypeSupplements";
    } & PagedQuery,
    options: RequestOptions = {}
  ): Promise<RatesResponse> {
    return this.request<RatesResponse>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates",
      { hotelId: params.hotelId, rateplanCode: params.rateplanCode },
      {
        expand: params.expand,
        from: params.from,
        to: params.to,
        skip: params.skip,
        top: params.top,
        inlinecount: params.inlinecount,
      },
      undefined,
      options
    );
  }

  /** `PATCH /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates` — partial rate update. */
  patchRates(
    params: {
      hotelId: number;
      rateplanCode: string;
      from: string;
      to: string;
      body: readonly JsonPatchOperation[];
    },
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "PATCH",
      "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates",
      { hotelId: params.hotelId, rateplanCode: params.rateplanCode },
      { from: params.from, to: params.to },
      params.body,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/$count` — daily rate count. */
  getRatesCount(
    params: { hotelId: number; rateplanCode: string; from: string; to: string },
    options: RequestOptions = {}
  ): Promise<TotalCountResponse> {
    return this.request<TotalCountResponse>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/$count",
      { hotelId: params.hotelId, rateplanCode: params.rateplanCode },
      { from: params.from, to: params.to },
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}` — one daily rate. */
  getRate(
    params: { hotelId: number; rateplanCode: string; businessDay: string },
    options: RequestOptions = {}
  ): Promise<RateResponse> {
    return this.request<RateResponse>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}",
      { hotelId: params.hotelId, rateplanCode: params.rateplanCode, businessDay: params.businessDay },
      {},
      undefined,
      options
    );
  }

  /** `PATCH /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}` — patch one rate. */
  patchRate(
    params: {
      hotelId: number;
      rateplanCode: string;
      businessDay: string;
      body: readonly JsonPatchOperation[];
    },
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "PATCH",
      "/api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}",
      { hotelId: params.hotelId, rateplanCode: params.rateplanCode, businessDay: params.businessDay },
      {},
      params.body,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/room_types` — all room types of a hotel. */
  getRoomTypes(params: { hotelId: number }, options: RequestOptions = {}): Promise<RoomType[]> {
    return this.request<RoomType[]>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/room_types",
      { hotelId: params.hotelId },
      {},
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/room_types/{code}` — one room type in detail. */
  getRoomType(params: { hotelId: number; code: string }, options: RequestOptions = {}): Promise<RoomType> {
    return this.request<RoomType>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/room_types/{code}",
      { hotelId: params.hotelId, code: params.code },
      {},
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/rooms` — filtered room list. */
  getRooms(
    params: { hotelId: number } & RoomListFilter & PagedQuery,
    options: RequestOptions = {}
  ): Promise<RoomListResponse> {
    return this.request<RoomListResponse>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/rooms",
      { hotelId: params.hotelId },
      { ...roomQuery(params), skip: params.skip, top: params.top, inlinecount: params.inlinecount },
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/rooms/$count` — filtered room count. */
  getRoomsCount(
    params: { hotelId: number } & RoomListFilter,
    options: RequestOptions = {}
  ): Promise<TotalCountResponse> {
    return this.request<TotalCountResponse>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/rooms/$count",
      { hotelId: params.hotelId },
      roomQuery(params),
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/rooms/available` — rooms free in a time period. */
  getAvailableRooms(
    params: {
      hotelId: number;
      from: string;
      to: string;
      adults?: string;
      includeOutOfService?: boolean;
    } & RoomListFilter &
      PagedQuery,
    options: RequestOptions = {}
  ): Promise<RoomListResponse> {
    return this.request<RoomListResponse>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/rooms/available",
      { hotelId: params.hotelId },
      {
        ...roomQuery(params),
        from: params.from,
        to: params.to,
        adults: params.adults,
        includeOutOfService: params.includeOutOfService,
        skip: params.skip,
        top: params.top,
        inlinecount: params.inlinecount,
      },
      undefined,
      options
    );
  }

  /** `GET /api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}` — one room in detail. */
  getRoom(params: { hotelId: number; roomNumber: string }, options: RequestOptions = {}): Promise<Room> {
    return this.request<Room>(
      "GET",
      "/api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}",
      { hotelId: params.hotelId, roomNumber: params.roomNumber },
      {},
      undefined,
      options
    );
  }

  /** `PATCH /api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}` — partial room update. */
  patchRoom(
    params: { hotelId: number; roomNumber: string; body: readonly JsonPatchOperation[] },
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "PATCH",
      "/api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}",
      { hotelId: params.hotelId, roomNumber: params.roomNumber },
      {},
      params.body,
      options
    );
  }

  /** `PUT /api/hotel/v0/hotels/{hotelId}/yieldable_rateplans/{rateplanCode}/$rates` — save yieldable prices. */
  saveYieldableRates(
    params: { hotelId: number; rateplanCode: string; body: readonly YieldableRateTimeSlice[] },
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.request<Json>(
      "PUT",
      "/api/hotel/v0/hotels/{hotelId}/yieldable_rateplans/{rateplanCode}/$rates",
      { hotelId: params.hotelId, rateplanCode: params.rateplanCode },
      {},
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, PathValue>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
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
        if (this.appId !== undefined) {
          headers.set("App-Id", sanitizeHeaderValue(this.appId));
        }
        if (this.appKey !== undefined) {
          headers.set("App-Key", sanitizeHeaderValue(this.appKey));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
