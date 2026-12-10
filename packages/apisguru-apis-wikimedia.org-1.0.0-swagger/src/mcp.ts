import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Wikimedia REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wikimedia.org-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const EDITOR_TYPES = ["all-editor-types", "anonymous", "group-bot", "name-bot", "user"] as const;
const PAGE_TYPES = ["all-page-types", "content", "non-content"] as const;
const ACTIVITY_LEVELS = ["all-activity-levels", "1..4-edits", "5..24-edits", "25..99-edits", "100..-edits"] as const;
const ACCESS_SITES = ["all-sites", "desktop-site", "mobile-site"] as const;
const ACCESS_METHODS = ["all-access", "desktop", "mobile-app", "mobile-web"] as const;
const AGENT_TYPES = ["all-agents", "user", "spider", "bot"] as const;

const F = {
  project: z
    .string()
    .min(1)
    .describe("Wikimedia project, e.g. en.wikipedia, commons.wikimedia or all-projects"),
  editorType: z.enum(EDITOR_TYPES).describe("Editor type filter"),
  pageType: z.enum(PAGE_TYPES).describe("Page type filter"),
  activityLevel: z.enum(ACTIVITY_LEVELS).describe("Activity level filter"),
  granularity: z.enum(["daily", "monthly"]).describe("Time unit of the response data"),
  timeGranularity: z.enum(["hourly", "daily", "monthly"]).describe("Time unit of the response data"),
  start: z.string().min(1).describe("First date/timestamp to include (YYYYMMDD or YYYYMMDDHH)"),
  end: z.string().min(1).describe("Last date/timestamp to include (YYYYMMDD or YYYYMMDDHH)"),
  pageTitle: z.string().min(1).describe("Page title prefixed with its canonical namespace"),
  year: z.string().min(1).describe("Year in YYYY format"),
  month: z.string().min(1).describe("Month in MM format"),
  day: z.string().min(1).describe("Day in DD format, or all-days for a monthly value"),
  accessSite: z.enum(ACCESS_SITES).describe("Accessed site filter"),
  access: z.enum(ACCESS_METHODS).describe("Access method filter"),
  agent: z.enum(AGENT_TYPES).describe("Agent type filter"),
  article: z.string().min(1).describe("Article title with spaces replaced by underscores"),
  from: z.string().min(1).describe("Source language code"),
  to: z.string().min(1).describe("Target language code"),
  fromLang: z.string().min(1).describe("Source language code"),
  toLang: z.string().min(1).describe("Target language code"),
  word: z.string().min(1).describe("Word to look up"),
  html: z.string().describe("HTML content to translate"),
  mathType: z.enum(["tex", "inline-tex", "chem"]).describe("Input type of the formula"),
  formula: z.string().min(1).describe("TeX formula to check"),
  hash: z.string().min(1).describe("Hash of the previously checked formula"),
  format: z.enum(["svg", "mml", "png"]).describe("Output rendering format"),
  mtProvider: z.enum(["Apertium", "Yandex", "Youdao"]).describe("Machine translation provider id"),
  dictProvider: z.enum(["JsonDict", "Dictd"]).describe("Dictionary provider id"),
  tool: z.enum(["mt", "dictionary"]).describe("Tool category"),
};

