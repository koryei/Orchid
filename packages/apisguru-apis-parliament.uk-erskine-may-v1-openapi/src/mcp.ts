import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ChapterOverview,
  type IndexTerm,
  type IndexTermSearchEnvelope,
  type ParagraphSearchEnvelope,
  type Part,
  type SectionDetail,
  type SectionOverview,
  type SectionSearchEnvelope,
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

/** Semantic MCP server exposing every operation of the Erskine May API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-parliament.uk-erskine-may-v1-openapi";
const SERVER_VERSION = "0.0.1";

const int32 = z.number().int().min(-2147483648).max(2147483647);
const positiveInt32 = z.number().int().min(1).max(2147483647);

const chapterSchema = z
  .object({
    chapterNumber: positiveInt32.describe("Chapter number to fetch the overview for"),
  })
  .strict();

const browseSchema = z
  .object({
    startLetter: z.string().min(1).max(1).optional().describe("Index terms by start letter, e.g. A"),
    skip: int32.min(0).optional().describe("The number of records to skip from the first, default is 0"),
    take: int32.min(0).max(20).optional().describe("Records to return, default is 20, maximum is 20"),
  })
  .strict();

const indexTermSchema = z
  .object({
    indexTermId: positiveInt32.describe("Identifier of the index term"),
  })
  .strict();

const partsSchema = z.object({}).strict();

const partSchema = z
  .object({
    partNumber: positiveInt32.describe("Part number of Erskine May"),
  })
  .strict();

const searchSchema = z
  .object({
    searchTerm: z.string().min(1).describe("Term to search for"),
    skip: int32.min(0).optional().describe("The number of records to skip from the first, default is 0"),
    take: int32.min(0).max(20).optional().describe("Records to return, default is 20, maximum is 20"),
  })
  .strict();

const paragraphSchema = z
  .object({
    reference: z.string().min(1).describe("Paragraph reference, e.g. 1.2.3"),
  })
  .strict();

const sectionSchema = z
  .object({
    sectionId: positiveInt32.describe("Identifier of the section"),
  })
  .strict();

const sectionStepSchema = z
  .object({
    sectionId: positiveInt32.describe("Identifier of the section"),
    step: int32.describe("Number of sections to step over from the given section"),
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
      name: "get_chapter",
      description: "Return a single Erskine May chapter overview by chapter number (GET /api/Chapter/{chapterNumber}).",
      method: "GET",
      path: "/api/Chapter/{chapterNumber}",
      operationId: "Chapter_Get",
      inputSchema: chapterSchema,
      handler: (input) =>
        run(chapterSchema, input, async (parsed): Promise<ChapterOverview> => client.getChapter(parsed.chapterNumber)),
    },
    {
      name: "browse_index_terms",
      description:
        "List index terms grouped by start letter with paging (GET /api/IndexTerm/browse).",
      method: "GET",
      path: "/api/IndexTerm/browse",
      operationId: "IndexTerm_Browse",
      inputSchema: browseSchema,
      handler: (input) =>
        run(
          browseSchema,
          input,
          async (parsed): Promise<IndexTermSearchEnvelope> =>
            client.browseIndexTerms({ startLetter: parsed.startLetter, skip: parsed.skip, take: parsed.take })
        ),
    },
    {
      name: "get_index_term",
      description: "Return a single index term with children, references and see links (GET /api/IndexTerm/{indexTermId}).",
      method: "GET",
      path: "/api/IndexTerm/{indexTermId}",
      operationId: "IndexTerm_Get",
      inputSchema: indexTermSchema,
      handler: (input) =>
        run(indexTermSchema, input, async (parsed): Promise<IndexTerm> => client.getIndexTerm(parsed.indexTermId)),
    },
    {
      name: "list_parts",
      description: "Return every part of Erskine May with its chapters (GET /api/Part).",
      method: "GET",
      path: "/api/Part",
      operationId: "Part_GetAll",
      inputSchema: partsSchema,
      handler: (input) => run(partsSchema, input, async (): Promise<readonly Part[]> => client.listParts()),
    },
    {
      name: "get_part",
      description: "Return a single Erskine May part by part number (GET /api/Part/{partNumber}).",
      method: "GET",
      path: "/api/Part/{partNumber}",
      operationId: "Part_Get",
      inputSchema: partSchema,
      handler: (input) => run(partSchema, input, async (parsed): Promise<Part> => client.getPart(parsed.partNumber)),
    },
    {
      name: "search_index_terms",
      description:
        "Search index terms containing a term with paging (GET /api/Search/IndexTermSearchResults/{searchTerm}).",
      method: "GET",
      path: "/api/Search/IndexTermSearchResults/{searchTerm}",
      operationId: "Search_IndexTermSearchResults",
      inputSchema: searchSchema,
      handler: (input) =>
        run(
          searchSchema,
          input,
          async (parsed): Promise<IndexTermSearchEnvelope> =>
            client.searchIndexTerms(parsed.searchTerm, { skip: parsed.skip, take: parsed.take })
        ),
    },
    {
      name: "get_paragraph",
      description:
        "Return a section overview for a paragraph reference (GET /api/Search/Paragraph/{reference}).",
      method: "GET",
      path: "/api/Search/Paragraph/{reference}",
      operationId: "Search_Paragraph",
      inputSchema: paragraphSchema,
      handler: (input) =>
        run(
          paragraphSchema,
          input,
          async (parsed): Promise<SectionOverview> => client.getParagraph(parsed.reference)
        ),
    },
    {
      name: "search_paragraphs",
      description:
        "Search paragraphs whose content contains a term with paging (GET /api/Search/ParagraphSearchResults/{searchTerm}).",
      method: "GET",
      path: "/api/Search/ParagraphSearchResults/{searchTerm}",
      operationId: "Search_ParagraphSearchResults",
      inputSchema: searchSchema,
      handler: (input) =>
        run(
          searchSchema,
          input,
          async (parsed): Promise<ParagraphSearchEnvelope> =>
            client.searchParagraphs(parsed.searchTerm, { skip: parsed.skip, take: parsed.take })
        ),
    },
    {
      name: "search_sections",
      description:
        "Search sections whose title contains a term with paging (GET /api/Search/SectionSearchResults/{searchTerm}).",
      method: "GET",
      path: "/api/Search/SectionSearchResults/{searchTerm}",
      operationId: "Search_SectionSearchResults",
      inputSchema: searchSchema,
      handler: (input) =>
        run(
          searchSchema,
          input,
          async (parsed): Promise<SectionSearchEnvelope> =>
            client.searchSections(parsed.searchTerm, { skip: parsed.skip, take: parsed.take })
        ),
    },
    {
      name: "get_section",
      description: "Return a full section with content, footnotes and sub-sections by id (GET /api/Section/{sectionId}).",
      method: "GET",
      path: "/api/Section/{sectionId}",
      operationId: "Section_Get",
      inputSchema: sectionSchema,
      handler: (input) =>
        run(sectionSchema, input, async (parsed): Promise<SectionDetail> => client.getSection(parsed.sectionId)),
    },
    {
      name: "get_section_with_step",
      description:
        "Return a section overview by section id and step (GET /api/Section/{sectionId},{step}).",
      method: "GET",
      path: "/api/Section/{sectionId},{step}",
      operationId: "Section_GetWithStep",
      inputSchema: sectionStepSchema,
      handler: (input) =>
        run(
          sectionStepSchema,
          input,
          async (parsed): Promise<SectionOverview> => client.getSectionWithStep(parsed.sectionId, parsed.step)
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
