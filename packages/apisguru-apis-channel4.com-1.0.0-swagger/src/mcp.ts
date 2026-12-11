import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  type AtomDocument,
  type ClientOptions,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Channel 4 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-channel4.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

/** Hard ceilings applied before any schema work happens (denial-of-service guard). */
const MAX_PARAM_LENGTH = 2048;
const MAX_INPUT_CHARS = 4096;
const MAX_INPUT_DEPTH = 4;

/** Keys that would let hostile input reach an object prototype. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Linear-time character class: C0/C1 control characters (CR, LF, NUL) are rejected. */
const CONTROL_FREE = /^[^\u0000-\u001f\u007f]*$/;

/**
 * Reject oversized, over-nested or prototype-polluting tool input.
 *
 * Runs in linear time with an explicit stack (no recursion, no backtracking),
 * so hostile payloads are refused before Zod or the SDK ever sees them.
 */
function assertSafeInput(input: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let chars = 0;
  while (stack.length > 0) {
    const next = stack.pop();
    if (next === undefined) {
      break;
    }
    const { value, depth } = next;
    if (typeof value === "string") {
      chars += value.length;
      if (chars > MAX_INPUT_CHARS) {
        throw new Error("Input payload too large");
      }
      continue;
    }
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (depth >= MAX_INPUT_DEPTH) {
      throw new Error("Input nesting too deep");
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      stack.push({ value: Reflect.get(value, key), depth: depth + 1 });
    }
  }
}

/** Bounded, control-character-free string schema. */
const safeString = (description: string, min = 1): z.ZodString =>
  z
    .string()
    .min(min)
    .max(MAX_PARAM_LENGTH)
    .regex(CONTROL_FREE, { message: "control characters are not allowed" })
    .describe(description);

const platformSchema = z
  .enum(["c4", "ps3", "yv", "ios", "fm", "p06", "ctv", "freesat", "android", "samsung"])
  .describe("The platform to use for the query. Alias 'client'.");

const channelSchema = z
  .enum(["c4", "f4", "e4", "m4", "4m", "4s"])
  .describe("Channel code (c4, f4, e4, m4, 4m, 4s)");

const pagenoSchema = z
  .number()
  .int()
  .min(1)
  .max(10_000)
  .describe("Page number of results to return");

const brandSchema = safeString("Web-safe title of the programme / brand");

const textParam = (name: string, description: string): z.ZodString =>
  safeString(`${description} (${name})`);

interface ParamBundle {
  platform?: z.infer<typeof platformSchema>;
  channel?: z.infer<typeof channelSchema>;
  pageno?: z.infer<typeof pagenoSchema>;
  category?: string;
  collection_name?: string;
  start_letter?: string;
  yyyy?: string;
  mm?: string;
  dd?: string;
  q?: string;
  brand?: string;
  series_number?: string;
  episode_number?: string;
  programme_id?: string;
  clip_asset_id?: string;
}

const shapeFields: Record<string, z.ZodTypeAny> = {
  platform: platformSchema.optional(),
  channel: channelSchema.optional(),
  pageno: pagenoSchema.optional(),
  category: textParam("category", "The name of the category for which you seek associated programmes")
    .optional(),
  collection_name: textParam("collection_name", "Web safe title for the collection").optional(),
  start_letter: textParam("start_letter", "The letter of the alphabet to list programmes for").optional(),
  yyyy: textParam("yyyy", "Year of the broadcast date").optional(),
  mm: textParam("mm", "Month of the broadcast date").optional(),
  dd: textParam("dd", "Day of the broadcast date").optional(),
  q: textParam("q", "The programme name to look for, minimum length: 2 chars").optional(),
  brand: brandSchema.optional(),
  series_number: textParam("series_number", "Unique identifier of the series").optional(),
  episode_number: textParam("episode_number", "Unique identifier of the episode").optional(),
  programme_id: textParam("programme-id", "The websafe programme identifier").optional(),
  clip_asset_id: textParam("clip-asset-id", "Asset id for this clip").optional(),
};

function inputSchema(fields: readonly string[]): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    shape[field] = shapeFields[field] ?? safeString(field).optional();
  }
  return z.object(shape).strict();
}

