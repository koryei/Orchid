import { z } from "zod";
import {
  ApiError,
  DocumentAiClient,
  type BatchProcessRequest,
  type ClientOptions,
  type EvaluateProcessorVersionRequest,
  type JsonObject,
  type ProcessRequest,
  type Processor,
  type ReviewDocumentRequest,
  type SetDefaultProcessorVersionRequest,
  type TrainProcessorVersionRequest,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-documentai-v1-openapi";
const SERVER_VERSION = "v1";

/**
 * Resource name segment: Google resource names are slash separated, so the
 * whole name is validated here and each segment is checked by the client.
 */
const resourceName = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(1024)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, `${label} must be a Google resource name`)
    .describe(`${label} (example: ${example})`);

const pageSize = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Maximum number of results to return.");

const pageToken = z.string().min(1).max(4096).optional().describe("Token for the next page.");

const jsonBody = z
  .record(z.string(), z.unknown())
  .describe("JSON request body forwarded verbatim to the API.");

const documentSchema = z
  .record(z.string(), z.unknown())
  .describe("Document schema describing the output of a processor.");

const documentPayload = z
  .record(z.string(), z.unknown())
  .describe("Inline document payload (content, mimeType, text, pages, ...).");

const gcsDocumentSchema = z
  .object({
    gcsUri: z.string().min(1).describe("Cloud Storage object URI."),
    mimeType: z.string().min(1).optional().describe("IANA MIME type of the content."),
  })
  .strict();

const rawDocumentSchema = z
  .object({
    content: z.string().min(1).describe("Base64 inline document content."),
    mimeType: z.string().min(1).optional().describe("IANA MIME type of the content."),
    displayName: z.string().min(1).optional().describe("Display name of the document."),
  })
  .strict();

const processOptions = z
  .record(z.string(), z.unknown())
  .optional()
  .describe("Inference-time options for the process API.");

const labels = z
  .record(z.string(), z.string())
  .optional()
  .describe("User-defined metadata labels.");

const processBodySchema = z
  .object({
    inlineDocument: documentPayload.optional(),
    rawDocument: rawDocumentSchema.optional(),
    gcsDocument: gcsDocumentSchema.optional(),
    skipHumanReview: z.boolean().optional(),
    fieldMask: z.string().optional(),
    labels,
    processOptions,
  })
  .strict()
  .describe("GoogleCloudDocumentaiV1ProcessRequest.");

const batchProcessBodySchema = z
  .object({
    inputDocuments: jsonBody.optional(),
    documentOutputConfig: jsonBody.optional(),
    skipHumanReview: z.boolean().optional(),
    labels,
    processOptions,
  })
  .strict()
  .describe("GoogleCloudDocumentaiV1BatchProcessRequest.");

const reviewDocumentBodySchema = z
  .object({
    inlineDocument: documentPayload.optional(),
    documentSchema: documentSchema.optional(),
    enableSchemaValidation: z.boolean().optional(),
    priority: z.enum(["DEFAULT", "URGENT"]).optional(),
  })
  .strict()
  .describe("GoogleCloudDocumentaiV1ReviewDocumentRequest.");

const trainBodySchema = z
  .object({
    processorVersion: jsonBody.optional(),
    documentSchema: documentSchema.optional(),
    inputData: jsonBody.optional(),
    baseProcessorVersion: resourceName(
      "baseProcessorVersion",
      "projects/p/locations/us/processors/x/processorVersions/y"
    ).optional(),
    customDocumentExtractionOptions: jsonBody.optional(),
  })
  .strict()
  .describe("GoogleCloudDocumentaiV1TrainProcessorVersionRequest.");

const evaluateBodySchema = z
  .object({ evaluationDocuments: jsonBody.optional() })
  .strict()
  .describe("GoogleCloudDocumentaiV1EvaluateProcessorVersionRequest.");

const setDefaultBodySchema = z
  .object({
    defaultProcessorVersion: resourceName(
      "defaultProcessorVersion",
      "projects/p/locations/us/processors/x/processorVersions/y"
    ),
  })
  .strict()
  .describe("GoogleCloudDocumentaiV1SetDefaultProcessorVersionRequest.");

