import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EndpointSpec,
  type JsonBody,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the Cloud Document AI API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-documentai-v1beta3-openapi";
const SERVER_VERSION = "0.0.1";

const bodySchema = z.record(z.unknown());

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function tool<S extends z.ZodTypeAny>(
  client: OrchidClient,
  endpoint: EndpointSpec,
  name: string,
  description: string,
  inputSchema: S,
  toParams: (parsed: z.infer<S>) => { path: Record<string, string>; query?: Record<string, QueryValue>; body?: JsonBody }
): McpTool<S> {
  return {
    name,
    description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: (input) =>
      run(inputSchema, input, async (parsed) => client.call(endpoint, toParams(parsed))),
  };
}

const pageQuery = {
  pageSize: z.number().int().optional().describe("Maximum number of items to return"),
  pageToken: z.string().optional().describe("Page token from a previous response"),
};

function endpointOf(method: string, path: string): EndpointSpec {
  const found = ENDPOINTS.find((entry) => entry.method === method && entry.path === path);
  if (!found) {
    throw new Error(`Unknown endpoint: ${method} ${path}`);
  }
  return found;
}

const ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1beta3/{dataset}:batchDeleteDocuments", operationId: "documentai.projects.locations.processors.dataset.batchDeleteDocuments" },
  { method: "GET", path: "/v1beta3/{dataset}:getDocument", operationId: "documentai.projects.locations.processors.dataset.getDocument" },
  { method: "POST", path: "/v1beta3/{dataset}:importDocuments", operationId: "documentai.projects.locations.processors.dataset.importDocuments" },
  { method: "POST", path: "/v1beta3/{dataset}:listDocuments", operationId: "documentai.projects.locations.processors.dataset.listDocuments" },
  { method: "POST", path: "/v1beta3/{humanReviewConfig}:reviewDocument", operationId: "documentai.projects.locations.processors.humanReviewConfig.reviewDocument" },
  { method: "DELETE", path: "/v1beta3/{name}", operationId: "documentai.projects.locations.processors.processorVersions.delete" },
  { method: "GET", path: "/v1beta3/{name}", operationId: "documentai.projects.locations.processorTypes.get" },
  { method: "PATCH", path: "/v1beta3/{name}", operationId: "documentai.projects.locations.processors.dataset.updateDatasetSchema" },
  { method: "GET", path: "/v1beta3/{name}/locations", operationId: "documentai.projects.locations.list" },
  { method: "POST", path: "/v1beta3/{name}:batchProcess", operationId: "documentai.projects.locations.processors.processorVersions.batchProcess" },
  { method: "POST", path: "/v1beta3/{name}:cancel", operationId: "documentai.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1beta3/{name}:deploy", operationId: "documentai.projects.locations.processors.processorVersions.deploy" },
  { method: "POST", path: "/v1beta3/{name}:disable", operationId: "documentai.projects.locations.processors.disable" },
  { method: "POST", path: "/v1beta3/{name}:enable", operationId: "documentai.projects.locations.processors.enable" },
  { method: "POST", path: "/v1beta3/{name}:process", operationId: "documentai.projects.locations.processors.processorVersions.process" },
  { method: "POST", path: "/v1beta3/{name}:undeploy", operationId: "documentai.projects.locations.processors.processorVersions.undeploy" },
  { method: "GET", path: "/v1beta3/{parent}/evaluations", operationId: "documentai.projects.locations.processors.processorVersions.evaluations.list" },
  { method: "GET", path: "/v1beta3/{parent}/processorTypes", operationId: "documentai.projects.locations.processorTypes.list" },
  { method: "GET", path: "/v1beta3/{parent}/processorVersions", operationId: "documentai.projects.locations.processors.processorVersions.list" },
  { method: "POST", path: "/v1beta3/{parent}/processorVersions:importProcessorVersion", operationId: "documentai.projects.locations.processors.processorVersions.importProcessorVersion" },
  { method: "POST", path: "/v1beta3/{parent}/processorVersions:train", operationId: "documentai.projects.locations.processors.processorVersions.train" },
  { method: "GET", path: "/v1beta3/{parent}/processors", operationId: "documentai.projects.locations.processors.list" },
  { method: "POST", path: "/v1beta3/{parent}/processors", operationId: "documentai.projects.locations.processors.create" },
  { method: "GET", path: "/v1beta3/{parent}:fetchProcessorTypes", operationId: "documentai.projects.locations.fetchProcessorTypes" },
  { method: "POST", path: "/v1beta3/{processorVersion}:evaluateProcessorVersion", operationId: "documentai.projects.locations.processors.processorVersions.evaluateProcessorVersion" },
  { method: "POST", path: "/v1beta3/{processor}:setDefaultProcessorVersion", operationId: "documentai.projects.locations.processors.setDefaultProcessorVersion" },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const resourceName = z.string().min(1).describe("Resource name, e.g. projects/p/locations/l/processors/x");

  return [
    tool(
      client,
      endpointOf("POST", "/v1beta3/{dataset}:batchDeleteDocuments"),
      "dataset_batch_delete_documents",
      "Deletes a set of documents from a dataset.",
      z.object({ dataset: resourceName, datasetDocuments: bodySchema.optional().describe("Dataset documents input") }).strict(),
      (p) => ({
        path: { dataset: p.dataset },
        body: p.datasetDocuments === undefined ? {} : { datasetDocuments: p.datasetDocuments },
      })
    ),
    tool(
      client,
      endpointOf("GET", "/v1beta3/{dataset}:getDocument"),
      "dataset_get_document",
      "Returns relevant fields present in the requested document.",
      z
        .object({
          dataset: resourceName,
          "documentId.gcsManagedDocId.cwDocId": z.string().optional(),
          "documentId.gcsManagedDocId.gcsUri": z.string().optional(),
          "documentId.revisionRef.latestProcessorVersion": z.string().optional(),
          "documentId.revisionRef.revisionCase": z
            .enum(["REVISION_CASE_UNSPECIFIED", "LATEST_HUMAN_REVIEW", "LATEST_TIMESTAMP", "BASE_OCR_REVISION"])
            .optional(),
          "documentId.revisionRef.revisionId": z.string().optional(),
          "documentId.unmanagedDocId.docId": z.string().optional(),
          "pageRange.end": z.number().int().optional(),
          "pageRange.start": z.number().int().optional(),
          readMask: z.string().optional(),
        })
        .strict(),
      (p) => {
        const { dataset, ...query } = p;
        return { path: { dataset }, query };
      }
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{dataset}:importDocuments"),
      "dataset_import_documents",
      "Import documents into a dataset.",
      z.object({ dataset: resourceName, batchDocumentsImportConfigs: z.array(bodySchema).optional() }).strict(),
      (p) => ({
        path: { dataset: p.dataset },
        body: p.batchDocumentsImportConfigs === undefined ? {} : { batchDocumentsImportConfigs: p.batchDocumentsImportConfigs },
      })
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{dataset}:listDocuments"),
      "dataset_list_documents",
      "Returns a list of documents present in the dataset.",
      z
        .object({
          dataset: resourceName,
          filter: z.string().optional(),
          pageSize: z.number().int().optional(),
          pageToken: z.string().optional(),
          returnTotalSize: z.boolean().optional(),
          skip: z.number().int().optional(),
        })
        .strict(),
      (p) => {
        const { dataset, ...body } = p;
        return { path: { dataset }, body };
      }
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{humanReviewConfig}:reviewDocument"),
      "human_review_config_review_document",
      "Send a document for Human Review.",
      z.object({ humanReviewConfig: resourceName, inlineDocument: bodySchema.optional(), document: bodySchema.optional() }).strict(),
      (p) => {
        const { humanReviewConfig, ...body } = p;
        return { path: { humanReviewConfig }, body };
      }
    ),
    tool(
      client,
      endpointOf("DELETE", "/v1beta3/{name}"),
      "processor_version_delete",
      "Deletes the processor version and all artifacts under it.",
      z.object({ name: resourceName }).strict(),
      (p) => ({ path: { name: p.name } })
    ),
    tool(
      client,
      endpointOf("GET", "/v1beta3/{name}"),
      "processor_type_get",
      "Gets a processor type detail.",
      z
        .object({
          name: resourceName,
          visibleFieldsOnly: z.boolean().optional(),
          ...pageQuery,
        })
        .strict(),
      (p) => {
        const { name, ...query } = p;
        return { path: { name }, query };
      }
    ),
    tool(
      client,
      endpointOf("PATCH", "/v1beta3/{name}"),
      "dataset_schema_update",
      "Updates a DatasetSchema.",
      z
        .object({
          name: resourceName,
          updateMask: z.string().optional(),
          documentSchema: bodySchema.optional(),
        })
        .strict(),
      (p) => ({
        path: { name: p.name },
        query: { updateMask: p.updateMask },
        body: p.documentSchema === undefined ? {} : { documentSchema: p.documentSchema },
      })
    ),
    tool(
      client,
      endpointOf("GET", "/v1beta3/{name}/locations"),
      "locations_list",
      "Lists information about the supported locations for this service.",
      z.object({ name: resourceName, filter: z.string().optional(), ...pageQuery }).strict(),
      (p) => {
        const { name, ...query } = p;
        return { path: { name }, query };
      }
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{name}:batchProcess"),
      "processor_version_batch_process",
      "LRO endpoint to batch process many documents.",
      z
        .object({
          name: resourceName,
          inputDocuments: bodySchema.optional(),
          documentOutputConfig: bodySchema.optional(),
          processOptions: bodySchema.optional(),
          skipHumanReview: z.boolean().optional(),
          labels: z.record(z.string()).optional(),
        })
        .strict(),
      (p) => {
        const { name, ...body } = p;
        return { path: { name }, body };
      }
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{name}:cancel"),
      "operation_cancel",
      "Starts asynchronous cancellation on a long-running operation.",
      z.object({ name: resourceName }).strict(),
      (p) => ({ path: { name: p.name }, body: {} })
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{name}:deploy"),
      "processor_version_deploy",
      "Deploys the processor version.",
      z.object({ name: resourceName }).strict(),
      (p) => ({ path: { name: p.name }, body: {} })
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{name}:disable"),
      "processor_disable",
      "Disables a processor.",
      z.object({ name: resourceName }).strict(),
      (p) => ({ path: { name: p.name }, body: {} })
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{name}:enable"),
      "processor_enable",
      "Enables a processor.",
      z.object({ name: resourceName }).strict(),
      (p) => ({ path: { name: p.name }, body: {} })
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{name}:process"),
      "processor_version_process",
      "Processes a single document.",
      z
        .object({
          name: resourceName,
          inlineDocument: bodySchema.optional(),
          rawDocument: bodySchema.optional(),
          gcsDocument: bodySchema.optional(),
          document: bodySchema.optional(),
          processOptions: bodySchema.optional(),
          fieldMask: z.string().optional(),
          skipHumanReview: z.boolean().optional(),
          labels: z.record(z.string()).optional(),
        })
        .strict(),
      (p) => {
        const { name, ...body } = p;
        return { path: { name }, body };
      }
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{name}:undeploy"),
      "processor_version_undeploy",
      "Undeploys the processor version.",
      z.object({ name: resourceName }).strict(),
      (p) => ({ path: { name: p.name }, body: {} })
    ),
    tool(
      client,
      endpointOf("GET", "/v1beta3/{parent}/evaluations"),
      "evaluation_list",
      "Retrieves a set of evaluations for a given processor version.",
      z.object({ parent: resourceName, ...pageQuery }).strict(),
      (p) => {
        const { parent, ...query } = p;
        return { path: { parent }, query };
      }
    ),
    tool(
      client,
      endpointOf("GET", "/v1beta3/{parent}/processorTypes"),
      "processor_type_list",
      "Lists the processor types that exist.",
      z.object({ parent: resourceName, ...pageQuery }).strict(),
      (p) => {
        const { parent, ...query } = p;
        return { path: { parent }, query };
      }
    ),
    tool(
      client,
      endpointOf("GET", "/v1beta3/{parent}/processorVersions"),
      "processor_version_list",
      "Lists all versions of a processor.",
      z.object({ parent: resourceName, ...pageQuery }).strict(),
      (p) => {
        const { parent, ...query } = p;
        return { path: { parent }, query };
      }
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{parent}/processorVersions:importProcessorVersion"),
      "processor_version_import",
      "Imports a processor version from a source processor version.",
      z.object({ parent: resourceName, processorVersionSource: z.string().optional(), externalProcessorVersionSource: bodySchema.optional() }).strict(),
      (p) => {
        const { parent, ...body } = p;
        return { path: { parent }, body };
      }
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{parent}/processorVersions:train"),
      "processor_version_train",
      "Trains a new processor version.",
      z.object({ parent: resourceName, processorVersion: bodySchema.optional(), documentSchema: bodySchema.optional(), inputData: bodySchema.optional(), baseProcessorVersion: z.string().optional() }).strict(),
      (p) => {
        const { parent, ...body } = p;
        return { path: { parent }, body };
      }
    ),
    tool(
      client,
      endpointOf("GET", "/v1beta3/{parent}/processors"),
      "processor_list",
      "Lists all processors which belong to this project.",
      z.object({ parent: resourceName, ...pageQuery }).strict(),
      (p) => {
        const { parent, ...query } = p;
        return { path: { parent }, query };
      }
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{parent}/processors"),
      "processor_create",
      "Creates a processor from the ProcessorType provided.",
      z.object({ parent: resourceName, displayName: z.string().optional(), type: z.string().optional(), processor: bodySchema.optional() }).strict(),
      (p) => {
        const { parent, processor, ...rest } = p;
        return { path: { parent }, body: processor ?? rest };
      }
    ),
    tool(
      client,
      endpointOf("GET", "/v1beta3/{parent}:fetchProcessorTypes"),
      "processor_type_fetch",
      "Fetches processor types for a location.",
      z.object({ parent: resourceName }).strict(),
      (p) => ({ path: { parent: p.parent } })
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{processorVersion}:evaluateProcessorVersion"),
      "processor_version_evaluate",
      "Evaluates a ProcessorVersion against annotated documents.",
      z.object({ processorVersion: resourceName, evaluationDocuments: bodySchema.optional() }).strict(),
      (p) => ({
        path: { processorVersion: p.processorVersion },
        body: p.evaluationDocuments === undefined ? {} : { evaluationDocuments: p.evaluationDocuments },
      })
    ),
    tool(
      client,
      endpointOf("POST", "/v1beta3/{processor}:setDefaultProcessorVersion"),
      "processor_set_default_version",
      "Set the default (active) version of a Processor.",
      z.object({ processor: resourceName, defaultProcessorVersion: z.string().optional() }).strict(),
      (p) => ({
        path: { processor: p.processor },
        body: p.defaultProcessorVersion === undefined ? {} : { defaultProcessorVersion: p.defaultProcessorVersion },
      })
    ),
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
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
