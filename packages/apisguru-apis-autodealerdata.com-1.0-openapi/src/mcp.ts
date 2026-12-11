import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, redact, type EndpointSpec, type QueryParams } from "./client";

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

/** Semantic MCP server exposing every operation of the CIS Automotive API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-autodealerdata.com-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const OPERATIONS = new Map<string, EndpointSpec>(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));

function operation(operationId: string): EndpointSpec {
  const found = OPERATIONS.get(operationId);
  if (!found) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return found;
}

/**
 * Strict object schema: unknown keys are rejected, every string is bounded so
 * an oversized payload cannot be validated, and the parsed value is a fresh
 * plain object (Zod never assigns an attacker key onto a prototype).
 */
export function obj<T extends z.ZodRawShape>(fields: T): z.ZodObject<T, "strict"> {
  return z.object(fields).strict();
}

const jwt = z.string().min(1).max(4096);
const brandName = z.string().min(1).max(256);
const regionName = z.string().min(1).max(256).optional();
const modelName = z.string().min(1).max(256);
const vin = z.string().min(11).max(17);
const date = z.string().max(32).regex(/^\d{4}-\d{2}-\d{2}$/);
const zipCode = z.number().int().min(0);
const dealerID = z.number().int().min(0);
const page = z.number().int().min(1).optional();
const newCars = z.boolean().optional();
const apiID = z.string().min(1).max(256);
const apiKey = z.string().min(1).max(1024);

const jwtFields = { jwt };
const brandFields = { jwt, brandName };
const brandRegionFields = { jwt, brandName, regionName };
const regionFields = { jwt, regionName };
const credentials = { apiID, apiKey };
const paging = { page, newCars };

/** Request payload derived from validated tool input. */
interface CallRequest {
  readonly query?: QueryParams;
  readonly body?: unknown;
}

/** Outcome of validating and mapping raw tool input. */
interface ResolvedCall {
  readonly ok: boolean;
  readonly message: string;
  readonly request: CallRequest;
}

/** A tool definition with the schema generics erased inside a closure. */
interface ToolDef {
  readonly operationId: string;
  readonly name: string;
  readonly description: string;
  readonly schema: z.ZodTypeAny;
  readonly resolve: (input: unknown) => ResolvedCall;
}

/** Declare a tool definition, keeping full type inference for the mapper. */
function def<Schema extends z.ZodTypeAny>(definition: {
  readonly operationId: string;
  readonly name: string;
  readonly description: string;
  readonly schema: Schema;
  readonly call: (input: z.infer<Schema>) => CallRequest;
}): ToolDef {
  return {
    operationId: definition.operationId,
    name: definition.name,
    description: definition.description,
    schema: definition.schema,
    resolve: (input: unknown): ResolvedCall => {
      const parsed = definition.schema.safeParse(input);
      if (!parsed.success) {
        const issues = parsed.error.issues
          .slice(0, 5)
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        return { ok: false, message: `Invalid input: ${redact(issues).slice(0, 300)}`, request: {} };
      }
      return { ok: true, message: "", request: definition.call(parsed.data) };
    },
  };
}

function failureResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redact(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

async function invoke(
  client: OrchidClient,
  operationSpec: EndpointSpec,
  request: CallRequest
): Promise<McpToolResult> {
  try {
    const data = await client.call(operationSpec.method, operationSpec.path, request);
    return { content: [{ type: "text", text: JSON.stringify(data ?? null) }] };
  } catch (error) {
    return failureResult(error);
  }
}

function tool(definition: ToolDef, client: OrchidClient): McpTool {
  const operationSpec = operation(definition.operationId);
  return {
    name: definition.name,
    description: definition.description,
    method: operationSpec.method,
    path: operationSpec.path,
    operationId: definition.operationId,
    inputSchema: definition.schema,
    handler: async (input: unknown) => {
      const resolved = definition.resolve(input);
      if (!resolved.ok) {
        return { content: [{ type: "text", text: resolved.message }], isError: true };
      }
      return invoke(client, operationSpec, resolved.request);
    },
  };
}

const listing2Fields = {
  jwt,
  dealerID: dealerID.optional(),
  zipCode: zipCode.optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  radius: z.number().min(0).optional(),
  regionName,
  brandName: brandName.optional(),
  modelName: modelName.optional(),
  modelYear: z.number().int().optional(),
  mileageLow: z.number().int().min(0).optional(),
  mileageHigh: z.number().int().min(0).optional(),
  startDate: date.optional(),
  endDate: date.optional(),
  daysBack: z.number().int().min(1).max(45).optional(),
  page,
  newCars,
  extendedSearch: z.boolean().optional(),
};

const valuationFields = {
  jwt,
  vin,
  dealerID: dealerID.optional(),
  zipCode: zipCode.optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  radius: z.number().min(0).optional(),
  regionName,
  mileageLow: z.number().int().min(0).optional(),
  mileageHigh: z.number().int().min(0).optional(),
  startDate: date.optional(),
  endDate: date.optional(),
  daysBack: z.number().int().min(1).max(45).optional(),
  newCars: z.boolean().optional(),
  extendedSearch: z.boolean().optional(),
  sameYear: z.boolean().optional(),
};

const TOOL_DEFS: readonly ToolDef[] = [
  def({
    operationId: "daysSupply_daysSupply_get",
    name: "days_supply",
    description: "Days of supply left on dealer lots for a brand and region, with average, median, stdDev and variance.",
    schema: obj(brandRegionFields),
    call: (i) => ({ query: { jwt: i.jwt, brandName: i.brandName, regionName: i.regionName } }),
  }),
  def({
    operationId: "daysToSell_daysToSell_get",
    name: "days_to_sell",
    description: "Days a vehicle takes to sell for a brand and region, with average, median, stdDev and variance.",
    schema: obj(brandRegionFields),
    call: (i) => ({ query: { jwt: i.jwt, brandName: i.brandName, regionName: i.regionName } }),
  }),
  def({
    operationId: "getBrandNames_getBrands_get",
    name: "get_brands",
    description: "List of vehicle brand names usable as arguments of the other endpoints.",
    schema: obj(jwtFields),
    call: (i) => ({ query: { jwt: i.jwt } }),
  }),
  def({
    operationId: "getDealers_getDealers_get",
    name: "get_dealers",
    description: "Dealership information in a zip code using the first four digits of the zip.",
    schema: obj({ jwt, zipCode }),
    call: (i) => ({ query: { jwt: i.jwt, zipCode: i.zipCode } }),
  }),
  def({
    operationId: "getDealers_getDealersByID_get",
    name: "get_dealers_by_id",
    description: "Dealership information for a single internal dealer id.",
    schema: obj({ jwt, dealerID }),
    call: (i) => ({ query: { jwt: i.jwt, dealerID: i.dealerID } }),
  }),
  def({
    operationId: "getDealers_getDealersByRegion_get",
    name: "get_dealers_by_region",
    description: "Paginated dealership information for a region (up to 30 dealers per page).",
    schema: obj({ ...regionFields, page }),
    call: (i) => ({ query: { jwt: i.jwt, regionName: i.regionName, page: i.page } }),
  }),
  def({
    operationId: "getModelNamesAll_getInactiveModels_get",
    name: "get_inactive_models",
    description: "Model names of a brand including discontinued models.",
    schema: obj(brandFields),
    call: (i) => ({ query: { jwt: i.jwt, brandName: i.brandName } }),
  }),
  def({
    operationId: "getModelNames_getModels_get",
    name: "get_models",
    description: "Model names of currently active models for a brand.",
    schema: obj(brandFields),
    call: (i) => ({ query: { jwt: i.jwt, brandName: i.brandName } }),
  }),
  def({
    operationId: "getRegionBrandMarketShare_getRegionBrandMarketShare_get",
    name: "get_region_brand_market_share",
    description: "Market share of a brand in a region by vehicles sold over the last 45 days.",
    schema: obj(brandRegionFields),
    call: (i) => ({ query: { jwt: i.jwt, brandName: i.brandName, regionName: i.regionName } }),
  }),
  def({
    operationId: "getRegionMarketShare_getRegionMarketShare_get",
    name: "get_region_market_share",
    description: "Market share of all brands in a region by vehicles sold over the last 45 days.",
    schema: obj(regionFields),
    call: (i) => ({ query: { jwt: i.jwt, regionName: i.regionName } }),
  }),
  def({
    operationId: "getRegions_getRegions_get",
    name: "get_regions",
    description: "List of region names usable as arguments of the other endpoints.",
    schema: obj(jwtFields),
    call: (i) => ({ query: { jwt: i.jwt } }),
  }),
  def({
    operationId: "getSubUserKeys_getSubUserKeys_get",
    name: "get_sub_user_keys",
    description: "All issued sub user API keys, including active and revoked keys.",
    schema: obj(credentials),
    call: (i) => ({ query: { apiID: i.apiID, apiKey: i.apiKey } }),
  }),
  def({
    operationId: "makeToken_getToken_get",
    name: "get_token",
    description: "Exchange API credentials for a JSON Web Token used by every other endpoint.",
    schema: obj(credentials),
    call: (i) => ({ query: { apiID: i.apiID, apiKey: i.apiKey } }),
  }),
  def({
    operationId: "makeToken_getToken_post",
    name: "post_token",
    description: "Exchange API credentials for a JSON Web Token using the POST variant.",
    schema: obj(credentials),
    call: (i) => ({ query: { apiID: i.apiID, apiKey: i.apiKey } }),
  }),
  def({
    operationId: "getAvgListPrice_listPrice_get",
    name: "list_price",
    description: "Average, median, stdDev and variance of the ask price of new vehicles over 15 days.",
    schema: obj(brandRegionFields),
    call: (i) => ({ query: { jwt: i.jwt, brandName: i.brandName, regionName: i.regionName } }),
  }),
  def({
    operationId: "getListingsByDealer_listings_get",
    name: "listings",
    description: "Dealer listings over the last 45 days by dealer id, paginated in chunks of 20.",
    schema: obj({ jwt, dealerID, ...paging }),
    call: (i) => ({ query: { jwt: i.jwt, dealerID: i.dealerID, page: i.page, newCars: i.newCars } }),
  }),
  def({
    operationId: "getListings2_listings2_get",
    name: "listings2",
    description: "Flexible listing search over location, vehicle and time criteria (max 45 day interval).",
    schema: obj(listing2Fields),
    call: (i) => ({
      query: {
        jwt: i.jwt,
        dealerID: i.dealerID,
        zipCode: i.zipCode,
        latitude: i.latitude,
        longitude: i.longitude,
        radius: i.radius,
        regionName: i.regionName,
        brandName: i.brandName,
        modelName: i.modelName,
        modelYear: i.modelYear,
        mileageLow: i.mileageLow,
        mileageHigh: i.mileageHigh,
        startDate: i.startDate,
        endDate: i.endDate,
        daysBack: i.daysBack,
        page: i.page,
        newCars: i.newCars,
        extendedSearch: i.extendedSearch,
      },
    }),
  }),
  def({
    operationId: "getListingsByDealer_listingsByDate_get",
    name: "listings_by_date",
    description: "Dealer listings within a date range of at most 45 days by dealer id.",
    schema: obj({ jwt, dealerID, startDate: date, endDate: date, ...paging }),
    call: (i) => ({
      query: {
        jwt: i.jwt,
        dealerID: i.dealerID,
        startDate: i.startDate,
        endDate: i.endDate,
        page: i.page,
        newCars: i.newCars,
      },
    }),
  }),
  def({
    operationId: "getListingsByRegion_listingsByRegion_get",
    name: "listings_by_region",
    description: "Listings active in a region over up to the last 45 days for one model.",
    schema: obj({
      jwt,
      regionName: z.string().min(1).max(256),
      modelName,
      daysBack: z.number().int().min(1).max(45).optional(),
      ...paging,
    }),
    call: (i) => ({
      query: {
        jwt: i.jwt,
        regionName: i.regionName,
        modelName: i.modelName,
        daysBack: i.daysBack,
        page: i.page,
        newCars: i.newCars,
      },
    }),
  }),
  def({
    operationId: "getListingsByRegionAndDate_listingsByRegionAndDate_get",
    name: "listings_by_region_and_date",
    description: "Region listings active within [startDate, endDate) with a maximum range of 45 days.",
    schema: obj({
      jwt,
      regionName: z.string().min(1).max(256),
      modelName,
      startDate: date,
      endDate: date,
      ...paging,
    }),
    call: (i) => ({
      query: {
        jwt: i.jwt,
        regionName: i.regionName,
        modelName: i.modelName,
        startDate: i.startDate,
        endDate: i.endDate,
        page: i.page,
        newCars: i.newCars,
      },
    }),
  }),
  def({
    operationId: "listingsByZipCode_listingsByZipCode_get",
    name: "listings_by_zip_code",
    description: "Listings of dealerships in a zip code over up to the last 45 days.",
    schema: obj({ jwt, zipCode, ...paging, modelName: modelName.optional() }),
    call: (i) => ({
      query: { jwt: i.jwt, zipCode: i.zipCode, page: i.page, newCars: i.newCars, modelName: i.modelName },
    }),
  }),
  def({
    operationId: "listingsByZipCodeAndDate_listingsByZipCodeAndDate_get",
    name: "listings_by_zip_code_and_date",
    description: "Zip code listings within a date range, optionally filtered by model name.",
    schema: obj({ jwt, zipCode, startDate: date, endDate: date, ...paging, modelName: modelName.optional() }),
    call: (i) => ({
      query: {
        jwt: i.jwt,
        zipCode: i.zipCode,
        startDate: i.startDate,
        endDate: i.endDate,
        page: i.page,
        newCars: i.newCars,
        modelName: i.modelName,
      },
    }),
  }),
  def({
    operationId: "makeSubUserKey_makeSubUserKey_post",
    name: "make_sub_user_key",
    description: "Create a sub user API key that can be embedded in frontend applications.",
    schema: obj({
      ...credentials,
      siteName: z.string().min(1).max(256).optional(),
      endPoints: z.array(z.string().min(1).max(256)).max(64).optional(),
    }),
    call: (i) => ({
      query: { apiID: i.apiID, apiKey: i.apiKey, siteName: i.siteName },
      body: { endPoints: i.endPoints ?? ["*"] },
    }),
  }),
  def({
    operationId: "getModelUsedDist_modelYearDist_get",
    name: "model_year_dist",
    description: "Used market share of model year by model in a region over the last 45 days.",
    schema: obj({ jwt, modelName, brandName, regionName }),
    call: (i) => ({
      query: { jwt: i.jwt, modelName: i.modelName, brandName: i.brandName, regionName: i.regionName },
    }),
  }),
  def({
    operationId: "getDealerSales_regionDailySales_get",
    name: "region_daily_sales",
    description: "Brand sales by region and day (day in YYYY-MM-DD format).",
    schema: obj({ jwt, brandName, regionName: z.string().min(1).max(256), day: date }),
    call: (i) => ({ query: { jwt: i.jwt, brandName: i.brandName, regionName: i.regionName, day: i.day } }),
  }),
  def({
    operationId: "getDealerSales_regionSales_get",
    name: "region_sales",
    description: "Brand sales by region and month, broken down by day (month in YYYY-MM-DD format).",
    schema: obj({ jwt, brandName, regionName: z.string().min(1).max(256), month: date }),
    call: (i) => ({ query: { jwt: i.jwt, brandName: i.brandName, regionName: i.regionName, month: i.month } }),
  }),
  def({
    operationId: "revokeSubUserKey_revokeSubUserKey_put",
    name: "revoke_sub_user_key",
    description: "Revoke a sub user API key by UUID; the action cannot be undone.",
    schema: obj({ ...credentials, subUserKeyUUID: z.string().min(1).max(256) }),
    call: (i) => ({ query: { apiID: i.apiID, apiKey: i.apiKey, subUserKeyUUID: i.subUserKeyUUID } }),
  }),
  def({
    operationId: "getAvgSalePrice_salePrice_get",
    name: "sale_price",
    description: "Average, median, stdDev and variance of the sale price of new vehicles over 15 days.",
    schema: obj(brandRegionFields),
    call: (i) => ({ query: { jwt: i.jwt, brandName: i.brandName, regionName: i.regionName } }),
  }),
  def({
    operationId: "getModelSaleBuckets_salePriceHistogram_get",
    name: "sale_price_histogram",
    description: "Histogram of the sale price of vehicles over 45 days for a model and region, bucketed per $1000.",
    schema: obj({ jwt, modelName, brandName, regionName }),
    call: (i) => ({
      query: { jwt: i.jwt, modelName: i.modelName, brandName: i.brandName, regionName: i.regionName },
    }),
  }),
  def({
    operationId: "getMarket3_similarSalePrice_get",
    name: "similar_sale_price",
    description: "Average, stdDev and count of sale price and mileage of similar vehicles for a VIN.",
    schema: obj({
      jwt,
      vin,
      regionName,
      daysBack: z.number().int().min(1).max(120).optional(),
      sameYear: z.boolean().optional(),
    }),
    call: (i) => ({
      query: { jwt: i.jwt, vin: i.vin, regionName: i.regionName, daysBack: i.daysBack, sameYear: i.sameYear },
    }),
  }),
  def({
    operationId: "getTopModels_topModels_get",
    name: "top_models",
    description: "Sales ranking of models in a region over the last 45 days.",
    schema: obj(regionFields),
    call: (i) => ({ query: { jwt: i.jwt, regionName: i.regionName } }),
  }),
  def({
    operationId: "getMarket4_valuation_get",
    name: "valuation",
    description: "Market value report for a VIN over arbitrary locations, vehicles and date ranges.",
    schema: obj(valuationFields),
    call: (i) => ({
      query: {
        jwt: i.jwt,
        vin: i.vin,
        dealerID: i.dealerID,
        zipCode: i.zipCode,
        latitude: i.latitude,
        longitude: i.longitude,
        radius: i.radius,
        regionName: i.regionName,
        mileageLow: i.mileageLow,
        mileageHigh: i.mileageHigh,
        startDate: i.startDate,
        endDate: i.endDate,
        daysBack: i.daysBack,
        newCars: i.newCars,
        extendedSearch: i.extendedSearch,
        sameYear: i.sameYear,
      },
    }),
  }),
  def({
    operationId: "getHistory2_vehicleHistory_get",
    name: "vehicle_history",
    description: "Sales history report of a vehicle by VIN, including dealerships, dates, prices and mileage.",
    schema: obj({ jwt, vin }),
    call: (i) => ({ query: { jwt: i.jwt, vin: i.vin } }),
  }),
  def({
    operationId: "getVehicleSeen_vehicleSeen_get",
    name: "vehicle_seen",
    description: "Checks whether a VIN appeared on the open market on or after a given date.",
    schema: obj({ jwt, vin, afterDate: date }),
    call: (i) => ({ query: { jwt: i.jwt, vin: i.vin, afterDate: i.afterDate } }),
  }),
  def({
    operationId: "vinDecode_vinDecode_get",
    name: "vin_decode",
    description: "Decodes a North American VIN and optionally includes NHTSA recall information.",
    schema: obj({ jwt, vin, passEmpty: z.boolean().optional(), includeRecall: z.boolean().optional() }),
    call: (i) => ({
      query: { jwt: i.jwt, vin: i.vin, passEmpty: i.passEmpty, includeRecall: i.includeRecall },
    }),
  }),
];

/** Tool catalogue covering 100% of the OpenAPI operations. */
export const MCP_TOOLS: readonly McpTool[] = TOOL_DEFS.map((definition) => tool(definition, new OrchidClient()));

/** Build the tool catalogue bound to a client instance. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFS.map((definition) => tool(definition, client));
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
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name).slice(0, 80)}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
