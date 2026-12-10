import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BatchQueryRequest,
  type ClientOptions,
  type CreateCorpusRequest,
  type DeleteCorpusRequest,
  type DeleteDocumentRequest,
  type IndexDocumentRequest,
  type ListCorporaRequest,
  type ResetCorpusRequest,
  type UploadFileParams,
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

/** Semantic MCP server exposing every operation of the Vectara REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vectara.io-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const customerHeader = z
  .number()
  .int()
  .describe("Customer ID sent as the customer-id header, overriding the client default")
  .optional();

const jsonObject = z.record(z.unknown());

const adminCorpusSchema = z
  .object({
    id: z.number().int().optional(),
    name: z.string().optional(),
    description: z.string().optional(),
    enabled: z.boolean().optional(),
    encrypted: z.boolean().optional(),
    dtProvision: z.string().optional(),
    encoderId: z.string().optional(),
    metadataMaxBytes: z.number().int().optional(),
    swapQenc: z.boolean().optional(),
    swapIenc: z.boolean().optional(),
    textless: z.boolean().optional(),
    customDimensions: z
      .array(
        z
          .object({
            name: z.string().optional(),
            description: z.string().optional(),
            indexingDefault: z.number().optional(),
            servingDefault: z.number().optional(),
          })
          .strict()
      )
      .optional(),
    filterAttributes: z
      .array(
        z
          .object({
            name: z.string().optional(),
            description: z.string().optional(),
            indexed: z.boolean().optional(),
            type: z.string().optional(),
            level: z.string().optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const createCorpusSchema = z
  .object({
    corpus: adminCorpusSchema.optional().describe("The corpus definition to create"),
    customerId: customerHeader,
  })
  .strict();

const deleteCorpusSchema = z
  .object({
    corpusId: z.number().int().describe("The Corpus ID to be deleted").optional(),
    customerId: z.number().int().describe("The Customer ID that contains the corpus").optional(),
    headerCustomerId: customerHeader,
  })
  .strict();

const resetCorpusSchema = z
  .object({
    corpusId: z.number().int().describe("The Corpus ID to be reset").optional(),
    customerId: z.number().int().describe("The Customer ID that contains the corpus").optional(),
    headerCustomerId: customerHeader,
  })
  .strict();

const listCorporaSchema = z
  .object({
    filter: z.string().describe("A regex to match corpora against").optional(),
    numResults: z.number().int().describe("The maximum results to return").optional(),
    pageKey: z.string().describe("A key passed in to retrieve a specific page of results").optional(),
    customerId: customerHeader,
  })
  .strict();

const indexingSectionSchema: z.ZodTypeAny = z.lazy(() =>
  z
    .object({
      id: z.number().int().optional(),
      title: z.string().optional(),
      text: z.string().optional(),
      metadataJson: z.string().optional(),
      customDims: z
        .array(z.object({ name: z.string().optional(), value: z.number().optional() }).strict())
        .optional(),
      section: z.array(indexingSectionSchema).optional(),
    })
    .strict()
);

const indexDocumentSchema = z
  .object({
    customerId: z.string().describe("The Customer ID to issue the request for").optional(),
    corpusId: z.string().describe("The Corpus ID that will receive the document").optional(),
    document: z
      .object({
        documentId: z.string().optional(),
        title: z.string().optional(),
        description: z.string().optional(),
        metadataJson: z.string().optional(),
        customDims: z
          .array(z.object({ name: z.string().optional(), value: z.number().optional() }).strict())
          .optional(),
        section: z.array(indexingSectionSchema).optional(),
      })
      .strict()
      .optional(),
    headerCustomerId: customerHeader,
  })
  .strict();

const deleteDocumentSchema = z
  .object({
    customerId: z.string().describe("The Customer ID to issue the request for").optional(),
    corpusId: z.string().describe("The Corpus ID that contains the document").optional(),
    documentId: z.string().describe("The Document ID to be deleted").optional(),
    headerCustomerId: customerHeader,
  })
  .strict();

const servingCorpusKeySchema = z
  .object({
    corpusId: z.number().int().optional(),
    customerId: z.number().int().optional(),
    dim: z.array(z.object({ name: z.string().optional(), weight: z.number().optional() }).strict()).optional(),
    metadataFilter: z.string().optional(),
    semantics: z.enum(["DEFAULT", "QUERY", "RESPONSE"]).optional(),
  })
  .strict();

const batchQuerySchema = z
  .object({
    query: z
      .array(
        z
          .object({
            query: z.string().describe("The query text").optional(),
            start: z.number().int().optional(),
            numResults: z.number().int().optional(),
            corpusKey: z.array(servingCorpusKeySchema).optional(),
            rerankingConfig: z.object({ rerankerId: z.number().int().optional() }).strict().optional(),
          })
          .strict()
      )
      .describe("One entry per query to execute")
      .optional(),
    customerId: customerHeader,
  })
  .strict();

const uploadSchema = z
  .object({
    customerId: z.number().int().describe("Customer ID sent as the c query parameter"),
    corpusId: z.number().int().describe("Corpus ID sent as the o query parameter"),
    fileContent: z.string().describe("Raw file content to index"),
    fileName: z.string().describe("File name, used as the document ID").optional(),
    docMetadata: z.string().describe("JSON string of additional metadata").optional(),
    extractDocument: z.boolean().describe("Return the extracted document that was indexed").optional(),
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
      name: "create_corpus",
      description: "Create a corpus in Vectara via POST /v1/create-corpus.",
      method: "POST",
      path: "/v1/create-corpus",
      operationId: "CreateCorpus",
      inputSchema: createCorpusSchema,
      handler: (input) =>
        run(createCorpusSchema, input, async (parsed) => {
          const body: CreateCorpusRequest = {};
          if (parsed.corpus !== undefined) body.corpus = parsed.corpus;
          return client.createCorpus(body, { customerId: parsed.customerId });
        }),
    },
    {
      name: "delete_corpus",
      description: "Delete a corpus from Vectara via POST /v1/delete-corpus.",
      method: "POST",
      path: "/v1/delete-corpus",
      operationId: "DeleteCorpus",
      inputSchema: deleteCorpusSchema,
      handler: (input) =>
        run(deleteCorpusSchema, input, async (parsed) => {
          const body: DeleteCorpusRequest = {};
          if (parsed.corpusId !== undefined) body.corpusId = parsed.corpusId;
          if (parsed.customerId !== undefined) body.customerId = parsed.customerId;
          return client.deleteCorpus(body, { customerId: parsed.headerCustomerId });
        }),
    },
    {
      name: "reset_corpus",
      description: "Remove every document from a corpus via POST /v1/reset-corpus.",
      method: "POST",
      path: "/v1/reset-corpus",
      operationId: "ResetCorpus",
      inputSchema: resetCorpusSchema,
      handler: (input) =>
        run(resetCorpusSchema, input, async (parsed) => {
          const body: ResetCorpusRequest = {};
          if (parsed.corpusId !== undefined) body.corpusId = parsed.corpusId;
          if (parsed.customerId !== undefined) body.customerId = parsed.customerId;
          return client.resetCorpus(body, { customerId: parsed.headerCustomerId });
        }),
    },
    {
      name: "list_corpora",
      description: "List the corpora of a customer via POST /v1/list-corpora.",
      method: "POST",
      path: "/v1/list-corpora",
      operationId: "ListCorpora",
      inputSchema: listCorporaSchema,
      handler: (input) =>
        run(listCorporaSchema, input, async (parsed) => {
          const body: ListCorporaRequest = {};
          if (parsed.filter !== undefined) body.filter = parsed.filter;
          if (parsed.numResults !== undefined) body.numResults = parsed.numResults;
          if (parsed.pageKey !== undefined) body.pageKey = parsed.pageKey;
          return client.listCorpora(body, { customerId: parsed.customerId });
        }),
    },
    {
      name: "index_document",
      description: "Index a structured document into a corpus via POST /v1/index.",
      method: "POST",
      path: "/v1/index",
      operationId: "Index",
      inputSchema: indexDocumentSchema,
      handler: (input) =>
        run(indexDocumentSchema, input, async (parsed) => {
          const body: IndexDocumentRequest = {};
          if (parsed.customerId !== undefined) body.customerId = parsed.customerId;
          if (parsed.corpusId !== undefined) body.corpusId = parsed.corpusId;
          if (parsed.document !== undefined) body.document = parsed.document;
          return client.indexDocument(body, { customerId: parsed.headerCustomerId });
        }),
    },
    {
      name: "delete_document",
      description: "Delete a single document from a corpus via POST /v1/delete-doc.",
      method: "POST",
      path: "/v1/delete-doc",
      operationId: "Delete",
      inputSchema: deleteDocumentSchema,
      handler: (input) =>
        run(deleteDocumentSchema, input, async (parsed) => {
          const body: DeleteDocumentRequest = {};
          if (parsed.customerId !== undefined) body.customerId = parsed.customerId;
          if (parsed.corpusId !== undefined) body.corpusId = parsed.corpusId;
          if (parsed.documentId !== undefined) body.documentId = parsed.documentId;
          return client.deleteDocument(body, { customerId: parsed.headerCustomerId });
        }),
    },
    {
      name: "query",
      description: "Run a batch of semantic queries via POST /v1/query.",
      method: "POST",
      path: "/v1/query",
      operationId: "Query",
      inputSchema: batchQuerySchema,
      handler: (input) =>
        run(batchQuerySchema, input, async (parsed) => {
          const body: BatchQueryRequest = {};
          if (parsed.query !== undefined) body.query = parsed.query;
          return client.query(body, { customerId: parsed.customerId });
        }),
    },
    {
      name: "stream_query",
      description: "Run a batch of queries and collect the streamed result sets via POST /v1/stream-query.",
      method: "POST",
      path: "/v1/stream-query",
      operationId: "StreamQuery",
      inputSchema: batchQuerySchema,
      handler: (input) =>
        run(batchQuerySchema, input, async (parsed) => {
          const body: BatchQueryRequest = {};
          if (parsed.query !== undefined) body.query = parsed.query;
          const frames = [];
          for await (const frame of client.streamQuery(body, { customerId: parsed.customerId })) {
            frames.push(frame);
          }
          return frames;
        }),
    },
    {
      name: "upload_file",
      description: "Upload and index a file into a corpus via POST /v1/upload.",
      method: "POST",
      path: "/v1/upload",
      operationId: "FileUpload",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, async (parsed) => {
          const params: UploadFileParams = {
            customerId: parsed.customerId,
            corpusId: parsed.corpusId,
            file: new Blob([parsed.fileContent]),
          };
          if (parsed.fileName !== undefined) params.fileName = parsed.fileName;
          if (parsed.docMetadata !== undefined) params.docMetadata = parsed.docMetadata;
          if (parsed.extractDocument !== undefined) params.extractDocument = parsed.extractDocument;
          return client.uploadFile(params);
        }),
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

export { jsonObject };
export type { ClientOptions };
