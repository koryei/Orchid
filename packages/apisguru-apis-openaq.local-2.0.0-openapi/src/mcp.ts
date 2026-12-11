import { z } from "zod";
import { ApiError, OpenAQClient, redactSecrets, type ClientOptions, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the OpenAQ API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openaq.local-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

/** Maximum JSON nesting accepted from an MCP caller (DoS hardening). */
export const MAX_INPUT_DEPTH = 16;
/** Maximum serialized input size accepted from an MCP caller. */
export const MAX_INPUT_BYTES = 256 * 1024;

const sortEnum = z.enum(["asc", "desc"]);
const entityEnum = z.enum(["government", "community", "research"]);
const sensorTypeEnum = z.enum(["reference grade", "low-cost sensor"]);
const citiesOrderEnum = z.enum(["city", "country", "firstUpdated", "lastUpdated"]);
const countriesOrderEnum = z.enum(["country", "firstUpdated", "lastUpdated", "locations", "count"]);
const locationsOrderEnum = z.enum([
  "city",
  "country",
  "location",
  "sourceName",
  "firstUpdated",
  "lastUpdated",
  "count",
  "random",
]);
const measurementsOrderEnum = z.enum(["city", "country", "location", "datetime"]);
const projectsOrderEnum = z.enum(["id", "name", "subtitle", "firstUpdated", "lastUpdated"]);
const sourcesOrderEnum = z.enum(["sourceName", "firstUpdated", "lastUpdated"]);

const safeText = z.string().min(1).max(256);
const safeTextArray = z.array(safeText).max(64);
const safeDate = z.string().min(1).max(64);

const pathInt = z.number().int().min(0).max(1_000_000_000).describe("Positive integer identifier");
const tileInt = z.number().int().min(0).max(64).describe("Tile coordinate component");

const pagingFields = {
  limit: z.number().int().min(1).max(100000).optional().describe("Change the number of results returned."),
  page: z.number().int().min(1).max(6000).optional().describe("Paginate through results."),
  offset: z.number().int().min(0).max(10000).optional(),
  sort: sortEnum.optional().describe("Define sort order."),
};

const countryFields = {
  country_id: z.string().length(2).optional().describe("Two letter country code (ex. US)."),
  country: z.array(z.string().length(2)).max(64).optional().describe("One or more two letter country codes."),
};

const cityFields = {
  city: safeTextArray.optional().describe("One or more city names."),
};

const geoFields = {
  has_geo: z.boolean().optional().describe("Only return locations with coordinates."),
  coordinates: z
    .string()
    .max(32)
    .regex(/^-?\d{1,2}\.?\d{0,8},-?1?\d{1,2}\.?\d{0,8}$/)
    .optional()
    .describe("Latitude,longitude pair for a radius search."),
  radius: z.number().int().min(1).max(100000).optional().describe("Radius in metres (default 1000)."),
};

const parameterFields = {
  parameter_id: z.number().int().optional(),
  parameter: z.array(z.union([z.number().int(), safeText])).max(64).optional(),
  unit: safeTextArray.optional(),
};

const locationQueryFields = {
  location: z.array(z.union([z.number().int(), safeText])).max(64).optional(),
};

const sensorFields = {
  isMobile: z.boolean().optional().describe("Location is mobile."),
  isAnalysis: z.boolean().optional().describe("Data is the product of a previous analysis."),
  sourceName: safeTextArray.optional().describe("Name of the data source."),
  entity: entityEnum.optional().describe("Source entity type."),
  sensorType: sensorTypeEnum.optional().describe("Type of sensor."),
  modelName: safeTextArray.optional().describe("Model name of sensor."),
  manufacturerName: safeTextArray.optional().describe("Manufacturer of sensor."),
};

const dumpRawField = { dumpRaw: z.boolean().optional() };

const latestQueryFields = {
  ...pagingFields,
  ...geoFields,
  ...parameterFields,
  ...countryFields,
  ...cityFields,
  ...locationQueryFields,
  ...sensorFields,
  ...dumpRawField,
  order_by: locationsOrderEnum.optional(),
};

const measurementsFields = {
  ...pagingFields,
  ...geoFields,
  ...parameterFields,
  ...countryFields,
  ...cityFields,
  ...locationQueryFields,
  format: safeText.optional(),
  date_from: safeDate.optional().describe("ISO date or date-time lower bound."),
  date_to: safeDate.optional().describe("ISO date or date-time upper bound."),
  order_by: measurementsOrderEnum.optional(),
  isMobile: z.boolean().optional(),
  isAnalysis: z.boolean().optional(),
  project: z.number().int().optional(),
  entity: entityEnum.optional(),
  sensorType: sensorTypeEnum.optional(),
  value_from: z.number().optional(),
  value_to: z.number().optional(),
  include_fields: safeText.optional(),
  location_id: z.number().int().optional(),
};

const parametersFields = {
  ...pagingFields,
  sourceName: safeTextArray.optional(),
  sourceId: z.array(z.number().int()).max(64).optional(),
  sourceSlug: safeTextArray.optional(),
  order_by: safeText.optional(),
};

const countryByIdFields = {
  limit: z.number().int().min(1).max(100000).optional(),
  page: z.number().int().min(1).max(6000).optional(),
  offset: z.number().int().min(0).max(10000).optional(),
  sort: sortEnum.optional(),
  country: z.array(z.string().length(2)).max(64).optional(),
  order_by: countriesOrderEnum.optional(),
};

const tileFields = {
  parameter: z.union([z.number().int(), safeText]).optional(),
  location: z.array(z.number().int()).max(64).optional().describe("Limit data to location ids."),
  lastUpdatedFrom: safeDate.optional(),
  lastUpdatedTo: safeDate.optional(),
  isMobile: z.boolean().optional(),
  project: z.number().int().optional(),
  isAnalysis: z.boolean().optional(),
};

const emptySchema = z.object({}).strict();

const citiesSchema = z
  .object({
    ...pagingFields,
    ...countryFields,
    ...cityFields,
    order_by: citiesOrderEnum.optional(),
    entity: safeText.optional(),
  })
  .strict();

const countriesSchema = z
  .object({ ...pagingFields, ...countryFields, order_by: countriesOrderEnum.optional() })
  .strict();

const countryByIdSchema = z
  .object({ country_id: z.string().length(2).describe("Two letter country code"), ...countryByIdFields })
  .strict();

const latestSchema = z
  .object({ ...latestQueryFields, location_id: z.number().int().optional() })
  .strict();

const latestByLocationSchema = z
  .object({ location_id: pathInt, ...latestQueryFields })
  .strict();

const locationsSchema = z
  .object({ ...latestQueryFields, location_id: z.number().int().optional() })
  .strict();

const locationsByLocationSchema = z
  .object({ location_id: pathInt, ...latestQueryFields })
  .strict();

const measurementsSchema = z.object(measurementsFields).strict();

const parametersSchema = z.object(parametersFields).strict();

const sourcesV1Schema = z
  .object({
    ...pagingFields,
    name: safeText.optional(),
    order_by: z.enum(["name"]).optional(),
  })
  .strict();

const sourcesV2Schema = z
  .object({
    ...pagingFields,
    sourceName: safeTextArray.optional(),
    sourceId: z.array(z.number().int()).max(64).optional(),
    sourceSlug: safeTextArray.optional(),
    order_by: sourcesOrderEnum.optional(),
  })
  .strict();

const averagesSchema = z
  .object({
    ...pagingFields,
    ...countryFields,
    date_from: safeDate.optional(),
    date_to: safeDate.optional(),
    parameter_id: z.number().int().optional(),
    parameter: z.array(z.union([z.number().int(), safeText])).max(64).optional(),
    unit: safeTextArray.optional(),
    project_id: z.number().int().optional(),
    project: z.array(z.union([z.number().int(), safeText])).max(64).optional(),
    spatial: z.enum(["country", "location", "project", "total"]).describe("Aggregation space"),
    temporal: z
      .enum(["day", "month", "year", "moy", "dow", "hour", "hod"])
      .describe("Aggregation time bucket"),
    location: safeTextArray.optional(),
    group: z.boolean().optional(),
  })
  .strict();

const projectFields = {
  ...pagingFields,
  ...countryFields,
  ...parameterFields,
  project: z.array(z.union([z.number().int(), safeText])).max(64).optional(),
  order_by: projectsOrderEnum.optional(),
  isMobile: z.boolean().optional(),
  isAnalysis: z.boolean().optional(),
  entity: safeText.optional(),
  sensorType: safeText.optional(),
  sourceName: safeTextArray.optional(),
};

const projectsSchema = z
  .object({ ...projectFields, project_id: z.number().int().optional() })
  .strict();

const projectByIdSchema = z.object({ project_id: pathInt, ...projectFields }).strict();

const tileSchema = z.object({ z: tileInt, x: tileInt, y: tileInt, ...tileFields }).strict();

const mobileTileSchema = z
  .object({
    z: tileInt,
    x: tileInt,
    y: tileInt,
    dateFrom: safeDate.describe("ISO date or date-time lower bound"),
    dateTo: safeDate.describe("ISO date or date-time upper bound"),
    ...tileFields,
  })
  .strict();

const readmeSchema = z.object({ slug: safeText.describe("Source slug") }).strict();

const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Reject oversized / deeply nested / prototype-polluting MCP inputs. */
export function sanitizeMcpInput(input: unknown): { ok: true; value: unknown } | { ok: false; reason: string } {
  let serialized: string;
  try {
    serialized = JSON.stringify(input ?? {}) ?? "";
  } catch {
    return { ok: false, reason: "Input is not serializable" };
  }
  if (serialized.length > MAX_INPUT_BYTES) {
    return { ok: false, reason: `Input exceeds ${MAX_INPUT_BYTES} bytes` };
  }
  let depth = 0;
  let maxDepth = 0;
  let inString = false;
  let escaped = false;
  for (const char of serialized) {
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === "{" || char === "[") {
      depth += 1;
      maxDepth = Math.max(maxDepth, depth);
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  if (maxDepth > MAX_INPUT_DEPTH) {
    return { ok: false, reason: `Input nesting exceeds ${MAX_INPUT_DEPTH} levels` };
  }
  const clean = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map((item) => clean(item));
    }
    if (value && typeof value === "object") {
      const source = value as Record<string, unknown>;
      const target: Record<string, unknown> = {};
      for (const key of Object.keys(source)) {
        if (DANGEROUS_KEYS.has(key)) {
          continue;
        }
        target[key] = clean(source[key]);
      }
      return target;
    }
    return value;
  };
  return { ok: true, value: clean(input ?? {}) };
}

