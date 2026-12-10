import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Data Labeling API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-datalabeling-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const jsonBody = z.record(z.unknown()).optional().describe("Google API JSON request body");

const pageFields = {
  filter: z.string().optional().describe("Optional server-side filter expression"),
  pageSize: z.number().int().positive().optional().describe("Maximum number of results per page"),
  pageToken: z.string().optional().describe("Token identifying the next page of results"),
};

const namePath = { name: z.string().min(1).describe("Resource name, e.g. projects/123/operations/abc") };
const parentPath = { parent: z.string().min(1).describe("Parent resource name, e.g. projects/123") };

const deleteOperationSchema = z.object({ ...namePath }).strict();
const getOperationSchema = z.object({ ...namePath, filter: z.string().optional() }).strict();
const patchEvaluationJobSchema = z
  .object({
    ...namePath,
    updateMask: z.string().optional().describe("Comma separated list of fields to update"),
    body: jsonBody,
  })
  .strict();
const listOperationsSchema = z.object({ ...namePath, ...pageFields }).strict();
const cancelOperationSchema = z.object({ ...namePath }).strict();
const exportDataSchema = z
  .object({
    ...namePath,
    annotatedDataset: z.string().optional().describe("Annotated dataset resource name to export"),
    filter: z.string().optional(),
    outputConfig: z.record(z.unknown()).optional().describe("Output destination configuration"),
    userEmailAddress: z.string().optional().describe("Email notified when the export finishes"),
  })
  .strict();
const importDataSchema = z
  .object({
    ...namePath,
    inputConfig: z.record(z.unknown()).optional().describe("Input source configuration"),
    userEmailAddress: z.string().optional().describe("Email notified when the import finishes"),
  })
  .strict();
const evaluationJobActionSchema = z.object({ ...namePath, body: jsonBody }).strict();
const listAnnotatedDatasetsSchema = z.object({ ...parentPath, ...pageFields }).strict();
const listAnnotationSpecSetsSchema = z.object({ ...parentPath, ...pageFields }).strict();
const createAnnotationSpecSetSchema = z
  .object({
    ...parentPath,
    body: jsonBody.describe("AnnotationSpecSet payload wrapped as {annotationSpecSet: {...}}"),
  })
  .strict();
const listDataItemsSchema = z.object({ ...parentPath, ...pageFields }).strict();
const listDatasetsSchema = z.object({ ...parentPath, ...pageFields }).strict();
const createDatasetSchema = z.object({ ...parentPath, body: jsonBody }).strict();
const listEvaluationJobsSchema = z.object({ ...parentPath, ...pageFields }).strict();
const createEvaluationJobSchema = z.object({ ...parentPath, body: jsonBody }).strict();
const searchEvaluationsSchema = z.object({ ...parentPath, ...pageFields }).strict();
const searchExampleComparisonsSchema = z
  .object({
    ...parentPath,
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().optional(),
    body: jsonBody,
  })
  .strict();
const listExamplesSchema = z.object({ ...parentPath, ...pageFields }).strict();
const listFeedbackMessagesSchema = z
  .object({
    ...parentPath,
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().optional(),
  })
  .strict();
const createFeedbackMessageSchema = z.object({ ...parentPath, body: jsonBody }).strict();
const listFeedbackThreadsSchema = z
  .object({
    ...parentPath,
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().optional(),
  })
  .strict();
