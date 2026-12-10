/**
 * Semantic MCP server for Amazon Omics / AWS HealthOmics (2022-11-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OPS,
  OmicsClient,
  type CallArgs,
  type JsonObject,
  type OperationId,
  type QueryParams,
} from "./client";

type Shape = Record<string, z.ZodTypeAny>;

const resourceId = z
  .string()
  .regex(/^[0-9]{1,18}$/)
  .describe("Resource ID: 1 to 18 digits.");

const storeId = z
  .string()
  .regex(/^[0-9]{10,36}$/)
  .describe("Store or job ID: 10 to 36 digits.");

const jobId = z
  .string()
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .describe("Import job ID as a lowercase UUID.");

const storeName = z.string().min(1).describe("Name of the store.");

const resourceArn = z
  .string()
  .min(1)
  .max(2048)
  .describe("ARN of the resource, for example arn:aws:omics:us-east-1:123456789012:workflow/1.");

const maxResults = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of results to return in one page.");

const nextToken = z
  .string()
  .min(1)
  .max(10000)
  .optional()
  .describe("Pagination token from a previous truncated response.");

const startingToken = z
  .string()
  .min(1)
  .max(128)
  .optional()
  .describe("Pagination token from a previous truncated response.");

const force = z.boolean().optional().describe("Whether to force the deletion.");

const nameFilter = z
  .string()
  .min(1)
  .max(128)
  .optional()
  .describe("Filter results by name.");

const bodyOf = (fields: Shape, description: string): z.ZodTypeAny =>
  z.object(fields).passthrough().describe(description);

const tagsField = z
  .record(z.string(), z.string().min(0).max(256))
  .optional()
  .describe("Tags as a map of tag name to tag value.");

const filterBody = (description: string): z.ZodTypeAny =>
  bodyOf({ filter: z.record(z.string(), z.unknown()).optional() }, description);

const idsFilterBody = (description: string): z.ZodTypeAny =>
  bodyOf(
    {
      ids: z.array(z.string().min(1).max(50)).min(1).max(20).optional(),
      filter: z.record(z.string(), z.unknown()).optional(),
    },
    description
  );

const pageQuery: Shape = { maxResults, nextToken };

interface OpDef {
  readonly summary: string;
  readonly path?: Shape;
  readonly query?: Shape;
  readonly header?: Shape;
  readonly body?: z.ZodTypeAny;
  /** True when every body field is optional, so the body may be omitted. */
  readonly bodyOptional?: boolean;
}

/**
 * Per-operation metadata. Typed as a total record over {@link OperationId}, so
 * the compiler rejects any operation that lacks an MCP tool definition.
 */