function textResult(data: unknown): McpToolResult {
  if (data instanceof ArrayBuffer) {
    const summary = { byteLength: data.byteLength, encoding: "protobuf" };
    return { content: [{ type: "text", text: JSON.stringify(summary) }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: text.slice(0, MAX_INPUT_BYTES) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
  const sanitized = sanitizeMcpInput(input);
  if (!sanitized.ok) {
    return errorResult(new Error(sanitized.reason));
  }
  const parsed = schema.safeParse(sanitized.value);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 16)
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(issues));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: OpenAQClient, input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(
  client: OpenAQClient,
  spec: ToolSpec<Schema>
): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: "GET",
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, (parsed) => spec.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OpenAQClient): readonly McpTool[] {
  const tools: McpTool[] = [
    makeTool(client, {
      name: "get_favicon",
      description: "Fetch the site favicon from GET /favicon.ico.",
      path: "/favicon.ico",
      operationId: "favico_favicon_ico_get",
      inputSchema: emptySchema,
      execute: async (c): Promise<JsonValue> => c.favicon(),
    }),
    makeTool(client, {
      name: "ping",
      description: "Sanity check that the OpenAQ service is operational from GET /ping.",
      path: "/ping",
      operationId: "pong_ping_get",
      inputSchema: emptySchema,
      execute: async (c): Promise<JsonValue> => c.ping(),
    }),
    makeTool(client, {
      name: "list_cities_v1",
      description: "Simple listing of cities within the platform from GET /v1/cities.",
      path: "/v1/cities",
      operationId: "cities_getv1_v1_cities_get",
      inputSchema: citiesSchema,
      execute: async (c, input) => c.citiesV1(input),
    }),
    makeTool(client, {
      name: "list_countries_v1",
      description: "List countries with paging and ordering from GET /v1/countries.",
      path: "/v1/countries",
      operationId: "countries_getv1_v1_countries_get",
      inputSchema: countriesSchema,
      execute: async (c, input) => c.countriesV1(input),
    }),
    makeTool(client, {
      name: "get_country_v1",
      description: "Fetch one country by two letter code from GET /v1/countries/{country_id}.",
      path: "/v1/countries/{country_id}",
      operationId: "countries_get_v1_countries__country_id__get",
      inputSchema: countryByIdSchema,
      execute: async (c, input) => {
        const { country_id, ...query } = input;
        return c.countryV1(country_id, query);
      },
    }),
    makeTool(client, {
      name: "list_latest_v1",
      description: "Latest measurements per location from GET /v1/latest.",
      path: "/v1/latest",
      operationId: "latest_v1_get_v1_latest_get",
      inputSchema: latestSchema,
      execute: async (c, input) => c.latestV1(input),
    }),
    makeTool(client, {
      name: "get_latest_by_location_v1",
      description: "Latest measurement for one location from GET /v1/latest/{location_id}.",
      path: "/v1/latest/{location_id}",
      operationId: "latest_v1_get_v1_latest__location_id__get",
      inputSchema: latestByLocationSchema,
      execute: async (c, input) => {
        const { location_id, ...query } = input;
        return c.latestByLocationV1(location_id, query);
      },
    }),
    makeTool(client, {
      name: "list_locations_v1",
      description: "List monitoring locations from GET /v1/locations.",
      path: "/v1/locations",
      operationId: "locationsv1_get_v1_locations_get",
      inputSchema: locationsSchema,
      execute: async (c, input) => c.locationsV1(input),
    }),
    makeTool(client, {
      name: "get_location_v1",
      description: "Fetch one location by id from GET /v1/locations/{location_id}.",
      path: "/v1/locations/{location_id}",
      operationId: "locationsv1_get_v1_locations__location_id__get",
      inputSchema: locationsByLocationSchema,
      execute: async (c, input) => {
        const { location_id, ...query } = input;
        return c.locationV1(location_id, query);
      },
    }),
    makeTool(client, {
      name: "list_measurements_v1",
      description: "Raw measurements with rich filtering from GET /v1/measurements.",
      path: "/v1/measurements",
      operationId: "measurements_get_v1_v1_measurements_get",
      inputSchema: measurementsSchema,
      execute: async (c, input) => c.measurementsV1(input),
    }),
    makeTool(client, {
      name: "list_parameters_v1",
      description: "List measurement parameters from GET /v1/parameters.",
      path: "/v1/parameters",
      operationId: "parameters_getv1_v1_parameters_get",
      inputSchema: parametersSchema,
      execute: async (c, input) => c.parametersV1(input),
    }),
    makeTool(client, {
      name: "list_sources_v1",
      description: "List data sources from GET /v1/sources.",
      path: "/v1/sources",
      operationId: "sources_v1_get_v1_sources_get",
      inputSchema: sourcesV1Schema,
      execute: async (c, input) => c.sourcesV1(input),
    }),
    makeTool(client, {
      name: "list_averages_v2",
      description: "Spatially and temporally aggregated averages from GET /v2/averages.",
      path: "/v2/averages",
      operationId: "averages_v2_get_v2_averages_get",
      inputSchema: averagesSchema,
      execute: async (c, input) => c.averagesV2(input),
    }),
    makeTool(client, {
      name: "list_cities_v2",
      description: "Simple listing of cities within the platform from GET /v2/cities.",
      path: "/v2/cities",
      operationId: "cities_get_v2_cities_get",
      inputSchema: citiesSchema,
      execute: async (c, input) => c.citiesV2(input),
    }),
    makeTool(client, {
      name: "list_countries_v2",
      description: "List countries with paging and ordering from GET /v2/countries.",
      path: "/v2/countries",
      operationId: "countries_get_v2_countries_get",
      inputSchema: countriesSchema,
      execute: async (c, input) => c.countriesV2(input),
    }),
    makeTool(client, {
      name: "get_country_v2",
      description: "Fetch one country by two letter code from GET /v2/countries/{country_id}.",
      path: "/v2/countries/{country_id}",
      operationId: "countries_get_v2_countries__country_id__get",
      inputSchema: countryByIdSchema,
      execute: async (c, input) => {
        const { country_id, ...query } = input;
        return c.countryV2(country_id, query);
      },
    }),
    makeTool(client, {
      name: "list_latest_v2",
      description: "Latest measurements per location from GET /v2/latest.",
      path: "/v2/latest",
      operationId: "latest_get_v2_latest_get",
      inputSchema: latestSchema,
      execute: async (c, input) => c.latestV2(input),
    }),
    makeTool(client, {
      name: "get_latest_by_location_v2",
      description: "Latest measurement for one location from GET /v2/latest/{location_id}.",
      path: "/v2/latest/{location_id}",
      operationId: "latest_get_v2_latest__location_id__get",
      inputSchema: latestByLocationSchema,
      execute: async (c, input) => {
        const { location_id, ...query } = input;
        return c.latestByLocationV2(location_id, query);
      },
    }),
    makeTool(client, {
      name: "list_locations_v2",
      description: "List monitoring locations from GET /v2/locations.",
      path: "/v2/locations",
      operationId: "locations_get_v2_locations_get",
      inputSchema: locationsSchema,
      execute: async (c, input) => c.locationsV2(input),
    }),
    makeTool(client, {
      name: "get_mobile_generalized_tilejson",
      description: "TileJSON metadata for generalized mobile tiles from GET /v2/locations/tiles/mobile-generalized/tiles.json.",
      path: "/v2/locations/tiles/mobile-generalized/tiles.json",
      operationId: "mobilegentilejson_v2_locations_tiles_mobile_generalized_tiles_json_get",
      inputSchema: emptySchema,
      execute: async (c) => c.mobileGeneralizedTileJson(),
    }),
    makeTool(client, {
      name: "get_mobile_generalized_tile",
      description: "Generalized mobile vector tile from GET /v2/locations/tiles/mobile-generalized/{z}/{x}/{y}.pbf.",
      path: "/v2/locations/tiles/mobile-generalized/{z}/{x}/{y}.pbf",
      operationId: "get_mobilegentile_v2_locations_tiles_mobile_generalized__z___x___y__pbf_get",
      inputSchema: tileSchema,
      execute: async (c, input) => {
        const { z: zz, x, y, ...query } = input;
        return c.mobileGeneralizedTile(zz, x, y, query);
      },
    }),
    makeTool(client, {
      name: "get_mobile_tilejson",
      description: "TileJSON metadata for mobile tiles from GET /v2/locations/tiles/mobile/tiles.json.",
      path: "/v2/locations/tiles/mobile/tiles.json",
      operationId: "mobiletilejson_v2_locations_tiles_mobile_tiles_json_get",
      inputSchema: emptySchema,
      execute: async (c) => c.mobileTileJson(),
    }),
    makeTool(client, {
      name: "get_mobile_tile",
      description: "Mobile vector tile from GET /v2/locations/tiles/mobile/{z}/{x}/{y}.pbf.",
      path: "/v2/locations/tiles/mobile/{z}/{x}/{y}.pbf",
      operationId: "get_mobiletile_v2_locations_tiles_mobile__z___x___y__pbf_get",
      inputSchema: mobileTileSchema,
      execute: async (c, input) => {
        const { z: zz, x, y, ...query } = input;
        return c.mobileTile(zz, x, y, query);
      },
    }),
    makeTool(client, {
      name: "get_tilejson",
      description: "TileJSON metadata for location tiles from GET /v2/locations/tiles/tiles.json.",
      path: "/v2/locations/tiles/tiles.json",
      operationId: "tilejson_v2_locations_tiles_tiles_json_get",
      inputSchema: emptySchema,
      execute: async (c) => c.tileJson(),
    }),
    makeTool(client, {
      name: "get_tile_viewer",
      description: "HTML tile viewer page from GET /v2/locations/tiles/viewer.",
      path: "/v2/locations/tiles/viewer",
      operationId: "demo_v2_locations_tiles_viewer_get",
      inputSchema: emptySchema,
      execute: async (c) => c.tileViewer(),
    }),
    makeTool(client, {
      name: "get_tile",
      description: "Location vector tile from GET /v2/locations/tiles/{z}/{x}/{y}.pbf.",
      path: "/v2/locations/tiles/{z}/{x}/{y}.pbf",
      operationId: "get_tile_v2_locations_tiles__z___x___y__pbf_get",
      inputSchema: tileSchema,
      execute: async (c, input) => {
        const { z: zz, x, y, ...query } = input;
        return c.tile(zz, x, y, query);
      },
    }),
    makeTool(client, {
      name: "get_location_v2",
      description: "Fetch one location by id from GET /v2/locations/{location_id}.",
      path: "/v2/locations/{location_id}",
      operationId: "locations_get_v2_locations__location_id__get",
      inputSchema: locationsByLocationSchema,
      execute: async (c, input) => {
        const { location_id, ...query } = input;
        return c.locationV2(location_id, query);
      },
    }),
    makeTool(client, {
      name: "list_manufacturers",
      description: "List sensor manufacturers from GET /v2/manufacturers.",
      path: "/v2/manufacturers",
      operationId: "mfr_get_v2_manufacturers_get",
      inputSchema: emptySchema,
      execute: async (c) => c.manufacturers(),
    }),
    makeTool(client, {
      name: "list_measurements_v2",
      description: "Raw measurements with rich filtering from GET /v2/measurements.",
      path: "/v2/measurements",
      operationId: "measurements_get_v2_measurements_get",
      inputSchema: measurementsSchema,
      execute: async (c, input) => c.measurementsV2(input),
    }),
    makeTool(client, {
      name: "list_models",
      description: "List sensor models from GET /v2/models.",
      path: "/v2/models",
      operationId: "model_get_v2_models_get",
      inputSchema: emptySchema,
      execute: async (c) => c.models(),
    }),
    makeTool(client, {
      name: "list_parameters_v2",
      description: "List measurement parameters from GET /v2/parameters.",
      path: "/v2/parameters",
      operationId: "parameters_get_v2_parameters_get",
      inputSchema: parametersSchema,
      execute: async (c, input) => c.parametersV2(input),
    }),
    makeTool(client, {
      name: "list_projects",
      description: "List monitoring projects from GET /v2/projects.",
      path: "/v2/projects",
      operationId: "projects_get_v2_projects_get",
      inputSchema: projectsSchema,
      execute: async (c, input) => c.projects(input),
    }),
    makeTool(client, {
      name: "get_project",
      description: "Fetch one project by id from GET /v2/projects/{project_id}.",
      path: "/v2/projects/{project_id}",
      operationId: "projects_get_v2_projects__project_id__get",
      inputSchema: projectByIdSchema,
      execute: async (c, input) => {
        const { project_id, ...query } = input;
        return c.project(project_id, query);
      },
    }),
    makeTool(client, {
      name: "list_sources_v2",
      description: "List data sources from GET /v2/sources.",
      path: "/v2/sources",
      operationId: "sources_get_v2_sources_get",
      inputSchema: sourcesV2Schema,
      execute: async (c, input) => c.sourcesV2(input),
    }),
    makeTool(client, {
      name: "get_source_readme",
      description: "Readme for one data source from GET /v2/sources/readme/{slug}.",
      path: "/v2/sources/readme/{slug}",
      operationId: "readme_get_v2_sources_readme__slug__get",
      inputSchema: readmeSchema,
      execute: async (c, input) => c.sourceReadme(input.slug),
    }),
    makeTool(client, {
      name: "get_summary",
      description: "Platform-wide summary counts from GET /v2/summary.",
      path: "/v2/summary",
      operationId: "summary_get_v2_summary_get",
      inputSchema: emptySchema,
      execute: async (c) => c.summary(),
    }),
  ];
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OpenAQClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OpenAQClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OpenAQClient());

export type { ClientOptions };
