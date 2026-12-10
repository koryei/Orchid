import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ModelAndView,
  type SearchRequest,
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

/** Semantic MCP server exposing every operation of the Europeana Search & Record API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-europeana.eu-version-unknown-swagger";
const SERVER_VERSION = "1.0.0";

const wskeySchema = z.string().min(1).describe("Europeana API key");
const callbackSchema = z.string().min(1).optional().describe("JSON-P callback function name");
const profileSchema = z.string().min(1).optional().describe("Result profile, e.g. standard");
const langSchema = z.string().min(1).optional().describe("Language code for translated labels");
const recordPathSchema = z.object({
  collectionId: z.string().min(1).describe("Record collection id"),
  recordId: z.string().min(1).describe("Record id within the collection"),
});

const openSearchInputSchema = z
  .object({
    searchTerms: z.string().min(1).describe("Terms to search for"),
    count: z.number().int().min(1).max(100).optional().describe("Number of results (default 12)"),
    startIndex: z.number().int().min(1).optional().describe("1-based index of the first result"),
  })
  .strict();

const searchRecordsInputSchema = z
  .object({
    query: z.string().min(1).describe("Search query"),
    wskey: wskeySchema,
    boost: z.string().optional().describe("Boosting expression"),
    callback: callbackSchema,
    colourpalette: z.array(z.string()).optional().describe("Colour palette filters"),
    cursor: z.string().optional().describe("Cursor for deep paging"),
    facet: z.array(z.string()).optional().describe("Facets to compute"),
    "hit.fl": z.string().optional().describe("Field list returned per hit"),
    "hit.selectors": z.string().optional().describe("Hit selectors"),
    landingpage: z.boolean().optional().describe("Include landing page"),
    lang: langSchema,
    media: z.boolean().optional().describe("Only records with media"),
    profile: profileSchema,
    "q.source": z.string().optional().describe("Source language for query translation"),
    "q.target": z.string().optional().describe("Target language for query translation"),
    qf: z.array(z.string()).optional().describe("Query filters"),
    reusability: z.array(z.string()).optional().describe("Reusability filters"),
    rows: z.number().int().min(1).optional().describe("Number of rows (default 12)"),
    sort: z.string().optional().describe("Sort expression"),
    start: z.number().int().min(1).optional().describe("1-based index of the first row"),
    text_fulltext: z.boolean().optional().describe("Search full text"),
    theme: z.string().optional().describe("Theme filter"),
    thumbnail: z.boolean().optional().describe("Only records with a thumbnail"),
  })
  .strict();

const searchRequestBodySchema: z.ZodType<SearchRequest> = z
  .object({
    boost: z.string().optional(),
    callback: z.string().optional(),
    colourPalette: z.array(z.string()).optional(),
    cursor: z.string().optional(),
    facet: z.array(z.string()).optional(),
    hit: z.object({ fl: z.string().optional(), selectors: z.string().optional() }).optional(),
    landingPage: z.boolean().optional(),
    media: z.boolean().optional(),
    profile: z.array(z.string()).optional(),
    qf: z.array(z.string()).optional(),
    query: z.string().min(1),
    reusability: z.array(z.string()).optional(),
    rows: z.number().int().min(1).optional(),
    sort: z.array(z.string()).optional(),
    start: z.number().int().min(1).optional(),
    textFulltext: z.boolean().optional(),
    theme: z.string().optional(),
    thumbnail: z.boolean().optional(),
  })
  .strict();

const searchRecordsPostInputSchema = z
  .object({
    wskey: wskeySchema,
    body: searchRequestBodySchema.describe("Europeana search request body"),
  })
  .strict();

const translateQueryInputSchema = z
  .object({
    term: z.string().min(1).describe("Term to translate"),
    languageCodes: z.array(z.string().min(1)).min(1).describe("Target language codes"),
    wskey: wskeySchema,
    callback: callbackSchema,
    profile: profileSchema,
  })
  .strict();

const recordInputSchema = z
  .object({
    collectionId: z.string().min(1).describe("Record collection id"),
    recordId: z.string().min(1).describe("Record id within the collection"),
    wskey: wskeySchema,
    callback: callbackSchema,
    lang: langSchema,
    profile: profileSchema,
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "open_search_rss",
      description:
        "Basic search following the OpenSearch specification, returning an RSS feed of matching records (GET /record/v2/opensearch.rss).",
      method: "GET",
      path: "/record/v2/opensearch.rss",
      operationId: "openSearch",
      inputSchema: openSearchInputSchema,
      handler: (input) =>
        run(openSearchInputSchema, input, async (parsed): Promise<string> =>
          client.openSearch({
            searchTerms: parsed.searchTerms,
            count: parsed.count,
            startIndex: parsed.startIndex,
          })
        ),
    },
    {
      name: "search_records",
      description:
        "Search the Europeana record index with facets, filters, sorting and paging (GET /record/v2/search.json).",
      method: "GET",
      path: "/record/v2/search.json",
      operationId: "searchRecords",
      inputSchema: searchRecordsInputSchema,
      handler: (input) =>
        run(searchRecordsInputSchema, input, async (parsed): Promise<ModelAndView> => {
          const { query, wskey, ...rest } = parsed;
          return client.searchRecords({ ...rest, query, wskey });
        }),
    },
    {
      name: "search_records_post",
      description:
        "Search the Europeana record index using a JSON request body instead of query parameters (POST /record/v2/search.json).",
      method: "POST",
      path: "/record/v2/search.json",
      operationId: "searchRecordsPost",
      inputSchema: searchRecordsPostInputSchema,
      handler: (input) =>
        run(searchRecordsPostInputSchema, input, async (parsed): Promise<ModelAndView> =>
          client.searchRecordsPost({ wskey: parsed.wskey, body: parsed.body })
        ),
    },
    {
      name: "translate_query",
      description:
        "Translate a search term into one or more target languages (GET /record/v2/translateQuery.json).",
      method: "GET",
      path: "/record/v2/translateQuery.json",
      operationId: "translateQueryUsingGET",
      inputSchema: translateQueryInputSchema,
      handler: (input) =>
        run(translateQueryInputSchema, input, async (parsed): Promise<ModelAndView> =>
          client.translateQuery({
            term: parsed.term,
            languageCodes: parsed.languageCodes,
            wskey: parsed.wskey,
            callback: parsed.callback,
            profile: parsed.profile,
          })
        ),
    },
    {
      name: "get_single_record_json",
      description: "Fetch one record as JSON by collection and record id (GET /record/v2/{collectionId}/{recordId}.json).",
      method: "GET",
      path: "/record/v2/{collectionId}/{recordId}.json",
      operationId: "getSingleRecordJson",
      inputSchema: recordInputSchema,
      handler: (input) =>
        run(recordInputSchema, input, async (parsed): Promise<ModelAndView> =>
          client.getSingleRecordJson(recordPathSchema.parse(parsed), parsed)
        ),
    },
    {
      name: "get_single_record_jsonld",
      description:
        "Fetch one record as JSON-LD by collection and record id (GET /record/v2/{collectionId}/{recordId}.jsonld).",
      method: "GET",
      path: "/record/v2/{collectionId}/{recordId}.jsonld",
      operationId: "getSingleRecordJsonLD",
      inputSchema: recordInputSchema,
      handler: (input) =>
        run(recordInputSchema, input, async (parsed): Promise<ModelAndView> =>
          client.getSingleRecordJsonLD(recordPathSchema.parse(parsed), parsed)
        ),
    },
    {
      name: "get_single_record_rdf",
      description:
        "Fetch one record as RDF/XML by collection and record id (GET /record/v2/{collectionId}/{recordId}.rdf).",
      method: "GET",
      path: "/record/v2/{collectionId}/{recordId}.rdf",
      operationId: "getSingleRecordRDF",
      inputSchema: recordInputSchema,
      handler: (input) =>
        run(recordInputSchema, input, async (parsed): Promise<ModelAndView> =>
          client.getSingleRecordRDF(recordPathSchema.parse(parsed), parsed)
        ),
    },
    {
      name: "get_single_record_schema_org",
      description:
        "Fetch one record as Schema.org JSON-LD by collection and record id (GET /record/v2/{collectionId}/{recordId}.schema.jsonld).",
      method: "GET",
      path: "/record/v2/{collectionId}/{recordId}.schema.jsonld",
      operationId: "getSingleRecordSchemaOrg",
      inputSchema: recordInputSchema,
      handler: (input) =>
        run(recordInputSchema, input, async (parsed): Promise<ModelAndView> =>
          client.getSingleRecordSchemaOrg(recordPathSchema.parse(parsed), parsed)
        ),
    },
    {
      name: "get_single_record_turtle",
      description:
        "Fetch one record as Turtle by collection and record id (GET /record/v2/{collectionId}/{recordId}.ttl).",
      method: "GET",
      path: "/record/v2/{collectionId}/{recordId}.ttl",
      operationId: "getSingleRecordTurtle",
      inputSchema: recordInputSchema,
      handler: (input) =>
        run(recordInputSchema, input, async (parsed): Promise<ModelAndView> =>
          client.getSingleRecordTurtle(recordPathSchema.parse(parsed), parsed)
        ),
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