const OPS_META: Record<OperationId, OpDef> = {
  AbortMultipartReadSetUpload: {
    summary: "Stops a multipart read set upload.",
    path: { sequenceStoreId: storeId, uploadId: storeId },
  },
  BatchDeleteReadSet: {
    summary: "Deletes one or more read sets.",
    path: { sequenceStoreId: storeId },
    body: bodyOf(
      { ids: z.array(storeId).min(1).max(100) },
      "Read set IDs to delete (1 to 100)."
    ),
  },
  CancelAnnotationImportJob: {
    summary: "Cancels an annotation import job.",
    path: { jobId },
  },
  GetAnnotationImportJob: {
    summary: "Gets information about an annotation import job.",
    path: { jobId },
  },
  CancelRun: { summary: "Cancels a run.", path: { id: resourceId } },
  CancelVariantImportJob: {
    summary: "Cancels a variant import job.",
    path: { jobId },
  },
  GetVariantImportJob: {
    summary: "Gets information about a variant import job.",
    path: { jobId },
  },
  CompleteMultipartReadSetUpload: {
    summary: "Concludes a multipart upload once you have uploaded all the components.",
    path: { sequenceStoreId: storeId, uploadId: storeId },
    body: bodyOf(
      {
        parts: z.array(
          z
            .object({
              partNumber: z.number().int().min(1).max(10000),
              partSource: z.enum(["SOURCE1", "SOURCE2"]),
              checksum: z.string(),
            })
            .passthrough()
        ),
      },
      "The individual uploads or parts of a multipart upload."
    ),
  },
  CreateAnnotationStore: {
    summary: "Creates an annotation store.",
    body: bodyOf(
      {
        reference: z
          .object({ referenceArn: z.string().min(1).max(127).optional() })
          .passthrough()
          .optional(),
        name: z.string().optional(),
        description: z.string().min(0).max(500).optional(),
        tags: tagsField,
        sseConfig: z
          .object({
            type: z.enum(["KMS"]),
            keyArn: z.string().min(20).max(2048).optional(),
          })
          .passthrough()
          .optional(),
        storeFormat: z.enum(["GFF", "TSV", "VCF"]),
        storeOptions: z.record(z.string(), z.unknown()).optional(),
      },
      "Settings for the annotation store to create."
    ),
  },
  CreateMultipartReadSetUpload: {
    summary: "Begins a multipart read set upload.",
    path: { sequenceStoreId: storeId },
    body: bodyOf(
      {
        clientToken: z.string().min(1).max(127).optional(),
        sourceFileType: z.enum(["FASTQ", "BAM", "CRAM"]),
        subjectId: z.string().min(1).max(127),
        sampleId: z.string().min(1).max(127),
        generatedFrom: z.string().min(1).max(127).optional(),
        referenceArn: z.string().min(1).max(127),
        name: z.string().min(1).max(127),
        description: z.string().min(1).max(255).optional(),
        tags: tagsField,
      },
      "Metadata for the multipart read set upload."
    ),
  },
  CreateReferenceStore: {
    summary: "Creates a reference store.",
    body: bodyOf(
      {
        name: z.string().min(1).max(127),
        description: z.string().min(1).max(255).optional(),
        sseConfig: z.record(z.string(), z.unknown()).optional(),
        tags: tagsField,
        clientToken: z.string().min(1).max(127).optional(),
      },
      "Settings for the reference store to create."
    ),
  },
  CreateRunGroup: {
    summary: "Creates a run group.",
    body: bodyOf(
      {
        name: z.string().min(1).max(128).optional(),
        maxCpus: z.number().int().min(1).max(100000).optional(),
        maxRuns: z.number().int().min(1).max(100000).optional(),
        maxDuration: z.number().int().min(1).max(100000).optional(),
        tags: tagsField,
        requestId: z.string().min(1).max(128),
        maxGpus: z.number().int().min(1).max(100000).optional(),
      },
      "Settings for the run group to create."
    ),
  },
  ListRunGroups: {
    summary: "Retrieves a list of run groups.",
    query: { name: nameFilter, startingToken, maxResults },
  },
  CreateSequenceStore: {
    summary: "Creates a sequence store.",
    body: bodyOf(
      {
        name: z.string().min(1).max(127),
        description: z.string().min(1).max(255).optional(),
        sseConfig: z.record(z.string(), z.unknown()).optional(),
        tags: tagsField,
        clientToken: z.string().min(1).max(127).optional(),
        fallbackLocation: z.string().optional(),
      },
      "Settings for the sequence store to create."
    ),
  },
  CreateVariantStore: {
    summary: "Creates a variant store.",
    body: bodyOf(
      {
        reference: z.object({ referenceArn: z.string().min(1).max(127).optional() }).passthrough(),
        name: z.string().optional(),
        description: z.string().min(0).max(500).optional(),
        tags: tagsField,
        sseConfig: z.record(z.string(), z.unknown()).optional(),
      },
      "Settings for the variant store to create."
    ),
  },
  CreateWorkflow: {
    summary: "Creates a workflow.",
    body: bodyOf(
      {
        name: z.string().min(1).max(128).optional(),
        description: z.string().min(1).max(256).optional(),
        engine: z.enum(["WDL", "NEXTFLOW", "CWL"]).optional(),
        definitionZip: z.string().optional(),
        definitionUri: z.string().min(1).max(256).optional(),
        main: z.string().min(1).max(128).optional(),
        parameterTemplate: z.record(z.string(), z.unknown()).optional(),
        storageCapacity: z.number().int().min(0).max(100000).optional(),
        tags: tagsField,
        requestId: z.string().min(1).max(128),
        accelerators: z.enum(["GPU"]).optional(),
      },
      "Settings for the workflow to create."
    ),
  },
  ListWorkflows: {
    summary: "Retrieves a list of workflows.",
    query: {
      type: z.enum(["PRIVATE", "READY2RUN"]).optional().describe("The workflows' type."),
      name: nameFilter,
      startingToken,
      maxResults,
    },
  },
  DeleteAnnotationStore: {
    summary: "Deletes an annotation store.",
    path: { name: storeName },
    query: { force },
  },
  GetAnnotationStore: {
    summary: "Gets information about an annotation store.",
    path: { name: storeName },
  },
  UpdateAnnotationStore: {
    summary: "Updates an annotation store.",
    path: { name: storeName },
    bodyOptional: true,
    body: bodyOf(
      { description: z.string().min(0).max(500).optional() },
      "Fields to update on the annotation store."
    ),
  },
  DeleteReference: {
    summary: "Deletes a genome reference.",
    path: { id: storeId, referenceStoreId: storeId },
  },
  DeleteReferenceStore: {
    summary: "Deletes a genome reference store.",
    path: { id: storeId },
  },
  GetReferenceStore: {
    summary: "Gets information about a reference store.",
    path: { id: storeId },
  },
  DeleteRun: { summary: "Deletes a workflow run.", path: { id: resourceId } },
  GetRun: {
    summary: "Gets information about a workflow run.",
    path: { id: resourceId },
    query: {
      export: z
        .array(z.enum(["DEFINITION"]))
        .min(0)
        .max(32)
        .optional()
        .describe("The run's export format."),
    },
  },
  DeleteRunGroup: {
    summary: "Deletes a workflow run group.",
    path: { id: resourceId },
  },
  GetRunGroup: {
    summary: "Gets information about a workflow run group.",
    path: { id: resourceId },
  },
  UpdateRunGroup: {
    summary: "Updates a run group.",
    path: { id: resourceId },
    bodyOptional: true,
    body: bodyOf(
      {
        name: z.string().min(1).max(128).optional(),
        maxCpus: z.number().int().min(1).max(100000).optional(),
        maxRuns: z.number().int().min(1).max(100000).optional(),
        maxDuration: z.number().int().min(1).max(100000).optional(),
        maxGpus: z.number().int().min(1).max(100000).optional(),
      },
      "Fields to update on the run group."
    ),
  },
  DeleteSequenceStore: {
    summary: "Deletes a sequence store.",
    path: { id: storeId },
  },
  GetSequenceStore: {
    summary: "Gets information about a sequence store.",
    path: { id: storeId },
  },
  DeleteVariantStore: {
    summary: "Deletes a variant store.",
    path: { name: storeName },
    query: { force },
  },
  GetVariantStore: {
    summary: "Gets information about a variant store.",
    path: { name: storeName },
  },
  UpdateVariantStore: {
    summary: "Updates a variant store.",
    path: { name: storeName },
    bodyOptional: true,
    body: bodyOf(
      { description: z.string().min(0).max(500).optional() },
      "Fields to update on the variant store."
    ),
  },
  DeleteWorkflow: {
    summary: "Deletes a workflow.",
    path: { id: resourceId },
  },
  GetWorkflow: {
    summary: "Gets information about a workflow.",
    path: { id: resourceId },
    query: {
      type: z.enum(["PRIVATE", "READY2RUN"]).optional().describe("The workflow's type."),
      export: z
        .array(z.enum(["DEFINITION"]))
        .min(0)
        .max(32)
        .optional()
        .describe("The export format for the workflow."),
    },
  },
  UpdateWorkflow: {
    summary: "Updates a workflow.",
    path: { id: resourceId },
    bodyOptional: true,
    body: bodyOf(
      {
        name: z.string().min(1).max(128).optional(),
        description: z.string().min(1).max(256).optional(),
      },
      "Fields to update on the workflow."
    ),
  },
  GetReadSet: {
    summary: "Gets a file from a read set.",
    path: { id: storeId, sequenceStoreId: storeId },
    query: {
      file: z.enum(["SOURCE1", "SOURCE2", "INDEX"]).optional().describe("The file to retrieve."),
      partNumber: z
        .number()
        .int()
        .min(1)
        .max(10000)
        .describe("The part number to retrieve."),
    },
  },
  GetReadSetActivationJob: {
    summary: "Gets information about a read set activation job.",
    path: { id: storeId, sequenceStoreId: storeId },
  },
  GetReadSetExportJob: {
    summary: "Gets information about a read set export job.",
    path: { sequenceStoreId: storeId, id: storeId },
  },
  GetReadSetImportJob: {
    summary: "Gets information about a read set import job.",
    path: { id: storeId, sequenceStoreId: storeId },
  },
  GetReadSetMetadata: {
    summary: "Gets details about a read set.",
    path: { id: storeId, sequenceStoreId: storeId },
  },
  GetReference: {
    summary: "Gets a reference file.",
    path: { id: storeId, referenceStoreId: storeId },
    header: {
      Range: z.string().min(1).max(127).optional().describe("The range to retrieve."),
    },
    query: {
      partNumber: z.number().int().min(1).max(10000).describe("The part number to retrieve."),
      file: z.enum(["SOURCE", "INDEX"]).optional().describe("The file to retrieve."),
    },
  },
  GetReferenceImportJob: {
    summary: "Gets information about a reference import job.",
    path: { id: storeId, referenceStoreId: storeId },
  },
  GetReferenceMetadata: {
    summary: "Gets information about a genome reference's metadata.",
    path: { id: storeId, referenceStoreId: storeId },
  },
  GetRunTask: {
    summary: "Gets information about a workflow run task.",
    path: { id: resourceId, taskId: resourceId },
  },
  ListAnnotationImportJobs: {
    summary: "Retrieves a list of annotation import jobs.",
    query: pageQuery,
    body: idsFilterBody("Filters for annotation import jobs."),
  },
  ListAnnotationStores: {
    summary: "Retrieves a list of annotation stores.",
    query: pageQuery,
    body: idsFilterBody("Filters for annotation stores."),
  },
  ListMultipartReadSetUploads: {
    summary: "Lists all multipart read set uploads and their statuses.",
    path: { sequenceStoreId: storeId },
    query: pageQuery,
  },
  ListReadSetActivationJobs: {
    summary: "Retrieves a list of read set activation jobs.",
    path: { sequenceStoreId: storeId },
    query: pageQuery,
    body: filterBody("Filters for read set activation jobs."),
  },
  ListReadSetExportJobs: {
    summary: "Retrieves a list of read set export jobs.",
    path: { sequenceStoreId: storeId },
    query: pageQuery,
    body: filterBody("Filters for read set export jobs."),
  },
  ListReadSetImportJobs: {
    summary: "Retrieves a list of read set import jobs.",
    path: { sequenceStoreId: storeId },
    query: pageQuery,
    body: filterBody("Filters for read set import jobs."),
  },
  ListReadSetUploadParts: {
    summary: "Lists all parts in a requested multipart upload for a sequence store.",
    path: { sequenceStoreId: storeId, uploadId: storeId },
    query: pageQuery,
    body: bodyOf(
      {
        partSource: z.enum(["SOURCE1", "SOURCE2"]),
        filter: z.record(z.string(), z.unknown()).optional(),
      },
      "Filters for read set upload parts."
    ),
  },
  ListReadSets: {
    summary: "Retrieves a list of read sets.",
    path: { sequenceStoreId: storeId },
    query: pageQuery,
    body: filterBody("Filters for read sets."),
  },
  ListReferenceImportJobs: {
    summary: "Retrieves a list of reference import jobs.",
    path: { referenceStoreId: storeId },
    query: pageQuery,
    body: filterBody("Filters for reference import jobs."),
  },
  ListReferenceStores: {
    summary: "Retrieves a list of reference stores.",
    query: pageQuery,
    body: filterBody("Filters for reference stores."),
  },
  ListReferences: {
    summary: "Retrieves a list of references.",
    path: { referenceStoreId: storeId },
    query: pageQuery,
    body: filterBody("Filters for references."),
  },
  ListRunTasks: {
    summary: "Retrieves a list of tasks for a run.",
    path: { id: resourceId },
    query: {
      status: z
        .enum(["PENDING", "STARTING", "RUNNING", "STOPPING", "COMPLETED", "CANCELLED", "FAILED"])
        .optional()
        .describe("Filter the list by status."),
      startingToken,
      maxResults,
    },
  },
  ListRuns: {
    summary: "Retrieves a list of runs.",
    query: {
      name: nameFilter,
      runGroupId: resourceId.optional().describe("Filter the list by run group ID."),
      startingToken,
      maxResults,
      status: z
        .enum([
          "PENDING",
          "STARTING",
          "RUNNING",
          "STOPPING",
          "COMPLETED",
          "DELETED",
          "CANCELLED",
          "FAILED",
        ])
        .optional()
        .describe("Filter the list by run status."),
    },
  },
  StartRun: {
    summary: "Starts a run.",
    body: bodyOf(
      {
        workflowId: z.string().regex(/^[0-9]{1,18}$/).optional(),
        workflowType: z.enum(["PRIVATE", "READY2RUN"]).optional(),
        runId: z.string().regex(/^[0-9]{1,18}$/).optional(),
        roleArn: z.string().min(1).max(128),
        name: z.string().min(1).max(128).optional(),
        runGroupId: z.string().regex(/^[0-9]{1,18}$/).optional(),
        priority: z.number().int().min(0).max(100000).optional(),
        parameters: z.record(z.string(), z.unknown()).optional(),
        storageCapacity: z.number().int().min(0).max(100000).optional(),
        outputUri: z.string().min(1).max(128).optional(),
        logLevel: z.enum(["OFF", "FATAL", "ERROR", "ALL"]).optional(),
        tags: tagsField,
        requestId: z.string().min(1).max(128),
      },
      "Settings for the run to start."
    ),
  },
  ListSequenceStores: {
    summary: "Retrieves a list of sequence stores.",
    query: pageQuery,
    body: filterBody("Filters for sequence stores."),
  },
  ListTagsForResource: {
    summary: "Retrieves a list of tags for a resource.",
    path: { resourceArn },
  },
  TagResource: {
    summary: "Tags a resource.",
    path: { resourceArn },
    body: bodyOf(
      {
        tags: z
          .record(z.string(), z.string().min(0).max(256))
          .describe("Tags to assign to the resource."),
      },
      "Tags for the resource."
    ),
  },
  ListVariantImportJobs: {
    summary: "Retrieves a list of variant import jobs.",
    query: pageQuery,
    body: idsFilterBody("Filters for variant import jobs."),
  },
  ListVariantStores: {
    summary: "Retrieves a list of variant stores.",
    query: pageQuery,
    body: idsFilterBody("Filters for variant stores."),
  },
  StartAnnotationImportJob: {
    summary: "Starts an annotation import job.",
    body: bodyOf(
      {
        destinationName: z.string().min(3).max(255),
        roleArn: z.string().min(20).max(2048),
        items: z.array(z.record(z.string(), z.unknown())).min(1),
        formatOptions: z.record(z.string(), z.unknown()).optional(),
        runLeftNormalization: z.boolean().optional(),
        annotationFields: z.record(z.string(), z.string()).optional(),
      },
      "Settings for the annotation import job."
    ),
  },
  StartReadSetActivationJob: {
    summary: "Activates an archived read set.",
    path: { sequenceStoreId: storeId },
    body: bodyOf(
      {
        clientToken: z.string().min(1).max(127).optional(),
        sources: z
          .array(z.object({ readSetId: storeId }).passthrough())
          .min(1)
          .max(20),
      },
      "Settings for the read set activation job."
    ),
  },
  StartReadSetExportJob: {
    summary: "Exports a read set to Amazon S3.",
    path: { sequenceStoreId: storeId },
    body: bodyOf(
      {
        destination: z.string().min(1),
        roleArn: z.string().min(20).max(2048),
        clientToken: z.string().min(1).max(127).optional(),
        sources: z
          .array(z.object({ readSetId: storeId }).passthrough())
          .min(1)
          .max(100),
      },
      "Settings for the read set export job."
    ),
  },
  StartReadSetImportJob: {
    summary: "Starts a read set import job.",
    path: { sequenceStoreId: storeId },
    body: bodyOf(
      {
        roleArn: z.string().min(20).max(2048),
        clientToken: z.string().min(1).max(127).optional(),
        sources: z.array(z.record(z.string(), z.unknown())).min(1).max(100),
      },
      "Settings for the read set import job."
    ),
  },
  StartReferenceImportJob: {
    summary: "Starts a reference import job.",
    path: { referenceStoreId: storeId },
    body: bodyOf(
      {
        roleArn: z.string().min(20).max(2048),
        clientToken: z.string().min(1).max(127).optional(),
        sources: z.array(z.record(z.string(), z.unknown())).min(1).max(100),
      },
      "Settings for the reference import job."
    ),
  },
  StartVariantImportJob: {
    summary: "Starts a variant import job.",
    body: bodyOf(
      {
        destinationName: z.string().min(3).max(255),
        roleArn: z.string().min(20).max(2048),
        items: z.array(z.record(z.string(), z.unknown())).min(1),
        runLeftNormalization: z.boolean().optional(),
        annotationFields: z.record(z.string(), z.string()).optional(),
      },
      "Settings for the variant import job."
    ),
  },
  UntagResource: {
    summary: "Removes tags from a resource.",
    path: { resourceArn },
    query: {
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(0)
        .max(50)
        .describe("Keys of tags to remove."),
    },
  },
  UploadReadSetPart: {
    summary: "Uploads a specific part of a read set.",
    path: { sequenceStoreId: storeId, uploadId: storeId },
    query: {
      partSource: z.enum(["SOURCE1", "SOURCE2"]).describe("The source file for an upload part."),
      partNumber: z.number().int().min(1).max(10000).describe("The number of the part."),
    },
    body: bodyOf({ payload: z.string() }, "The read set data to upload for a part."),
  },
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: OperationId;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: OmicsClient) => Promise<unknown>;
}

