import { z } from "zod";
import { ApiError, OrchidClient, type OutputFormat } from "./client";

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

/** Semantic MCP server exposing every operation of the BC Geographical Names API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gov.bc.ca-bcgnws-3.x.x-openapi";
const SERVER_VERSION = "3.0.0";

const outputFormatSchema = z
  .enum(["json", "xml", "kml", "csv"])
  .describe("The format of the output");

const nameOutputFormatSchema = z
  .enum(["json", "xml", "kml", "csv", "html"])
  .describe("The format of the output");

const featureClassSchema = z
  .string()
  .min(1)
  .optional()
  .describe("A featureClassCode from /featureClasses, or * for all classes");

const featureCategorySchema = z
  .string()
  .min(1)
  .optional()
  .describe("A featureCategoryCode from /featureCategories, or * for all categories");

const featureTypeSchema = z
  .string()
  .min(1)
  .optional()
  .describe("A featureTypeCode from /featureTypes, or * for all types");

const sortBySchema = z
  .enum(["relevance", "name", "featureType", "decisionDate"])
  .optional()
  .describe("Sort order of the matching names");

const outputSrsSchema = z
  .union([
    z.literal(4326),
    z.literal(4269),
    z.literal(3005),
    z.literal(3857),
    z.literal(26907),
    z.literal(26908),
    z.literal(26909),
    z.literal(26910),
    z.literal(26911),
  ])
  .optional()
  .describe("EPSG code of the spatial reference system for output geometries");

const embedSchema = z
  .union([z.literal(0), z.literal(1)])
  .optional()
  .describe("1 embeds the corresponding feature into each matching name");

const outputStyleSchema = z
  .enum(["summary", "detail"])
  .optional()
  .describe("Summary or detail projection of each matching name");

const itemsPerPageSchema = z
  .number()
  .int()
  .min(1)
  .max(200)
  .optional()
  .describe("The number of search results to return (1-200)");

const startIndexSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("The index of the first record to be returned (>= 1)");

const searchShape = {
  featureClass: featureClassSchema,
  featureCategory: featureCategorySchema,
  featureType: featureTypeSchema,
  sortBy: sortBySchema,
  outputSRS: outputSrsSchema,
  embed: embedSchema,
  outputStyle: outputStyleSchema,
  itemsPerPage: itemsPerPageSchema,
  startIndex: startIndexSchema,
};

const listInputSchema = z.object({ outputFormat: outputFormatSchema }).strict();

const featureInputSchema = z.object({ featureId: z.number().int().describe("The unique identifier for a feature") }).strict();

const changesInputSchema = z
  .object({
    ...searchShape,
    outputFormat: outputFormatSchema,
    fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Earliest date (YYYY-MM-DD) of the change window"),
    toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Latest date (YYYY-MM-DD) of the change window"),
  })
  .strict();

const recentDecisionsInputSchema = z
  .object({
    ...searchShape,
    outputFormat: outputFormatSchema,
    days: z.number().int().min(1).describe("Days in the decision window to search"),
  })
  .strict();

const decisionsByYearInputSchema = z
  .object({
    ...searchShape,
    outputFormat: outputFormatSchema,
    year: z.number().int().min(1800).max(2200).describe("Year in which to search for naming decisions"),
  })
  .strict();

const insideInputSchema = z
  .object({
    ...searchShape,
    outputFormat: outputFormatSchema,
    bbox: z
      .string()
      .regex(/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/)
      .describe("Bounding box as minLongitude,minLatitude,maxLongitude,maxLatitude (WGS84)"),
  })
  .strict();

const nearInputSchema = z
  .object({
    ...searchShape,
    outputFormat: outputFormatSchema,
    featurePoint: z
      .string()
      .regex(/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/)
      .describe("Centre point as longitude,latitude (WGS84)"),
    distance: z.string().min(1).describe("Radius in kilometres around the centre point"),
  })
  .strict();

const nameSearchInputSchema = z
  .object({
    ...searchShape,
    outputFormat: outputFormatSchema,
    name: z.string().min(1).describe("Name text to search; * is a wildcard, e.g. vancouv*"),
    exactSpelling: z
      .union([z.literal(0), z.literal(1)])
      .optional()
      .describe("1 restricts the search to exact spellings, 0 also accepts similar spellings"),
  })
  .strict();

const nameByIdInputSchema = z
  .object({
    nameId: z.number().int().describe("The unique identifier for a name"),
    outputFormat: nameOutputFormatSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function format(value: OutputFormat): "json" | "xml" | "kml" | "csv" {
  return value === "html" ? "json" : value;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_feature_categories",
      description: "List every feature category used by the BC Geographical Names Information System (GET /featureCategories).",
      method: "GET",
      path: "/featureCategories",
      operationId: "getFeatureCategories",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, (parsed) => client.getFeatureCategories({ outputFormat: parsed.outputFormat })),
    },
    {
      name: "list_feature_classes",
      description: "List every feature class used by the BC Geographical Names Information System (GET /featureClasses).",
      method: "GET",
      path: "/featureClasses",
      operationId: "getFeatureClasses",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, (parsed) => client.getFeatureClasses({ outputFormat: parsed.outputFormat })),
    },
    {
      name: "list_feature_types",
      description: "List every feature type used by the BC Geographical Names Information System (GET /featureTypes).",
      method: "GET",
      path: "/featureTypes",
      operationId: "getFeatureTypes",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, (parsed) => client.getFeatureTypes({ outputFormat: parsed.outputFormat })),
    },
    {
      name: "get_feature",
      description: "Get information about the geographical feature with the specified featureId (GET /features/{featureId}).",
      method: "GET",
      path: "/features/{featureId}",
      operationId: "getFeatureById",
      inputSchema: featureInputSchema,
      handler: (input) => run(featureInputSchema, input, (parsed) => client.getFeatureById(parsed.featureId)),
    },
    {
      name: "list_name_authorities",
      description: "List every naming authority responsible for BC geographical names (GET /nameAuthorities).",
      method: "GET",
      path: "/nameAuthorities",
      operationId: "getNameAuthorities",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, (parsed) => client.getNameAuthorities({ outputFormat: parsed.outputFormat })),
    },
    {
      name: "search_name_changes",
      description: "Search names whose metadata changed inside a date window (GET /names/changes).",
      method: "GET",
      path: "/names/changes",
      operationId: "searchNameChanges",
      inputSchema: changesInputSchema,
      handler: (input) =>
        run(changesInputSchema, input, (parsed) =>
          client.searchNameChanges({
            ...parsed,
            outputFormat: format(parsed.outputFormat),
          })
        ),
    },
    {
      name: "search_recent_decisions",
      description: "Search names affected by naming decisions made within the last X days (GET /names/decisions/recent).",
      method: "GET",
      path: "/names/decisions/recent",
      operationId: "searchRecentDecisions",
      inputSchema: recentDecisionsInputSchema,
      handler: (input) =>
        run(recentDecisionsInputSchema, input, (parsed) =>
          client.searchRecentDecisions({
            ...parsed,
            outputFormat: format(parsed.outputFormat),
          })
        ),
    },
    {
      name: "search_decisions_by_year",
      description: "Search names affected by naming decisions made in a given year (GET /names/decisions/year).",
      method: "GET",
      path: "/names/decisions/year",
      operationId: "searchDecisionsByYear",
      inputSchema: decisionsByYearInputSchema,
      handler: (input) =>
        run(decisionsByYearInputSchema, input, (parsed) =>
          client.searchDecisionsByYear({
            ...parsed,
            outputFormat: format(parsed.outputFormat),
          })
        ),
    },
    {
      name: "search_names_inside",
      description: "Search names of features inside a geographic bounding box (GET /names/inside).",
      method: "GET",
      path: "/names/inside",
      operationId: "searchInsideBoundingBox",
      inputSchema: insideInputSchema,
      handler: (input) =>
        run(insideInputSchema, input, (parsed) =>
          client.searchInsideBoundingBox({
            ...parsed,
            outputFormat: format(parsed.outputFormat),
          })
        ),
    },
    {
      name: "search_names_near",
      description: "Search names of features within a radius of a centre point (GET /names/near).",
      method: "GET",
      path: "/names/near",
      operationId: "searchNearPoint",
      inputSchema: nearInputSchema,
      handler: (input) =>
        run(nearInputSchema, input, (parsed) =>
          client.searchNearPoint({
            ...parsed,
            outputFormat: format(parsed.outputFormat),
          })
        ),
    },
    {
      name: "search_unofficial_names",
      description: "Search unofficial geographical names by name text (GET /names/notOfficial/search).",
      method: "GET",
      path: "/names/notOfficial/search",
      operationId: "searchUnofficialNames",
      inputSchema: nameSearchInputSchema,
      handler: (input) =>
        run(nameSearchInputSchema, input, (parsed) =>
          client.searchUnofficialNames({
            ...parsed,
            outputFormat: format(parsed.outputFormat),
          })
        ),
    },
    {
      name: "search_official_names",
      description: "Search official geographical names by name text (GET /names/official/search).",
      method: "GET",
      path: "/names/official/search",
      operationId: "searchOfficialNames",
      inputSchema: nameSearchInputSchema,
      handler: (input) =>
        run(nameSearchInputSchema, input, (parsed) =>
          client.searchOfficialNames({
            ...parsed,
            outputFormat: format(parsed.outputFormat),
          })
        ),
    },
    {
      name: "search_names",
      description: "Search official and unofficial geographical names by name text (GET /names/search).",
      method: "GET",
      path: "/names/search",
      operationId: "searchNames",
      inputSchema: nameSearchInputSchema,
      handler: (input) =>
        run(nameSearchInputSchema, input, (parsed) =>
          client.searchNames({
            ...parsed,
            outputFormat: format(parsed.outputFormat),
          })
        ),
    },
    {
      name: "get_name",
      description: "Get information about the geographical name with the specified nameId (GET /names/{nameId}.{outputFormat}).",
      method: "GET",
      path: "/names/{nameId}.{outputFormat}",
      operationId: "getNameById",
      inputSchema: nameByIdInputSchema,
      handler: (input) =>
        run(nameByIdInputSchema, input, (parsed) => client.getNameById(parsed.nameId, parsed.outputFormat)),
    },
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
