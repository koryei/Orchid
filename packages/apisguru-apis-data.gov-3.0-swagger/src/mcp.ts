import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DocketResponse,
  type DocumentResponse,
  type DocumentsResponse,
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

/** Semantic MCP server exposing every operation of the Regulations.gov API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-data.gov-3.0-swagger";
const SERVER_VERSION = "3.0.0";

const responseFormatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Serialization format appended to the path (default json)");

const dateRangeSchema = z
  .string()
  .regex(/^\d{2}\/\d{2}\/\d{2}(-\d{2}\/\d{2}\/\d{2})?$/, "Expected MM/DD/YY or MM/DD/YY-MM/DD/YY")
  .optional();

const docketInputSchema = z
  .object({
    responseFormat: responseFormatSchema,
    docketId: z.string().min(1).max(200).describe("Docket ID, e.g. EPA-HQ-OAR-2011-0028"),
  })
  .strict();

const documentInputSchema = z
  .object({
    responseFormat: responseFormatSchema,
    documentId: z.string().min(1).max(200).optional().describe("FDMS Document ID"),
    federalRegisterNumber: z.string().min(1).max(200).optional().describe("Federal Register Document Number"),
  })
  .strict();

const documentsInputSchema = z
  .object({
    responseFormat: responseFormatSchema,
    countsOnly: z
      .union([z.literal(0), z.literal(1)])
      .optional()
      .describe("1 returns only the document count for the query, 0 returns documents as well"),
    encoded: z
      .union([z.literal(0), z.literal(1)])
      .optional()
      .describe("1 accepts Regulations.gov encoded parameters, 0 does not"),
    s: z.string().max(1000).optional().describe("Keyword(s)"),
    dct: z
      .enum(["N", "PR", "FR", "O", "SR", "PS"])
      .optional()
      .describe("Document type: N notice, PR proposed rule, FR rule, O other, SR supporting, PS public submission"),
    dktid: z.string().max(200).optional().describe("Valid docket ID, e.g. SEC-2012-0044"),
    dkt: z.enum(["N", "R"]).optional().describe("Docket type: R rulemaking, N nonrulemaking"),
    cp: z.enum(["O", "C"]).optional().describe("Comment period: O open, C closed"),
    a: z.string().max(1000).optional().describe("Federal agency filter; multiple values joined with a separator"),
    rpp: z.enum(["10", "25", "100", "500", "1000"]).optional().describe("Results per page (max 1000)"),
    po: z.number().int().min(0).optional().describe("Page offset, always starting at 0"),
    cs: z
      .union([z.literal(0), z.literal(3), z.literal(15), z.literal(30), z.literal(90)])
      .optional()
      .describe("Comment period closing within N days"),
    np: z
      .union([z.literal(0), z.literal(3), z.literal(15), z.literal(30), z.literal(90)])
      .optional()
      .describe("Newly posted within N days"),
    cmsd: dateRangeSchema.describe("Comment period start date (MM/DD/YY)"),
    cmd: dateRangeSchema.describe("Comment period end date (MM/DD/YY)"),
    crd: dateRangeSchema.describe("Creation date or date range"),
    rd: dateRangeSchema.describe("Received date or date range"),
    pd: dateRangeSchema.describe("Posted date or date range"),
    cat: z
      .enum(["AD", "AEP", "BFS", "CT", "LES", "EELS", "EUMM", "HCFP", "PRE", "ITT"])
      .optional()
      .describe("Document category filter"),
    sb: z
      .enum([
        "docketId",
        "docId",
        "title",
        "postedDate",
        "agency",
        "documentType",
        "submitterName",
        "organization",
      ])
      .optional()
      .describe("Sort key; sort order is required when provided"),
    so: z.enum(["ASC", "DESC"]).optional().describe("Sort order"),
    dktst: z.string().max(200).optional().describe("Docket subtype"),
    dktst2: z.string().max(200).optional().describe("Docket sub-subtype"),
    docst: z.string().max(500).optional().describe("Document subtype(s)"),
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
      name: "get_docket",
      description:
        "Return metadata for a single Regulations.gov docket by docket ID, in JSON or XML (GET /docket.{response_format}).",
      method: "GET",
      path: "/docket.{response_format}",
      operationId: "docket",
      inputSchema: docketInputSchema,
      handler: (input) =>
        run(docketInputSchema, input, async (parsed): Promise<DocketResponse> =>
          client.getDocket({ docketId: parsed.docketId, responseFormat: parsed.responseFormat })
        ),
    },
    {
      name: "get_document",
      description:
        "Return metadata for a single Regulations.gov document by FDMS document ID or Federal Register document number (GET /document.{response_format}).",
      method: "GET",
      path: "/document.{response_format}",
      operationId: "document",
      inputSchema: documentInputSchema,
      handler: (input) =>
        run(documentInputSchema, input, async (parsed): Promise<DocumentResponse> =>
          client.getDocument({
            documentId: parsed.documentId,
            federalRegisterNumber: parsed.federalRegisterNumber,
            responseFormat: parsed.responseFormat,
          })
        ),
    },
    {
      name: "search_documents",
      description:
        "Search Regulations.gov documents with the full advanced-search parameter set (keywords, agency, docket, dates, paging, sorting) (GET /documents.{response_format}).",
      method: "GET",
      path: "/documents.{response_format}",
      operationId: "documents",
      inputSchema: documentsInputSchema,
      handler: (input) =>
        run(documentsInputSchema, input, async (parsed): Promise<DocumentsResponse> =>
          client.searchDocuments(parsed)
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
