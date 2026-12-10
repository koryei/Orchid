import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DigitalNzRecord,
  type MoreLikeThisResult,
  type SearchResult,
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

/** Semantic MCP server exposing every operation of the DigitalNZ Record API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-digitalnz.org-3-openapi";
const SERVER_VERSION = "3.0.0";

const formatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Response serialisation; JSON uses underscores, XML uses hyphens in field names");

const fieldsSchema = z
  .string()
  .min(1)
  .optional()
  .describe('Comma-separated field whitelist, e.g. "id,title,subject" or "verbose"');

const apiKeySchema = z
  .string()
  .min(1)
  .optional()
  .describe("DigitalNZ API key; prefer the Authentication-Token header on the client");

const commonShape = {
  format: formatSchema,
  fields: fieldsSchema,
  apiKey: apiKeySchema,
};

const categorySchema = z.enum([
  "Newspapers",
  "Images",
  "Books",
  "Articles",
  "Journals",
  "Archives",
  "Audio",
  "Other",
  "Manuscripts",
  "Reference sources",
  "Research papers",
  "Videos",
  "Music Score",
  "Groups",
  "Data",
  "Websites",
  "Sets",
]);

const facetSchema = z.enum([
  "category",
  "content_partner",
  "display_collection",
  "collection",
  "creator",
  "placename",
  "date",
  "year",
  "decade",
  "century",
  "language",
  "rights",
  "usage",
  "copyright",
  "subject",
  "format",
  "dc_type",
]);

const stringList = z.array(z.string().min(1)).describe("Repeatable filter value");

const recordIdSchema = z
  .number()
  .int()
  .positive()
  .describe("Unique, persistent DigitalNZ record id");

const searchInputSchema = z
  .object({
    ...commonShape,
    text: z
      .string()
      .optional()
      .describe('Search terms with AND/OR, "-" exclusion and "*" wildcards, e.g. "Wanganui OR Whanganui"'),
    category: z.array(categorySchema).optional().describe("Category tabs to include"),
    contentPartner: stringList.optional().describe("Content partner names"),
    primaryCollection: stringList.optional().describe("Primary collection names"),
    collection: stringList.optional().describe("Collection names"),
    usage: stringList.optional().describe("Usage rights filter"),
    subject: stringList.optional().describe("Subject keywords"),
    dcType: stringList.optional().describe("dc_type filter"),
    mediaFormat: stringList.optional().describe("Format filter (and[format][])"),
    placename: stringList.optional().describe("Text-based place name filter"),
    creator: stringList.optional().describe("Creator names"),
    title: stringList.optional().describe("Title keywords"),
    date: z.string().optional().describe("Date filter, e.g. 1970-12-25"),
    year: z.string().optional().describe('Year or range, e.g. "1893" or "[1982 TO 1987]"'),
    decade: z.string().optional().describe("Decade filter, e.g. 1850"),
    century: z.string().optional().describe("Century filter, e.g. 1900"),
    without: z
      .record(z.string().min(1), z.union([z.string(), z.number(), z.boolean()]))
      .optional()
      .describe('Exclusions by filter field, e.g. { primary_collection: "Papers Past" }'),
    or: z
      .record(z.string().min(1), z.array(z.string().min(1)))
      .optional()
      .describe('Multi-select OR filters per field, e.g. { category: ["Audio", "Videos"] }'),
    isCommercialUse: z.boolean().optional().describe("Only records usable commercially"),
    hasLargeThumbnailUrl: z.literal("Y").optional().describe("Only records with a large thumbnail"),
    hasLatLng: z.boolean().optional().describe("Only records with coordinates"),
    geoBbox: z
      .string()
      .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?,-?\d+(\.\d+)?$/)
      .optional()
      .describe("Bounding box ordered north,west,south,east"),
    sort: z.enum(["syndication_date", "date"]).optional().describe("Sort field"),
    direction: z.enum(["asc", "desc"]).optional().describe("Sort direction"),
    page: z.number().int().min(1).optional().describe("Results page"),
    perPage: z.number().int().min(0).max(100).optional().describe("Records per page (max 100)"),
    facets: z.array(facetSchema).optional().describe("Facet fields to break down"),
    facetsPage: z.number().int().min(1).optional().describe("Facet results page"),
    facetsPerPage: z.number().int().min(0).max(350).optional().describe("Facets per page (max 350)"),
    excludeFiltersFromFacets: z
      .boolean()
      .optional()
      .describe("Compute facet counts ignoring search filters"),
  })
  .strict();

const recordInputSchema = z.object({ ...commonShape, recordId: recordIdSchema }).strict();

const moreLikeThisInputSchema = z
  .object({
    ...commonShape,
    recordId: recordIdSchema,
    mltFields: z
      .string()
      .optional()
      .describe("Comma-separated fields used to evaluate relatedness: title, subject"),
    filtering: z.string().optional().describe('Filter expression, e.g. "and[category]=Images"'),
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
      name: "search_records",
      description:
        "Run a metadata search across the DigitalNZ records database with boolean text, field filters, facets, sorting and pagination (GET /records.{format}).",
      method: "GET",
      path: "/records.{format}",
      operationId: "searchRecords",
      inputSchema: searchInputSchema,
      handler: (input) =>
        run(
          searchInputSchema,
          input,
          async (parsed): Promise<SearchResult> => client.searchRecords(parsed)
        ),
    },
    {
      name: "get_record",
      description:
        "Fetch every metadata field associated with a single DigitalNZ record by its persistent id (GET /records/{record_id}.{format}).",
      method: "GET",
      path: "/records/{record_id}.{format}",
      operationId: "getRecord",
      inputSchema: recordInputSchema,
      handler: (input) =>
        run(recordInputSchema, input, async (parsed): Promise<DigitalNzRecord> =>
          client.getRecord(parsed.recordId, {
            format: parsed.format,
            fields: parsed.fields,
            apiKey: parsed.apiKey,
          })
        ),
    },
    {
      name: "more_like_this",
      description:
        "Return records similar to a given record, optionally comparing only selected fields and applying search filters (GET /records/{record_id}/more_like_this.{format}).",
      method: "GET",
      path: "/records/{record_id}/more_like_this.{format}",
      operationId: "moreLikeThis",
      inputSchema: moreLikeThisInputSchema,
      handler: (input) =>
        run(moreLikeThisInputSchema, input, async (parsed): Promise<MoreLikeThisResult> =>
          client.moreLikeThis(parsed.recordId, {
            format: parsed.format,
            fields: parsed.fields,
            apiKey: parsed.apiKey,
            mltFields: parsed.mltFields,
            filtering: parsed.filtering,
          })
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
