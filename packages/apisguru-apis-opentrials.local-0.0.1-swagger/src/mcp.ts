import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutocompleteResults,
  type ClientOptions,
  type Condition,
  type Document,
  type DocumentCategoryList,
  type DocumentList,
  type FDAApplication,
  type FDAApplicationList,
  type FDADocumentSearchResults,
  type Intervention,
  type Organisation,
  type Person,
  type Publication,
  type RecordList,
  type SourceList,
  type Trial,
  type TrialRecord,
  type TrialSearchResults,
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

/** Semantic MCP server exposing every operation of the OpenTrials API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-opentrials.local-0.0.1-swagger";
const SERVER_VERSION = "0.0.1";

const idSchema = z.string().min(1);
const pageSchema = z.number().int().min(1).optional().describe("The page number (1-indexed)");
const perPageSchema = z
  .number()
  .int()
  .min(10)
  .max(100)
  .optional()
  .describe("Number of items per page (10-100)");

const paginationShape = { page: pageSchema, per_page: perPageSchema };

const idInput = z.object({ id: idSchema.describe("ID of the resource") }).strict();
const emptyInput = z.object({}).strict();
const listInput = z.object(paginationShape).strict();
const trialRecordInput = z
  .object({ trialId: idSchema.describe("ID of the trial"), id: idSchema.describe("ID of the trial's record") })
  .strict();
const searchInput = z
  .object({
    q: z.string().optional().describe("ElasticSearch query string, e.g. public_title:(depressive OR depression)"),
    ...paginationShape,
  })
  .strict();
const autocompleteInput = z
  .object({
    in: z.literal("location").describe("The entity to search for; the API only supports location"),
    q: z.string().optional().describe("The search query"),
    ...paginationShape,
  })
  .strict();
const fdaDocumentSearchInput = z
  .object({
    q: z.string().optional().describe("ElasticSearch query string applied to document metadata"),
    text: z.string().optional().describe("ElasticSearch simple query string applied to the document text"),
    ...paginationShape,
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
      name: "get_condition",
      description: "Return details for a single condition by ID (GET /conditions/{id}).",
      method: "GET",
      path: "/conditions/{id}",
      operationId: "getCondition",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (parsed): Promise<Condition> => client.getCondition(parsed.id)),
    },
    {
      name: "list_document_categories",
      description: "List every document category grouped by sub-category (GET /document_categories).",
      method: "GET",
      path: "/document_categories",
      operationId: "listDocumentCategories",
      inputSchema: emptyInput,
      handler: (input) =>
        run(emptyInput, input, async (): Promise<DocumentCategoryList> => client.listDocumentCategories()),
    },
    {
      name: "list_documents",
      description: "List documents with pagination (GET /documents).",
      method: "GET",
      path: "/documents",
      operationId: "listDocuments",
      inputSchema: listInput,
      handler: (input) =>
        run(listInput, input, async (parsed): Promise<DocumentList> =>
          client.listDocuments({ page: parsed.page, per_page: parsed.per_page })
        ),
    },
    {
      name: "get_document",
      description: "Return details of a single document by ID (GET /documents/{id}).",
      method: "GET",
      path: "/documents/{id}",
      operationId: "getDocument",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (parsed): Promise<Document> => client.getDocument(parsed.id)),
    },
    {
      name: "list_fda_applications",
      description: "List FDA applications with pagination (GET /fda_applications).",
      method: "GET",
      path: "/fda_applications",
      operationId: "listFDAApplications",
      inputSchema: listInput,
      handler: (input) =>
        run(listInput, input, async (parsed): Promise<FDAApplicationList> =>
          client.listFDAApplications({ page: parsed.page, per_page: parsed.per_page })
        ),
    },
    {
      name: "get_fda_application",
      description: "Return details of a single FDA application by ID (GET /fda_applications/{id}).",
      method: "GET",
      path: "/fda_applications/{id}",
      operationId: "getFDAApplication",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (parsed): Promise<FDAApplication> => client.getFDAApplication(parsed.id)),
    },
    {
      name: "get_intervention",
      description: "Return details of a single intervention by ID (GET /interventions/{id}).",
      method: "GET",
      path: "/interventions/{id}",
      operationId: "getIntervention",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (parsed): Promise<Intervention> => client.getIntervention(parsed.id)),
    },
    {
      name: "get_organisation",
      description: "Return details of a single organisation by ID (GET /organisations/{id}).",
      method: "GET",
      path: "/organisations/{id}",
      operationId: "getOrganisation",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (parsed): Promise<Organisation> => client.getOrganisation(parsed.id)),
    },
    {
      name: "get_person",
      description: "Return details of a single person by ID (GET /persons/{id}).",
      method: "GET",
      path: "/persons/{id}",
      operationId: "getPerson",
      inputSchema: idInput,
      handler: (input) => run(idInput, input, async (parsed): Promise<Person> => client.getPerson(parsed.id)),
    },
    {
      name: "get_publication",
      description: "Return details of a single publication by ID (GET /publications/{id}).",
      method: "GET",
      path: "/publications/{id}",
      operationId: "getPublication",
      inputSchema: idInput,
      handler: (input) =>
        run(idInput, input, async (parsed): Promise<Publication> => client.getPublication(parsed.id)),
    },
    {
      name: "search_trials",
      description:
        "Search trials with an ElasticSearch query string and pagination (GET /search). Searches all trial attributes by default.",
      method: "GET",
      path: "/search",
      operationId: "searchTrials",
      inputSchema: searchInput,
      handler: (input) =>
        run(searchInput, input, async (parsed): Promise<TrialSearchResults> =>
          client.searchTrials({ q: parsed.q, page: parsed.page, per_page: parsed.per_page })
        ),
    },
    {
      name: "autocomplete",
      description:
        "Autocomplete search for a supported database entity, currently only location (GET /search/autocomplete/{in}).",
      method: "GET",
      path: "/search/autocomplete/{in}",
      operationId: "autocomplete",
      inputSchema: autocompleteInput,
      handler: (input) =>
        run(autocompleteInput, input, async (parsed): Promise<AutocompleteResults> =>
          client.autocomplete({ in: parsed.in, q: parsed.q, page: parsed.page, per_page: parsed.per_page })
        ),
    },
    {
      name: "search_fda_documents",
      description:
        "Search FDA documents by metadata query and/or full text with pagination (GET /search/fda_documents).",
      method: "GET",
      path: "/search/fda_documents",
      operationId: "searchFDADocuments",
      inputSchema: fdaDocumentSearchInput,
      handler: (input) =>
        run(fdaDocumentSearchInput, input, async (parsed): Promise<FDADocumentSearchResults> =>
          client.searchFDADocuments({
            q: parsed.q,
            text: parsed.text,
            page: parsed.page,
            per_page: parsed.per_page,
          })
        ),
    },
    {
      name: "list_sources",
      description: "List every data source backing OpenTrials (GET /sources).",
      method: "GET",
      path: "/sources",
      operationId: "list",
      inputSchema: emptyInput,
      handler: (input) => run(emptyInput, input, async (): Promise<SourceList> => client.listSources()),
    },
    {
      name: "get_trial",
      description: "Return a trial's details and related entities such as conditions (GET /trials/{id}).",
      method: "GET",
      path: "/trials/{id}",
      operationId: "getTrial",
      inputSchema: idInput,
      handler: (input) => run(idInput, input, async (parsed): Promise<Trial> => client.getTrial(parsed.id)),
    },
    {
      name: "get_records",
      description: "Return a trial's raw records collected from its sources (GET /trials/{id}/records).",
      method: "GET",
      path: "/trials/{id}/records",
      operationId: "getRecords",
      inputSchema: idInput,
      handler: (input) => run(idInput, input, async (parsed): Promise<RecordList> => client.getRecords(parsed.id)),
    },
    {
      name: "get_record",
      description: "Return one raw record of a trial from its sources (GET /trials/{trialId}/records/{id}).",
      method: "GET",
      path: "/trials/{trialId}/records/{id}",
      operationId: "getRecord",
      inputSchema: trialRecordInput,
      handler: (input) =>
        run(trialRecordInput, input, async (parsed): Promise<TrialRecord> =>
          client.getRecord(parsed.trialId, parsed.id)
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
