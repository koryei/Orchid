import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type QueryParams } from "./client";
import { obj, safeSegment, safeText, stripPoison } from "./strict-object";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Marketcheck Cars API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi";
const SERVER_VERSION = "0.0.1";

const OPERATIONS = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry] as const));

interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function meta(operationId: string, name: string, description: string): ToolMeta {
  const operation = OPERATIONS.get(operationId);
  if (!operation) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return { name, description, method: operation.method, path: operation.path, operationId };
}

const pid = z.union([safeSegment, z.number().int().positive()]);
const vin = z
  .string()
  .min(10)
  .max(17)
  .regex(/^[A-Za-z0-9]+$/);
const strOpt = safeText.optional();
const numOpt = z.number().finite().optional();
const intOpt = z.number().int().optional();
const boolOpt = z.boolean().optional();
const sortOrder = z.enum(["asc", "desc", "ASC", "DESC"]).optional();
const country = z.enum(["US", "CA", "UK"]);

const paging = {
  rows: z.number().int().min(0).max(1000).optional(),
  start: z.number().int().min(0).optional(),
  sort_by: strOpt,
  sort_order: sortOrder,
};

const carFilters = {
  year: strOpt,
  make: strOpt,
  model: strOpt,
  trim: strOpt,
  vin: strOpt,
  price_range: strOpt,
  miles_range: strOpt,
  msrp_range: strOpt,
  dom_range: strOpt,
  latitude: numOpt,
  longitude: numOpt,
  radius: z.number().int().min(0).max(7000).optional(),
  zip: strOpt,
  state: strOpt,
  city: strOpt,
  dealer_id: strOpt,
  body_type: strOpt,
  transmission: strOpt,
  drivetrain: strOpt,
  fuel_type: strOpt,
  exterior_color: strOpt,
  interior_color: strOpt,
  facets: strOpt,
  range_facets: strOpt,
  stats: strOpt,
  country: strOpt,
  car_type: z.enum(["new", "used", "certified"]).optional(),
  ...paging,
};

const ukCarFilters = {
  ...carFilters,
  postal_code: strOpt,
  vrm: strOpt,
  variant: strOpt,
  county: strOpt,
};

const dealerFilters = {
  latitude: numOpt,
  longitude: numOpt,
  radius: intOpt,
  zip: strOpt,
  state: strOpt,
  city: strOpt,
  country: strOpt,
  dealer_type: z.enum(["franchise", "independent"]).optional(),
  listing_count_range: strOpt,
  inventory_url: strOpt,
  facets: strOpt,
  range_facets: strOpt,
  ...paging,
};

const listingFilters = {
  append_api_key: boolOpt,
  include_relevant_links: boolOpt,
};

const mediaFilters = { append_api_key: boolOpt };

const historyFilters = {
  page: z.number().int().min(0).optional(),
  include_duplicates: boolOpt,
  sort_order: sortOrder,
};

const autoCompleteFields = {
  field: safeText,
  input: safeText,
  year: strOpt,
  make: strOpt,
  model: strOpt,
  trim: strOpt,
  body_type: strOpt,
  vehicle_type: strOpt,
  transmission: strOpt,
  drivetrain: strOpt,
  fuel_type: strOpt,
  state: strOpt,
  city: strOpt,
  inventory_type: z.enum(["new", "used"]).optional(),
  ignore_case: boolOpt,
  term_counts: boolOpt,
  sort_by: z.enum(["index", "count"]).optional(),
  radius: intOpt,
  zip: strOpt,
  facet_min_count: numOpt,
};

const specFields = {
  year: strOpt,
  make: strOpt,
  model: strOpt,
  trim: strOpt,
  body_type: strOpt,
  body_subtype: strOpt,
  vehicle_type: strOpt,
  transmission: strOpt,
  drivetrain: strOpt,
  fuel_type: strOpt,
  engine: strOpt,
  engine_size: strOpt,
  engine_block: strOpt,
};