const schema = <Shape extends z.ZodRawShape>(shape: Shape): z.ZodObject<Shape, "strict"> =>
  z.object(shape).strict();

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
  inputSchema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = inputSchema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  function defineTool<Schema extends z.ZodTypeAny>(config: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
    inputSchema: Schema;
    execute: (input: z.infer<Schema>) => Promise<unknown>;
  }): McpTool<Schema> {
    return {
      name: config.name,
      description: config.description,
      method: config.method,
      path: config.path,
      operationId: config.operationId,
      inputSchema: config.inputSchema,
      handler: (input) => run(config.inputSchema, input, config.execute),
    };
  }

  return [
    defineTool({
      name: "get_feed_availability",
      description: "Gets availability of featured feed content for the apps by wiki domain.",
      method: "GET",
      path: "/feed/availability",
      operationId: "getFeedAvailability",
      inputSchema: schema({}),
      execute: () => client.getFeedAvailability(),
    }),
    defineTool({
      name: "check_math_formula",
      description: "Checks the supplied TeX formula for correctness and returns the normalised representation.",
      method: "POST",
      path: "/media/math/check/{type}",
      operationId: "checkMathFormula",
      inputSchema: schema({ type: F.mathType, q: F.formula }),
      execute: (input) => client.checkMathFormula({ type: input.type, q: input.q }),
    }),
    defineTool({
      name: "get_math_formula",
      description: "Returns the previously stored formula for the given hash.",
      method: "GET",
      path: "/media/math/formula/{hash}",
      operationId: "getMathFormula",
      inputSchema: schema({ hash: F.hash }),
      execute: (input) => client.getMathFormula({ hash: input.hash }),
    }),
    defineTool({
      name: "render_math_formula",
      description: "Renders a TeX formula into svg, mml or png for the given hash.",
      method: "GET",
      path: "/media/math/render/{format}/{hash}",
      operationId: "renderMathFormula",
      inputSchema: schema({ format: F.format, hash: F.hash }),
      execute: (input) => client.renderMathFormula({ format: input.format, hash: input.hash }),
    }),
    defineTool({
      name: "get_bytes_difference_absolute_aggregate",
      description: "Sum of absolute text bytes difference between the current edit and the previous one.",
      method: "GET",
      path: "/metrics/bytes-difference/absolute/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}",
      operationId: "getBytesDifferenceAbsoluteAggregate",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getBytesDifferenceAbsoluteAggregate(input),
    }),
    defineTool({
      name: "get_bytes_difference_absolute_per_page",
      description: "Sum of absolute text bytes difference per page.",
      method: "GET",
      path: "/metrics/bytes-difference/absolute/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}",
      operationId: "getBytesDifferenceAbsolutePerPage",
      inputSchema: schema({
        project: F.project,
        pageTitle: F.pageTitle,
        editorType: F.editorType,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getBytesDifferenceAbsolutePerPage(input),
    }),
    defineTool({
      name: "get_bytes_difference_net_aggregate",
      description: "Sum of net text bytes difference between the current edit and the previous one.",
      method: "GET",
      path: "/metrics/bytes-difference/net/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}",
      operationId: "getBytesDifferenceNetAggregate",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getBytesDifferenceNetAggregate(input),
    }),
    defineTool({
      name: "get_bytes_difference_net_per_page",
      description: "Sum of net text bytes difference per page.",
      method: "GET",
      path: "/metrics/bytes-difference/net/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}",
      operationId: "getBytesDifferenceNetPerPage",
      inputSchema: schema({
        project: F.project,
        pageTitle: F.pageTitle,
        editorType: F.editorType,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getBytesDifferenceNetPerPage(input),
    }),
    defineTool({
      name: "get_edited_pages_aggregate",
      description: "Edited-pages counts for a project.",
      method: "GET",
      path: "/metrics/edited-pages/aggregate/{project}/{editor-type}/{page-type}/{activity-level}/{granularity}/{start}/{end}",
      operationId: "getEditedPagesAggregate",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        activityLevel: F.activityLevel,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getEditedPagesAggregate(input),
    }),
    defineTool({
      name: "get_edited_pages_new",
      description: "New pages counts for a project.",
      method: "GET",
      path: "/metrics/edited-pages/new/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}",
      operationId: "getEditedPagesNew",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getEditedPagesNew(input),
    }),
    defineTool({
      name: "get_edited_pages_top_by_absolute_bytes_difference",
      description: "Top 100 edited-pages by absolute bytes-difference.",
      method: "GET",
      path: "/metrics/edited-pages/top-by-absolute-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
      operationId: "getEditedPagesTopByAbsoluteBytesDifference",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        year: F.year,
        month: F.month,
        day: F.day,
      }),
      execute: (input) => client.getEditedPagesTopByAbsoluteBytesDifference(input),
    }),
    defineTool({
      name: "get_edited_pages_top_by_edits",
      description: "Top 100 edited-pages by edits count.",
      method: "GET",
      path: "/metrics/edited-pages/top-by-edits/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
      operationId: "getEditedPagesTopByEdits",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        year: F.year,
        month: F.month,
        day: F.day,
      }),
      execute: (input) => client.getEditedPagesTopByEdits(input),
    }),
    defineTool({
      name: "get_edited_pages_top_by_net_bytes_difference",
      description: "Top 100 edited-pages by net bytes-difference.",
      method: "GET",
      path: "/metrics/edited-pages/top-by-net-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
      operationId: "getEditedPagesTopByNetBytesDifference",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        year: F.year,
        month: F.month,
        day: F.day,
      }),
      execute: (input) => client.getEditedPagesTopByNetBytesDifference(input),
    }),
    defineTool({
      name: "get_editors_aggregate",
      description: "Editors counts for a project.",
      method: "GET",
      path: "/metrics/editors/aggregate/{project}/{editor-type}/{page-type}/{activity-level}/{granularity}/{start}/{end}",
      operationId: "getEditorsAggregate",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        activityLevel: F.activityLevel,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getEditorsAggregate(input),
    }),
    defineTool({
      name: "get_editors_top_by_absolute_bytes_difference",
      description: "Top 100 editors by absolute bytes-difference.",
      method: "GET",
      path: "/metrics/editors/top-by-absolute-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
      operationId: "getEditorsTopByAbsoluteBytesDifference",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        year: F.year,
        month: F.month,
        day: F.day,
      }),
      execute: (input) => client.getEditorsTopByAbsoluteBytesDifference(input),
    }),
    defineTool({
      name: "get_editors_top_by_edits",
      description: "Top 100 editors by edits count.",
      method: "GET",
      path: "/metrics/editors/top-by-edits/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
      operationId: "getEditorsTopByEdits",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        year: F.year,
        month: F.month,
        day: F.day,
      }),
      execute: (input) => client.getEditorsTopByEdits(input),
    }),
    defineTool({
      name: "get_editors_top_by_net_bytes_difference",
      description: "Top 100 editors by net bytes-difference.",
      method: "GET",
      path: "/metrics/editors/top-by-net-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
      operationId: "getEditorsTopByNetBytesDifference",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        year: F.year,
        month: F.month,
        day: F.day,
      }),
      execute: (input) => client.getEditorsTopByNetBytesDifference(input),
    }),
    defineTool({
      name: "get_edits_aggregate",
      description: "Edits counts for a project.",
      method: "GET",
      path: "/metrics/edits/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}",
      operationId: "getEditsAggregate",
      inputSchema: schema({
        project: F.project,
        editorType: F.editorType,
        pageType: F.pageType,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getEditsAggregate(input),
    }),
    defineTool({
      name: "get_edits_per_page",
      description: "Edit counts for a page in a project.",
      method: "GET",
      path: "/metrics/edits/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}",
      operationId: "getEditsPerPage",
      inputSchema: schema({
        project: F.project,
        pageTitle: F.pageTitle,
        editorType: F.editorType,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getEditsPerPage(input),
    }),
    defineTool({
      name: "get_legacy_pagecounts_aggregate",
      description: "Legacy pagecounts timeseries for a project filtered by access site.",
      method: "GET",
      path: "/metrics/legacy/pagecounts/aggregate/{project}/{access-site}/{granularity}/{start}/{end}",
      operationId: "getLegacyPagecountsAggregate",
      inputSchema: schema({
        project: F.project,
        accessSite: F.accessSite,
        granularity: F.timeGranularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getLegacyPagecountsAggregate(input),
    }),
    defineTool({
      name: "get_pageviews_aggregate",
      description: "Pageview counts for a project, filtered by access method and agent type.",
      method: "GET",
      path: "/metrics/pageviews/aggregate/{project}/{access}/{agent}/{granularity}/{start}/{end}",
      operationId: "getPageviewsAggregate",
      inputSchema: schema({
        project: F.project,
        access: F.access,
        agent: F.agent,
        granularity: F.timeGranularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getPageviewsAggregate(input),
    }),
    defineTool({
      name: "get_pageviews_per_article",
      description: "Pageview counts for a single article.",
      method: "GET",
      path: "/metrics/pageviews/per-article/{project}/{access}/{agent}/{article}/{granularity}/{start}/{end}",
      operationId: "getPageviewsPerArticle",
      inputSchema: schema({
        project: F.project,
        access: F.access,
        agent: F.agent,
        article: F.article,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getPageviewsPerArticle(input),
    }),
    defineTool({
      name: "get_pageviews_top_by_country",
      description: "Pageviews to a project split by country of origin for a given month.",
      method: "GET",
      path: "/metrics/pageviews/top-by-country/{project}/{access}/{year}/{month}",
      operationId: "getPageviewsTopByCountry",
      inputSchema: schema({
        project: F.project,
        access: F.access,
        year: F.year,
        month: F.month,
      }),
      execute: (input) => client.getPageviewsTopByCountry(input),
    }),
    defineTool({
      name: "get_pageviews_top",
      description: "The 1000 most viewed articles for a project and timespan.",
      method: "GET",
      path: "/metrics/pageviews/top/{project}/{access}/{year}/{month}/{day}",
      operationId: "getPageviewsTop",
      inputSchema: schema({
        project: F.project,
        access: F.access,
        year: F.year,
        month: F.month,
        day: F.day,
      }),
      execute: (input) => client.getPageviewsTop(input),
    }),
    defineTool({
      name: "get_registered_users_new",
      description: "Newly registered users counts for a project.",
      method: "GET",
      path: "/metrics/registered-users/new/{project}/{granularity}/{start}/{end}",
      operationId: "getRegisteredUsersNew",
      inputSchema: schema({
        project: F.project,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getRegisteredUsersNew(input),
    }),
    defineTool({
      name: "get_unique_devices",
      description: "Unique devices count per project filtered by accessed site.",
      method: "GET",
      path: "/metrics/unique-devices/{project}/{access-site}/{granularity}/{start}/{end}",
      operationId: "getUniqueDevices",
      inputSchema: schema({
        project: F.project,
        accessSite: F.accessSite,
        granularity: F.granularity,
        start: F.start,
        end: F.end,
      }),
      execute: (input) => client.getUniqueDevices(input),
    }),
    defineTool({
      name: "post_transform_html",
      description: "Machine-translates posted HTML content from the source to the destination language.",
      method: "POST",
      path: "/transform/html/from/{from_lang}/to/{to_lang}",
      operationId: "postTransformHtml",
      inputSchema: schema({ fromLang: F.fromLang, toLang: F.toLang, html: F.html }),
      execute: (input) => client.postTransformHtml(input),
    }),
    defineTool({
      name: "post_transform_html_with_provider",
      description: "Machine-translates posted HTML content using an explicit translation provider.",
      method: "POST",
      path: "/transform/html/from/{from_lang}/to/{to_lang}/{provider}",
      operationId: "postTransformHtmlWithProvider",
      inputSchema: schema({ fromLang: F.fromLang, toLang: F.toLang, provider: F.mtProvider, html: F.html }),
      execute: (input) => client.postTransformHtmlWithProvider(input),
    }),
    defineTool({
      name: "get_transform_language_pairs",
      description: "Lists the language pairs supported by the translation back-end.",
      method: "GET",
      path: "/transform/list/languagepairs/",
      operationId: "getTransformLanguagePairs",
      inputSchema: schema({}),
      execute: () => client.getTransformLanguagePairs(),
    }),
    defineTool({
      name: "get_transform_pair",
      description: "Lists the tools available for a given pair of languages.",
      method: "GET",
      path: "/transform/list/pair/{from}/{to}/",
      operationId: "getTransformPair",
      inputSchema: schema({ from: F.from, to: F.to }),
      execute: (input) => client.getTransformPair(input),
    }),
    defineTool({
      name: "get_transform_tool",
      description: "Lists the tools and language pairs available for a tool category.",
      method: "GET",
      path: "/transform/list/tool/{tool}",
      operationId: "getTransformTool",
      inputSchema: schema({ tool: F.tool }),
      execute: (input) => client.getTransformTool(input),
    }),
    defineTool({
      name: "get_transform_tool_from",
      description: "Lists the language pairs available for a tool category and source language.",
      method: "GET",
      path: "/transform/list/tool/{tool}/{from}",
      operationId: "getTransformToolFrom",
      inputSchema: schema({ tool: F.tool, from: F.from }),
      execute: (input) => client.getTransformToolFrom(input),
    }),
    defineTool({
      name: "get_transform_tool_from_to",
      description: "Lists the language pairs available for a tool category and language pair.",
      method: "GET",
      path: "/transform/list/tool/{tool}/{from}/{to}",
      operationId: "getTransformToolFromTo",
      inputSchema: schema({ tool: F.tool, from: F.from, to: F.to }),
      execute: (input) => client.getTransformToolFromTo(input),
    }),
    defineTool({
      name: "get_transform_word",
      description: "Fetches the dictionary meaning of a word and displays it in the target language.",
      method: "GET",
      path: "/transform/word/from/{from_lang}/to/{to_lang}/{word}",
      operationId: "getTransformWord",
      inputSchema: schema({ fromLang: F.fromLang, toLang: F.toLang, word: F.word }),
      execute: (input) => client.getTransformWord(input),
    }),
    defineTool({
      name: "get_transform_word_with_provider",
      description: "Fetches the dictionary meaning of a word using an explicit dictionary provider.",
      method: "GET",
      path: "/transform/word/from/{from_lang}/to/{to_lang}/{word}/{provider}",
      operationId: "getTransformWordWithProvider",
      inputSchema: schema({ fromLang: F.fromLang, toLang: F.toLang, word: F.word, provider: F.dictProvider }),
      execute: (input) => client.getTransformWordWithProvider(input),
    }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions };
