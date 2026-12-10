import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CodeSample,
  type Document,
  type Facet,
  type FacetName,
  type NewIdInfo,
  type StatusInfo,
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

/** Semantic MCP server exposing every operation of the WeGA API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-weber-gesamtausgabe.de-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const docTypeSchema = z
  .enum([
    "biblio",
    "diaries",
    "documents",
    "letters",
    "news",
    "orgs",
    "persons",
    "places",
    "thematicCommentaries",
    "var",
    "works",
    "writings",
  ])
  .describe("A WeGA document type");

const pagingShape = {
  docType: z
    .array(docTypeSchema)
    .optional()
    .describe("Restrict the result set to these document types"),
  offset: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("Position of the first item to retrieve (starting from 1)"),
  limit: z.number().int().min(1).max(200).optional().describe("Number of items to retrieve (200 max)"),
};

const newIdSchema = z
  .object({
    docType: z.array(docTypeSchema).min(1).describe("The document type of the ID to create"),
  })
  .strict();

const statusSchema = z.object({}).strict();

const listDocumentsSchema = z.object({ ...pagingShape }).strict();

const findByAuthorSchema = z
  .object({
    authorID: z
      .string()
      .min(1)
      .describe("WeGA ID (A002068), VIAF or GND identifier of the author"),
    ...pagingShape,
  })
  .strict();

const findByDateSchema = z
  .object({
    fromDate: z.string().min(1).describe("The min date to search for (YYYY-MM-DD)"),
    toDate: z.string().optional().describe("The max date to search for (YYYY-MM-DD)"),
    ...pagingShape,
  })
  .strict();

const findDocumentsByMentionSchema = z
  .object({
    docID: z.string().min(1).describe("The document ID that is to be mentioned"),
    ...pagingShape,
  })
  .strict();

const getDocumentsByIdSchema = z
  .object({
    docID: z.string().min(1).describe("The document identifier to search for"),
  })
  .strict();

const findCodeSamplesSchema = z
  .object({
    element: z.string().min(1).describe("The XML element to search for"),
    namespace: z
      .string()
      .optional()
      .describe("The element namespace, defaults to the TEI namespace"),
    ...pagingShape,
  })
  .strict();

const facetSchema = z
  .object({
    facet: z.enum(["sender", "addressee"]).describe("The facet to search for"),
    scope: z
      .string()
      .regex(/^(indices)|(A[A-F0-9]{6})$/)
      .describe("The scope of the result set, i.e. 'indices' or a WeGA ID"),
    term: z.string().optional().describe("The search term to be looked for in the facet's label"),
    docType: z.array(docTypeSchema).min(1).describe("The WeGA document type"),
    offset: pagingShape.offset,
    limit: pagingShape.limit,
  })
  .strict();

const searchEntitySchema = z
  .object({
    q: z.string().optional().describe("The query string"),
    ...pagingShape,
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

function tool<Schema extends z.ZodTypeAny, Out>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<Out>
): (client: OrchidClient) => McpTool {
  return (client: OrchidClient): McpTool => ({
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, async (parsed) => execute(client, parsed)),
  });
}

const TOOL_FACTORIES: readonly ((client: OrchidClient) => McpTool)[] = [
  tool(
    "create_wega_id",
    "Create a new WeGA ID for a document type from GET /application/newID.",
    "GET",
    "/application/newID",
    "getApplicationNewId",
    newIdSchema,
    (client, p) => client.createNewId({ docType: p.docType })
  ),
  tool(
    "get_application_status",
    "Get status information about the running WeGA-WebApp from GET /application/status.",
    "GET",
    "/application/status",
    "getApplicationStatus",
    statusSchema,
    (client) => client.getStatus()
  ),
  tool(
    "find_code_samples_by_element",
    "Find code samples by XML element from GET /code/findByElement/{element}.",
    "GET",
    "/code/findByElement/{element}",
    "findCodeSamplesByElement",
    findCodeSamplesSchema,
    (client, p) => client.findCodeSamplesByElement(p.element, p)
  ),
  tool(
    "list_documents",
    "List all documents of the WeGA digital edition from GET /documents.",
    "GET",
    "/documents",
    "listDocuments",
    listDocumentsSchema,
    (client, p) => client.listDocuments(p)
  ),
  tool(
    "find_documents_by_author",
    "Find documents by author from GET /documents/findByAuthor/{authorID}.",
    "GET",
    "/documents/findByAuthor/{authorID}",
    "findDocumentsByAuthor",
    findByAuthorSchema,
    (client, p) => client.findDocumentsByAuthor(p.authorID, p)
  ),
  tool(
    "find_documents_by_date",
    "Find documents related to a date range from GET /documents/findByDate.",
    "GET",
    "/documents/findByDate",
    "findDocumentsByDate",
    findByDateSchema,
    (client, p) => client.findDocumentsByDate(p)
  ),
  tool(
    "find_documents_by_mention",
    "Find documents referencing a docID from GET /documents/findByMention/{docID}.",
    "GET",
    "/documents/findByMention/{docID}",
    "findDocumentsByMention",
    findDocumentsByMentionSchema,
    (client, p) => client.findDocumentsByMention(p.docID, p)
  ),
  tool(
    "get_documents_by_id",
    "Return documents by identifier from GET /documents/{docID}.",
    "GET",
    "/documents/{docID}",
    "getDocumentsById",
    getDocumentsByIdSchema,
    (client, p) => client.getDocumentsById(p.docID)
  ),
  tool(
    "get_facet",
    "Return sender or addressee facets for a result set from GET /facets/{facet}.",
    "GET",
    "/facets/{facet}",
    "getFacet",
    facetSchema,
    (client, p) => client.getFacet(p.facet as FacetName, p)
  ),
  tool(
    "search_entity",
    "Search for a WeGA entity by name or title from GET /search/entity.",
    "GET",
    "/search/entity",
    "searchEntity",
    searchEntitySchema,
    (client, p) => client.searchEntity(p)
  ),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_FACTORIES.map((factory) => factory(client));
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
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions, CodeSample, Document, Facet, NewIdInfo, StatusInfo };