const labelImageSchema = z.object({ ...parentPath, body: jsonBody }).strict();
const listInstructionsSchema = z.object({ ...parentPath, ...pageFields }).strict();
const createInstructionSchema = z.object({ ...parentPath, body: jsonBody }).strict();
const labelTextSchema = z.object({ ...parentPath, body: jsonBody }).strict();
const labelVideoSchema = z.object({ ...parentPath, body: jsonBody }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function tool<Schema extends z.ZodTypeAny>(client: OrchidClient, def: ToolDef<Schema>): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => run(def.inputSchema, input, async (parsed) => def.run(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(client, {
      name: "projects_operations_delete",
      description: "DELETE /v1beta1/{name} — deletes a long-running operation.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "datalabeling.projects.operations.delete",
      inputSchema: deleteOperationSchema,
      run: (c, input) => c.deleteOperation(input.name),
    }),
    tool(client, {
      name: "projects_operations_get",
      description: "GET /v1beta1/{name} — gets the latest state of a long-running operation.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "datalabeling.projects.operations.get",
      inputSchema: getOperationSchema,
      run: (c, input) => c.getOperation(input.name, { filter: input.filter }),
    }),
    tool(client, {
      name: "projects_evaluation_jobs_patch",
      description: "PATCH /v1beta1/{name} — updates an evaluation job.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "datalabeling.projects.evaluationJobs.patch",
      inputSchema: patchEvaluationJobSchema,
      run: (c, input) =>
        c.patchEvaluationJob(input.name, input.body ?? {}, { updateMask: input.updateMask }),
    }),
    tool(client, {
      name: "projects_operations_list",
      description: "GET /v1beta1/{name}/operations — lists operations matching a filter.",
      method: "GET",
      path: "/v1beta1/{name}/operations",
      operationId: "datalabeling.projects.operations.list",
      inputSchema: listOperationsSchema,
      run: (c, input) =>
        c.listOperations(input.name, {
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_operations_cancel",
      description: "GET /v1beta1/{name}:cancel — starts asynchronous cancellation of an operation.",
      method: "GET",
      path: "/v1beta1/{name}:cancel",
      operationId: "datalabeling.projects.operations.cancel",
      inputSchema: cancelOperationSchema,
      run: (c, input) => c.cancelOperation(input.name),
    }),
    tool(client, {
      name: "projects_datasets_export_data",
      description: "POST /v1beta1/{name}:exportData — exports data and annotations from a dataset.",
      method: "POST",
      path: "/v1beta1/{name}:exportData",
      operationId: "datalabeling.projects.datasets.exportData",
      inputSchema: exportDataSchema,
      run: (c, input) =>
        c.exportData(input.name, {
          annotatedDataset: input.annotatedDataset,
          filter: input.filter,
          outputConfig: input.outputConfig,
          userEmailAddress: input.userEmailAddress,
        }),
    }),
    tool(client, {
      name: "projects_datasets_import_data",
      description: "POST /v1beta1/{name}:importData — imports data into a dataset.",
      method: "POST",
      path: "/v1beta1/{name}:importData",
      operationId: "datalabeling.projects.datasets.importData",
      inputSchema: importDataSchema,
      run: (c, input) =>
        c.importData(input.name, {
          inputConfig: input.inputConfig,
          userEmailAddress: input.userEmailAddress,
        }),
    }),
    tool(client, {
      name: "projects_evaluation_jobs_pause",
      description: "POST /v1beta1/{name}:pause — pauses an evaluation job.",
      method: "POST",
      path: "/v1beta1/{name}:pause",
      operationId: "datalabeling.projects.evaluationJobs.pause",
      inputSchema: evaluationJobActionSchema,
      run: (c, input) => c.pauseEvaluationJob(input.name, input.body ?? {}),
    }),
    tool(client, {
      name: "projects_evaluation_jobs_resume",
      description: "POST /v1beta1/{name}:resume — resumes a paused evaluation job.",
      method: "POST",
      path: "/v1beta1/{name}:resume",
      operationId: "datalabeling.projects.evaluationJobs.resume",
      inputSchema: evaluationJobActionSchema,
      run: (c, input) => c.resumeEvaluationJob(input.name, input.body ?? {}),
    }),
    tool(client, {
      name: "projects_datasets_annotated_datasets_list",
      description: "GET /v1beta1/{parent}/annotatedDatasets — lists annotated datasets for a dataset.",
      method: "GET",
      path: "/v1beta1/{parent}/annotatedDatasets",
      operationId: "datalabeling.projects.datasets.annotatedDatasets.list",
      inputSchema: listAnnotatedDatasetsSchema,
      run: (c, input) =>
        c.listAnnotatedDatasets(input.parent, {
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_annotation_spec_sets_list",
      description: "GET /v1beta1/{parent}/annotationSpecSets — lists annotation spec sets for a project.",
      method: "GET",
      path: "/v1beta1/{parent}/annotationSpecSets",
      operationId: "datalabeling.projects.annotationSpecSets.list",
      inputSchema: listAnnotationSpecSetsSchema,
      run: (c, input) =>
        c.listAnnotationSpecSets(input.parent, {
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_annotation_spec_sets_create",
      description: "POST /v1beta1/{parent}/annotationSpecSets — creates an annotation spec set.",
      method: "POST",
      path: "/v1beta1/{parent}/annotationSpecSets",
      operationId: "datalabeling.projects.annotationSpecSets.create",
      inputSchema: createAnnotationSpecSetSchema,
      run: (c, input) => c.createAnnotationSpecSet(input.parent, input.body ?? {}),
    }),
    tool(client, {
      name: "projects_datasets_data_items_list",
      description: "GET /v1beta1/{parent}/dataItems — lists data items in a dataset.",
      method: "GET",
      path: "/v1beta1/{parent}/dataItems",
      operationId: "datalabeling.projects.datasets.dataItems.list",
      inputSchema: listDataItemsSchema,
      run: (c, input) =>
        c.listDataItems(input.parent, {
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_datasets_list",
      description: "GET /v1beta1/{parent}/datasets — lists datasets under a project.",
      method: "GET",
      path: "/v1beta1/{parent}/datasets",
      operationId: "datalabeling.projects.datasets.list",
      inputSchema: listDatasetsSchema,
      run: (c, input) =>
        c.listDatasets(input.parent, {
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_datasets_create",
      description: "POST /v1beta1/{parent}/datasets — creates a dataset.",
      method: "POST",
      path: "/v1beta1/{parent}/datasets",
      operationId: "datalabeling.projects.datasets.create",
      inputSchema: createDatasetSchema,
      run: (c, input) => c.createDataset(input.parent, input.body ?? {}),
    }),
    tool(client, {
      name: "projects_evaluation_jobs_list",
      description: "GET /v1beta1/{parent}/evaluationJobs — lists evaluation jobs within a project.",
      method: "GET",
      path: "/v1beta1/{parent}/evaluationJobs",
      operationId: "datalabeling.projects.evaluationJobs.list",
      inputSchema: listEvaluationJobsSchema,
      run: (c, input) =>
        c.listEvaluationJobs(input.parent, {
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_evaluation_jobs_create",
      description: "POST /v1beta1/{parent}/evaluationJobs — creates an evaluation job.",
      method: "POST",
      path: "/v1beta1/{parent}/evaluationJobs",
      operationId: "datalabeling.projects.evaluationJobs.create",
      inputSchema: createEvaluationJobSchema,
      run: (c, input) => c.createEvaluationJob(input.parent, input.body ?? {}),
    }),
    tool(client, {
      name: "projects_evaluations_search",
      description: "GET /v1beta1/{parent}/evaluations:search — searches evaluations within a project.",
      method: "GET",
      path: "/v1beta1/{parent}/evaluations:search",
      operationId: "datalabeling.projects.evaluations.search",
      inputSchema: searchEvaluationsSchema,
      run: (c, input) =>
        c.searchEvaluations(input.parent, {
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_datasets_evaluations_example_comparisons_search",
      description: "POST /v1beta1/{parent}/exampleComparisons:search — searches example comparisons.",
      method: "POST",
      path: "/v1beta1/{parent}/exampleComparisons:search",
      operationId: "datalabeling.projects.datasets.evaluations.exampleComparisons.search",
      inputSchema: searchExampleComparisonsSchema,
      run: (c, input) =>
        c.searchExampleComparisons(
          input.parent,
          { ...(input.body ?? {}), pageSize: input.pageSize, pageToken: input.pageToken },
        ),
    }),
    tool(client, {
      name: "projects_datasets_annotated_datasets_examples_list",
      description: "GET /v1beta1/{parent}/examples — lists examples in an annotated dataset.",
      method: "GET",
      path: "/v1beta1/{parent}/examples",
      operationId: "datalabeling.projects.datasets.annotatedDatasets.examples.list",
      inputSchema: listExamplesSchema,
      run: (c, input) =>
        c.listExamples(input.parent, {
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_datasets_annotated_datasets_feedback_threads_feedback_messages_list",
      description: "GET /v1beta1/{parent}/feedbackMessages — lists feedback messages with pagination.",
      method: "GET",
      path: "/v1beta1/{parent}/feedbackMessages",
      operationId:
        "datalabeling.projects.datasets.annotatedDatasets.feedbackThreads.feedbackMessages.list",
      inputSchema: listFeedbackMessagesSchema,
      run: (c, input) =>
        c.listFeedbackMessages(input.parent, {
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_datasets_annotated_datasets_feedback_threads_feedback_messages_create",
      description: "POST /v1beta1/{parent}/feedbackMessages — creates a feedback message.",
      method: "POST",
      path: "/v1beta1/{parent}/feedbackMessages",
      operationId:
        "datalabeling.projects.datasets.annotatedDatasets.feedbackThreads.feedbackMessages.create",
      inputSchema: createFeedbackMessageSchema,
      run: (c, input) => c.createFeedbackMessage(input.parent, input.body ?? {}),
    }),
    tool(client, {
      name: "projects_datasets_annotated_datasets_feedback_threads_list",
      description: "GET /v1beta1/{parent}/feedbackThreads — lists feedback threads with pagination.",
      method: "GET",
      path: "/v1beta1/{parent}/feedbackThreads",
      operationId: "datalabeling.projects.datasets.annotatedDatasets.feedbackThreads.list",
      inputSchema: listFeedbackThreadsSchema,
      run: (c, input) =>
        c.listFeedbackThreads(input.parent, {
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_datasets_image_label",
      description: "POST /v1beta1/{parent}/image:label — starts an image labeling task.",
      method: "POST",
      path: "/v1beta1/{parent}/image:label",
      operationId: "datalabeling.projects.datasets.image.label",
      inputSchema: labelImageSchema,
      run: (c, input) => c.labelImage(input.parent, input.body ?? {}),
    }),
    tool(client, {
      name: "projects_instructions_list",
      description: "GET /v1beta1/{parent}/instructions — lists instructions for a project.",
      method: "GET",
      path: "/v1beta1/{parent}/instructions",
      operationId: "datalabeling.projects.instructions.list",
      inputSchema: listInstructionsSchema,
      run: (c, input) =>
        c.listInstructions(input.parent, {
          filter: input.filter,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        }),
    }),
    tool(client, {
      name: "projects_instructions_create",
      description: "POST /v1beta1/{parent}/instructions — creates an instruction.",
      method: "POST",
      path: "/v1beta1/{parent}/instructions",
      operationId: "datalabeling.projects.instructions.create",
      inputSchema: createInstructionSchema,
      run: (c, input) => c.createInstruction(input.parent, input.body ?? {}),
    }),
    tool(client, {
      name: "projects_datasets_text_label",
      description: "POST /v1beta1/{parent}/text:label — starts a text labeling task.",
      method: "POST",
      path: "/v1beta1/{parent}/text:label",
      operationId: "datalabeling.projects.datasets.text.label",
      inputSchema: labelTextSchema,
      run: (c, input) => c.labelText(input.parent, input.body ?? {}),
    }),
    tool(client, {
      name: "projects_datasets_video_label",
      description: "POST /v1beta1/{parent}/video:label — starts a video labeling task.",
      method: "POST",
      path: "/v1beta1/{parent}/video:label",
      operationId: "datalabeling.projects.datasets.video.label",
      inputSchema: labelVideoSchema,
      run: (c, input) => c.labelVideo(input.parent, input.body ?? {}),
    }),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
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