function toPathArgs(parsed: ParamBundle): Record<string, string | number | undefined> {
  return {
    platform: parsed.platform,
    channel: parsed.channel,
    pageno: parsed.pageno,
    category: parsed.category,
    collection_name: parsed.collection_name,
    start_letter: parsed.start_letter,
    yyyy: parsed.yyyy,
    mm: parsed.mm,
    dd: parsed.dd,
    q: parsed.q,
    "brand-web-safe-title": parsed.brand,
    series_number: parsed.series_number,
    episode_number: parsed.episode_number,
    "programme-id": parsed.programme_id,
    "clip-asset-id": parsed.clip_asset_id,
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Format a failure without ever echoing a credential back to the caller. */
function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

interface OperationDef {
  readonly name: string;
  readonly summary: string;
  readonly path: string;
  readonly operationId: string;
  readonly params: readonly string[];
}

const OPERATIONS: readonly OperationDef[] = [
  { name: "browse_by_date", summary: "4oD content available on a broadcast date", path: "/4od/episode-list/date/{yyyy}/{mm}/{dd}.atom", operationId: "4oD_Browse_by_Date_Feed", params: ["platform", "yyyy", "mm", "dd"] },
  { name: "most_popular_episodes", summary: "Most popular 4oD episodes", path: "/4od/episode-list/popular.atom", operationId: "4oD_Most_Popular_Episodes_Feed", params: ["platform"] },
  { name: "clips_catch_up", summary: "Recently added 4oD short-form videos", path: "/4od/recently-added/videos.atom", operationId: "4oD_Clips_Catch_Up_Feed", params: ["platform"] },
  { name: "a_to_z", summary: "A to Z landing feed of programmes", path: "/atoz.atom", operationId: "A_to_Z_Landing_Feed", params: ["platform"] },
  { name: "a_to_z_letter", summary: "Programmes beginning with a letter", path: "/atoz/{start_letter}.atom", operationId: "A_to_Z_Letter_Feed", params: ["platform", "start_letter"] },
  { name: "a_to_z_letter_page", summary: "Paginated programmes beginning with a letter", path: "/atoz/{start_letter}/page-{pageno}.atom", operationId: "A_to_Z_Letter_Feed(2)", params: ["platform", "start_letter", "pageno"] },
  { name: "brands_4od", summary: "All brands available on 4oD by title", path: "/brands/4od.atom", operationId: "4oD_Title_All_Brands_Feed", params: ["platform"] },
  { name: "brands_4od_page", summary: "Paginated 4oD brands by title", path: "/brands/4od/page-{pageno}.atom", operationId: "4oD_Title_All_Brands_Feed(2)", params: ["platform", "pageno"] },
  { name: "brands_4od_popular", summary: "4oD brands ordered by popularity", path: "/brands/4od/popular.atom", operationId: "4oD_Popular_All_Brands_Feed", params: ["platform"] },
  { name: "brands_4od_popular_page", summary: "Paginated popular 4oD brands", path: "/brands/4od/popular/page-{pageno}.atom", operationId: "4oD_Popular_All_Brands_Feed(2)", params: ["platform", "pageno"] },
  { name: "brands_popular", summary: "All programmes ordered by popularity", path: "/brands/popular.atom", operationId: "Popular_Brands_Feed", params: ["platform"] },
  { name: "brands_popular_page", summary: "Paginated popular programmes", path: "/brands/popular/page-{pageno}.atom", operationId: "Popular_Brands_Feed(2)", params: ["platform", "pageno"] },
  { name: "categories", summary: "Category landing feed", path: "/categories.atom", operationId: "Categories_Landing_Feed", params: ["platform"] },
  { name: "category", summary: "Programmes in a category ordered by TX date", path: "/categories/{category}.atom", operationId: "All_Programmes_by_TX_Date", params: ["platform", "category"] },
  { name: "category_4od", summary: "4oD programmes in a category by TX date", path: "/categories/{category}/4od.atom", operationId: "4oD_Programmes_by_TX_Date", params: ["platform", "category"] },
  { name: "category_4od_page", summary: "Paginated 4oD programmes in a category", path: "/categories/{category}/4od/page-{pageno}.atom", operationId: "4oD_Programmes_by_TX_Date(4)", params: ["platform", "category", "pageno"] },
  { name: "category_4od_popular", summary: "Popular 4oD brands in a category", path: "/categories/{category}/4od/popular.atom", operationId: "Most_Popular_Brands_Feed", params: ["platform", "category"] },
  { name: "category_4od_popular_page", summary: "Paginated popular 4oD brands in a category", path: "/categories/{category}/4od/popular/page-{pageno}.atom", operationId: "Most_Popular_Brands_Feed(5)", params: ["platform", "category", "pageno"] },
  { name: "category_4od_title", summary: "4oD programmes in a category by title", path: "/categories/{category}/4od/title.atom", operationId: "4oD_Programmes_by_Title", params: ["platform", "category"] },
  { name: "category_4od_title_page", summary: "Paginated 4oD programmes in a category by title", path: "/categories/{category}/4od/title/page-{pageno}.atom", operationId: "4oD_Programmes_by_Title(4)", params: ["platform", "category", "pageno"] },
  { name: "category_channel", summary: "Category programmes for a channel by TX date", path: "/categories/{category}/channel/{channel}.atom", operationId: "All_Programmes_by_TX_Date(2)", params: ["platform", "category", "channel"] },
  { name: "category_channel_4od", summary: "Category 4oD programmes for a channel", path: "/categories/{category}/channel/{channel}/4od.atom", operationId: "4oD_Programmes_by_TX_Date(2)", params: ["platform", "category", "channel"] },
  { name: "category_channel_4od_page", summary: "Paginated category 4oD programmes for a channel", path: "/categories/{category}/channel/{channel}/4od/page-{pageno}.atom", operationId: "4oD_Programmes_by_TX_Date(5)", params: ["platform", "category", "channel", "pageno"] },
  { name: "category_channel_4od_popular", summary: "Popular category 4oD brands for a channel", path: "/categories/{category}/channel/{channel}/4od/popular.atom", operationId: "Most_Popular_Brands_Feed(3)", params: ["platform", "category", "channel"] },
  { name: "category_channel_4od_popular_page", summary: "Paginated popular category 4oD brands for a channel", path: "/categories/{category}/channel/{channel}/4od/popular/page-{pageno}.atom", operationId: "Most_Popular_Brands_Feed(7)", params: ["platform", "category", "channel", "pageno"] },
  { name: "category_channel_4od_title", summary: "Category 4oD programmes for a channel by title", path: "/categories/{category}/channel/{channel}/4od/title.atom", operationId: "4oD_Programmes_by_Title(2)", params: ["platform", "category", "channel"] },
  { name: "category_channel_4od_title_page", summary: "Paginated category 4oD programmes for a channel by title", path: "/categories/{category}/channel/{channel}/4od/title/page-{pageno}.atom", operationId: "4oD_Programmes_by_Title(5)", params: ["platform", "category", "channel", "pageno"] },
  { name: "category_channel_page", summary: "Paginated category programmes for a channel", path: "/categories/{category}/channel/{channel}/page-{pageno}.atom", operationId: "All_Programmes_by_TX_Date(5)", params: ["platform", "category", "channel", "pageno"] },
  { name: "category_channel_title", summary: "Category programmes for a channel by title", path: "/categories/{category}/channel/{channel}/title.atom", operationId: "All_Programmes_by_Title(2)", params: ["platform", "category", "channel"] },
  { name: "category_channel_title_page", summary: "Paginated category programmes for a channel by title", path: "/categories/{category}/channel/{channel}/title/page-{pageno}.atom", operationId: "All_Programmes_by_Title(5)", params: ["platform", "category", "channel", "pageno"] },
  { name: "category_ad", summary: "Audio-described programmes in a category", path: "/categories/{category}/derived/ad.atom", operationId: "All_Programmes_by_TX_Date(3)", params: ["platform", "category"] },
  { name: "category_ad_4od", summary: "Audio-described 4oD programmes in a category", path: "/categories/{category}/derived/ad/4od.atom", operationId: "4oD_Programmes_by_TX_Date(3)", params: ["platform", "category"] },
  { name: "category_ad_4od_page", summary: "Paginated audio-described 4oD programmes", path: "/categories/{category}/derived/ad/4od/page-{pageno}.atom", operationId: "4oD_Programmes_by_TX_Date(6)", params: ["platform", "category", "pageno"] },
  { name: "category_ad_4od_popular", summary: "Popular audio-described 4oD brands", path: "/categories/{category}/derived/ad/4od/popular.atom", operationId: "Most_Popular_Brands_Feed(4)", params: ["platform", "category"] },
  { name: "category_ad_4od_popular_page", summary: "Paginated popular audio-described 4oD brands", path: "/categories/{category}/derived/ad/4od/popular/page-{pageno}.atom", operationId: "Most_Popular_Brands_Feed(8)", params: ["platform", "category", "pageno"] },
  { name: "category_ad_4od_title", summary: "Audio-described 4oD programmes by title", path: "/categories/{category}/derived/ad/4od/title.atom", operationId: "4oD_Programmes_by_Title(3)", params: ["platform", "category"] },
  { name: "category_ad_4od_title_page", summary: "Paginated audio-described 4oD programmes by title", path: "/categories/{category}/derived/ad/4od/title/page-{pageno}.atom", operationId: "4oD_Programmes_by_Title(6)", params: ["platform", "category", "pageno"] },
  { name: "category_ad_page", summary: "Paginated audio-described programmes", path: "/categories/{category}/derived/ad/page-{pageno}.atom", operationId: "All_Programmes_by_TX_Date(6)", params: ["platform", "category", "pageno"] },
  { name: "category_ad_title", summary: "Audio-described programmes by title", path: "/categories/{category}/derived/ad/title.atom", operationId: "All_Programmes_by_Title(3)", params: ["platform", "category"] },
  { name: "category_ad_title_page", summary: "Paginated audio-described programmes by title", path: "/categories/{category}/derived/ad/title/page-{pageno}.atom", operationId: "All_Programmes_by_Title(6)", params: ["platform", "category", "pageno"] },
  { name: "category_page", summary: "Paginated category programmes by TX date", path: "/categories/{category}/page-{pageno}.atom", operationId: "All_Programmes_by_TX_Date(4)", params: ["platform", "category", "pageno"] },
  { name: "category_popular", summary: "Popular brands in a category", path: "/categories/{category}/popular.atom", operationId: "Most_Popular_Brands_Feed(2)", params: ["platform", "category"] },
  { name: "category_popular_page", summary: "Paginated popular brands in a category", path: "/categories/{category}/popular/page-{pageno}.atom", operationId: "Most_Popular_Brands_Feed(6)", params: ["platform", "category", "pageno"] },
  { name: "category_title", summary: "Category programmes by title", path: "/categories/{category}/title.atom", operationId: "All_Programmes_by_Title", params: ["platform", "category"] },
  { name: "category_title_page", summary: "Paginated category programmes by title", path: "/categories/{category}/title/page-{pageno}.atom", operationId: "All_Programmes_by_Title(4)", params: ["platform", "category", "pageno"] },
  { name: "collection", summary: "Editorial collection feed", path: "/collections/{collection_name}.atom", operationId: "Collections_Feed(2)", params: ["platform", "collection_name"] },
  { name: "collection_4od", summary: "Editorial 4oD collection feed", path: "/collections/{collection_name}/4od.atom", operationId: "Collections_Feed", params: ["platform", "collection_name"] },
  { name: "collection_flattened", summary: "Flattened group collection feed", path: "/collections/{collection_name}/flattened.atom", operationId: "Flattened_Collection_Feed(2)", params: ["platform", "collection_name"] },
  { name: "collection_flattened_4od", summary: "Flattened 4oD group collection feed", path: "/collections/{collection_name}/flattened/4od.atom", operationId: "Flattened_Collection_Feed", params: ["platform", "collection_name"] },
  { name: "coming_soon", summary: "Episodes coming soon to linear TV", path: "/coming-soon.atom", operationId: "Coming_Soon_feed", params: ["platform"] },
  { name: "coming_soon_category", summary: "Coming soon episodes filtered by category", path: "/coming-soon/{category}.atom", operationId: "Coming_Soon_feed(2)", params: ["platform", "category"] },
  { name: "programme", summary: "Long-form content for a programme id", path: "/programme/{programme-id}.atom", operationId: "Programme_Feed", params: ["platform", "programme_id"] },
  { name: "search", summary: "Search programmes by title", path: "/search.atom", operationId: "Search_Feed", params: ["platform", "q"] },
  { name: "search_page", summary: "Paginated programme search", path: "/search/page-{pageno}.atom", operationId: "Search_Feed(3)", params: ["platform", "q", "pageno"] },
  { name: "search_by_term", summary: "Search programmes by path term", path: "/search/{q}.atom", operationId: "Search_Feed(2)", params: ["platform", "q"] },
  { name: "search_by_term_page", summary: "Paginated search by path term", path: "/search/{q}/page-{pageno}.atom", operationId: "Search_Feed(4)", params: ["platform", "q", "pageno"] },
  { name: "tv_listings", summary: "Daily TV listings by broadcast date", path: "/tv-listings/daily/{yyyy}/{mm}/{dd}.atom", operationId: "TV_Listings_Feed", params: ["platform", "yyyy", "mm", "dd"] },
  { name: "tv_listings_channel", summary: "Daily TV listings for one channel", path: "/tv-listings/daily/{yyyy}/{mm}/{dd}/{channel}.atom", operationId: "TV_Listings_Feed(2)", params: ["platform", "yyyy", "mm", "dd", "channel"] },
  { name: "brand", summary: "Hub feed for a brand", path: "/{brand-web-safe-title}.atom", operationId: "Hub_Feed", params: ["platform", "brand"] },
  { name: "brand_4od", summary: "On-demand long-form content for a brand", path: "/{brand-web-safe-title}/4od.atom", operationId: "4oD_Feed", params: ["platform", "brand"] },
  { name: "brand_epg", summary: "Upcoming EPG slots for a brand", path: "/{brand-web-safe-title}/epg.atom", operationId: "Brand_EPG_Atom_Feed", params: ["platform", "brand"] },
  { name: "brand_episode_guide", summary: "Series landing feed for a brand", path: "/{brand-web-safe-title}/episode-guide.atom", operationId: "Episode_Guide_Feed_Series_Landing", params: ["platform", "brand"] },
  { name: "brand_episode_guide_series", summary: "Episode guide for one series", path: "/{brand-web-safe-title}/episode-guide/series-{series_number}.atom", operationId: "Episode_Guide_Feed_Series_Detail", params: ["platform", "brand", "series_number"] },
  { name: "brand_episode_guide_episode", summary: "Episode guide for one episode", path: "/{brand-web-safe-title}/episode-guide/series-{series_number}/episode-{episode_number}.atom", operationId: "Episode_Guide_Feed_Episode_Detail", params: ["platform", "brand", "series_number", "episode_number"] },
  { name: "brand_videos", summary: "All clips for a brand", path: "/{brand-web-safe-title}/videos/all.atom", operationId: "Clips_Landing_Feed_Brand_Series_and_Episode_Levels", params: ["platform", "brand"] },
  { name: "brand_videos_series", summary: "Clips for a series", path: "/{brand-web-safe-title}/videos/series-{series_number}.atom", operationId: "Clips_Landing_Feed_Brand_Series_and_Episode_Levels(2)", params: ["platform", "brand", "series_number"] },
  { name: "brand_videos_episode", summary: "Clips for an episode", path: "/{brand-web-safe-title}/videos/series-{series_number}/episode-{episode_number}.atom", operationId: "Clips_Landing_Feed_Brand_Series_and_Episode_Levels(3)", params: ["platform", "brand", "series_number", "episode_number"] },
  { name: "brand_clip", summary: "Single clip detail feed", path: "/{brand-web-safe-title}/videos/{clip-asset-id}.atom", operationId: "Clip_Detail_Atom_Feed", params: ["platform", "brand", "clip_asset_id"] },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((op): McpTool => {
    const schema = inputSchema(op.params);
    return {
      name: op.name,
      description: `${op.summary} (GET ${op.path})`,
      method: "GET",
      path: op.path,
      operationId: op.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          assertSafeInput(input);
        } catch (error) {
          return errorResult(error);
        }
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(
            new Error(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "))
          );
        }
        try {
          const doc: AtomDocument = await client.request(op.path, toPathArgs(parsed.data as ParamBundle));
          return textResult(doc.body);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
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

/** Options accepted by the SDK client, re-exported for MCP consumers. */
export type { ClientOptions };
