import { z } from "zod";
import {
  ApiError,
  DocumentAiClient,
  type BatchProcessDocumentsRequest,
  type ClientOptions,
  type Document,
  type GoogleLongrunningOperation,
  type GoogleQueryParams,
  type ProcessDocumentRequest,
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

/** Semantic MCP server exposing every operation of the Document AI API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-documentai-v1beta2-openapi";
const SERVER_VERSION = "v1beta2";

const querySchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
    access_token: z.string().min(1).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().min(1).optional().describe("JSONP callback name"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key"),
    oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return indented JSON"),
    quotaUser: z
      .string()
      .max(40)
      .optional()
      .describe("Opaque string identifying the end user for quota purposes"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
    upload_protocol: z.string().min(1).optional().describe("Upload protocol"),
  })
  .strict();

const getOperationSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("The name of the operation resource, e.g. projects/p/locations/l/operations/o"),
    query: querySchema.optional().describe("Optional Google API query parameters"),
  })
  .strict();

const batchProcessSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Target project and location: projects/{project-id}/locations/{location-id}"),
    requests: z
      .array(
        z
          .object({
            parent: z.string().optional(),
            documentType: z.string().optional(),
            inputConfig: z
              .object({
                gcsSource: z.object({ uri: z.string().optional() }).passthrough().optional(),
                contents: z.string().optional(),
                mimeType: z.string().optional(),
              })
              .passthrough()
              .optional(),
            outputConfig: z
              .object({
                gcsDestination: z.object({ uri: z.string().optional() }).passthrough().optional(),
                pagesPerShard: z.number().int().min(1).max(100).optional(),
              })
              .passthrough()
              .optional(),
            ocrParams: z
              .object({ languageHints: z.array(z.string()).optional() })
              .passthrough()
              .optional(),
            formExtractionParams: z
              .object({
                enabled: z.boolean().optional(),
                modelVersion: z.string().optional(),
              })
              .passthrough()
              .optional(),
            entityExtractionParams: z
              .object({
                enabled: z.boolean().optional(),
                modelVersion: z.string().optional(),
              })
              .passthrough()
              .optional(),
            tableExtractionParams: z
              .object({
                enabled: z.boolean().optional(),
                modelVersion: z.string().optional(),
                headerHints: z.array(z.string()).optional(),
              })
              .passthrough()
              .optional(),
            automlParams: z.object({ model: z.string().optional() }).passthrough().optional(),
          })
          .passthrough()
          .describe("Individual request for one document")
      )
      .optional()
      .describe("Individual requests for each document"),
    query: querySchema.optional().describe("Optional Google API query parameters"),
  })
  .strict();

const processDocumentSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Target project and location: projects/{project-id}/locations/{location-id}"),
    documentType: z
      .string()
      .optional()
      .describe('Known document type for deeper structure detection, e.g. "general" or "invoice"'),
    inputConfig: z
      .object({
        gcsSource: z.object({ uri: z.string().optional() }).passthrough().optional(),
        contents: z.string().optional().describe("Base64-encoded document bytes"),
        mimeType: z.string().optional(),
      })
      .passthrough()
      .optional()
      .describe("Required. Information about the input file"),
    outputConfig: z
      .object({
        gcsDestination: z.object({ uri: z.string().optional() }).passthrough().optional(),
        pagesPerShard: z.number().int().min(1).max(100).optional(),
      })
      .passthrough()
      .optional(),
    ocrParams: z
      .object({ languageHints: z.array(z.string()).optional() })
      .passthrough()
      .optional(),
    formExtractionParams: z
      .object({ enabled: z.boolean().optional(), modelVersion: z.string().optional() })
      .passthrough()
      .optional(),
    entityExtractionParams: z
      .object({ enabled: z.boolean().optional(), modelVersion: z.string().optional() })
      .passthrough()
      .optional(),
    tableExtractionParams: z
      .object({
        enabled: z.boolean().optional(),
        modelVersion: z.string().optional(),
        headerHints: z.array(z.string()).optional(),
      })
      .passthrough()
      .optional(),
    automlParams: z
      .object({ model: z.string().optional() })
      .passthrough()
      .optional()
      .describe("Controls AutoML model prediction behavior"),
    query: querySchema.optional().describe("Optional Google API query parameters"),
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
export function createMcpTools(client: DocumentAiClient): readonly McpTool[] {
  return [
    {
      name: "get_operation",
      description:
        "Gets the latest state of a long-running operation so callers can poll the result. Maps to GET /v1beta2/{name}.",
      method: "GET",
      path: "/v1beta2/{name}",
      operationId: "documentai.projects.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed): Promise<GoogleLongrunningOperation> =>
          client.getOperation(parsed.name, { query: parsed.query as GoogleQueryParams | undefined })
        ),
    },
    {
      name: "batch_process_documents",
      description:
        "Long-running operation that batch processes many documents, writing JSON Document output to Cloud Storage. Maps to POST /v1beta2/{parent}/documents:batchProcess.",
      method: "POST",
      path: "/v1beta2/{parent}/documents:batchProcess",
      operationId: "documentai.projects.locations.documents.batchProcess",
      inputSchema: batchProcessSchema,
      handler: (input) =>
        run(batchProcessSchema, input, async (parsed): Promise<GoogleLongrunningOperation> => {
          const body: BatchProcessDocumentsRequest = {
            requests: parsed.requests as ProcessDocumentRequest[] | undefined,
          };
          return client.batchProcessDocuments(parsed.parent, body, {
            query: parsed.query as GoogleQueryParams | undefined,
          });
        }),
    },
    {
      name: "process_document",
      description:
        "Processes a single document and returns the parsed Document. Maps to POST /v1beta2/{parent}/documents:process.",
      method: "POST",
      path: "/v1beta2/{parent}/documents:process",
      operationId: "documentai.projects.locations.documents.process",
      inputSchema: processDocumentSchema,
      handler: (input) =>
        run(processDocumentSchema, input, async (parsed): Promise<Document> => {
          const body: ProcessDocumentRequest = {
            documentType: parsed.documentType,
            inputConfig: parsed.inputConfig as ProcessDocumentRequest["inputConfig"],
            outputConfig: parsed.outputConfig as ProcessDocumentRequest["outputConfig"],
            ocrParams: parsed.ocrParams as ProcessDocumentRequest["ocrParams"],
            formExtractionParams:
              parsed.formExtractionParams as ProcessDocumentRequest["formExtractionParams"],
            entityExtractionParams:
              parsed.entityExtractionParams as ProcessDocumentRequest["entityExtractionParams"],
            tableExtractionParams:
              parsed.tableExtractionParams as ProcessDocumentRequest["tableExtractionParams"],
            automlParams: parsed.automlParams as ProcessDocumentRequest["automlParams"],
          };
          return client.processDocument(parsed.parent, body, {
            query: parsed.query as GoogleQueryParams | undefined,
          });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DocumentAiClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DocumentAiClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DocumentAiClient());

export type { ClientOptions };