const processorBodySchema = z
  .object({
    displayName: z.string().min(1).max(256).optional(),
    type: z.string().min(1).max(128).optional(),
    kmsKeyName: z.string().min(1).max(512).optional(),
  })
  .strict()
  .describe("GoogleCloudDocumentaiV1Processor.");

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
      name: "review_document",
      description:
        "Send a document for human review on a HumanReviewConfig resource (POST /v1/{humanReviewConfig}:reviewDocument).",
      method: "POST",
      path: "/v1/{humanReviewConfig}:reviewDocument",
      operationId: "documentai.projects.locations.processors.humanReviewConfig.reviewDocument",
      inputSchema: z
        .object({
          humanReviewConfig: resourceName("humanReviewConfig", "projects/p/locations/us/processors/x/humanReviewConfig"),
          body: reviewDocumentBodySchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              humanReviewConfig: resourceName("humanReviewConfig", "projects/p/locations/us/processors/x/humanReviewConfig"),
              body: reviewDocumentBodySchema,
            })
            .strict(),
          input,
          async (parsed) =>
            client.reviewDocument(parsed.humanReviewConfig, parsed.body as ReviewDocumentRequest)
        ),
    },
    {
      name: "delete_processor_version",
      description:
        "Delete a processor version and every artifact under it (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "documentai.projects.locations.processors.processorVersions.delete",
      inputSchema: z
        .object({
          name: resourceName("name", "projects/p/locations/us/processors/x/processorVersions/y"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: resourceName("name", "projects/p/locations/us/processors/x/processorVersions/y"),
            })
            .strict(),
          input,
          async (parsed) => client.deleteProcessorVersion(parsed.name)
        ),
    },
    {
      name: "get_operation",
      description:
        "Get the latest state of a long-running operation (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "documentai.projects.operations.get",
      inputSchema: z
        .object({
          name: resourceName("name", "projects/p/locations/us/operations/123"),
          pageSize,
          pageToken,
          filter: z.string().max(2048).optional().describe("The standard list filter."),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: resourceName("name", "projects/p/locations/us/operations/123"),
              pageSize,
              pageToken,
              filter: z.string().max(2048).optional(),
            })
            .strict(),
          input,
          async (parsed) =>
            client.getOperation(parsed.name, {
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "list_locations",
      description: "List the supported locations for this service (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "documentai.projects.locations.list",
      inputSchema: z
        .object({
          name: resourceName("name", "projects/example"),
          filter: z.string().max(2048).optional().describe("AIP-160 filter expression."),
          pageSize,
          pageToken,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: resourceName("name", "projects/example"),
              filter: z.string().max(2048).optional(),
              pageSize,
              pageToken,
            })
            .strict(),
          input,
          async (parsed) =>
            client.listLocations(parsed.name, {
              filter: parsed.filter,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
    {
      name: "batch_process_documents",
      description:
        "Batch process many documents, writing JSON results to Cloud Storage (POST /v1/{name}:batchProcess).",
      method: "POST",
      path: "/v1/{name}:batchProcess",
      operationId: "documentai.projects.locations.processors.processorVersions.batchProcess",
      inputSchema: z
        .object({
          name: resourceName("name", "projects/p/locations/us/processors/x"),
          body: batchProcessBodySchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: resourceName("name", "projects/p/locations/us/processors/x"),
              body: batchProcessBodySchema,
            })
            .strict(),
          input,
          async (parsed) =>
            client.batchProcess(parsed.name, parsed.body as BatchProcessRequest)
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Start asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "documentai.projects.locations.operations.cancel",
      inputSchema: z
        .object({
          name: resourceName("name", "projects/p/locations/us/operations/123"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: resourceName("name", "projects/p/locations/us/operations/123"),
            })
            .strict(),
          input,
          async (parsed) => client.cancelOperation(parsed.name)
        ),
    },
    {
      name: "deploy_processor_version",
      description: "Deploy a processor version (POST /v1/{name}:deploy).",
      method: "POST",
      path: "/v1/{name}:deploy",
      operationId: "documentai.projects.locations.processors.processorVersions.deploy",
      inputSchema: z
        .object({
          name: resourceName("name", "projects/p/locations/us/processors/x/processorVersions/y"),
          body: jsonBody.optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: resourceName("name", "projects/p/locations/us/processors/x/processorVersions/y"),
              body: jsonBody.optional(),
            })
            .strict(),
          input,
          async (parsed) =>
            client.deployProcessorVersion(parsed.name, (parsed.body ?? {}) as JsonObject)
        ),
    },
    {
      name: "disable_processor",
      description: "Disable a processor (POST /v1/{name}:disable).",
      method: "POST",
      path: "/v1/{name}:disable",
      operationId: "documentai.projects.locations.processors.disable",
      inputSchema: z
        .object({
          name: resourceName("name", "projects/p/locations/us/processors/x"),
          body: jsonBody.optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: resourceName("name", "projects/p/locations/us/processors/x"),
              body: jsonBody.optional(),
            })
            .strict(),
          input,
          async (parsed) =>
            client.disableProcessor(parsed.name, (parsed.body ?? {}) as JsonObject)
        ),
    },
    {
      name: "enable_processor",
      description: "Enable a processor (POST /v1/{name}:enable).",
      method: "POST",
      path: "/v1/{name}:enable",
      operationId: "documentai.projects.locations.processors.enable",
      inputSchema: z
        .object({
          name: resourceName("name", "projects/p/locations/us/processors/x"),
          body: jsonBody.optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: resourceName("name", "projects/p/locations/us/processors/x"),
              body: jsonBody.optional(),
            })
            .strict(),
          input,
          async (parsed) =>
            client.enableProcessor(parsed.name, (parsed.body ?? {}) as JsonObject)
        ),
    },
    {
      name: "process_document",
      description:
        "Process a single document with a Processor or ProcessorVersion (POST /v1/{name}:process).",
      method: "POST",
      path: "/v1/{name}:process",
      operationId: "documentai.projects.locations.processors.processorVersions.process",
      inputSchema: z
        .object({
          name: resourceName("name", "projects/p/locations/us/processors/x"),
          body: processBodySchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: resourceName("name", "projects/p/locations/us/processors/x"),
              body: processBodySchema,
            })
            .strict(),
          input,
          async (parsed) => client.processDocument(parsed.name, parsed.body as ProcessRequest)
        ),
    },
    {
      name: "undeploy_processor_version",
      description: "Undeploy a processor version (POST /v1/{name}:undeploy).",
      method: "POST",
      path: "/v1/{name}:undeploy",
      operationId: "documentai.projects.locations.processors.processorVersions.undeploy",
      inputSchema: z
        .object({
          name: resourceName("name", "projects/p/locations/us/processors/x/processorVersions/y"),
          body: jsonBody.optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              name: resourceName("name", "projects/p/locations/us/processors/x/processorVersions/y"),
              body: jsonBody.optional(),
            })
            .strict(),
          input,
          async (parsed) =>
            client.undeployProcessorVersion(parsed.name, (parsed.body ?? {}) as JsonObject)
        ),
    },
    {
      name: "list_evaluations",
      description:
        "List the evaluations of a processor version (GET /v1/{parent}/evaluations).",
      method: "GET",
      path: "/v1/{parent}/evaluations",
      operationId: "documentai.projects.locations.processors.processorVersions.evaluations.list",
      inputSchema: z
        .object({
          parent: resourceName(
            "parent",
            "projects/p/locations/us/processors/x/processorVersions/y"
          ),
          pageSize,
          pageToken,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: resourceName(
                "parent",
                "projects/p/locations/us/processors/x/processorVersions/y"
              ),
              pageSize,
              pageToken,
            })
            .strict(),
          input,
          async (parsed) =>
            client.listEvaluations(parsed.parent, {
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
    {
      name: "list_processor_types",
      description: "List the processor types that exist (GET /v1/{parent}/processorTypes).",
      method: "GET",
      path: "/v1/{parent}/processorTypes",
      operationId: "documentai.projects.locations.processorTypes.list",
      inputSchema: z
        .object({
          parent: resourceName("parent", "projects/p/locations/us"),
          pageSize,
          pageToken,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: resourceName("parent", "projects/p/locations/us"),
              pageSize,
              pageToken,
            })
            .strict(),
          input,
          async (parsed) =>
            client.listProcessorTypes(parsed.parent, {
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
    {
      name: "list_processor_versions",
      description: "List all versions of a processor (GET /v1/{parent}/processorVersions).",
      method: "GET",
      path: "/v1/{parent}/processorVersions",
      operationId: "documentai.projects.locations.processors.processorVersions.list",
      inputSchema: z
        .object({
          parent: resourceName("parent", "projects/p/locations/us/processors/x"),
          pageSize,
          pageToken,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: resourceName("parent", "projects/p/locations/us/processors/x"),
              pageSize,
              pageToken,
            })
            .strict(),
          input,
          async (parsed) =>
            client.listProcessorVersions(parsed.parent, {
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
    {
      name: "train_processor_version",
      description:
        "Train a new processor version (POST /v1/{parent}/processorVersions:train).",
      method: "POST",
      path: "/v1/{parent}/processorVersions:train",
      operationId: "documentai.projects.locations.processors.processorVersions.train",
      inputSchema: z
        .object({
          parent: resourceName("parent", "projects/p/locations/us/processors/x"),
          body: trainBodySchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: resourceName("parent", "projects/p/locations/us/processors/x"),
              body: trainBodySchema,
            })
            .strict(),
          input,
          async (parsed) =>
            client.trainProcessorVersion(
              parsed.parent,
              parsed.body as TrainProcessorVersionRequest
            )
        ),
    },
    {
      name: "list_processors",
      description: "List all processors of a project (GET /v1/{parent}/processors).",
      method: "GET",
      path: "/v1/{parent}/processors",
      operationId: "documentai.projects.locations.processors.list",
      inputSchema: z
        .object({
          parent: resourceName("parent", "projects/p/locations/us"),
          pageSize,
          pageToken,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: resourceName("parent", "projects/p/locations/us"),
              pageSize,
              pageToken,
            })
            .strict(),
          input,
          async (parsed) =>
            client.listProcessors(parsed.parent, {
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
    {
      name: "create_processor",
      description:
        "Create a processor from a processor type (POST /v1/{parent}/processors).",
      method: "POST",
      path: "/v1/{parent}/processors",
      operationId: "documentai.projects.locations.processors.create",
      inputSchema: z
        .object({
          parent: resourceName("parent", "projects/p/locations/us"),
          body: processorBodySchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: resourceName("parent", "projects/p/locations/us"),
              body: processorBodySchema,
            })
            .strict(),
          input,
          async (parsed) => client.createProcessor(parsed.parent, parsed.body as Processor)
        ),
    },
    {
      name: "fetch_processor_types",
      description:
        "Fetch the processor types of a location without pagination (GET /v1/{parent}:fetchProcessorTypes).",
      method: "GET",
      path: "/v1/{parent}:fetchProcessorTypes",
      operationId: "documentai.projects.locations.fetchProcessorTypes",
      inputSchema: z
        .object({ parent: resourceName("parent", "projects/p/locations/us") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ parent: resourceName("parent", "projects/p/locations/us") }).strict(),
          input,
          async (parsed) => client.fetchProcessorTypes(parsed.parent)
        ),
    },
    {
      name: "evaluate_processor_version",
      description:
        "Evaluate a processor version against annotated documents (POST /v1/{processorVersion}:evaluateProcessorVersion).",
      method: "POST",
      path: "/v1/{processorVersion}:evaluateProcessorVersion",
      operationId:
        "documentai.projects.locations.processors.processorVersions.evaluateProcessorVersion",
      inputSchema: z
        .object({
          processorVersion: resourceName(
            "processorVersion",
            "projects/p/locations/us/processors/x/processorVersions/y"
          ),
          body: evaluateBodySchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              processorVersion: resourceName(
                "processorVersion",
                "projects/p/locations/us/processors/x/processorVersions/y"
              ),
              body: evaluateBodySchema,
            })
            .strict(),
          input,
          async (parsed) =>
            client.evaluateProcessorVersion(
              parsed.processorVersion,
              parsed.body as EvaluateProcessorVersionRequest
            )
        ),
    },
    {
      name: "set_default_processor_version",
      description:
        "Set the default (active) version of a processor (POST /v1/{processor}:setDefaultProcessorVersion).",
      method: "POST",
      path: "/v1/{processor}:setDefaultProcessorVersion",
      operationId: "documentai.projects.locations.processors.setDefaultProcessorVersion",
      inputSchema: z
        .object({
          processor: resourceName("processor", "projects/p/locations/us/processors/x"),
          body: setDefaultBodySchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              processor: resourceName("processor", "projects/p/locations/us/processors/x"),
              body: setDefaultBodySchema,
            })
            .strict(),
          input,
          async (parsed) =>
            client.setDefaultProcessorVersion(
              parsed.processor,
              parsed.body as SetDefaultProcessorVersionRequest
            )
        ),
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
