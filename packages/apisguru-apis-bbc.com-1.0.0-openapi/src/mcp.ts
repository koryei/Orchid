import { z } from "zod";
import { ApiError, OrchidClient, type NitroResponse, type QueryParams, type QueryScalar, type QueryValue } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodObject<z.ZodRawShape>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the BBC Nitro API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodObject<z.ZodRawShape> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bbc.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const pidSchema = z
  .string()
  .min(8)
  .regex(/^([0-9,a-d,f-h,j-n,p-t,v-z]){8,}$/, "must be a valid Nitro PID")
  .describe("Nitro PID of the entity, e.g. b006q2x0");

const qSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Keyword/phrase filter (boolean operators permitted)");

const pageSchema = z.number().int().min(1).optional().describe("Which page of results to return");
const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .max(300)
  .optional()
  .describe("Number of results in each page (max 300)");

const pidListSchema = z.array(z.string()).optional().describe("Filter by one or more PIDs");
const mixinSchema = z.array(z.string()).optional().describe("Requested mixins");
const partnerPidSchema = z
  .array(z.string())
  .optional()
  .describe("Filter by partner PID (default s0000001)");
const embargoedSchema = z
  .enum(["include", "exclude", "only"])
  .optional()
  .describe("Control return of embargoed items");
const sortDirectionSchema = z.enum(["ascending", "descending"]).optional().describe("Sort direction");

type ToolInvoker = (client: OrchidClient, input: Record<string, unknown>) => Promise<NitroResponse>;

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodObject<z.ZodRawShape>;
  readonly invoke: ToolInvoker;
}

function toQueryValues(values: object, skip: readonly string[] = []): QueryParams {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(values)) {
    if (skip.includes(key) || value === undefined || value === null) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
      continue;
    }
    const list = value as unknown[];
    if (!Array.isArray(list)) {
      continue;
    }
    const scalars: QueryScalar[] = [];
    for (const item of list) {
      if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
        scalars.push(item);
      }
    }
    if (scalars.length > 0) {
      out[key] = scalars;
    }
  }
  return out;
}

function pathParam(input: Record<string, unknown>, name: string): string {
  const value = input[name];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  return value;
}

function feedTool(
  name: string,
  description: string,
  path: string,
  operationId: string,
  shape: z.ZodRawShape,
  call: (client: OrchidClient, query: QueryParams) => Promise<NitroResponse>
): ToolDefinition {
  const inputSchema = z.object({ ...shape }).strict();
  return {
    name,
    description,
    method: "GET",
    path,
    operationId,
    inputSchema,
    invoke: (client, input) => call(client, toQueryValues(input)),
  };
}

