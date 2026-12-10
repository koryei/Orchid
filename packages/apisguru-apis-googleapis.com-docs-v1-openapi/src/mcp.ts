import { z } from "zod";
import {
  ApiError,
  GoogleDocsClient,
  type BatchUpdateDocumentRequest,
  type ClientOptions,
  type DocumentInput,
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

/** Semantic MCP server exposing every operation of the Google Docs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-docs-v1-openapi";
const SERVER_VERSION = "v1";

/** Path segment for a Google Docs document ID. */
const documentId = (): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/, "documentId must be a plain document identifier")
    .describe("The ID of the document (example: 1abcDEFghiJKLmnopQRStuv)");

/** Common Google API system parameters present on every operation. */
const commonQueryShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector specifying which fields to include"),
  key: z.string().optional().describe("API key identifying your project"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier"),
  upload_protocol: z.string().optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().optional().describe("Legacy upload protocol (media, multipart)"),
};

/** Any JSON value, used for deeply nested document payloads. */
const jsonValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const dimensionSchema = z
  .object({
    magnitude: z.number().optional(),
    unit: z.enum(["UNIT_UNSPECIFIED", "PT"]).optional(),
  })
  .strict();

const locationSchema = z
  .object({
    index: z.number().int().min(0).optional(),
    segmentId: z.string().optional(),
  })
  .strict();

const rangeSchema = z
  .object({
    startIndex: z.number().int().min(0).optional(),
    endIndex: z.number().int().min(0).optional(),
    segmentId: z.string().optional(),
  })
  .strict();

const rgbColorSchema = z
  .object({
    red: z.number().optional(),
    green: z.number().optional(),
    blue: z.number().optional(),
  })
  .strict();

const optionalColorSchema = z
  .object({
    color: z.object({ rgbColor: rgbColorSchema.optional() }).strict().optional(),
  })
  .strict();

const linkSchema = z
  .object({
    url: z.string().optional(),
    headingId: z.string().optional(),
    bookmarkId: z.string().optional(),
  })
  .strict();

const textStyleSchema = z
  .object({
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    underline: z.boolean().optional(),
    strikethrough: z.boolean().optional(),
    smallCaps: z.boolean().optional(),
    baselineOffset: z
      .enum(["BASELINE_OFFSET_UNSPECIFIED", "NONE", "SUPERSCRIPT", "SUBSCRIPT"])
      .optional(),
    fontSize: dimensionSchema.optional(),
    foregroundColor: optionalColorSchema.optional(),
    backgroundColor: optionalColorSchema.optional(),
    link: linkSchema.optional(),
    weightedFontFamily: z
      .object({ fontFamily: z.string().optional(), weight: z.number().int().optional() })
      .strict()
      .optional(),
  })
  .strict();

const documentSchema = z
  .object({
    title: z.string().optional().describe("The title of the document to create"),
  })
  .catchall(jsonValueSchema);

