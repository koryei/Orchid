import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DocumentListSummary,
  type DocumentResponseDetailed,
  type DocumentResponseNotReady,
  type NewDocumentResponse,
  type NewScan,
  type NewScanResponse,
  type ScanResponseDetailed,
  type ScanResponseSummary,
  type Search,
  type WebResponseNotReady,
  type WebUrlDetail,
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

/** Semantic MCP server exposing every operation of the VisibleThread API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-visiblethread.com-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const idSchema = z.number().int().positive().describe("Numeric identifier");

const textFileSchema = z
  .string()
  .min(1)
  .describe("Text content of the uploaded file (CSV dictionary or plain document)");

const fileNameSchema = z
  .string()
  .min(1)
  .max(255)
  .optional()
  .describe("File name reported to the server, e.g. dictionary.csv or report.txt");

const longSentenceSchema = z
  .number()
  .int()
  .positive()
  .optional()
  .describe("Word count above which a sentence is considered long (server default 25)");

const veryLongSentenceSchema = z
  .number()
  .int()
  .positive()
  .optional()
  .describe("Word count above which a sentence is considered very long (server default 30)");

const scanSettingsSchema = z
  .object({
    longSentenceWordCount: longSentenceSchema,
    veryLongSentenceWordCount: veryLongSentenceSchema,
  })
  .strict()
  .describe("Settings that tune long and very long sentence detection");

const scanSettingsInputSchema = scanSettingsSchema.optional();

const listInputSchema = z.object({}).strict();

const uploadDictionaryInputSchema = z
  .object({ file: textFileSchema, fileName: fileNameSchema })
  .strict();

const uploadDocumentInputSchema = z
  .object({
    file: textFileSchema,
    fileName: fileNameSchema,
    longSentenceWordCount: longSentenceSchema,
    veryLongSentenceWordCount: veryLongSentenceSchema,
  })
  .strict();

const docIdInputSchema = z.object({ docId: idSchema }).strict();

const searchInputSchema = z.object({ docId: idSchema, dictId: idSchema }).strict();

const searchResultsInputSchema = z
  .object({
    docId: idSchema,
    dictionaryId: idSchema,
    matchingOnly: z
      .boolean()
      .describe("Only return paragraphs containing a dictionary match"),
  })
  .strict();

const runScanInputSchema = z
  .object({
    title: z.string().min(1).max(250).describe("Human readable title of the scan"),
    webUrls: z
      .array(z.object({ url: z.string().url() }).strict())
      .min(1)
      .describe("Web page URLs to analyse"),
    scanSettings: scanSettingsInputSchema,
  })
  .strict();

const scanIdInputSchema = z.object({ scanId: idSchema }).strict();

const scanUrlInputSchema = z.object({ scanId: idSchema, urlId: idSchema }).strict();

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

function toBlob(content: string, fallbackName: string, fileName?: string): Blob {
  const name = fileName ?? fallbackName;
  const type = name.endsWith(".csv") ? "text/csv" : "text/plain";
  return new Blob([content], { type });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_dictionaries",
      description:
        "List every keyword dictionary uploaded to the VisibleThread account (GET /dictionaries).",
      method: "GET",
      path: "/dictionaries",
      operationId: "listDictionaries",
      inputSchema: listInputSchema,
      handler: (input) => run(listInputSchema, input, async () => client.listDictionaries()),
    },
    {
      name: "upload_dictionary",
      description:
        "Upload a CSV keyword dictionary so it can be used to search documents (POST /dictionaries).",
      method: "POST",
      path: "/dictionaries",
      operationId: "uploadDictionary",
      inputSchema: uploadDictionaryInputSchema,
      handler: (input) =>
        run(uploadDictionaryInputSchema, input, async (parsed) =>
          client.uploadDictionary(toBlob(parsed.file, "dictionary.csv", parsed.fileName), {
            fileName: parsed.fileName ?? "dictionary.csv",
          })
        ),
    },
    {
      name: "list_documents",
      description: "List every document uploaded to the VisibleThread account (GET /documents).",
      method: "GET",
      path: "/documents",
      operationId: "listDocuments",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, async (): Promise<readonly DocumentListSummary[]> =>
          client.listDocuments()
        ),
    },
    {
      name: "upload_document",
      description:
        "Upload a document and start its readability analysis, returning the docId to poll (POST /documents).",
      method: "POST",
      path: "/documents",
      operationId: "uploadDoc",
      inputSchema: uploadDocumentInputSchema,
      handler: (input) =>
        run(uploadDocumentInputSchema, input, async (parsed): Promise<NewDocumentResponse> =>
          client.uploadDocument(
            toBlob(parsed.file, "document.txt", parsed.fileName),
            {
              longSentenceWordCount: parsed.longSentenceWordCount,
              veryLongSentenceWordCount: parsed.veryLongSentenceWordCount,
            },
            { fileName: parsed.fileName ?? "document.txt" }
          )
        ),
    },
    {
      name: "get_document",
      description:
        "Fetch the readability analysis of an uploaded document; a 503 means analysis is still running (GET /documents/{docId}).",
      method: "GET",
      path: "/documents/{docId}",
      operationId: "getDocById",
      inputSchema: docIdInputSchema,
      handler: (input) =>
        run(
          docIdInputSchema,
          input,
          async (parsed): Promise<DocumentResponseDetailed | DocumentResponseNotReady> =>
            client.getDocumentById(parsed.docId)
        ),
    },
    {
      name: "list_searches",
      description: "List every dictionary search performed so far (GET /searches).",
      method: "GET",
      path: "/searches",
      operationId: "listSearches",
      inputSchema: listInputSchema,
      handler: (input) => run(listInputSchema, input, async () => client.listSearches()),
    },
    {
      name: "run_search",
      description:
        "Run a dictionary search over an already uploaded document (POST /searches).",
      method: "POST",
      path: "/searches",
      operationId: "runSearch",
      inputSchema: searchInputSchema,
      handler: (input) =>
        run(searchInputSchema, input, async (parsed) =>
          client.runSearch({ docId: parsed.docId, dictId: parsed.dictId } satisfies Search)
        ),
    },
    {
      name: "get_search_results",
      description:
        "Fetch the detailed results of a document/dictionary search, optionally only matching paragraphs (GET /searches/{docId}/{dictionaryId}).",
      method: "GET",
      path: "/searches/{docId}/{dictionaryId}",
      operationId: "getSearchResults",
      inputSchema: searchResultsInputSchema,
      handler: (input) =>
        run(searchResultsInputSchema, input, async (parsed) =>
          client.getSearchResults(parsed.docId, parsed.dictionaryId, parsed.matchingOnly)
        ),
    },
    {
      name: "list_web_scans",
      description: "List every web scan performed on the account (GET /webscans).",
      method: "GET",
      path: "/webscans",
      operationId: "listWebScans",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, async (): Promise<readonly ScanResponseSummary[]> =>
          client.listWebScans()
        ),
    },
    {
      name: "run_web_scan",
      description:
        "Start an asynchronous web scan for a set of URLs and return the scan id plus one id per URL (POST /webscans).",
      method: "POST",
      path: "/webscans",
      operationId: "runScan",
      inputSchema: runScanInputSchema,
      handler: (input) =>
        run(runScanInputSchema, input, async (parsed): Promise<NewScanResponse> =>
          client.runScan({
            title: parsed.title,
            webUrls: parsed.webUrls,
            scanSettings: parsed.scanSettings,
          } satisfies NewScan)
        ),
    },
    {
      name: "get_web_scan",
      description:
        "Fetch the results of a web scan; a 503 means the scan is still running (GET /webscans/{scanId}).",
      method: "GET",
      path: "/webscans/{scanId}",
      operationId: "getScanById",
      inputSchema: scanIdInputSchema,
      handler: (input) =>
        run(
          scanIdInputSchema,
          input,
          async (parsed): Promise<ScanResponseDetailed | WebResponseNotReady> =>
            client.getScanById(parsed.scanId)
        ),
    },
    {
      name: "get_web_scan_url",
      description:
        "Fetch detailed readability, long sentence and passive voice results for one scanned URL (GET /webscans/{scanId}/webUrls/{urlId}).",
      method: "GET",
      path: "/webscans/{scanId}/webUrls/{urlId}",
      operationId: "getScanUrlById",
      inputSchema: scanUrlInputSchema,
      handler: (input) =>
        run(
          scanUrlInputSchema,
          input,
          async (parsed): Promise<WebUrlDetail> => client.getScanUrlById(parsed.scanId, parsed.urlId)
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