const rankBody = {
  listing_ids: z.array(safeSegment).min(1).max(100),
  ranking_criteria: z
    .object({
      price: z.number().min(0).max(1).optional(),
      miles: z.number().min(0).max(1).optional(),
      dom: z.number().min(0).max(1).optional(),
      dom_active: z.number().min(0).max(1).optional(),
      dom_180: z.number().min(0).max(1).optional(),
      is_certified: z.number().min(0).max(1).optional(),
      carfax_1_owner: z.number().min(0).max(1).optional(),
      carfax_clean_title: z.number().min(0).max(1).optional(),
    })
    .strict()
    .optional(),
};

/** Remove secret-looking values from a message before it reaches a client. */
function redact(message: string): string {
  return message
    .replace(/(api[_-]?key|token|authorization|bearer)(\s*[=:]\s*|\s+)[^\s,&;]+/gi, "$1=***")
    .replace(/[\r\n\u0000]+/g, " ");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? redact(error.message) : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(stripPoison(input));
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function tool<Schema extends z.ZodTypeAny>(
  metaInfo: ToolMeta,
  inputSchema: Schema,
  execute: (input: z.infer<Schema>) => Promise<unknown>
): McpTool {
  return {
    ...metaInfo,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, execute),
  };
}

const query = (input: QueryParams): QueryParams => ({ ...input });

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      meta(
        "getDealerInventoryActive",
        "get_dealer_inventory_active",
        "Get dealers active inventory listings matching search and filter criteria."
      ),
      obj(carFilters),
      (i) => client.getDealerInventoryActive({ ...i })
    ),
    tool(
      meta("getRecallHistory", "get_recall_history", "Get recall information for a VIN, optionally paged."),
      obj({ vin, page: z.number().int().min(0).optional() }),
      (i) => client.getRecallHistory(i.vin, { page: i.page })
    ),
    tool(
      meta("getClientFilters", "get_client_filters", "Get the client filters configured for a country as CSV."),
      obj({ country }),
      (i) => client.getClientFilters(i.country)
    ),
    tool(
      meta("setClientFilters", "set_client_filters", "Set client filters for a country from a CSV payload."),
      obj({ country, csvfile: safeText }),
      (i) => client.setClientFilters(i.country, i.csvfile)
    ),
    tool(
      meta("crmCheck", "crm_check", "Check whether a VIN had a listing after a stipulated sale date (YYYYMMDD)."),
      obj({ vin, sale_date: z.string().regex(/^\d{8}$/) }),
      (i) => client.crmCheck(i.vin, i.sale_date)
    ),
    tool(
      meta("getUkDealer", "get_uk_dealer", "Get a UK dealer's information by id."),
      obj({ id: pid, provider: boolOpt }),
      (i) => client.getUkDealer(i.id, { provider: i.provider })
    ),
    tool(
      meta("getDealer", "get_dealer", "Get a car dealer's information by id."),
      obj({ id: pid, provider: boolOpt }),
      (i) => client.getDealer(i.id, { provider: i.provider })
    ),
    tool(
      meta("getHeavyEquipmentDealer", "get_heavy_equipment_dealer", "Get a heavy equipment dealer's information by id."),
      obj({ id: pid, provider: boolOpt }),
      (i) => client.getHeavyEquipmentDealer(i.id, { provider: i.provider })
    ),
    tool(
      meta("getMotorcycleDealer", "get_motorcycle_dealer", "Get a motorcycle dealer's information by id."),
      obj({ id: pid, provider: boolOpt }),
      (i) => client.getMotorcycleDealer(i.id, { provider: i.provider })
    ),
    tool(
      meta("getRvDealer", "get_rv_dealer", "Get an RV dealer's information by id."),
      obj({ id: pid, provider: boolOpt }),
      (i) => client.getRvDealer(i.id, { provider: i.provider })
    ),
    tool(
      meta("dealerSearch", "dealer_search", "Find car dealers around a point, zip, city or state."),
      obj(dealerFilters),
      (i) => client.dealerSearch({ ...i })
    ),
    tool(
      meta("dealerSearchUk", "dealer_search_uk", "Find UK car dealers around a point, postal code, county or city."),
      obj({ ...dealerFilters, county: strOpt, postal_code: strOpt }),
      (i) => client.dealerSearchUk({ ...i })
    ),
    tool(
      meta("dealerSearchHeavyEquipment", "dealer_search_heavy_equipment", "Find heavy equipment dealers around a location."),
      obj(dealerFilters),
      (i) => client.dealerSearchHeavyEquipment({ ...i })
    ),
    tool(
      meta("dealerSearchMotorcycle", "dealer_search_motorcycle", "Find motorcycle dealers around a location."),
      obj(dealerFilters),
      (i) => client.dealerSearchMotorcycle({ ...i })
    ),
    tool(
      meta("dealerSearchRv", "dealer_search_rv", "Find RV dealers around a location."),
      obj(dealerFilters),
      (i) => client.dealerSearchRv({ ...i })
    ),
    tool(
      meta("decodeViaEPI", "decode_via_epi", "Decode a VIN to car specifications with the EPI decoder."),
      obj({ vin }),
      (i) => client.decodeViaEPI(i.vin)
    ),
    tool(
      meta("decodeViaNeoVIN", "decode_via_neovin", "Decode a VIN to car specifications with the NeoVIN decoder."),
      obj({ vin, include_generic: boolOpt, force_decode: boolOpt }),
      (i) => client.decodeViaNeoVIN(i.vin, { include_generic: i.include_generic, force_decode: i.force_decode })
    ),
    tool(
      meta("decode", "decode_car", "Decode a VIN to car specifications."),
      obj({ vin }),
      (i) => client.decode(i.vin)
    ),
    tool(
      meta("getUkCarHistory", "get_uk_car_history", "Get online listing history for a UK car identified by VRM."),
      obj({ vrm: safeSegment, ...historyFilters }),
      (i) =>
        client.getUkCarHistory(i.vrm, {
          page: i.page,
          include_duplicates: i.include_duplicates,
          sort_order: i.sort_order,
        })
    ),
    tool(
      meta("getCarHistory", "get_car_history", "Get online listing history for a car identified by VIN."),
      obj({ vin, fields: strOpt, ...historyFilters }),
      (i) =>
        client.getCarHistory(i.vin, {
          fields: i.fields,
          page: i.page,
          include_duplicates: i.include_duplicates,
          sort_order: i.sort_order,
        })
    ),
    tool(
      meta("getCachedImage", "get_cached_image", "Fetch the cached image of a listing."),
      obj({ listingID: safeSegment, imageID: safeSegment }),
      (i) => client.getCachedImage(i.listingID, i.imageID)
    ),
    tool(
      meta("getAuctionListing", "get_auction_listing", "Get an auction car listing by id."),
      obj({ id: pid, ...listingFilters }),
      (i) =>
        client.getAuctionListing(
          i.id,
          query({ append_api_key: i.append_api_key, include_relevant_links: i.include_relevant_links })
        )
    ),
    tool(
      meta(
        "getAuctionListingExtra",
        "get_auction_listing_extra",
        "Get options, features and seller comments for an auction listing."
      ),
      obj({ id: pid }),
      (i) => client.getAuctionListingExtra(i.id)
    ),
    tool(
      meta("getAuctionListingMedia", "get_auction_listing_media", "Get media for an auction car listing by id."),
      obj({ id: pid, ...mediaFilters }),
      (i) => client.getAuctionListingMedia(i.id, { append_api_key: i.append_api_key })
    ),
    tool(
      meta("getFsboListing", "get_fsbo_listing", "Get a private party car listing by id."),
      obj({ id: pid, ...listingFilters }),
      (i) =>
        client.getFsboListing(
          i.id,
          query({ append_api_key: i.append_api_key, include_relevant_links: i.include_relevant_links })
        )
    ),
    tool(
      meta(
        "getFsboListingExtra",
        "get_fsbo_listing_extra",
        "Get options, features and seller comments for a private party listing."
      ),
      obj({ id: pid }),
      (i) => client.getFsboListingExtra(i.id)
    ),
    tool(
      meta("getFsboListingMedia", "get_fsbo_listing_media", "Get media for a private party car listing by id."),
      obj({ id: pid, ...mediaFilters }),
      (i) => client.getFsboListingMedia(i.id, { append_api_key: i.append_api_key })
    ),
    tool(
      meta("getUkListing", "get_uk_listing", "Get a UK car listing by id."),
      obj({ id: pid, ...mediaFilters }),
      (i) => client.getUkListing(i.id, { append_api_key: i.append_api_key })
    ),
    tool(
      meta("getUkListingExtra", "get_uk_listing_extra", "Get options, features and seller comments for a UK listing."),
      obj({ id: pid }),
      (i) => client.getUkListingExtra(i.id)
    ),
    tool(
      meta("getUkListingMedia", "get_uk_listing_media", "Get media for a UK car listing by id."),
      obj({ id: pid, ...mediaFilters }),
      (i) => client.getUkListingMedia(i.id, { append_api_key: i.append_api_key })
    ),
    tool(
      meta("getListing", "get_listing", "Get a car listing by id."),
      obj({ id: pid, ...listingFilters }),
      (i) =>
        client.getListing(
          i.id,
          query({ append_api_key: i.append_api_key, include_relevant_links: i.include_relevant_links })
        )
    ),
    tool(
      meta("getListingExtra", "get_listing_extra", "Get options, features and seller comments for a listing."),
      obj({ id: pid }),
      (i) => client.getListingExtra(i.id)
    ),
    tool(
      meta("getListingMedia", "get_listing_media", "Get media for a car listing by id."),
      obj({ id: pid, ...mediaFilters }),
      (i) => client.getListingMedia(i.id, { append_api_key: i.append_api_key })
    ),
    tool(
      meta("getHeavyEquipmentListing", "get_heavy_equipment_listing", "Get a heavy equipment listing by id."),
      obj({ id: pid }),
      (i) => client.getHeavyEquipmentListing(i.id)
    ),
    tool(
      meta(
        "getHeavyEquipmentListingExtra",
        "get_heavy_equipment_listing_extra",
        "Get options, features and seller comments for a heavy equipment listing."
      ),
      obj({ id: pid }),
      (i) => client.getHeavyEquipmentListingExtra(i.id)
    ),
    tool(
      meta("getHeavyEquipmentListingMedia", "get_heavy_equipment_listing_media", "Get media for a heavy equipment listing by id."),
      obj({ id: pid }),
      (i) => client.getHeavyEquipmentListingMedia(i.id)
    ),
    tool(
      meta("getMotorcycleListing", "get_motorcycle_listing", "Get a motorcycle listing by id."),
      obj({ id: pid }),
      (i) => client.getMotorcycleListing(i.id)
    ),
    tool(
      meta(
        "getMotorcycleListingExtra",
        "get_motorcycle_listing_extra",
        "Get options, features and seller comments for a motorcycle listing."
      ),
      obj({ id: pid }),
      (i) => client.getMotorcycleListingExtra(i.id)
    ),
    tool(
      meta("getMotorcycleListingMedia", "get_motorcycle_listing_media", "Get media for a motorcycle listing by id."),
      obj({ id: pid }),
      (i) => client.getMotorcycleListingMedia(i.id)
    ),
    tool(
      meta("getUkRvListing", "get_uk_rv_listing", "Get a UK RV listing by id."),
      obj({ id: pid }),
      (i) => client.getUkRvListing(i.id)
    ),
    tool(
      meta("getUkRvListingExtra", "get_uk_rv_listing_extra", "Get options, features and seller comments for a UK RV listing."),
      obj({ id: pid }),
      (i) => client.getUkRvListingExtra(i.id)
    ),
    tool(
      meta("getUkRvListingMedia", "get_uk_rv_listing_media", "Get media for a UK RV listing by id."),
      obj({ id: pid }),
      (i) => client.getUkRvListingMedia(i.id)
    ),
    tool(
      meta("getRvListing", "get_rv_listing", "Get an RV listing by id."),
      obj({ id: pid }),
      (i) => client.getRvListing(i.id)
    ),
    tool(
      meta("getRvListingExtra", "get_rv_listing_extra", "Get options, features and seller comments for an RV listing."),
      obj({ id: pid }),
      (i) => client.getRvListingExtra(i.id)
    ),
    tool(
      meta("getRvListingMedia", "get_rv_listing_media", "Get media for an RV listing by id."),
      obj({ id: pid }),
      (i) => client.getRvListingMedia(i.id)
    ),
    tool(
      meta("getMDS", "get_market_days_supply", "Get Market Days Supply for a VIN, year-make-model-trim or location."),
      obj({
        vin: strOpt,
        exact: boolOpt,
        latitude: numOpt,
        longitude: numOpt,
        radius: intOpt,
        zip: strOpt,
        msa_code: strOpt,
        country: strOpt,
        state: strOpt,
        city: strOpt,
        ymmt: strOpt,
        year: strOpt,
        make: strOpt,
        model: strOpt,
        trim: strOpt,
        dealer_id: strOpt,
        price_range: strOpt,
        miles_range: strOpt,
        dom_range: strOpt,
      }),
      (i) => client.getMDS({ ...i })
    ),
    tool(
      meta("getPopularCars", "get_popular_cars", "Get the top 50 popular cars nationally, by state or city."),
      obj({
        car_type: z.enum(["new", "used"]),
        state: strOpt,
        city_state: strOpt,
        country: z.enum(["us", "ca", "US", "CA"]).optional(),
      }),
      (i) => client.getPopularCars(i.car_type, { state: i.state, city_state: i.city_state, country: i.country })
    ),
    tool(
      meta("predictCarPrice", "predict_car_price", "Predict a car price from its specifications."),
      obj({
        car_type: z.enum(["used", "new"]),
        vin: strOpt,
        year: z.number().int().optional(),
        make: strOpt,
        model: strOpt,
        trim: strOpt,
        is_certified: boolOpt,
        carfax_1_owner: boolOpt,
        carfax_clean_title: boolOpt,
        base_exterior_color: strOpt,
        base_interior_color: strOpt,
        transmission: z.enum(["Manual", "Automatic"]).optional(),
        drivetrain: z.enum(["4WD", "AWD", "FWD", "RWD"]).optional(),
        engine_size: numOpt,
        engine_block: z.enum(["I", "V", "H"]).optional(),
        cylinders: z.number().int().optional(),
        doors: z.number().int().optional(),
        highway_mpg: z.number().int().optional(),
        city_mpg: z.number().int().optional(),
        latitude: numOpt,
        longitude: numOpt,
        miles: z.number().int().optional(),
        zip: strOpt,
        country: z.enum(["us", "ca"]).optional(),
      }),
      (i) => client.predictCarPrice(i.car_type, { ...i })
    ),
    tool(
      meta("fareValue", "get_uk_fare_value", "Predict the UK fair market value of a car from YMMT and miles."),
      obj({
        vrm: strOpt,
        year: z.number().int().optional(),
        make: strOpt,
        model: strOpt,
        variant: strOpt,
        miles: z.number().int().optional(),
        postal_code: strOpt,
        radius: z.number().int().min(0).max(100).optional(),
      }),
      (i) => client.fareValue({ ...i })
    ),
    tool(
      meta("predictUkCarPrice", "predict_uk_car_price", "Predict a UK car price from its specifications."),
      obj({
        vrm: strOpt,
        year: z.number().int().optional(),
        make: strOpt,
        model: strOpt,
        trim: strOpt,
        base_exterior_color: strOpt,
        transmission: z.enum(["Manual", "Automatic"]).optional(),
        drivetrain: strOpt,
        engine_size: numOpt,
        cylinders: z.number().int().optional(),
        doors: z.number().int().optional(),
        fuel_type: strOpt,
        highway_mpg: numOpt,
        city_mpg: numOpt,
        combined_mpg: numOpt,
        latitude: numOpt,
        longitude: numOpt,
        miles: z.number().int().optional(),
        zip: strOpt,
      }),
      (i) => client.predictUkCarPrice({ ...i })
    ),
    tool(
      meta("getSalesCount", "get_sales_count", "Get sales counts by make, model, year, trim or taxonomy VIN."),
      obj({
        car_type: z.enum(["new", "used"]).optional(),
        make: strOpt,
        mm: strOpt,
        ymm: strOpt,
        ymmt: strOpt,
        taxonomy_vin: strOpt,
        state: strOpt,
        city_state: strOpt,
        vin: strOpt,
        country: z.enum(["us", "ca", "US", "CA"]).optional(),
      }),
      (i) => client.getSalesCount({ ...i })
    ),
    tool(
      meta("searchActiveCars", "search_active_cars", "Search active car listings with the full filter, facet and stats set."),
      obj(carFilters),
      (i) => client.searchActiveCars({ ...i })
    ),
    tool(
      meta("searchAndRankCar", "search_and_rank_car", "Rank active car listings using weighted ranking criteria."),
      obj({ ...rankBody, page: z.number().int().min(0).optional() }),
      (i) =>
        client.searchAndRankCar(
          { listing_ids: i.listing_ids, ranking_criteria: i.ranking_criteria },
          { page: i.page }
        )
    ),
    tool(
      meta("rankCar", "rank_car", "Rank a supplied list of car listing ids."),
      obj(rankBody),
      (i) => client.rankCar({ listing_ids: i.listing_ids, ranking_criteria: i.ranking_criteria })
    ),
    tool(
      meta("searchAuctionCars", "search_auction_cars", "Search active auction car listings."),
      obj({ ...carFilters, title_type: z.enum(["clean", "salvage"]).optional() }),
      (i) => client.searchAuctionCars({ ...i })
    ),
    tool(
      meta("autoComplete", "auto_complete", "Auto-complete a car search input field."),
      obj({
        ...autoCompleteFields,
        seller_type: strOpt,
        include_non_vin_listings: z.enum(["true", "false"]).optional(),
      }),
      (i) => client.autoComplete({ ...i })
    ),
    tool(
      meta("searchFsboCars", "search_fsbo_cars", "Search active private party (FSBO) car listings."),
      obj(carFilters),
      (i) => client.searchFsboCars({ ...i })
    ),
    tool(
      meta("oemSearch", "oem_search", "Search OEM incentive offers (lease, finance, cash)."),
      obj({
        offer_type: z.enum(["lease", "finance", "cash"]).optional(),
        year: strOpt,
        make: strOpt,
        model: strOpt,
        trim: strOpt,
        msrp: strOpt,
        apr: strOpt,
        monthly: strOpt,
        down_payment: strOpt,
        duration: strOpt,
        zip: strOpt,
        city: strOpt,
        state: strOpt,
        country: strOpt,
        latitude: numOpt,
        longitude: numOpt,
        radius: intOpt,
        search_text: strOpt,
        facets: strOpt,
        range_facets: strOpt,
        stats: strOpt,
        ...paging,
      }),
      (i) => client.oemSearch({ ...i })
    ),
    tool(
      meta("searchRecentCars", "search_recent_cars", "Search recently active car listings (past 90 days)."),
      obj({ ...carFilters, sold: boolOpt, expired: z.enum(["true", "false"]).optional() }),
      (i) => client.searchRecentCars({ ...i })
    ),
    tool(
      meta("searchUkCars", "search_uk_cars", "Search active UK car listings."),
      obj({ ...ukCarFilters, count: z.number().int().optional() }),
      (i) => client.searchUkCars({ ...i })
    ),
    tool(
      meta("searchRecentUkCars", "search_recent_uk_cars", "Search recently active UK car listings (past 90 days)."),
      obj({ ...ukCarFilters, sold: boolOpt }),
      (i) => client.searchRecentUkCars({ ...i })
    ),
    tool(
      meta("searchHeavyEquipment", "search_heavy_equipment", "Search active heavy equipment listings."),
      obj({ ...carFilters, category: strOpt, sub_category: strOpt, hours_used_range: strOpt }),
      (i) => client.searchHeavyEquipment({ ...i })
    ),
    tool(
      meta(
        "heavyEquipmentAutoComplete",
        "heavy_equipment_auto_complete",
        "Auto-complete a heavy equipment search input field."
      ),
      obj({ ...autoCompleteFields, category: strOpt, sub_category: strOpt, color: strOpt, seller_type: strOpt }),
      (i) => client.heavyEquipmentAutoComplete({ ...i })
    ),
    tool(
      meta("searchMotorcycles", "search_motorcycles", "Search active motorcycle listings."),
      obj({ ...carFilters, taxonomy_vin: strOpt, color: strOpt, cylinders: strOpt }),
      (i) => client.searchMotorcycles({ ...i })
    ),
    tool(
      meta("motorcycleAutoComplete", "motorcycle_auto_complete", "Auto-complete a motorcycle search input field."),
      obj({ ...autoCompleteFields, color: strOpt, seller_type: strOpt }),
      (i) => client.motorcycleAutoComplete({ ...i })
    ),
    tool(
      meta("searchRvs", "search_rvs", "Search active RV listings."),
      obj({
        ...carFilters,
        year_range: strOpt,
        model_o: strOpt,
        sleeps: strOpt,
        slideouts: strOpt,
        length_range: strOpt,
      }),
      (i) => client.searchRvs({ ...i })
    ),
    tool(
      meta("rvAutoComplete", "rv_auto_complete", "Auto-complete an RV search input field."),
      obj({ ...autoCompleteFields, color: strOpt, seller_type: strOpt }),
      (i) => client.rvAutoComplete({ ...i })
    ),
    tool(
      meta("searchUkRvs", "search_uk_rvs", "Search active UK RV listings."),
      obj({
        ...ukCarFilters,
        year_range: strOpt,
        mtplm: strOpt,
        sub_category: strOpt,
        berths: strOpt,
        width_range: strOpt,
      }),
      (i) => client.searchUkRvs({ ...i })
    ),
    tool(
      meta("specsAutoComplete", "specs_auto_complete", "Auto-complete a field from the VIN decoder taxonomy."),
      obj({
        ...specFields,
        field: safeText,
        input: safeText,
        ignore_case: boolOpt,
        facet_min_count: numOpt,
      }),
      (i) => client.specsAutoComplete({ ...i })
    ),
    tool(
      meta("getTaxonomyTerms", "get_taxonomy_terms", "Get unique terms for fields from the VIN decoder taxonomy."),
      obj({ field: safeText, ...specFields }),
      (i) => client.getTaxonomyTerms(i.field, { ...i })
    ),
    tool(
      meta(
        "getDailyStats",
        "get_daily_stats",
        "Get national, state and city level price, miles and days on market stats."
      ),
      obj({
        country: z.enum(["us", "ca"]).optional(),
        car_type: z.enum(["new", "used"]).optional(),
        ymm: strOpt,
        ymmt: strOpt,
        taxonomy_vin: strOpt,
        vin: strOpt,
        state: strOpt,
        city_state: strOpt,
      }),
      (i) => client.getDailyStats({ ...i })
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
