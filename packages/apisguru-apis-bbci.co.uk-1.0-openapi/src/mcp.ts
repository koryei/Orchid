import { z } from "zod";
import { ApiError, IblClient, type IblQuery, type IblResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the iPlayer business layer. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bbci.co.uk-1.0-openapi";
const SERVER_VERSION = "1.0";

const lang = z.enum(["en", "cy", "ga", "gd", "pi"]).optional().describe("Language for localised strings");
const rights = z.enum(["mobile", "tv", "web"]).optional().describe("Rights group to limit results to");
const availability = z
  .enum(["all", "available"])
  .optional()
  .describe("Whether to return all, or only available programmes");
const page = z.number().int().min(0).optional().describe("Page index");
const perPage = z.number().int().min(1).optional().describe("Number of results per page");
const initialChildCount = z
  .number()
  .int()
  .min(1)
  .max(4)
  .optional()
  .describe("Depth to return child entities (1-4)");
const sortDirection = z.enum(["asc", "desc"]).optional().describe("Sort ascending or descending");
const mixin = z
  .array(z.enum(["live", "promotions"]))
  .optional()
  .describe("Additional data blocks to request");
const region = z.string().min(1).optional().describe("Region to get channels for");
const live = z.boolean().optional().describe("Whether to include live programmes");
const from = z.string().min(1).optional().describe("Time to return results from, e.g. -3h");
const identityCookie = z.number().optional().describe("The BBC-id cookie value");
const query = z.string().min(1).describe("The term to search for");
const pid = z
  .string()
  .min(8)
  .regex(/^[0-9a-df-hj-npt-z]{8,}$/)
  .describe("The programme identifier");
const category = z.string().min(1).describe("The category identifier");
const channel = z.string().min(1).describe("The channel identifier");
const letter = z.string().min(1).describe("Initial character, a to z or the string 0-9");
const date = z.string().min(1).describe("Date of the schedule, yyyy-mm-dd format");

const listQuery = {
  rights,
  page,
  per_page: perPage,
  initial_child_count: initialChildCount,
  sort_direction: sortDirection,
  availability,
  mixin,
  lang,
};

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolConfig<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<IblResponse>;
}

function makeTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input: unknown): Promise<McpToolResult> => run(config.inputSchema, input, config.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: IblClient): readonly McpTool[] {
  return [
    makeTool({
      name: "atoz_programmes",
      description:
        "Get the programmes whose title begins with the given initial character (GET /atoz/{letter}/programmes).",
      method: "GET",
      path: "/atoz/{letter}/programmes",
      operationId: "Get_Programmes AtoZ search_",
      inputSchema: z
        .object({
          letter,
          sort: z.string().min(1).describe("Sort order of the results"),
          ...listQuery,
        })
        .strict(),
      execute: async (parsed) =>
        client.atozProgrammes(parsed.letter, toQuery(parsed, ["letter"]) as IblQuery & { sort: string }),
    }),
    makeTool({
      name: "categories",
      description: "Get the list of all the categories in TV & iPlayer (GET /categories).",
      method: "GET",
      path: "/categories",
      operationId: "Get_Categories_",
      inputSchema: z.object({ lang }).strict(),
      execute: async (parsed) => client.categories(parsed),
    }),
    makeTool({
      name: "sub_categories",
      description: "Get sub-categories of a category (GET /categories/{category}).",
      method: "GET",
      path: "/categories/{category}",
      operationId: "Get_Sub-categories_",
      inputSchema: z.object({ category, lang }).strict(),
      execute: async (parsed) => client.subCategories(parsed.category, toQuery(parsed, ["category"])),
    }),
    makeTool({
      name: "category_episodes",
      description:
        "List all the episodes for a given category in TV & iPlayer (GET /categories/{category}/episodes).",
      method: "GET",
      path: "/categories/{category}/episodes",
      operationId: "Get_Episodes by category_",
      inputSchema: z
        .object({
          category,
          lang,
          rights,
          availability,
          page,
          per_page: perPage,
          sort: z.enum(["recent", "popular"]).optional().describe("Sort order of the results"),
        })
        .strict(),
      execute: async (parsed) => client.categoryEpisodes(parsed.category, toQuery(parsed, ["category"])),
    }),
    makeTool({
      name: "category_highlights",
      description: "Get the editorial highlights of a given category (GET /categories/{category}/highlights).",
      method: "GET",
      path: "/categories/{category}/highlights",
      operationId: "Get_Highlights by category_",
      inputSchema: z.object({ category, lang, rights, availability, mixin }).strict(),
      execute: async (parsed) => client.categoryHighlights(parsed.category, toQuery(parsed, ["category"])),
    }),
    makeTool({
      name: "category_programmes",
      description: "List all the programmes for a given category (GET /categories/{category}/programmes).",
      method: "GET",
      path: "/categories/{category}/programmes",
      operationId: "Get_Programmes by category_",
      inputSchema: z.object({ category, lang, rights, availability, page, per_page: perPage }).strict(),
      execute: async (parsed) => client.categoryProgrammes(parsed.category, toQuery(parsed, ["category"])),
    }),
    makeTool({
      name: "channels",
      description: "List all the channels in TV & iPlayer (GET /channels).",
      method: "GET",
      path: "/channels",
      operationId: "Get_Channels_",
      inputSchema: z.object({ region, lang }).strict(),
      execute: async (parsed) => client.channels(parsed),
    }),
    makeTool({
      name: "channel_broadcasts",
      description: "Get broadcasts by channel (GET /channels/{channel}/broadcasts).",
      method: "GET",
      path: "/channels/{channel}/broadcasts",
      operationId: "Get_Broadcasts by channel_",
      inputSchema: z
        .object({ channel, lang, rights, availability, mixin, per_page: perPage, from })
        .strict(),
      execute: async (parsed) => client.channelBroadcasts(parsed.channel, toQuery(parsed, ["channel"])),
    }),
    makeTool({
      name: "channel_highlights",
      description: "List the highlights for a channel (GET /channels/{channel}/highlights).",
      method: "GET",
      path: "/channels/{channel}/highlights",
      operationId: "Get_Highlights by channel_",
      inputSchema: z.object({ channel, lang, rights, availability, live, mixin }).strict(),
      execute: async (parsed) => client.channelHighlights(parsed.channel, toQuery(parsed, ["channel"])),
    }),
    makeTool({
      name: "channel_programmes",
      description: "Get programmes by channel (GET /channels/{channel}/programmes).",
      method: "GET",
      path: "/channels/{channel}/programmes",
      operationId: "Get_Programmes by channel_",
      inputSchema: z.object({ channel, lang, rights, availability, page, per_page: perPage }).strict(),
      execute: async (parsed) => client.channelProgrammes(parsed.channel, toQuery(parsed, ["channel"])),
    }),
    makeTool({
      name: "channel_schedule",
      description: "Get the schedule of a channel for a date (GET /channels/{channel}/schedule/{date}).",
      method: "GET",
      path: "/channels/{channel}/schedule/{date}",
      operationId: "Get_Schedule by channel_",
      inputSchema: z.object({ channel, date, lang, rights, availability }).strict(),
      execute: async (parsed) =>
        client.channelSchedule(parsed.channel, parsed.date, toQuery(parsed, ["channel", "date"])),
    }),
    makeTool({
      name: "clip",
      description: "Get a clip by pid (GET /clips/{pid}).",
      method: "GET",
      path: "/clips/{pid}",
      operationId: "Get_Clips_",
      inputSchema: z.object({ pid, rights, availability }).strict(),
      execute: async (parsed) => client.clip(parsed.pid, toQuery(parsed, ["pid"])),
    }),
    makeTool({
      name: "episode",
      description: "Get the episode for a given episode identifier (GET /episodes/{pid}).",
      method: "GET",
      path: "/episodes/{pid}",
      operationId: "Get_Programme by PID_",
      inputSchema: z.object({ pid, rights, availability, mixin }).strict(),
      execute: async (parsed) => client.episode(parsed.pid, toQuery(parsed, ["pid"])),
    }),
    makeTool({
      name: "episode_next",
      description: "Get the onward journey (next programme) for a pid (GET /episodes/{pid}/next).",
      method: "GET",
      path: "/episodes/{pid}/next",
      operationId: "Get_Onward_Journey",
      inputSchema: z.object({ pid, rights, availability }).strict(),
      execute: async (parsed) => client.episodeNext(parsed.pid, toQuery(parsed, ["pid"])),
    }),
    makeTool({
      name: "episode_postrolls",
      description: "Get follow-ups (post-rolls) for a pid (GET /episodes/{pid}/postrolls).",
      method: "GET",
      path: "/episodes/{pid}/postrolls",
      operationId: "getPostRolls",
      inputSchema: z.object({ pid, rights, availability }).strict(),
      execute: async (parsed) => client.episodePostrolls(parsed.pid, toQuery(parsed, ["pid"])),
    }),
    makeTool({
      name: "episode_prerolls",
      description: "Get trailers (pre-rolls) for a pid (GET /episodes/{pid}/prerolls).",
      method: "GET",
      path: "/episodes/{pid}/prerolls",
      operationId: "Get_Trailers (pre-rolls)_",
      inputSchema: z.object({ pid, rights, availability }).strict(),
      execute: async (parsed) => client.episodePrerolls(parsed.pid, toQuery(parsed, ["pid"])),
    }),
    makeTool({
      name: "episode_recommendations",
      description: "Get programme recommendations for a pid (GET /episodes/{pid}/recommendations).",
      method: "GET",
      path: "/episodes/{pid}/recommendations",
      operationId: "Get_Programme recommendations_",
      inputSchema: z.object({ pid, rights, availability, page, per_page: perPage }).strict(),
      execute: async (parsed) => client.episodeRecommendations(parsed.pid, toQuery(parsed, ["pid"])),
    }),
    makeTool({
      name: "popular_episodes",
      description: "Get popular episodes (GET /groups/popular/episodes).",
      method: "GET",
      path: "/groups/popular/episodes",
      operationId: "Get_Programmes popular_",
      inputSchema: z
        .object({
          rights,
          page,
          per_page: perPage,
          initial_child_count: initialChildCount,
          sort: z.string().min(1).optional().describe("Sort order of the results"),
          sort_direction: sortDirection,
          availability,
          mixin,
        })
        .strict(),
      execute: async (parsed) => client.popularEpisodes(parsed),
    }),
    makeTool({
      name: "group_episodes",
      description: "Get episodes by group, brand or series (GET /groups/{pid}/episodes).",
      method: "GET",
      path: "/groups/{pid}/episodes",
      operationId: "Get_Episodes by group_",
      inputSchema: z
        .object({
          pid,
          rights,
          page,
          per_page: perPage,
          initial_child_count: initialChildCount,
          sort: z.string().min(1).optional().describe("Sort order of the results"),
          sort_direction: sortDirection,
          availability,
          mixin,
        })
        .strict(),
      execute: async (parsed) => client.groupEpisodes(parsed.pid, toQuery(parsed, ["pid"])),
    }),
    makeTool({
      name: "home_highlights",
      description: "Get programme highlights for the home page (GET /home/highlights).",
      method: "GET",
      path: "/home/highlights",
      operationId: "Get_Programme highlights_",
      inputSchema: z.object({ lang, rights, availability, mixin }).strict(),
      execute: async (parsed) => client.homeHighlights(parsed),
    }),
    makeTool({
      name: "programme",
      description: "Get the programme for a given programme identifier (GET /programmes/{pid}).",
      method: "GET",
      path: "/programmes/{pid}",
      operationId: "Get_Programmes by parent PID_",
      inputSchema: z.object({ pid, rights, availability, initial_child_count: initialChildCount }).strict(),
      execute: async (parsed) => client.programme(parsed.pid, toQuery(parsed, ["pid"])),
    }),
    makeTool({
      name: "programme_episodes",
      description:
        "Get the child episodes belonging to a programme identifier (GET /programmes/{pid}/episodes).",
      method: "GET",
      path: "/programmes/{pid}/episodes",
      operationId: "Get_Episodes by parent PID_",
      inputSchema: z.object({ pid, rights, availability, initial_child_count: initialChildCount }).strict(),
      execute: async (parsed) => client.programmeEpisodes(parsed.pid, toQuery(parsed, ["pid"])),
    }),
    makeTool({
      name: "regions",
      description: "Get the list of all the regions in TV & iPlayer (GET /regions).",
      method: "GET",
      path: "/regions",
      operationId: "Get_Regions_",
      inputSchema: z.object({ lang }).strict(),
      execute: async (parsed) => client.regions(parsed),
    }),
    makeTool({
      name: "schema",
      description: "Get the iBL JSON schema (GET /schema/ibl.json).",
      method: "GET",
      path: "/schema/ibl.json",
      operationId: "Get_Schema_",
      inputSchema: z.object({}).strict(),
      execute: async () => client.schema(),
    }),
    makeTool({
      name: "search",
      description: "Search programmes in TV & iPlayer (GET /search).",
      method: "GET",
      path: "/search",
      operationId: "Search_",
      inputSchema: z.object({ q: query, lang, rights, availability }).strict(),
      execute: async (parsed) => client.search({ ...toQuery(parsed, []), q: parsed.q }),
    }),
    makeTool({
      name: "search_suggest",
      description: "Search suggestions for a term (GET /search-suggest).",
      method: "GET",
      path: "/search-suggest",
      operationId: "Search-suggest_",
      inputSchema: z.object({ q: query, lang, rights, availability }).strict(),
      execute: async (parsed) => client.searchSuggest({ ...toQuery(parsed, []), q: parsed.q }),
    }),
    makeTool({
      name: "status",
      description: "Get the current iPlayer business layer status (GET /status).",
      method: "GET",
      path: "/status",
      operationId: "Get_Status_",
      inputSchema: z.object({}).strict(),
      execute: async () => client.status(),
    }),
    makeTool({
      name: "user_purchases",
      description: "Get the user store purchases (GET /user/purchases).",
      method: "GET",
      path: "/user/purchases",
      operationId: "Get_User store purchases_",
      inputSchema: z.object({ identity_cookie: identityCookie }).strict(),
      execute: async (parsed) => client.userPurchases(parsed),
    }),
    makeTool({
      name: "user_recommendations",
      description: "Get the user store recommendations (GET /user/recommendations).",
      method: "GET",
      path: "/user/recommendations",
      operationId: "Get_User store recommendations_",
      inputSchema: z.object({ identity_cookie: identityCookie }).strict(),
      execute: async (parsed) => client.userRecommendations(parsed),
    }),
    makeTool({
      name: "user_watching",
      description: "Get what the user is watching (GET /user/watching).",
      method: "GET",
      path: "/user/watching",
      operationId: "Get_User watching_",
      inputSchema: z.object({ identity_cookie: identityCookie }).strict(),
      execute: async (parsed) => client.userWatching(parsed),
    }),
  ];
}

/** Drop path parameters from a parsed tool input, leaving query parameters. */
function toQuery(input: object, pathKeys: readonly string[]): IblQuery {
  const query: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (pathKeys.includes(key) || value === undefined) {
      continue;
    }
    query[key] = value;
  }
  return query as IblQuery;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IblClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IblClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IblClient());