function rawTool(
  name: string,
  description: string,
  path: string,
  operationId: string,
  param: string,
  call: (client: OrchidClient, value: string, query: QueryParams) => Promise<NitroResponse>
): ToolDefinition {
  const inputSchema = z
    .object({ [param]: pidSchema, page: pageSchema, page_size: pageSizeSchema })
    .strict();
  return {
    name,
    description,
    method: "GET",
    path,
    operationId,
    inputSchema,
    invoke: (client, input) =>
      call(client, pathParam(input, param), toQueryValues(input, [param])),
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodObject<z.ZodRawShape>,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<NitroResponse>
): Promise<McpToolResult> {
  let parsed: Record<string, unknown>;
  try {
    parsed = schema.parse(input) as Record<string, unknown>;
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

const DEFINITIONS: readonly ToolDefinition[] = [
  feedTool(
    "get_api_definition",
    "Get the Nitro API definition document (GET /).",
    "/",
    "getAPI",
    {},
    (client) => client.getApiDefinition()
  ),
  feedTool(
    "list_availability",
    "Discover on-demand availability for programmes and their versions (GET /availabilities).",
    "/availabilities",
    "listAvailability",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      availability: z.array(z.enum(["available"])).optional().describe("Filter for subset of availabilities"),
      descendants_of: pidListSchema,
      media_set: z.array(z.string()).optional().describe("Filter for availabilities with media set"),
      territory: z.array(z.enum(["uk", "nonuk", "world"])).optional().describe("Filter by territory"),
      sort: z.enum(["scheduled_start"]).optional().describe("Sort key"),
      sort_direction: sortDirectionSchema,
      debug: z.boolean().optional().describe("Turn on debug information"),
    },
    (client, query) => client.listAvailability(query)
  ),
  feedTool(
    "list_broadcasts",
    "Fetch metadata about linear broadcasts and services to build TV and radio schedules (GET /broadcasts).",
    "/broadcasts",
    "listBroadcasts",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      q: qSchema,
      mixin: mixinSchema,
      pid: pidListSchema,
      descendants_of: pidListSchema,
      version: pidListSchema,
      sid: z.array(z.string()).optional().describe("Filter by linear service id"),
      schedule_day: z.string().optional().describe("Filter broadcasts starting on the specified day"),
      schedule_day_from: z.string().optional().describe("Filter broadcasts starting on or after the day"),
      schedule_day_to: z.string().optional().describe("Filter broadcasts starting on or before the day"),
      start_from: z.string().optional().describe("Filter broadcasts starting on or after datetime"),
      start_to: z.string().optional().describe("Filter broadcasts starting on or before datetime"),
      end_from: z.string().optional().describe("Filter broadcasts ending on or after datetime"),
      end_to: z.string().optional().describe("Filter broadcasts ending on or before datetime"),
      sort: z.enum(["start_date"]).optional().describe("Sort key"),
      sort_direction: sortDirectionSchema,
    },
    (client, query) => client.listBroadcasts(query)
  ),
  feedTool(
    "list_groups",
    "Find metadata for curated groups: seasons, collections, galleries or franchises (GET /groups).",
    "/groups",
    "listGroups",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      q: qSchema,
      mixin: mixinSchema,
      pid: pidListSchema,
      group: z.string().optional().describe("Filter for groups belonging to the given group PID"),
      group_type: z
        .array(z.enum(["collection", "franchise", "gallery", "season"]))
        .optional()
        .describe("Filter by group type"),
      member: z.string().optional().describe("Filter for groups containing the given member PID"),
      partner_pid: partnerPidSchema,
      embargoed: embargoedSchema,
      sort: z.enum(["pid"]).optional().describe("Sort key"),
      sort_direction: z.enum(["descending"]).optional().describe("Sort direction"),
    },
    (client, query) => client.listGroups(query)
  ),
  feedTool(
    "list_images",
    "Find metadata for images, particularly those in galleries (GET /images).",
    "/images",
    "listImages",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      q: qSchema,
      group: z.string().optional().describe("Filter images belonging to the given group PID"),
      image_type: z
        .array(z.enum(["standard", "podcast", "store", "portrait", "letterbox"]))
        .optional()
        .describe("Filter images by type"),
      is_image_for: z.string().optional().describe("Filter images by entity PID"),
      is_alternate_image_for: z.string().optional().describe("Filter alternate images by entity PID"),
      pid: pidListSchema,
      partner_pid: partnerPidSchema,
      embargoed: embargoedSchema,
      sort: z.enum(["group_position", "pid"]).optional().describe("Sort key"),
      sort_direction: sortDirectionSchema,
    },
    (client, query) => client.listImages(query)
  ),
  feedTool(
    "list_items",
    "Look inside programmes to find segments: chapters, tracks and more (GET /items).",
    "/items",
    "listItems",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      q: qSchema,
      mixin: mixinSchema,
      pid: pidListSchema,
      programme: z.string().optional().describe("Filter items that are part of the given programme"),
      item_type: z
        .array(z.enum(["chapter", "highlight", "music", "speech", "other"]))
        .optional()
        .describe("Filter by item type"),
      id: z.array(z.string()).optional().describe("Filter by external identifier"),
      id_type: z.string().optional().describe("Filter by identifier type"),
      authority: z.string().optional().describe("Filter by identifier authority"),
      people: z.string().optional().describe("Filter items with the given person involved"),
      partner_pid: partnerPidSchema,
      sort: z.enum(["pid"]).optional().describe("Sort key"),
      sort_direction: z.enum(["descending"]).optional().describe("Sort direction"),
    },
    (client, query) => client.listItems(query)
  ),
  feedTool(
    "list_master_brands",
    "List all Master Brands (GET /master_brands).",
    "/master_brands",
    "listMasterbrands",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      q: qSchema,
      mixin: z.array(z.enum(["images"])).optional().describe("Requested mixins"),
      mid: z.array(z.string()).optional().describe("Filter by masterbrand identifier"),
      partner_pid: partnerPidSchema,
      sort: z.enum(["mid"]).optional().describe("Sort key"),
      sort_direction: z.enum(["ascending"]).optional().describe("Sort direction"),
    },
    (client, query) => client.listMasterbrands(query)
  ),
  feedTool(
    "list_people",
    "Find the people behind and in programmes: cast, crew, guests and more (GET /people).",
    "/people",
    "listPeople",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      q: qSchema,
      pid: pidListSchema,
      programme: z.string().optional().describe("Filter people who contributed to the given programme"),
      authority: z.string().optional().describe("Filter by external identifier authority"),
      id: z.array(z.string()).optional().describe("Filter by external identifier"),
      id_type: z.string().optional().describe("Filter by identifier type"),
      has_external_id: z.array(z.enum(["true", "false"])).optional().describe("Filter by external id presence"),
      partner_pid: partnerPidSchema,
    },
    (client, query) => client.listPeople(query)
  ),
  feedTool(
    "list_pips",
    "Look inside pips entities (GET /pips).",
    "/pips",
    "listPips",
    { page: pageSchema, page_size: pageSizeSchema, q: qSchema },
    (client, query) => client.listPips(query)
  ),
  feedTool(
    "list_programme_details",
    "Expose programme information for a single PID (GET /programme_details).",
    "/programme_details",
    "listProgrammeDetails",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      pid: z.string().optional().describe("Filter programme information for the provided PID"),
      partner_pid: z.string().optional().describe("Filter programme information by partner PID"),
    },
    (client, query) => client.listProgrammeDetails(query)
  ),
  feedTool(
    "list_programmes",
    "Start here for programmes metadata: brands, series, episodes and clips (GET /programmes).",
    "/programmes",
    "listProgrammes",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      q: qSchema,
      mixin: mixinSchema,
      pid: pidListSchema,
      entity_type: z
        .array(z.enum(["brand", "series", "episode", "clip"]))
        .optional()
        .describe("Filter by entity type"),
      children_of: pidListSchema,
      descendants_of: pidListSchema,
      version: pidListSchema,
      group: z.string().optional().describe("Filter programmes belonging to the given group PID"),
      availability: z
        .array(z.enum(["available", "pending"]))
        .optional()
        .describe("Filter programmes that have availability"),
      sort: z
        .enum([
          "group_position",
          "pid",
          "position",
          "promotion",
          "release_date",
          "relevance",
          "scheduled_start",
          "strict_title",
          "title",
          "tree",
        ])
        .optional()
        .describe("Sort key"),
      sort_direction: sortDirectionSchema,
      embargoed: embargoedSchema,
    },
    (client, query) => client.listProgrammes(query)
  ),
  feedTool(
    "list_promotions",
    "Discover metadata for content promotions (GET /promotions).",
    "/promotions",
    "listPromotions",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      q: qSchema,
      mixin: z.array(z.enum(["related_links"])).optional().describe("Requested mixins"),
      pid: pidListSchema,
      context: z.string().optional().describe("Filter promotions belonging to a given context"),
      promoted_by: z.array(z.string()).optional().describe("Filter by promoted_by"),
      promoted_for: z.array(z.string()).optional().describe("Filter by promoted_for"),
      status: z.array(z.enum(["current"])).optional().describe("Filter promotions with status"),
      partner_pid: partnerPidSchema,
    },
    (client, query) => client.listPromotions(query)
  ),
  feedTool(
    "list_schedules",
    "Dates, times, schedules: when and where are programmes being shown? (GET /schedules).",
    "/schedules",
    "listSchedules",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      q: qSchema,
      mixin: mixinSchema,
      pid: pidListSchema,
      descendants_of: pidListSchema,
      version: pidListSchema,
      sid: z.array(z.string()).optional().describe("Filter by linear service id"),
      schedule_day: z.string().optional().describe("Filter by day (BBC time)"),
      schedule_day_from: z.string().optional().describe("Filter by day on or after"),
      schedule_day_to: z.string().optional().describe("Filter by day on or before"),
      start_from: z.string().optional().describe("Filter broadcasts starting on or after datetime"),
      start_to: z.string().optional().describe("Filter broadcasts starting on or before datetime"),
      end_from: z.string().optional().describe("Filter broadcasts ending on or after datetime"),
      end_to: z.string().optional().describe("Filter broadcasts ending on or before datetime"),
      repeat: z.boolean().optional().describe("Show only repeats (true) or non-repeats (false)"),
      sort: z.enum(["start_date"]).optional().describe("Sort key"),
      sort_direction: sortDirectionSchema,
    },
    (client, query) => client.listSchedules(query)
  ),
  feedTool(
    "get_schema",
    "Get the Nitro Schema definition (GET /schema).",
    "/schema",
    "getXSD",
    {},
    (client) => client.getSchema()
  ),
  feedTool(
    "list_services",
    "Information about the linear services used for broadcast transmissions (GET /services).",
    "/services",
    "listServices",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      q: qSchema,
      sid: z.array(z.string()).optional().describe("Filter for specified linear service"),
      mid: z.array(z.string()).optional().describe("Filter services by masterbrand MID"),
      service_type: z.array(z.string()).optional().describe("Filter for specified type of linear services"),
      start_from: z.string().optional().describe("Services starting on or after datetime"),
      start_to: z.string().optional().describe("Services starting earlier than datetime"),
      end_from: z.string().optional().describe("Services ending on or after datetime"),
      end_to: z.string().optional().describe("Services ending on or before datetime"),
      partner_pid: partnerPidSchema,
    },
    (client, query) => client.listServices(query)
  ),
  rawTool(
    "get_raw_brand",
    "Get the raw brand document (GET /v1/brands/{pid}).",
    "/v1/brands/{pid}",
    "Get_Raw_brand",
    "pid",
    (client, pid, query) => client.getRawBrand(pid, query)
  ),
  rawTool(
    "get_raw_brand_franchises",
    "Get the raw franchises of a brand (GET /v1/brands/{pid}/franchises/).",
    "/v1/brands/{pid}/franchises/",
    "Get_Raw_brand franchises",
    "pid",
    (client, pid, query) => client.getRawBrandFranchises(pid, query)
  ),
  rawTool(
    "get_raw_episode",
    "Get the raw episode document (GET /v1/episodes/{pid}).",
    "/v1/episodes/{pid}",
    "Get_Raw_episode",
    "pid",
    (client, pid, query) => client.getRawEpisode(pid, query)
  ),
  rawTool(
    "get_raw_episode_ancestors",
    "Get the raw ancestors of an episode (GET /v1/episodes/{pid}/ancestors/).",
    "/v1/episodes/{pid}/ancestors/",
    "Get_Raw_ancestors",
    "pid",
    (client, pid, query) => client.getRawEpisodeAncestors(pid, query)
  ),
  rawTool(
    "get_raw_episode_formats",
    "Get the raw formats of an episode (GET /v1/episodes/{pid}/formats/).",
    "/v1/episodes/{pid}/formats/",
    "Get_Raw_formats",
    "pid",
    (client, pid, query) => client.getRawEpisodeFormats(pid, query)
  ),
  rawTool(
    "get_raw_episode_genre_groups",
    "Get the raw genre groups of an episode (GET /v1/episodes/{pid}/genre_groups/).",
    "/v1/episodes/{pid}/genre_groups/",
    "Get_Raw_genre_groups",
    "pid",
    (client, pid, query) => client.getRawEpisodeGenreGroups(pid, query)
  ),
  rawTool(
    "get_raw_image",
    "Get the raw image document (GET /v1/images/{pid}).",
    "/v1/images/{pid}",
    "Get_Raw_image",
    "pid",
    (client, pid, query) => client.getRawImage(pid, query)
  ),
  rawTool(
    "get_raw_masterbrand",
    "Get the raw masterbrand document (GET /v1/master_brands/{mbid}).",
    "/v1/master_brands/{mbid}",
    "Get_Raw_masterbrand",
    "mbid",
    (client, mid, query) => client.getRawMasterbrand(mid, query)
  ),
  rawTool(
    "get_raw_promotion",
    "Get the raw promotion document (GET /v1/promotions/{pid}).",
    "/v1/promotions/{pid}",
    "Get_Raw_promotion",
    "pid",
    (client, pid, query) => client.getRawPromotion(pid, query)
  ),
  feedTool(
    "list_versions",
    "Metadata on editorial programme versions: original, signed, audio-described, etc (GET /versions).",
    "/versions",
    "listVersions",
    {
      page: pageSchema,
      page_size: pageSizeSchema,
      availability: z.array(z.enum(["available"])).optional().describe("Filter versions with availability"),
      descendants_of: pidListSchema,
      pid: pidListSchema,
      media_set: z.array(z.string()).optional().describe("Filter versions with availability in the media set"),
      payment_type: z
        .array(z.enum(["free", "bbcstore", "uscansvod"]))
        .optional()
        .describe("Filter by payment type"),
      partner_pid: partnerPidSchema,
      embargoed: embargoedSchema,
    },
    (client, query) => client.listVersions(query)
  ),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return DEFINITIONS.map((definition) => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input: unknown) =>
      run(definition.inputSchema, input, (parsed) => definition.invoke(client, parsed)),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