const batchUpdateRequestSchema = z
  .object({
    insertText: z
      .object({
        text: z.string().optional(),
        location: locationSchema.optional(),
        endOfSegmentLocation: z.object({ segmentId: z.string().optional() }).strict().optional(),
      })
      .strict()
      .optional(),
    deleteContentRange: z.object({ range: rangeSchema.optional() }).strict().optional(),
    replaceAllText: z
      .object({
        containsText: z
          .object({ text: z.string().optional(), matchCase: z.boolean().optional() })
          .strict()
          .optional(),
        replaceText: z.string().optional(),
      })
      .strict()
      .optional(),
    createParagraphBullets: z
      .object({ range: rangeSchema.optional(), bulletPreset: z.string().optional() })
      .strict()
      .optional(),
    updateTextStyle: z
      .object({
        range: rangeSchema.optional(),
        textStyle: textStyleSchema.optional(),
        fields: z.string().optional(),
      })
      .strict()
      .optional(),
    updateParagraphStyle: z
      .object({
        range: rangeSchema.optional(),
        paragraphStyle: z.record(jsonValueSchema).optional(),
        fields: z.string().optional(),
      })
      .strict()
      .optional(),
    insertInlineImage: z
      .object({
        uri: z.string().optional(),
        location: locationSchema.optional(),
        objectSize: z.record(jsonValueSchema).optional(),
      })
      .strict()
      .optional(),
    insertTable: z
      .object({
        rows: z.number().int().min(0).optional(),
        columns: z.number().int().min(0).optional(),
        location: locationSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .catchall(jsonValueSchema.describe("Any other documented Request oneof member"));

const writeControlSchema = z
  .object({
    requiredRevisionId: z.string().optional(),
    targetRevisionId: z.string().optional(),
  })
  .strict();

const batchUpdateBodySchema = z
  .object({
    requests: z.array(batchUpdateRequestSchema).optional(),
    writeControl: writeControlSchema.optional(),
  })
  .strict();

const createDocumentSchema = z
  .object({
    document: documentSchema.optional().describe("The document to create; only title is honoured"),
    ...commonQueryShape,
  })
  .strict();

const getDocumentSchema = z
  .object({
    documentId: documentId(),
    suggestionsViewMode: z
      .enum([
        "DEFAULT_FOR_CURRENT_ACCESS",
        "SUGGESTIONS_INLINE",
        "PREVIEW_SUGGESTIONS_ACCEPTED",
        "PREVIEW_WITHOUT_SUGGESTIONS",
      ])
      .optional()
      .describe("The suggestions view mode to apply to the document"),
    ...commonQueryShape,
  })
  .strict();

const batchUpdateSchema = z
  .object({
    documentId: documentId(),
    request: batchUpdateBodySchema.describe("The updates to apply atomically"),
    ...commonQueryShape,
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

/** Strip body/path members, keeping only the scalar query parameters. */
function queryOf(parsed: Record<string, unknown>): Record<string, string | number | boolean> {
  const query: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (key === "documentId" || key === "document" || key === "request") continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: GoogleDocsClient): readonly McpTool[] {
  return [
    {
      name: "create_document",
      description:
        "Creates a blank Google Docs document using the title given in the request and returns the created document (POST /v1/documents).",
      method: "POST",
      path: "/v1/documents",
      operationId: "docs.documents.create",
      inputSchema: createDocumentSchema,
      handler: (input) =>
        run(createDocumentSchema, input, async (parsed) => {
          const document: DocumentInput = parsed.document ?? {};
          return client.createDocument(document, queryOf(parsed));
        }),
    },
    {
      name: "get_document",
      description:
        "Gets the latest version of the specified document, optionally applying a suggestions view mode (GET /v1/documents/{documentId}).",
      method: "GET",
      path: "/v1/documents/{documentId}",
      operationId: "docs.documents.get",
      inputSchema: getDocumentSchema,
      handler: (input) =>
        run(getDocumentSchema, input, async (parsed) => {
          const query = queryOf(parsed);
          if (parsed.suggestionsViewMode !== undefined) {
            query.suggestionsViewMode = parsed.suggestionsViewMode;
          }
          return client.getDocument(parsed.documentId, query);
        }),
    },
    {
      name: "batch_update_document",
      description:
        "Applies one or more updates to the document atomically; if any request is invalid nothing is applied (POST /v1/documents/{documentId}:batchUpdate).",
      method: "POST",
      path: "/v1/documents/{documentId}:batchUpdate",
      operationId: "docs.documents.batchUpdate",
      inputSchema: batchUpdateSchema,
      handler: (input) =>
        run(batchUpdateSchema, input, async (parsed) => {
          const request: BatchUpdateDocumentRequest = parsed.request;
          return client.batchUpdateDocument(parsed.documentId, request, queryOf(parsed));
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GoogleDocsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GoogleDocsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GoogleDocsClient());

export type { ClientOptions };