let sharedClient: OmicsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): OmicsClient {
  if (sharedClient === null) {
    sharedClient = new OmicsClient();
  }
  return sharedClient;
}

function buildTool(id: OperationId, def: OpDef): McpTool {
  const shape: Shape = { ...def.path, ...def.query, ...def.header };
  if (def.body !== undefined) {
    shape.body = def.bodyOptional === true ? def.body.optional() : def.body;
  }
  const schema = z.object(shape);
  const pathKeys = Object.keys(def.path ?? {});
  const queryKeys = Object.keys(def.query ?? {});
  const headerKeys = Object.keys(def.header ?? {});
  const [method, path] = OPS[id];

  return {
    name: id,
    description: def.summary,
    method,
    path,
    inputSchema: schema,
    handler: async (input: unknown, client?: OmicsClient): Promise<unknown> => {
      const parsed = schema.parse(input) as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const key of pathKeys) {
        pathParams[key] = String(parsed[key]);
      }
      const query: QueryParams = {};
      for (const key of queryKeys) {
        const value = parsed[key];
        if (value === undefined) {
          continue;
        }
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          query[key] = value;
        } else if (Array.isArray(value)) {
          query[key] = value.map((item) => String(item));
        }
      }
      const headers: Record<string, string> = {};
      for (const key of headerKeys) {
        const value = parsed[key];
        if (value !== undefined) {
          headers[key] = String(value);
        }
      }
      const args: CallArgs = { path: pathParams, query };
      if (def.body !== undefined) {
        args.body = (parsed.body ?? {}) as JsonObject;
      }
      if (headerKeys.length > 0) {
        args.options = { headers };
      }
      const active = client ?? getSharedClient();
      return active.call(id, args);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = (Object.keys(OPS_META) as OperationId[]).map((id) =>
  buildTool(id, OPS_META[id])
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: OmicsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
